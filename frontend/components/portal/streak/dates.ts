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
 * The day each reward still ahead would land on, if the player checks in
 * every day from now. Today counts as the next day of the streak until
 * they've checked in.
 */
export function upcomingRewards(
  status: CheckInStatus,
): Map<string, { days: number; amount: string }> {
  const daysDone = status.checkedInToday ? status.streakLength - 1 : status.streakLength;
  const start = addDays(status.today, -daysDone);
  const ahead = new Map<string, { days: number; amount: string }>();
  for (const milestone of status.milestones) {
    if (milestone.reached || Number(milestone.amount) <= 0) continue;
    const day = addDays(start, milestone.days - 1);
    if (day >= status.today) ahead.set(day, { days: milestone.days, amount: milestone.amount });
  }
  return ahead;
}

/** The next reward and how many more check-ins it takes. */
export function nextReward(status: CheckInStatus): { days: number; amount: string } | null {
  const next = status.milestones.find((m) => !m.reached && Number(m.amount) > 0);
  if (!next) return null;
  return { days: next.days - status.streakLength, amount: next.amount };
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
