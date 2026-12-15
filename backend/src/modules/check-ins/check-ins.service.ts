import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { and, desc, eq, max, sql } from 'drizzle-orm';
import { AuthRealm, CustomerStatus } from '@common/constants/app.constants';
import { ErrorCode } from '@common/constants/error-codes';
import { BusinessException, ValidationException } from '@common/exceptions/business.exception';
import { ICurrentStaff } from '@common/interfaces/auth.interface';
import { DRIZZLE_PROVIDER, DrizzleDB } from '@database/database.provider';
import { appSettings, checkIns } from '@database/schema/check-ins.schema';
import { PlayerNotificationKind } from '@modules/notifications/notification-kinds';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { AuditService } from '@shared/audit/audit.service';
import { CheckInCalendarDto, CheckInSettingsDto, CheckInStatusDto } from './dto/check-in.dto';

const SETTINGS_KEY = 'check_in';
const DEFAULT_SETTINGS: CheckInSettingsDto = { enabled: true, milestones: [], repeat: null };

/** The hour (business time) the evening reminder goes out, unless STREAK_REMINDER_HOUR says otherwise. */
const REMINDER_HOUR = Number(process.env.STREAK_REMINDER_HOUR ?? 19);

/**
 * The daily check-in streak. One check-in a day; the streak is the run of
 * consecutive days, and a missed day ends it. The master sets streak goals
 * (3, 7, 14 days…) that players see ahead and celebrate on reaching. Goals
 * carry no money: the app never promises a reward the operator might not
 * give.
 *
 * "Today" is the business's day (BUSINESS_TIMEZONE), so the streak rolls
 * over at the players' midnight. One row per player per day, unique, so a
 * double tap or a second tab counts once.
 */
@Injectable()
export class CheckInsService {
  private readonly logger = new Logger(CheckInsService.name);

  constructor(
    @Inject(DRIZZLE_PROVIDER) private readonly db: DrizzleDB,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  private today() {
    const zone = this.config.get<string>('business.timezone', 'America/Chicago');
    return sql`(now() AT TIME ZONE ${zone})::date`;
  }

  async settings(): Promise<CheckInSettingsDto> {
    const [row] = await this.db
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(eq(appSettings.key, SETTINGS_KEY))
      .limit(1);
    // Older settings carried money amounts; only the lengths are kept.
    const saved = (row?.value ?? {}) as {
      enabled?: boolean;
      milestones?: { days: number }[];
      repeat?: { every: number } | null;
      rewardAmount?: string;
    };
    const milestones =
      saved.milestones ?? (saved.rewardAmount ? [{ days: 7 }] : DEFAULT_SETTINGS.milestones);
    return {
      enabled: saved.enabled ?? DEFAULT_SETTINGS.enabled,
      milestones: milestones.map(({ days }) => ({ days })).sort((a, b) => a.days - b.days),
      repeat: saved.repeat ? { every: saved.repeat.every } : null,
    };
  }

  /** Whether reaching this streak length is a goal: a set one, or a repeat past the last. */
  isGoal(streakLength: number, settings: CheckInSettingsDto): boolean {
    if (settings.milestones.some((entry) => entry.days === streakLength)) return true;
    if (!settings.repeat) return false;
    const base = settings.milestones.reduce((most, entry) => Math.max(most, entry.days), 0);
    const past = streakLength - base;
    return past > 0 && past % settings.repeat.every === 0;
  }

  async saveSettings(actor: ICurrentStaff, dto: CheckInSettingsDto): Promise<CheckInSettingsDto> {
    const days = dto.milestones.map((milestone) => milestone.days);
    if (new Set(days).size !== days.length) {
      throw new ValidationException([
        {
          field: 'milestones',
          constraint: 'unique',
          message: 'Each streak length can be a goal once.',
        },
      ]);
    }
    const before = await this.settings();
    const value: CheckInSettingsDto = {
      enabled: dto.enabled,
      repeat: dto.repeat ? { every: dto.repeat.every } : null,
      milestones: dto.milestones.map(({ days }) => ({ days })).sort((a, b) => a.days - b.days),
    };
    await this.db
      .insert(appSettings)
      .values({ key: SETTINGS_KEY, value, updatedByStaffId: actor.id })
      .onConflictDoUpdate({
        target: appSettings.key,
        set: { value, updatedByStaffId: actor.id, updatedAt: new Date() },
      });
    await this.auditService.record({
      actorType: AuthRealm.TEAM,
      actorId: actor.id,
      actorRole: actor.role,
      action: 'check_in.settings',
      entityType: 'app_settings',
      entityId: null,
      before: { ...before },
      after: { ...value },
      metadata: null,
    });
    return value;
  }

  async status(customerId: string): Promise<CheckInStatusDto> {
    const settings = await this.settings();
    const [[last], [best], [{ today }]] = await Promise.all([
      this.db
        .select({
          streakLength: checkIns.streakLength,
          age: sql<number>`(${this.today()} - ${checkIns.day})::int`,
        })
        .from(checkIns)
        .where(eq(checkIns.customerId, customerId))
        .orderBy(desc(checkIns.day))
        .limit(1),
      this.db
        .select({ value: max(checkIns.streakLength) })
        .from(checkIns)
        .where(eq(checkIns.customerId, customerId)),
      this.db
        .execute(sql`SELECT ${this.today()}::text AS today`)
        .then((result) => (result as unknown as { rows: { today: string }[] }).rows),
    ]);

    const alive = last && last.age <= 1;
    const streakLength = alive ? last.streakLength : 0;
    return {
      enabled: settings.enabled,
      today,
      checkedInToday: Boolean(last && last.age === 0),
      streakLength,
      longestStreak: Number(best?.value ?? 0),
      milestones: settings.milestones.map((milestone) => ({
        ...milestone,
        reached: streakLength >= milestone.days,
      })),
      repeat: settings.repeat ?? null,
      goalReached: false,
    };
  }

  async checkIn(customerId: string): Promise<CheckInStatusDto> {
    const settings = await this.settings();
    if (!settings.enabled) {
      throw new BusinessException(ErrorCode.NOT_FOUND, 'Daily check-in is switched off');
    }
    const before = await this.status(customerId);
    if (before.checkedInToday) return before;

    const streakLength = before.streakLength + 1;
    const inserted = await this.db
      .insert(checkIns)
      .values({ customerId, day: this.today() as unknown as string, streakLength })
      .onConflictDoNothing()
      .returning({ id: checkIns.id });
    // Another tab got there first; it did any celebrating.
    const goalReached = inserted.length > 0 && this.isGoal(streakLength, settings);

    if (goalReached) {
      await this.notifications.notify({
        realm: 'customer',
        recipientIds: [customerId],
        kind: PlayerNotificationKind.CHECK_IN_REWARD,
        title: `${streakLength}-day streak!`,
        body: 'You hit a streak goal. Keep it going.',
        link: '/customer?streak=1',
      });
    }

    return { ...(await this.status(customerId)), goalReached };
  }

  /** The days checked in during one month, for the streak calendar. */
  async calendar(customerId: string, month: string): Promise<CheckInCalendarDto> {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      throw new ValidationException([
        { field: 'month', constraint: 'format', message: 'month must look like 2026-12' },
      ]);
    }
    const start = `${month}-01`;
    const rows = await this.db
      .select({ day: sql<string>`${checkIns.day}::text`, length: checkIns.streakLength })
      .from(checkIns)
      .where(
        and(
          eq(checkIns.customerId, customerId),
          sql`${checkIns.day} >= ${start}::date`,
          sql`${checkIns.day} < (${start}::date + interval '1 month')`,
        ),
      )
      .orderBy(checkIns.day);
    const settings = await this.settings();
    return {
      month,
      days: rows.map((row) => row.day),
      goalDays: rows.filter((row) => this.isGoal(row.length, settings)).map((row) => row.day),
    };
  }

  /**
   * The evening nudge: players whose streak is alive (they checked in
   * yesterday) but who haven't checked in today get one reminder, at
   * REMINDER_HOUR business time, before the streak ends at midnight.
   * Runs hourly and acts only in that hour, once per player per day.
   */
  @Cron(CronExpression.EVERY_HOUR, { name: 'streak-reminders' })
  async remindStreaks(): Promise<void> {
    try {
      const settings = await this.settings();
      if (!settings.enabled) return;
      const zone = this.config.get<string>('business.timezone', 'America/Chicago');
      const [{ hour, today }] = (
        (await this.db.execute(sql`
          SELECT EXTRACT(HOUR FROM now() AT TIME ZONE ${zone})::int AS hour,
                 ${this.today()}::text AS today
        `)) as unknown as { rows: { hour: number; today: string }[] }
      ).rows;
      if (hour !== REMINDER_HOUR) return;

      const due = (
        (await this.db.execute(sql`
          SELECT c.customer_id, c.streak_length
          FROM check_ins c
          JOIN customers cu ON cu.id = c.customer_id
          WHERE c.day = ${this.today()} - 1
            AND cu.deleted_at IS NULL
            AND cu.status IN (${CustomerStatus.ACTIVE}, ${CustomerStatus.INACTIVE})
            AND NOT EXISTS (
              SELECT 1 FROM check_ins t
              WHERE t.customer_id = c.customer_id AND t.day = ${this.today()}
            )
            AND NOT EXISTS (
              SELECT 1 FROM notifications n
              WHERE n.realm = 'customer' AND n.recipient_id = c.customer_id
                AND n.kind = ${PlayerNotificationKind.STREAK_REMINDER}
                AND n.data ->> 'day' = ${today}
            )
        `)) as unknown as { rows: { customer_id: string; streak_length: number }[] }
      ).rows;

      for (const row of due) {
        const length = Number(row.streak_length);
        const goal = this.isGoal(length + 1, settings);
        await this.notifications.notify({
          realm: 'customer',
          recipientIds: [row.customer_id],
          kind: PlayerNotificationKind.STREAK_REMINDER,
          title: `Your ${length}-day streak ends at midnight`,
          body: goal
            ? `Check in now to hit your ${length + 1}-day goal.`
            : 'Check in now to keep it going.',
          link: '/customer?streak=1',
          data: { day: today, tag: 'streak-reminder' },
        });
      }
      if (due.length) this.logger.log(`Sent ${due.length} streak reminders`);
    } catch (error) {
      this.logger.error(
        'Streak reminders failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
