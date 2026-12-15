'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Burst } from '../night/burst';
import { CheckInWheel } from './check-in-wheel';
import { nextGoal } from './dates';
import { Flame } from './flame';
import { useStreak } from './streak-provider';

const SEEN_KEY = 'howdi:check-in-prompt';

const spinTime = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 3200);

/**
 * Spin to check in. Opens once a day when the app does (and from the
 * calendar), before the player has checked in. The wheel has no prizes:
 * spinning is the ceremony, and wherever it stops, they're checked in.
 */
export function CheckInPrompt() {
  const streak = useStreak();
  const [done, setDone] = useState<{ length: number; goalReached: boolean } | null>(null);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const today = streak?.status.today;
  const due = Boolean(streak?.status.enabled && !streak.status.checkedInToday);
  const calendarOpen = Boolean(streak?.calendarOpen);
  const setPromptOpen = streak?.setPromptOpen;

  useEffect(() => {
    if (!due || !today || !setPromptOpen) return;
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
      setPromptOpen(true);
    }, 600);
    return () => clearTimeout(timer);
  }, [due, today, calendarOpen, setPromptOpen]);

  if (!streak) return null;
  const { status, flame, wheelFace, checkIn, promptOpen, setCalendarOpen } = streak;
  const next = nextGoal(status);

  const close = () => {
    if (spinning) return;
    streak.setPromptOpen(false);
    setTimeout(() => setDone(null), 200);
  };

  const spin = async () => {
    setSpinning(true);
    setRotation((current) => current + 360 * 5 + Math.floor(Math.random() * 360));
    const [result] = await Promise.all([
      checkIn(),
      new Promise((resolve) => setTimeout(resolve, spinTime())),
    ]);
    setSpinning(false);
    if (result) setDone({ length: result.streakLength, goalReached: result.goalReached });
  };

  return (
    <Dialog
      open={promptOpen}
      onOpenChange={(open) => (open ? streak.setPromptOpen(true) : close())}
    >
      <DialogContent
        className="max-w-xs gap-0 overflow-visible text-center sm:max-w-sm"
        showCloseButton={false}
      >
        {done ? (
          <>
            <div className="relative mx-auto">
              <Flame art={flame} className="animate-in zoom-in-50 mx-auto size-24 duration-500" />
              <Burst seed={done.length} />
            </div>
            <DialogTitle className="font-display text-3d mt-3 text-3xl">
              {done.length}-day streak!
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm">
              {done.goalReached ? 'Streak goal reached. Keep it going.' : 'See you tomorrow.'}
            </DialogDescription>
            <div className="mt-6 grid gap-3">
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
            <DialogTitle className="font-display text-3d-white text-2xl">
              {status.streakLength > 0
                ? `Keep your ${status.streakLength}-day streak`
                : 'Spin to check in'}
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm">
              {next
                ? next.checkIns <= 1
                  ? `Today’s spin hits your ${next.goal}-day goal.`
                  : `${next.checkIns} check-ins to your ${next.goal}-day goal.`
                : 'One spin a day builds your streak.'}
            </DialogDescription>
            <CheckInWheel rotation={rotation} face={wheelFace} className="mt-5 mb-3" />
            <div className="mt-6 grid gap-3">
              <Button size="lg" disabled={spinning} onClick={() => void spin()}>
                {spinning ? 'Spinning…' : 'Spin'}
              </Button>
              <Button variant="ghost" disabled={spinning} onClick={close}>
                Later
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
