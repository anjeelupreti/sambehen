import type { CheckInStatus } from '@/app/customer/(portal)/check-in-actions';

/*
 * Calendar days as plain YYYY-MM-DD strings, done in UTC so a player's own
 * clock can't shift a day. "Today" always comes from the server, in the
 * business's timezone.
 */

const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`);
const fromTime = (time: number) => new Date(time).toISOString().slice(0, 10);

export function addDays(day: string, count: number): string {
  return fromTime(toTime(day) + count * 86_400_000);
}

export function monthOf(day: string): string {
  return day.slice(0, 7);
}

export function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, m - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

/** The month's days laid out Sunday-first, with blanks before the 1st. */
export function monthGrid(month: string): (string | null)[] {
  const first = `${month}-01`;
  const lead = new Date(toTime(first)).getUTCDay();
  const days: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = first; monthOf(day) === month; day = addDays(day, 1)) days.push(day);
  return days;
}

export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(toTime(`${month}-01`)));
}

/**
 * The streak goals still to come: set goals not yet reached, then the
 * repeating goal past the last one (the next few).
 */
function goalsAhead(status: CheckInStatus): number[] {
  const ahead = status.milestones.map((m) => m.days).filter((days) => days > status.streakLength);
  const repeat = status.repeat;
  if (repeat) {
    const base = status.milestones.reduce((most, m) => Math.max(most, m.days), 0);
    for (
      let days = base + repeat.every, found = 0;
      found < 3 && days <= base + 365;
      days += repeat.every
    ) {
      if (days > status.streakLength) {
        ahead.push(days);
        found += 1;
      }
    }
  }
  return ahead.sort((a, b) => a - b);
}

/**
 * The day each goal still ahead would land on, if the player checks in
 * every day from now, keyed by day with the goal's length. Today counts as
 * the next day of the streak until they've checked in.
 */
export function upcomingGoals(status: CheckInStatus): Map<string, number> {
  const daysDone = status.checkedInToday ? status.streakLength - 1 : status.streakLength;
  const start = addDays(status.today, -daysDone);
  const ahead = new Map<string, number>();
  for (const goal of goalsAhead(status)) {
    const day = addDays(start, goal - 1);
    if (day >= status.today) ahead.set(day, goal);
  }
  return ahead;
}

/** The next goal and how many more check-ins it takes. */
export function nextGoal(status: CheckInStatus): { goal: number; checkIns: number } | null {
  const goal = goalsAhead(status)[0];
  return goal ? { goal, checkIns: goal - status.streakLength } : null;
}

/** "Fri, Dec 4". */
export function shortDate(day: string): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(toTime(day)));
}
