'use server';

import { customerMutate } from '@/lib/customer-api';
import type { components } from '@/lib/api-schema';

export type CheckInStatus = components['schemas']['CheckInStatusDto'];

/** Checks the player in for today. Null when it didn't go through. */
export async function checkInToday(): Promise<CheckInStatus | null> {
  try {
    return await customerMutate<CheckInStatus>('/me/check-in', 'POST');
  } catch {
    return null;
  }
}
