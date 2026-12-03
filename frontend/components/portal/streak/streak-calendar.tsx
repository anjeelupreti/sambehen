'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, GiftIcon } from 'lucide-react';

import { loadCheckInMonth } from '@/app/customer/(portal)/check-in-actions';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { winAmount } from '../night/format';
import { monthGrid, monthLabel, monthOf, nextReward, shiftMonth, upcomingRewards } from './dates';
import { Flame } from './flame';
import { useStreak } from './streak-provider';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/**
 * The streak at full size: the count, the best run, the month with every
 * day checked in, and the rewards still ahead on the days they'd land.
 */
export function StreakCalendar() {
  const streak = useStreak();
  const today = streak?.status.today ?? '';
  const [month, setMonth] = useState(monthOf(today));
  const [checked, setChecked] = useState<Map<string, Set<string>>>(new Map());

  const open = Boolean(streak?.calendarOpen);
  const checkedInToday = streak?.status.checkedInToday;

  useEffect(() => {
    if (open) setMonth(monthOf(today));
  }, [open, today]);

  // Each month's days, fetched when shown; today's check-in is added locally.
  useEffect(() => {
    if (!open || !month) return;
    let cancelled = false;
    void loadCheckInMonth(month).then((result) => {
      if (cancelled || !result) return;
      setChecked((current) => new Map(current).set(month, new Set(result.days)));
    });
    return () => {
      cancelled = true;
    };
  }, [open, month, checkedInToday]);

  const ahead = useMemo(() => (streak ? upcomingRewards(streak.status) : new Map()), [streak]);

  if (!streak) return null;
  const { status, flame, pending, checkIn, setCalendarOpen } = streak;
  const days = new Set(checked.get(month) ?? []);
  if (status.checkedInToday && monthOf(today) === month) days.add(today);
  const reward = nextReward(status);
  const earliest = shiftMonth(monthOf(today), -11);

  return (
    <Dialog open={open} onOpenChange={setCalendarOpen}>
      <DialogContent className="max-h-[92svh] max-w-sm gap-0 overflow-y-auto">
        <div className="flex items-center gap-3">
          <Flame art={flame} lit={status.checkedInToday} className="size-16" />
          <div>
            <DialogTitle className="font-slab text-3xl leading-none">
              {status.streakLength}-day streak
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-sm">
              Best: {status.longestStreak} {status.longestStreak === 1 ? 'day' : 'days'}
            </DialogDescription>
          </div>
        </div>

        {reward && (
          <p className="bg-gold-surface text-gold mt-4 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold">
            <GiftIcon className="size-4 shrink-0" />
            {reward.days <= 1 && !status.checkedInToday
              ? `Check in today for ${winAmount(reward.amount)}`
              : `${reward.days} more ${reward.days === 1 ? 'day' : 'days'} to ${winAmount(reward.amount)}`}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Previous month"
            disabled={month <= earliest}
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeftIcon className="size-4" />
          </Button>
          <p className="text-sm font-semibold" aria-live="polite">
            {monthLabel(month)}
          </p>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            disabled={month >= shiftMonth(monthOf(today), 2)}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>

        <div className="text-muted-foreground mt-2 grid grid-cols-7 text-center text-[11px] font-semibold">
          {WEEKDAYS.map((day, index) => (
            <span key={index}>{day}</span>
          ))}
        </div>
        <ol className="mt-1 grid grid-cols-7 gap-y-1" aria-label={monthLabel(month)}>
          {monthGrid(month).map((day, index) => {
            if (!day) return <li key={`blank-${index}`} aria-hidden />;
            const done = days.has(day);
            const isToday = day === today;
            const prize = ahead.get(day);
            const label = `${day}${done ? ', checked in' : ''}${prize ? `, ${winAmount(prize)} reward` : ''}`;
            return (
              <li key={day} aria-label={label} className="flex justify-center">
                <span
                  className={cn(
                    'relative grid size-10 place-items-center rounded-full text-sm tabular-nums',
                    done && 'bg-gold-surface text-gold font-bold',
                    !done && day < today && 'text-muted-foreground/60',
                    isToday && !done && 'ring-gold ring-2 ring-inset',
                    prize && !done && 'bg-gold/15 text-gold font-bold',
                  )}
                >
                  {done ? (
                    <Flame art={flame} className="size-6" />
                  ) : prize ? (
                    <GiftIcon className="size-4" />
                  ) : (
                    Number(day.slice(8))
                  )}
                  {prize && !done && (
                    <span className="bg-gold text-gold-foreground absolute -bottom-1 rounded-full px-1 text-[9px] leading-tight font-bold">
                      {winAmount(prize)}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>

        {status.milestones.length > 0 && (
          <ul className="mt-5 divide-y rounded-xl border">
            {status.milestones.map((milestone) => (
              <li
                key={milestone.days}
                className="flex items-center justify-between px-3 py-2.5 text-sm"
              >
                <span className={milestone.reached ? 'text-muted-foreground' : ''}>
                  {milestone.days}-day streak
                </span>
                <span className="flex items-center gap-1.5 font-semibold">
                  {Number(milestone.amount) > 0 ? (
                    <span className={milestone.reached ? 'text-muted-foreground' : 'text-gold'}>
                      {winAmount(milestone.amount)}
                    </span>
                  ) : null}
                  {milestone.reached && (
                    <CheckIcon className="text-gold size-4" aria-label="Reached" />
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        {!status.checkedInToday && (
          <Button className="mt-5 w-full" disabled={pending} onClick={() => void checkIn()}>
            {pending ? 'Checking in…' : 'Check in for today'}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
