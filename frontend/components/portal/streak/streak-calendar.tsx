'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, GiftIcon } from 'lucide-react';

import { loadCheckInMonth } from '@/app/customer/(portal)/check-in-actions';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { winAmount } from '../night/format';
import {
  monthGrid,
  monthLabel,
  monthOf,
  nextReward,
  shiftMonth,
  shortDate,
  upcomingRewards,
} from './dates';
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

  const ahead = useMemo(
    () =>
      streak ? upcomingRewards(streak.status) : new Map<string, { days: number; amount: string }>(),
    [streak],
  );

  if (!streak) return null;
  const { status, flame, pending, checkIn, setCalendarOpen } = streak;
  const days = new Set(checked.get(month) ?? []);
  if (status.checkedInToday && monthOf(today) === month) days.add(today);
  const reward = nextReward(status);
  // When each reward still ahead would land, for the list under the calendar.
  const lastMilestone = status.milestones.reduce((most, m) => Math.max(most, m.days), 0);
  const repeat = status.repeat && Number(status.repeat.amount) > 0 ? status.repeat : null;
  const nextRepeat = [...ahead.entries()].find(([, prize]) => prize.days > lastMilestone);
  const landsOn = new Map<number, string>(
    [...ahead.entries()].map(([day, prize]) => [prize.days, shortDate(day)]),
  );
  const earliest = shiftMonth(monthOf(today), -11);

  return (
    <Dialog open={open} onOpenChange={setCalendarOpen}>
      <DialogContent className="max-h-[92svh] max-w-sm gap-0 overflow-y-auto">
        <div className="flex items-center gap-3">
          <Flame art={flame} lit={status.checkedInToday} className="size-12" />
          <div>
            <DialogTitle className="font-slab text-xl leading-none">
              {status.streakLength}-day streak
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm">
              Best {status.longestStreak} {status.longestStreak === 1 ? 'day' : 'days'}
              {reward && (
                <>
                  {' · '}
                  <span className="text-gold">{winAmount(reward.amount)}</span>{' '}
                  {reward.days <= 1 && !status.checkedInToday
                    ? 'today'
                    : `in ${reward.days} ${reward.days === 1 ? 'day' : 'days'}`}
                </>
              )}
            </DialogDescription>
          </div>
        </div>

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
            const label = `${day}${done ? ', checked in' : ''}${prize ? `, ${winAmount(prize.amount)} reward` : ''}`;
            return (
              <li key={day} aria-label={label} className="flex justify-center">
                <span
                  className={cn(
                    'relative grid size-10 place-items-center rounded-full text-sm tabular-nums',
                    !done && day < today && 'text-muted-foreground/50',
                    isToday && !done && 'ring-gold/60 ring-1 ring-inset',
                  )}
                >
                  {done ? <Flame art={flame} className="size-6" /> : Number(day.slice(8))}
                  {prize && !done && (
                    <GiftIcon
                      aria-hidden
                      className="text-gold/80 absolute top-0.5 right-0.5 size-3"
                    />
                  )}
                </span>
              </li>
            );
          })}
        </ol>

        {(status.milestones.length > 0 || repeat) && (
          <ul className="mt-5 divide-y rounded-xl border">
            {status.milestones.map((milestone) => (
              <li
                key={milestone.days}
                className="flex items-center justify-between px-3 py-2.5 text-sm"
              >
                <span className={milestone.reached ? 'text-muted-foreground' : ''}>
                  {milestone.days}-day streak
                  {landsOn.get(milestone.days) && (
                    <span className="text-muted-foreground"> · {landsOn.get(milestone.days)}</span>
                  )}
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
            {repeat && (
              <li className="flex items-center justify-between px-3 py-2.5 text-sm">
                <span>
                  {status.milestones.length > 0 ? 'Then every' : 'Every'} {repeat.every}{' '}
                  {repeat.every === 1 ? 'day' : 'days'}
                  {nextRepeat && (
                    <span className="text-muted-foreground">
                      {' '}
                      · next {shortDate(nextRepeat[0])}
                    </span>
                  )}
                </span>
                <span className="text-gold font-semibold">{winAmount(repeat.amount)}</span>
              </li>
            )}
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
