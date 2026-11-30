import { Inject, Injectable, Logger } from '@nestjs/common';
import { VIP_TIER_REACHED, VipTierReachedEvent } from '@common/events/domain-events';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter';
import { and, eq, or, sql } from 'drizzle-orm';
import { VipMetric } from '@common/constants/app.constants';
import { DRIZZLE_PROVIDER, DrizzleDB } from '@database/database.provider';
import { vipCriteria, VipCriteria } from '@database/schema/vip-criteria.schema';
import {
  TRANSACTION_CHANGED,
  TRANSACTION_CREATED,
  TransactionChangedEvent,
  TransactionCreatedEvent,
} from '@modules/transactions/transactions.service';

/**
 * Decides who qualifies for which VIP criteria, and keeps
 * `vip_qualifications` in step with the transaction ledger.
 *
 * Recompute is expressed as one INSERT ... SELECT ... ON CONFLICT, so
 * rebuilding an entire criteria is a single statement rather than a loop
 * over customers. That matters because a threshold change invalidates
 * every row for that criteria at once.
 */
@Injectable()
export class VipQualificationService {
  private readonly logger = new Logger(VipQualificationService.name);

  constructor(
    @Inject(DRIZZLE_PROVIDER) private readonly db: DrizzleDB,
    private readonly events: EventEmitter2,
  ) {}

  /**
   * The SQL expression for a criteria's metric, over `t` (the ledger) with
   * `p` (a correction's parent) joined in.
   *
   * A correction is a credit that undoes part of an earlier entry, so it is
   * netted against the side it corrects rather than counted as money out:
   *   money in  = debits, less corrections of debits
   *   money out = credits, less corrections of credits
   * Without that, a mis-keyed deposit that was corrected still made someone
   * a VIP, and correcting a payout counted as a second payout.
   *
   * total_debit is money in (withdrawals never cost standing already
   * earned); net is money in minus money out; transaction_count counts
   * entries, not the corrections made to them.
   */
  private metricExpression(metric: VipMetric): ReturnType<typeof sql> {
    const moneyIn = sql.raw(`(
      COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'debit' AND t.parent_transaction_id IS NULL), 0)
      - COALESCE(SUM(t.amount) FILTER (WHERE p.type = 'debit'), 0)
    )`);
    const moneyOut = sql.raw(`(
      COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'credit' AND t.parent_transaction_id IS NULL), 0)
      - COALESCE(SUM(t.amount) FILTER (WHERE p.type = 'credit'), 0)
    )`);
    switch (metric) {
      case VipMetric.TOTAL_DEBIT:
        return moneyIn;
      case VipMetric.NET:
        return sql`(${moneyIn} - ${moneyOut})`;
      case VipMetric.TRANSACTION_COUNT:
        return sql.raw(`COUNT(*) FILTER (WHERE t.parent_transaction_id IS NULL)`);
      default:
        return sql`0`;
    }
  }

  /**
   * The ledger inside a criteria's window. A correction belongs to the day
   * of the entry it corrects, so fixing last month's entry changes last
   * month's standing, not this month's.
   */
  private ledgerInWindow(criteria: VipCriteria): ReturnType<typeof sql> {
    return sql`
      transactions t
      LEFT JOIN transactions p ON p.id = t.parent_transaction_id
      WHERE t.deleted_at IS NULL
        AND COALESCE(p.occurred_at, t.occurred_at)::date >= ${criteria.periodStart}::date
        AND COALESCE(p.occurred_at, t.occurred_at)::date <= ${criteria.periodEnd}::date
    `;
  }

  /**
   * Rebuilds every qualification for one criteria.
   *
   * Runs as a single statement: aggregate the ledger inside the criteria
   * window, keep the customers at or above the threshold, and upsert.
   * Customers who no longer reach it are deleted afterwards, so lowering
   * a threshold adds VIPs and raising it removes them without leaving
   * stale rows behind.
   */
  async recomputeCriteria(criteria: VipCriteria): Promise<{ qualified: number; removed: number }> {
    const metric = this.metricExpression(criteria.metric);

    // Watermark taken before the upsert. Every row the upsert touches gets
    // computed_at = NOW(), which is strictly later, so the cleanup below
    // can identify stale rows without depending on how long the recompute
    // took.
    const startedAt = new Date();

    const inserted = await this.db.execute(sql`
      INSERT INTO vip_qualifications (criteria_id, customer_id, achieved_amount, threshold_amount, qualified_at, computed_at)
      SELECT ${criteria.id}::uuid, t.customer_id, ${metric}, ${criteria.thresholdAmount}, NOW(), NOW()
      FROM ${this.ledgerInWindow(criteria)}
      GROUP BY t.customer_id
      HAVING (${metric})::numeric >= ${criteria.thresholdAmount}::numeric
      ON CONFLICT (criteria_id, customer_id) DO UPDATE SET
        achieved_amount = EXCLUDED.achieved_amount,
        threshold_amount = EXCLUDED.threshold_amount,
        computed_at = NOW()
      RETURNING customer_id
    `);

    const removed = await this.db.execute(sql`
      DELETE FROM vip_qualifications
      WHERE criteria_id = ${criteria.id}::uuid
        AND computed_at < ${startedAt.toISOString()}::timestamptz
      RETURNING customer_id
    `);

    const result = {
      qualified: inserted.rowCount ?? 0,
      removed: removed.rowCount ?? 0,
    };

    this.logger.log(
      `Recomputed VIP criteria "${criteria.name}": ${result.qualified} qualified, ${result.removed} removed`,
    );
    return result;
  }

  /** The highest tier the customer holds in a window that is open today. */
  private async currentTier(customerId: string): Promise<number> {
    const result = await this.db.execute(sql`
      SELECT COALESCE(MAX(c.tier), 0) AS tier
      FROM vip_qualifications q
      JOIN vip_criteria c ON c.id = q.criteria_id
      WHERE q.customer_id = ${customerId}::uuid
        AND c.deleted_at IS NULL AND c.is_active
        AND CURRENT_DATE BETWEEN c.period_start AND c.period_end
    `);
    const rows = (result as unknown as { rows: { tier: number }[] }).rows;
    return Number(rows[0]?.tier ?? 0);
  }

  /**
   * Re-evaluates one customer against every criteria whose window covers
   * one of the given dates, both ways: they gain the criteria if they now
   * reach it, and lose it if a correction or deletion took them below.
   *
   * Announces a promotion once, for the highest tier, and only when the
   * customer's current tier actually went up: crossing Silver and Gold
   * with one deposit is "You reached Gold", not two notifications, and
   * qualifying for a lower tier in a new window is not news.
   */
  async evaluateCustomer(customerId: string, dates: Date[]): Promise<number> {
    const days = [...new Set(dates.map((date) => date.toISOString().slice(0, 10)))];
    if (days.length === 0) return 0;

    const relevant = await this.db
      .select()
      .from(vipCriteria)
      .where(
        and(
          eq(vipCriteria.isActive, true),
          sql`${vipCriteria.deletedAt} IS NULL`,
          or(
            ...days.map(
              (day) =>
                sql`${day}::date BETWEEN ${vipCriteria.periodStart} AND ${vipCriteria.periodEnd}`,
            ),
          ),
        ),
      );
    if (relevant.length === 0) return 0;

    const tierBefore = await this.currentTier(customerId);

    for (const criteria of relevant) {
      const metric = this.metricExpression(criteria.metric);
      const result = await this.db.execute(sql`
        INSERT INTO vip_qualifications (criteria_id, customer_id, achieved_amount, threshold_amount, qualified_at, computed_at)
        SELECT ${criteria.id}::uuid, ${customerId}::uuid, ${metric}, ${criteria.thresholdAmount}, NOW(), NOW()
        FROM ${this.ledgerInWindow(criteria)}
          AND t.customer_id = ${customerId}::uuid
        HAVING (${metric})::numeric >= ${criteria.thresholdAmount}::numeric
        ON CONFLICT (criteria_id, customer_id) DO UPDATE SET
          achieved_amount = EXCLUDED.achieved_amount,
          threshold_amount = EXCLUDED.threshold_amount,
          computed_at = NOW()
        RETURNING customer_id
      `);
      if ((result.rowCount ?? 0) === 0) {
        await this.db.execute(sql`
          DELETE FROM vip_qualifications
          WHERE criteria_id = ${criteria.id}::uuid AND customer_id = ${customerId}::uuid
        `);
      }
    }

    const tierAfter = await this.currentTier(customerId);
    if (tierAfter > tierBefore) {
      const top = relevant
        .filter((criteria) => criteria.tier === tierAfter)
        .sort((a, b) => b.periodStart.localeCompare(a.periodStart))[0];
      if (top) {
        this.events.emit(VIP_TIER_REACHED, new VipTierReachedEvent(customerId, top.tier, top.name));
      }
    }

    return relevant.length;
  }

  /**
   * Reacts to new transactions and corrections.
   *
   * Deliberately swallows its errors: VIP standing is derived data, and
   * failing to update it must never fail the transaction entry that staff
   * just performed. A nightly recompute repairs whatever this misses.
   */
  @OnEvent(TRANSACTION_CREATED, { async: true })
  async handleTransactionCreated(event: TransactionCreatedEvent): Promise<void> {
    await this.safely(event.customerId, [event.occurredAt]);
  }

  /** An entry was deleted or moved to another day. */
  @OnEvent(TRANSACTION_CHANGED, { async: true })
  async handleTransactionChanged(event: TransactionChangedEvent): Promise<void> {
    await this.safely(event.customerId, event.dates);
  }

  private async safely(customerId: string, dates: Date[]): Promise<void> {
    try {
      await this.evaluateCustomer(customerId, dates);
    } catch (error) {
      this.logger.error(
        `Failed to re-evaluate VIP status for customer ${customerId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /**
   * Progress towards a criteria for one customer, whether or not they
   * qualify. Powers the customer's own status page, where showing "820 of
   * 1000" is the point.
   */
  async progressFor(
    customerId: string,
    criteria: VipCriteria,
  ): Promise<{ achieved: string; threshold: string; percent: number; qualified: boolean }> {
    const metric = this.metricExpression(criteria.metric);

    const result = await this.db.execute(sql`
      SELECT (${metric})::text AS achieved
      FROM ${this.ledgerInWindow(criteria)}
        AND t.customer_id = ${customerId}::uuid
    `);
    const rows = (result as unknown as { rows: { achieved: string }[] }).rows;

    const achieved = rows[0]?.achieved ?? '0';
    const achievedNumber = Number(achieved);
    const thresholdNumber = Number(criteria.thresholdAmount);

    return {
      achieved,
      threshold: criteria.thresholdAmount,
      // Capped at 100: a customer far past the bar does not need a 340%
      // progress bar, and clients would have to clamp it anyway.
      percent:
        thresholdNumber > 0
          ? Math.min(100, Math.round((achievedNumber / thresholdNumber) * 100))
          : 0,
      qualified: achievedNumber >= thresholdNumber,
    };
  }
}
