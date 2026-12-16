'use client';

import { Flame } from './flame';
import { useStreak } from './streak-provider';

/** The flame and day count in the header; opens the streak calendar. */
export function StreakButton() {
  const streak = useStreak();
  if (!streak?.status.enabled) return null;
  const { status, flame, setCalendarOpen } = streak;

  return (
    <button
      type="button"
      onClick={() => setCalendarOpen(true)}
      aria-label={`${status.streakLength}-day streak${status.checkedInToday ? '' : ', not checked in today'}. Open streak calendar`}
      className="focus-visible:ring-ring/70 flex h-9 shrink-0 items-center gap-1 rounded-full border-2 border-[#ffd23f]/40 bg-black/25 pr-3 pl-1.5 outline-none focus-visible:ring-[3px]"
    >
      <Flame art={flame} lit={status.checkedInToday} className="size-6" />
      <span
        className={
          status.checkedInToday
            ? 'font-display text-gold text-base tabular-nums'
            : 'font-display text-muted-foreground text-base tabular-nums'
        }
      >
        {status.streakLength}
      </span>
    </button>
  );
}
