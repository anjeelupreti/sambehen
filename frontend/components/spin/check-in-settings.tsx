'use client';

import { useId, useState } from 'react';
import { PlusIcon, XIcon } from 'lucide-react';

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

interface Row {
  key: number;
  days: string;
  amount: string;
}

const toRows = (settings: CheckInSettings): Row[] =>
  settings.milestones.map((milestone, index) => ({
    key: index,
    days: String(milestone.days),
    amount: milestone.amount,
  }));

/**
 * The master's daily check-in settings: on or off, and the rewards by
 * streak length that players see ahead on their streak calendar.
 */
export function CheckInSettingsCard({ initial }: { initial: CheckInSettings }) {
  const switchId = useId();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [rows, setRows] = useState<Row[]>(() => toRows(initial));
  const [nextKey, setNextKey] = useState(initial.milestones.length);
  const [problem, setProblem] = useState<string | null>(null);
  const [repeatOn, setRepeatOn] = useState(Boolean(initial.repeat));
  const [every, setEvery] = useState(initial.repeat ? String(initial.repeat.every) : '30');
  const [repeatAmount, setRepeatAmount] = useState(initial.repeat?.amount ?? '');
  const repeatId = useId();
  const { run, pending, fieldErrors } = useAction(saveCheckInSettings);

  const update = (key: number, change: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));

  const add = () => {
    const last = rows.reduce((most, row) => Math.max(most, Number(row.days) || 0), 0);
    setRows((current) => [
      ...current,
      { key: nextKey, days: String(last ? last * 2 : 7), amount: '' },
    ]);
    setNextKey((key) => key + 1);
  };

  const save = async () => {
    const milestones = rows.map((row) => ({
      days: Number(row.days),
      amount: row.amount.trim() || '0',
    }));
    if (milestones.some((m) => !Number.isInteger(m.days) || m.days < 1 || m.days > 365)) {
      setProblem('Streak lengths are whole days, from 1 to 365.');
      return;
    }
    if (new Set(milestones.map((m) => m.days)).size !== milestones.length) {
      setProblem('Each streak length can have one reward.');
      return;
    }
    if (milestones.some((m) => !/^\d+(\.\d{1,2})?$/.test(m.amount))) {
      setProblem('Rewards are amounts like 5 or 2.50.');
      return;
    }
    const repeatEvery = Number(every);
    if (repeatOn && (!Number.isInteger(repeatEvery) || repeatEvery < 1 || repeatEvery > 365)) {
      setProblem('Repeat every 1 to 365 days.');
      return;
    }
    if (repeatOn && !/^\d+(\.\d{1,2})?$/.test(repeatAmount.trim())) {
      setProblem('The repeating reward is an amount like 10.');
      return;
    }
    setProblem(null);
    const result = await run({
      enabled,
      milestones,
      repeat: repeatOn ? { every: repeatEvery, amount: repeatAmount.trim() } : null,
    });
    if (result.ok && result.data) setRows(toRows(result.data));
  };

  return (
    <Card className="py-0">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-center gap-3">
          <Switch id={switchId} checked={enabled} onCheckedChange={setEnabled} />
          <div className="flex items-center gap-1">
            <Label htmlFor={switchId} className="text-base font-semibold">
              Daily check-in
            </Label>
            <InfoTip>
              Players check in once a day from a popup. Each reward is paid into the bonus balance
              the day their streak reaches that length, once per streak. Missing a day ends the
              streak. Players see the rewards ahead on their streak calendar.
            </InfoTip>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-muted-foreground grid grid-cols-[7rem_8rem_2.25rem] gap-2 text-xs font-medium">
            <span>Streak (days)</span>
            <span>Reward</span>
          </div>
          {rows.map((row) => (
            <div key={row.key} className="grid grid-cols-[7rem_8rem_2.25rem] items-center gap-2">
              <Input
                aria-label="Streak length in days"
                inputMode="numeric"
                value={row.days}
                disabled={!enabled}
                onChange={(event) => update(row.key, { days: event.target.value })}
              />
              <div className="relative">
                <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
                  $
                </span>
                <Input
                  aria-label={`Reward for a ${row.days}-day streak`}
                  inputMode="decimal"
                  placeholder="0.00"
                  className="pl-6"
                  value={row.amount}
                  disabled={!enabled}
                  onChange={(event) => update(row.key, { amount: event.target.value })}
                />
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Remove the ${row.days}-day reward`}
                disabled={!enabled}
                onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
              >
                <XIcon className="size-4" />
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            disabled={!enabled || rows.length >= 20}
            onClick={add}
          >
            <PlusIcon className="size-4" />
            Add reward
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
          <Switch
            id={repeatId}
            size="sm"
            checked={repeatOn}
            disabled={!enabled}
            onCheckedChange={setRepeatOn}
          />
          <Label htmlFor={repeatId} className="font-normal">
            {rows.length ? 'Then every' : 'Every'}
          </Label>
          <Input
            aria-label="Repeat every this many days"
            inputMode="numeric"
            className="h-8 w-16"
            value={every}
            disabled={!enabled || !repeatOn}
            onChange={(event) => setEvery(event.target.value)}
          />
          <span>days</span>
          <div className="relative">
            <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
              $
            </span>
            <Input
              aria-label="Repeating reward"
              inputMode="decimal"
              placeholder="0.00"
              className="h-8 w-28 pl-6"
              value={repeatAmount}
              disabled={!enabled || !repeatOn}
              onChange={(event) => setRepeatAmount(event.target.value)}
            />
          </div>
          <InfoTip>
            Keeps a long streak paying after the last reward above: for example every 30 days, $10,
            for as long as the streak lasts.
          </InfoTip>
        </div>

        {(problem || fieldErrors.milestones) && (
          <p className="text-destructive text-sm">{problem ?? fieldErrors.milestones}</p>
        )}

        <Button size="sm" disabled={pending} onClick={() => void save()}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </CardContent>
    </Card>
  );
}
