import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, desc, eq, max, sql } from 'drizzle-orm';
import { AuthRealm, BonusDirection } from '@common/constants/app.constants';
import { ErrorCode } from '@common/constants/error-codes';
import { BusinessException, ValidationException } from '@common/exceptions/business.exception';
import { ICurrentStaff } from '@common/interfaces/auth.interface';
import { Money } from '@common/utils/money.util';
import { DRIZZLE_PROVIDER, DrizzleDB } from '@database/database.provider';
import { appSettings, checkIns } from '@database/schema/check-ins.schema';
import { customers } from '@database/schema/customers.schema';
import { bonusLedger } from '@database/schema/referrals.schema';
import { PlayerNotificationKind } from '@modules/notifications/notification-kinds';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { AuditService } from '@shared/audit/audit.service';
import {
  CheckInCalendarDto,
  CheckInSettingsDto,
  CheckInStatusDto,
  StreakMilestoneDto,
} from './dto/check-in.dto';

const SETTINGS_KEY = 'check_in';
const DEFAULT_SETTINGS: CheckInSettingsDto = { enabled: true, milestones: [] };

const dollars = (value: string) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2,
  }).format(Number(value));

/**
 * The daily check-in streak. One check-in a day; the streak is the run of
 * consecutive days, and a missed day ends it. The master sets reward
 * milestones by streak length (3 days: $2, 7 days: $5, …), each paid once
 * per streak, into the bonus balance.
 *
 * "Today" is the business's day (BUSINESS_TIMEZONE), so the streak rolls
 * over at the players' midnight. One row per player per day, unique, so a
 * double tap or a second tab can't check in, or pay out, twice.
 */
@Injectable()
export class CheckInsService {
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
    const saved = (row?.value ?? {}) as Partial<CheckInSettingsDto> & { rewardAmount?: string };
    // Settings saved before milestones had a single day-7 bonus.
    const milestones =
      saved.milestones ??
      (saved.rewardAmount && Money.isPositive(saved.rewardAmount)
        ? [{ days: 7, amount: saved.rewardAmount }]
        : DEFAULT_SETTINGS.milestones);
    return {
      enabled: saved.enabled ?? DEFAULT_SETTINGS.enabled,
      milestones: [...milestones].sort((a, b) => a.days - b.days),
    };
  }

  async saveSettings(actor: ICurrentStaff, dto: CheckInSettingsDto): Promise<CheckInSettingsDto> {
    const days = dto.milestones.map((milestone) => milestone.days);
    if (new Set(days).size !== days.length) {
      throw new ValidationException([
        {
          field: 'milestones',
          constraint: 'unique',
          message: 'Each streak length can have one reward.',
        },
      ]);
    }
    const before = await this.settings();
    const value: CheckInSettingsDto = {
      enabled: dto.enabled,
      milestones: dto.milestones
        .map((milestone: StreakMilestoneDto) => ({
          days: milestone.days,
          amount: Money.normalise(milestone.amount),
        }))
        .sort((a, b) => a.days - b.days),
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
      rewarded: null,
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
    const milestone = settings.milestones.find(
      (entry) => entry.days === streakLength && Money.isPositive(entry.amount),
    );
    const reward = milestone?.amount ?? null;

    const paid = await this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(checkIns)
        .values({
          customerId,
          day: this.today() as unknown as string,
          streakLength,
          rewardAmount: reward,
        })
        .onConflictDoNothing()
        .returning({ id: checkIns.id });
      // Another tab got there first; it did any paying.
      if (inserted.length === 0 || !reward) return null;

      await tx.insert(bonusLedger).values({
        customerId,
        direction: BonusDirection.CREDIT,
        amount: reward,
        reason: 'check_in_streak',
        note: `${streakLength}-day check-in streak`,
      });
      await tx
        .update(customers)
        .set({ bonusBalance: sql`${customers.bonusBalance} + ${reward}` })
        .where(eq(customers.id, customerId));
      return reward;
    });

    if (paid) {
      await this.notifications.notify({
        realm: 'customer',
        recipientIds: [customerId],
        kind: PlayerNotificationKind.CHECK_IN_REWARD,
        title: `${streakLength}-day streak!`,
        body: `${dollars(paid)} bonus added.`,
        link: '/customer',
      });
    }

    return { ...(await this.status(customerId)), rewarded: paid };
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
      .select({ day: sql<string>`${checkIns.day}::text`, reward: checkIns.rewardAmount })
      .from(checkIns)
      .where(
        and(
          eq(checkIns.customerId, customerId),
          sql`${checkIns.day} >= ${start}::date`,
          sql`${checkIns.day} < (${start}::date + interval '1 month')`,
        ),
      )
      .orderBy(checkIns.day);
    return {
      month,
      days: rows.map((row) => row.day),
      rewardDays: rows.filter((row) => row.reward !== null).map((row) => row.day),
    };
  }
}
