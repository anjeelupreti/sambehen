/* eslint-disable @next/next/no-img-element -- small static artwork */
import { formatMoney } from '@/lib/money';
import { AnimatedMoney } from './animated-money';

/**
 * The player's balance, the one large figure on the page, in lobby gold.
 * Only what they have now: totals of money in and out would add up to
 * what they've spent, which is not something the home screen should show.
 */
export function BalanceCard({
  balance,
  bonusBalance,
  coin,
}: {
  balance: string;
  bonusBalance: string;
  /** Coin art, once it's in public/brand/game. */
  coin?: string | null;
}) {
  const bonus = Number(bonusBalance) > 0;
  return (
    <section
      aria-labelledby="balance-title"
      className="relative overflow-hidden rounded-3xl border-2 border-[#ffd23f]/70 bg-[linear-gradient(180deg,#7a3cf0_0%,#4b1cb0_55%,#3a138f_100%)] px-6 pt-5 pb-6 shadow-[inset_0_2px_0_rgb(255_255_255/0.25),inset_0_-4px_0_rgb(0_0_0/0.25),0_10px_24px_-8px_rgb(10_0_40/0.7)]"
    >
      {coin && (
        <img
          src={coin}
          alt=""
          className="pointer-events-none absolute -top-3 -right-3 size-28 rotate-12 opacity-95"
        />
      )}
      <h2
        id="balance-title"
        className="text-[11px] font-extrabold tracking-[0.2em] text-[#e7dbff] uppercase"
      >
        Balance
      </h2>
      <p className="font-display text-3d mt-1 text-[3.25rem] leading-none sm:text-6xl">
        <AnimatedMoney value={balance} />
      </p>
      {bonus && (
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-sm font-semibold">
          <span aria-hidden className="text-gold">
            ★
          </span>
          Bonus <span className="text-gold font-bold">{formatMoney(bonusBalance)}</span>
        </p>
      )}
    </section>
  );
}
