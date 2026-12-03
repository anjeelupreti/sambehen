'use client';

import { useId, useState } from 'react';

import {
  saveCheckInSettings,
  type CheckInSettings,
} from '@/app/(app)/spin-winners/check-in-actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { InfoTip } from '@/components/ui/info-tip';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAction } from '@/hooks/use-action';

/** The master's switch and day-7 bonus for the players' daily check-in. */
export function CheckInSettingsCard({ initial }: { initial: CheckInSettings }) {
  const switchId = useId();
  const amountId = useId();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [amount, setAmount] = useState(
    Number(initial.rewardAmount) > 0 ? initial.rewardAmount : '',
  );
  const { run, pending, fieldErrors } = useAction(saveCheckInSettings);
  const changed = enabled !== initial.enabled || (amount || '0.00') !== initial.rewardAmount;

  return (
    <Card className="py-0">
      <CardContent className="flex flex-wrap items-end gap-x-6 gap-y-4 p-5">
        <div className="flex min-h-9 items-center gap-3">
          <Switch id={switchId} checked={enabled} onCheckedChange={setEnabled} />
          <div className="flex items-center gap-1">
            <Label htmlFor={switchId} className="text-base font-semibold">
              Daily check-in
            </Label>
            <InfoTip>
              Players tap once a day in their app. Seven days in a row pays the day-7 bonus into
              their bonus balance; missing a day starts the week over.
            </InfoTip>
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor={amountId}>Day-7 bonus</Label>
          <div className="relative w-36">
            <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
              $
            </span>
            <Input
              id={amountId}
              inputMode="decimal"
              placeholder="0.00"
              className="pl-6"
              value={amount}
              disabled={!enabled}
              onChange={(event) => setAmount(event.target.value)}
              aria-invalid={Boolean(fieldErrors.rewardAmount)}
            />
          </div>
          {fieldErrors.rewardAmount && (
            <p className="text-destructive text-xs">{fieldErrors.rewardAmount}</p>
          )}
        </div>

        <Button
          size="sm"
          className="h-9"
          disabled={!changed || pending}
          onClick={() => void run({ enabled, rewardAmount: amount.trim() || '0.00' })}
        >
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </CardContent>
    </Card>
  );
}
