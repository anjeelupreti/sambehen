import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { desc, eq, sql } from 'drizzle-orm';
import { AuthRealm, BonusDirection } from '@common/constants/app.constants';
import { ErrorCode } from '@common/constants/error-codes';
import { BusinessException } from '@common/exceptions/business.exception';
import { ICurrentStaff } from '@common/interfaces/auth.interface';
import { Money } from '@common/utils/money.util';
import { DRIZZLE_PROVIDER, DrizzleDB } from '@database/database.provider';
import { appSettings, checkIns } from '@database/schema/check-ins.schema';
import { customers } from '@database/schema/customers.schema';
import { bonusLedger } from '@database/schema/referrals.schema';
import { PlayerNotificationKind } from '@modules/notifications/notification-kinds';
import { NotificationsService } from '@modules/notifications/notifications.service';
import { AuditService } from '@shared/audit/audit.service';
import { CheckInSettingsDto, CheckInStatusDto } from './dto/check-in.dto';

const SETTINGS_KEY = 'check_in';
const DEFAULTS: CheckInSettingsDto = { enabled: true, rewardAmount: '0.00' };
const CYCLE = 7;

/**
 * The daily check-in: one tap a day, a 7-day cycle, and an optional bonus
 * on day 7 that the master sets. Missing a day starts the cycle over.
 *
 * "Today" is the business's day (BUSINESS_TIMEZONE), so the streak flips
 * at the players' midnight. One row per player per day, unique, so a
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
    return { ...DEFAULTS, ...((row?.value as Partial<CheckInSettingsDto>) ?? {}) };
  }

  async saveSettings(actor: ICurrentStaff, dto: CheckInSettingsDto): Promise<CheckInSettingsDto> {
    const before = await this.settings();
    const value = { enabled: dto.enabled, rewardAmount: Money.normalise(dto.rewardAmount) };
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

  /** Where the player is today, with yesterday's streak still alive if they haven't checked in yet. */
  async status(customerId: string): Promise<CheckInStatusDto> {
    const settings = await this.settings();
    const reward = Money.isPositive(settings.rewardAmount) ? settings.rewardAmount : null;
    const [last] = await this.db
      .select({
        streakDay: checkIns.streakDay,
        streakLength: checkIns.streakLength,
        age: sql<number>`(${this.today()} - ${checkIns.day})::int`,
      })
      .from(checkIns)
      .where(eq(checkIns.customerId, customerId))
      .orderBy(desc(checkIns.day))
      .limit(1);

    const base = { enabled: settings.enabled, rewardAmount: reward, rewarded: null };
    if (!last || last.age > 1) {
      return { ...base, checkedInToday: false, streakDay: 0, streakLength: 0 };
    }
    if (last.age === 0) {
      return {
        ...base,
        checkedInToday: true,
        streakDay: last.streakDay,
        streakLength: last.streakLength,
      };
    }
    // Checked in yesterday: the run is alive. A finished cycle shows as a fresh one.
    return {
      ...base,
      checkedInToday: false,
      streakDay: last.streakDay === CYCLE ? 0 : last.streakDay,
      streakLength: last.streakLength,
    };
  }

  async checkIn(customerId: string): Promise<CheckInStatusDto> {
    const settings = await this.settings();
    if (!settings.enabled) {
      throw new BusinessException(ErrorCode.NOT_FOUND, 'Daily check-in is switched off');
    }
    const before = await this.status(customerId);
    if (before.checkedInToday) return before;

    const streakDay = before.streakDay + 1;
    const streakLength = before.streakLength + 1;
    const reward =
      streakDay === CYCLE && Money.isPositive(settings.rewardAmount) ? settings.rewardAmount : null;

    const paid = await this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(checkIns)
        .values({
          customerId,
          day: this.today() as unknown as string,
          streakDay,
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
        note: `Day ${CYCLE} of the daily check-in`,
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
        title: `Day ${CYCLE} done`,
        body: `${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(paid))} bonus added for your ${CYCLE}-day streak.`,
        link: '/customer',
      });
    }

    return { ...(await this.status(customerId)), rewarded: paid };
  }
}
