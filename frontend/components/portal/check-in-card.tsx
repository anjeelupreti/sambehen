'use client';

/* eslint-disable @next/next/no-img-element -- small static artwork */

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CheckIcon, GiftIcon } from 'lucide-react';
import { toast } from 'sonner';

import { checkInToday, type CheckInStatus } from '@/app/customer/(portal)/check-in-actions';
import { Button } from '@/components/ui/button';
import { InfoTip } from '@/components/ui/info-tip';
import { cn } from '@/lib/utils';
import { winAmount } from './night/format';

const DAYS = [1, 2, 3, 4, 5, 6, 7];

/**
 * The daily check-in: seven tiles, one tap a day. Day 7 carries the bonus
 * the master set, if any; missing a day starts the row over.
 */
export function CheckInCard({
  initial,
  flame,
}: {
  initial: CheckInStatus;
  /** The 3D flame, once its art is in public/brand/streak; a check mark until then. */
  flame: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [stamped, setStamped] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  if (!status.enabled) return null;

  const reward = status.rewardAmount ? winAmount(status.rewardAmount) : null;
  const next = status.checkedInToday ? null : status.streakDay + 1;

  const checkIn = () =>
    startTransition(async () => {
      const result = await checkInToday();
      if (!result) {
        toast.error('That didn’t go through. Try again.');
        return;
      }
      setStamped(result.streakDay);
      setStatus(result);
      if (result.rewarded) {
        toast.success(`${winAmount(result.rewarded)} bonus added`);
        router.refresh();
      }
    });

  return (
    <section aria-labelledby="check-in-title" className="bg-card rounded-2xl border p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h2 id="check-in-title" className="text-base font-semibold">
            Daily check-in
          </h2>
          <InfoTip>
            Check in once a day. Seven days in a row
            {reward ? ` earns a ${reward} bonus` : ' completes the week'}; missing a day starts it
            over.
          </InfoTip>
        </div>
        {status.streakLength >= 2 && (
          <span className="font-slab text-gold flex items-center gap-1 text-sm">
            {flame && <img src={flame} alt="" className="-my-1 size-6" />}
            {status.streakLength}-day streak
          </span>
        )}
      </div>

      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="This week’s check-ins">
        {DAYS.map((day) => {
          const done = day <= status.streakDay;
          const isNext = day === next;
          const last = day === 7;
          return (
            <li
              key={day}
              aria-label={`Day ${day}${done ? ', checked in' : ''}${last && reward ? `, ${reward} bonus` : ''}`}
              className={cn(
                'flex aspect-[4/5] flex-col items-center justify-center gap-0.5 rounded-lg border text-[11px] font-semibold',
                done && flame && 'border-gold/60 bg-gold-surface text-gold',
                done && !flame && 'border-gold bg-gold text-gold-foreground',
                !done && isNext && 'border-gold/70 border-dashed text-foreground',
                !done && !isNext && 'bg-muted text-muted-foreground border-transparent',
              )}
            >
              {done && flame ? (
                <img
                  src={flame}
                  alt=""
                  className={cn('size-7', stamped === day && 'animate-in zoom-in-50 duration-300')}
                />
              ) : done ? (
                <CheckIcon
                  className={cn('size-4', stamped === day && 'animate-in zoom-in-50 duration-300')}
                  strokeWidth={3}
                />
              ) : last ? (
                <GiftIcon className={cn('size-4', !isNext && 'opacity-70')} />
              ) : (
                <span className="font-slab text-sm">{day}</span>
              )}
              <span className="leading-none">{last && reward ? reward : `Day ${day}`}</span>
            </li>
          );
        })}
      </ol>

      {status.checkedInToday ? (
        <p className="text-muted-foreground mt-4 flex items-center justify-center gap-1.5 text-sm">
          <CheckIcon className="text-gold size-4" />
          Checked in today
        </p>
      ) : (
        <Button className="mt-4 w-full" disabled={pending} onClick={checkIn}>
          {pending ? 'Checking in…' : `Check in for day ${next}`}
        </Button>
      )}
    </section>
  );
}
