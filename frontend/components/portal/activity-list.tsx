/* eslint-disable @next/next/no-img-element -- small static artwork */
import { formatDate, formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

export interface MyTransaction {
  id: string;
  type: 'debit' | 'credit';
  amount: string;
  gameName: string | null;
  occurredAt: string;
  isCorrection: boolean;
}

/** What each entry was, in the player's words: a reload, a cash-out, or a fix. */
function kind(item: MyTransaction) {
  if (item.isCorrection) return 'Adjusted';
  return item.type === 'credit' ? 'Cashed out' : 'Reload';
}

/**
 * A list of the player's entries, newest first. No plus or minus signs:
 * a cash-out is good news, not a loss, and a reload is just a reload.
 * Cash-outs stand out in gold.
 */
export function ActivityList({
  title,
  items,
  emptyText,
  emptyArt,
}: {
  title: string;
  items: MyTransaction[];
  emptyText: string;
  emptyArt?: string | null;
}) {
  return (
    <section aria-label={title} className="game-panel rounded-2xl">
      <h2 className="px-5 pt-5 text-base font-semibold">{title}</h2>

      {items.length === 0 ? (
        <div className="flex flex-col items-center px-5 py-8 text-center">
          {emptyArt && <img src={emptyArt} alt="" className="mb-3 size-24" />}
          <p className="text-muted-foreground text-sm">{emptyText}</p>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-white/10">
          {items.map((item) => {
            const cashOut = item.type === 'credit' && !item.isCorrection;
            return (
              <li key={item.id} className="flex items-center justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.gameName ?? kind(item)}</p>
                  <p className="text-muted-foreground text-xs">
                    {kind(item)},{' '}
                    <time dateTime={item.occurredAt}>{formatDate(item.occurredAt)}</time>
                  </p>
                </div>
                <span
                  className={cn(
                    'tabular shrink-0 text-sm font-semibold',
                    cashOut && 'font-display text-gold text-base',
                  )}
                >
                  {formatMoney(item.amount)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
