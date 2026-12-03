import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { customers } from './customers.schema';
import { staffUsers } from './staff-users.schema';

/**
 * One row per player per day they checked in. The unique day makes a
 * double tap (or two tabs) count once, and the day-7 reward with it.
 *
 * `streakDay` is the place in the 7-day cycle (1-7); `streakLength` is the
 * whole run of consecutive days, which keeps counting past a cycle.
 */
export const checkIns = pgTable(
  'check_ins',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    day: date('day').notNull(),
    streakDay: integer('streak_day').notNull(),
    streakLength: integer('streak_length').notNull(),
    rewardAmount: numeric('reward_amount', { precision: 18, scale: 2 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('uq_check_ins_customer_day').on(table.customerId, table.day),
    index('idx_check_ins_day').on(table.day),
    check('chk_check_ins_streak_day', sql`${table.streakDay} BETWEEN 1 AND 7`),
  ],
);

/** Settings the master changes at runtime, by key. */
export const appSettings = pgTable('app_settings', {
  key: varchar('key', { length: 64 }).primaryKey(),
  value: jsonb('value').notNull(),
  updatedByStaffId: uuid('updated_by_staff_id').references(() => staffUsers.id, {
    onDelete: 'set null',
  }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
