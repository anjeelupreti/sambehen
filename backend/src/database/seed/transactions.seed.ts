import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { subDays } from 'date-fns';
import { TransactionType } from '@common/constants/app.constants';
import { DrizzleDB } from '../database.provider';
import { games, transactions, Customer } from '../schema';

/**
 * The operator's games, in the order players see them, with the link each
 * one opens. A game with no link yet shows in the app without a play
 * button until the master adds one. `adminUrl` is the operator's own back
 * office and only ever reaches masters.
 */
const SWEEPS = 'sweepstakes';
/** On the players' Home tab in a fresh database; after that it is the master's choice. */
const FEATURED = new Set([
  'MILKYWAY',
  'JUWA',
  'FIREKIRIN',
  'GAMEVAULT',
  'BLUEDRAGON',
  'VEGASSWEEPS',
]);

/** Bundled screenshots per game, in public/brand/games/shots. */
const SHOT_COUNTS: Record<string, number> = {
  MILKYWAY: 2,
  ORIONSTAR: 2,
  JUWA: 3,
  FIREKIRIN: 3,
  VBLINK: 3,
  GAMEVAULT: 3,
  BLUEDRAGON: 3,
  VEGASSWEEPS: 3,
  MRALLINONE: 2,
  VEGASROLL: 2,
};

const GAMES = [
  { code: 'MILKYWAY', name: 'Milkyway', playUrl: 'https://share.google/pQkfldK4tLF9mLnIv' },
  { code: 'ORIONSTAR', name: 'Orionstar', playUrl: null },
  { code: 'JUWA', name: 'Juwa', playUrl: 'https://share.google/wQaufkeiOTLUPoc1v' },
  {
    code: 'FIREKIRIN',
    name: 'Fire Kirin',
    playUrl: 'https://firekirin.com/download-fire-kirin-app.html',
    adminUrl: 'https://checkmycasino.com/?i=1',
  },
  { code: 'VBLINK', name: 'Vblink', playUrl: null },
  { code: 'GAMEVAULT', name: 'Game Vault', playUrl: 'https://share.google/YlXJjZ0ihzPk87mJT' },
  { code: 'RIVERSWEEPS', name: 'River Sweeps', playUrl: null },
  { code: 'BLUEDRAGON', name: 'Blue Dragon', playUrl: 'https://share.google/1NoiQdKByVw1aER1x' },
  { code: 'VEGASSWEEPS', name: 'Vegas Sweeps', playUrl: 'https://share.google/ktdkA9msqIbe0FZDw' },
  { code: 'MRALLINONE', name: 'Mr All In One', playUrl: 'https://www.mrallinone777.com/' },
  { code: 'CASHFRENZY', name: 'Cash Frenzy', playUrl: 'http://www.cashfrenzy777.com/' },
  { code: 'VEGASROLL', name: 'Vegas Roll', playUrl: 'https://www.vegas-roll.com/' },
].map((game, index) => ({
  adminUrl: null as string | null,
  isFeatured: FEATURED.has(game.code),
  screenshots: Array.from(
    { length: SHOT_COUNTS[game.code] ?? 0 },
    (_, i) => `/brand/games/shots/${game.code.toLowerCase()}-${i + 1}.webp`,
  ),
  ...game,
  category: SWEEPS,
  description: null as string | null,
  isActive: true,
  sortOrder: (index + 1) * 10,
  /** Bundled with the web app, in public/brand/games. */
  imageUrl: `/brand/games/${game.code.toLowerCase()}.webp`,
}));

/**
 * Codes the demo games were first seeded under. A database seeded before
 * the rename has these; they are re-coded in place so each game keeps its
 * id, and with it every transaction already recorded against it.
 */
const RENAMED_CODES: [from: string, to: string][] = [
  ['SLOT-001', 'GAME-001'],
  ['SLOT-002', 'GAME-002'],
  ['TABL-001', 'GAME-003'],
  ['LIVE-001', 'GAME-004'],
  // The four placeholder games became real ones, keeping their history.
  ['GAME-001', 'MILKYWAY'],
  ['GAME-002', 'FIREKIRIN'],
  ['GAME-003', 'GAMEVAULT'],
  ['GAME-004', 'JUWA'],
];

/**
 * A tiny deterministic PRNG (mulberry32), seeded per customer.
 *
 * `Math.random()` would make every reseed generate a different transaction
 * history for the same customer, which defeats the point of a seed being
 * reproducible — screenshots, bug reports and "as store11, look at
 * customer3's history" instructions would all go stale on the next
 * `db:seed`.
 */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seedFromString = (value: string): number => {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return hash;
};

/**
 * Seeds the game catalogue and a transaction history per customer.
 *
 * Idempotent by clearing and rebuilding each seeded customer's
 * transactions rather than checking row-by-row: a transaction history is
 * one cohesive story (opening balance, a spread of activity, a current
 * balance that agrees with it), and there is no sensible way to
 * "top up" an existing partial one without either duplicating entries or
 * hand-merging two random walks. Clear-and-rebuild is what `engagement.
 * seed.ts` already does for the same reason.
 */
export async function seedGamesAndTransactions(
  db: DrizzleDB,
  seededCustomers: Customer[],
): Promise<void> {
  for (const [from, to] of RENAMED_CODES) {
    await db.execute(
      sql`UPDATE games SET code = ${to} WHERE code = ${from} AND NOT EXISTS (SELECT 1 FROM games WHERE code = ${to})`,
    );
  }
  // Update-or-insert by code, so a re-seed also refreshes names and
  // categories. Not ON CONFLICT: the code's unique index is partial (it
  // ignores soft-deleted games), and ON CONFLICT cannot target it.
  for (const game of GAMES) {
    const updated = await db
      .update(games)
      .set({
        name: game.name,
        category: game.category,
        description: game.description,
        playUrl: game.playUrl,
        adminUrl: game.adminUrl,
        sortOrder: game.sortOrder,
        // A cover the master uploaded wins over the bundled one.
        imageUrl: sql`COALESCE(${games.imageUrl}, ${game.imageUrl})`,
      })
      .where(and(eq(games.code, game.code), isNull(games.deletedAt)))
      .returning({ id: games.id });
    if (updated.length === 0) await db.insert(games).values(game);
    // Screenshots the master already set are left alone.
    else if (game.screenshots.length > 0) {
      await db
        .update(games)
        .set({ screenshots: game.screenshots })
        .where(and(eq(games.id, updated[0].id), sql`cardinality(${games.screenshots}) = 0`));
    }
  }
  const allGames = await db.select().from(games);

  const customerIds = seededCustomers.map((c) => c.id);
  if (customerIds.length > 0) {
    await db.delete(transactions).where(inArray(transactions.customerId, customerIds));
  }

  for (const customer of seededCustomers) {
    const random = mulberry32(seedFromString(customer.id));

    // 10-25 transactions per customer, spread over the last 90 days, so
    // trend charts have enough history to show a real shape rather than a
    // flat line.
    const txCount = Math.floor(random() * 16) + 10;
    const rows: (typeof transactions.$inferInsert)[] = [];

    // Never null in practice: only store- and manager-owned customers ever
    // reach this seeder (pending self-registrations are excluded before
    // this is called), and both shapes carry at least one of these.
    const enteredBy = (customer.storeId ?? customer.managerId ?? customer.ownerStaffId) as string;

    const draws = Array.from({ length: txCount }, () => ({
      daysAgo: Math.floor(random() * 90),
      wantsCredit: random() <= 0.4,
      amount: Math.floor(random() * 990) + 10,
      game: allGames[Math.floor(random() * allGames.length)],
    })).sort((a, b) => b.daysAgo - a.daysAgo);

    // Walked oldest first so the running balance never dips below zero:
    // money out is only ever drawn from money already in, the way a real
    // account behaves. A credit the balance can't cover becomes a smaller
    // one, or money in when there's almost nothing to take out.
    let running = 0;
    for (const draw of draws) {
      let type = draw.wantsCredit ? TransactionType.CREDIT : TransactionType.DEBIT;
      let amount = draw.amount;
      if (type === TransactionType.CREDIT) {
        const cap = Math.floor(running * 0.8);
        if (cap < 10) type = TransactionType.DEBIT;
        else amount = Math.min(amount, cap);
      }
      running += type === TransactionType.DEBIT ? amount : -amount;

      rows.push({
        customerId: customer.id,
        type,
        amount: amount.toFixed(2),
        parentTransactionId: null,
        gameId: draw.game.id,
        occurredAt: subDays(new Date(), draw.daysAgo),
        note: 'Seeded transaction',
        enteredByStaffId: enteredBy,
      });
    }

    if (rows.length === 0) continue;

    await db.insert(transactions).values(rows);

    // The customer's stored balance is a running total maintained by
    // `TransactionsService.create`, not derived on read — recompute it
    // here the same way, since the seed bypasses that service.
    await db.execute(sql`
      UPDATE customers
      SET balance = (
        SELECT COALESCE(SUM(CASE WHEN type = 'debit' THEN amount ELSE -amount END), 0)
        FROM transactions
        WHERE customer_id = customers.id AND parent_transaction_id IS NULL
      )
      WHERE id = ${customer.id}
    `);
  }
}
