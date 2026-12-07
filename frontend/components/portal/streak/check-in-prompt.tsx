'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { winAmount } from '../night/format';
import { nextReward } from './dates';
import { Flame } from './flame';
import { useStreak } from './streak-provider';

const SEEN_KEY = 'howdi:check-in-prompt';

/**
 * Asks once a day, when the app opens, before the player has checked in.
 * "Later" waits until tomorrow; the flame in the header still works.
 */
export function CheckInPrompt() {
  const streak = useStreak();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<{ length: number; rewarded: string | null } | null>(null);

  const today = streak?.status.today;
  const due = Boolean(streak?.status.enabled && !streak.status.checkedInToday);
  const calendarOpen = Boolean(streak?.calendarOpen);

  useEffect(() => {
    if (!due || !today) return;
    // Arriving on the calendar (from the evening reminder) counts as asked.
    if (calendarOpen) {
      try {
        localStorage.setItem(SEEN_KEY, today);
      } catch {
        // Without storage it simply asks on each visit.
      }
      return;
    }
    try {
      if (localStorage.getItem(SEEN_KEY) === today) return;
    } catch {
      // Without storage it simply asks on each visit.
    }
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(SEEN_KEY, today);
      } catch {
        // As above.
      }
      setOpen(true);
    }, 600);
    return () => clearTimeout(timer);
  }, [due, today, calendarOpen]);

  if (!streak) return null;
  const { status, flame, pending, checkIn, setCalendarOpen } = streak;
  const reward = nextReward(status);

  const close = () => {
    setOpen(false);
    setTimeout(() => setDone(null), 200);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogContent className="max-w-xs gap-0 text-center sm:max-w-sm" showCloseButton={false}>
        <Flame
          art={flame}
          lit={Boolean(done)}
          className={
            done ? 'animate-in zoom-in-50 mx-auto size-20 duration-500' : 'mx-auto size-20'
          }
        />

        {done ? (
          <>
            <DialogTitle className="font-slab mt-3 text-xl">{done.length}-day streak!</DialogTitle>
            <DialogDescription className="mt-2 text-sm">
              {done.rewarded
                ? `${winAmount(done.rewarded)} bonus added to your account.`
                : 'See you tomorrow.'}
            </DialogDescription>
            <div className="mt-6 grid gap-2">
              <Button onClick={close}>Nice</Button>
              <Button
                variant="ghost"
                onClick={() => {
                  close();
                  setCalendarOpen(true);
                }}
              >
                See my streak
              </Button>
            </div>
          </>
        ) : (
          <>
            <DialogTitle className="font-slab mt-3 text-xl">
              {status.streakLength > 0
                ? `Keep your ${status.streakLength}-day streak`
                : 'Start a streak'}
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm">
              {reward
                ? reward.days <= 1
                  ? `This check-in earns a ${winAmount(reward.amount)} bonus.`
                  : `${reward.days} check-ins to a ${winAmount(reward.amount)} bonus.`
                : 'Check in once a day to build it up.'}
            </DialogDescription>
            <div className="mt-6 grid gap-2">
              <Button
                disabled={pending}
                onClick={async () => {
                  const result = await checkIn();
                  if (result) setDone({ length: result.streakLength, rewarded: result.rewarded });
                }}
              >
                {pending ? 'Checking in…' : 'Check in'}
              </Button>
              <Button variant="ghost" onClick={close}>
                Later
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
