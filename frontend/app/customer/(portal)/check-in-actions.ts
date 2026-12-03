'use server';

import { customerGet, customerMutate } from '@/lib/customer-api';
import type { components } from '@/lib/api-schema';

export type CheckInStatus = components['schemas']['CheckInStatusDto'];
export type CheckInCalendar = components['schemas']['CheckInCalendarDto'];

/** Checks the player in for today. Null when it didn't go through. */
export async function checkInToday(): Promise<CheckInStatus | null> {
  try {
    return await customerMutate<CheckInStatus>('/me/check-in', 'POST');
  } catch {
    return null;
  }
}

/** The days checked in during one month (YYYY-MM). */
export async function loadCheckInMonth(month: string): Promise<CheckInCalendar | null> {
  try {
    return await customerGet<CheckInCalendar>('/me/check-in/calendar', { month });
  } catch {
    return null;
  }
}
