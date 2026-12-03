'use server';

import { revalidatePath } from 'next/cache';

import { apiMutate } from '@/lib/api';
import type { ActionResult } from '@/lib/action-result';
import type { components } from '@/lib/api-schema';
import { runAction } from '@/lib/run-action';

export type CheckInSettings = components['schemas']['CheckInSettingsDto'];

export async function saveCheckInSettings(
  settings: CheckInSettings,
): Promise<ActionResult<CheckInSettings>> {
  const result = await runAction(
    () => apiMutate<CheckInSettings>('/team/check-in-settings', 'PUT', settings),
    'Daily check-in saved.',
  );
  if (result.ok) revalidatePath('/spin-winners');
  return result;
}
