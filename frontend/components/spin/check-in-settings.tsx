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
}

const toRows = (settings: CheckInSettings): Row[] =>
  settings.milestones.map((milestone, index) => ({ key: index, days: String(milestone.days) }));

/**
 * The master's daily check-in settings: on or off, and the streak goals
 * players see ahead on their calendar. Goals are celebrations, not money:
 * any reward for a long streak is the operator's own call, outside the app.
 */
export function CheckInSettingsCard({ initial }: { initial: CheckInSettings }) {
  const switchId = useId();
  const repeatId = useId();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [rows, setRows] = useState<Row[]>(() => toRows(initial));
  const [nextKey, setNextKey] = useState(initial.milestones.length);
  const [repeatOn, setRepeatOn] = useState(Boolean(initial.repeat));
  const [every, setEvery] = useState(initial.repeat ? String(initial.repeat.every) : '30');
  const [problem, setProblem] = useState<string | null>(null);
  const { run, pending, fieldErrors } = useAction(saveCheckInSettings);

  const add = () => {
    const last = rows.reduce((most, row) => Math.max(most, Number(row.days) || 0), 0);
    setRows((current) => [...current, { key: nextKey, days: String(last ? last * 2 : 7) }]);
    setNextKey((key) => key + 1);
  };

  const save = async () => {
    const milestones = rows.map((row) => ({ days: Number(row.days) }));
    if (milestones.some((m) => !Number.isInteger(m.days) || m.days < 1 || m.days > 365)) {
      setProblem('Goals are whole days, from 1 to 365.');
      return;
    }
    if (new Set(milestones.map((m) => m.days)).size !== milestones.length) {
      setProblem('Each streak length can be a goal once.');
      return;
    }
    const repeatEvery = Number(every);
    if (repeatOn && (!Number.isInteger(repeatEvery) || repeatEvery < 1 || repeatEvery > 365)) {
      setProblem('Repeat every 1 to 365 days.');
      return;
    }
    setProblem(null);
    const result = await run({
      enabled,
      milestones,
      repeat: repeatOn ? { every: repeatEvery } : null,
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
              Players check in once a day from a popup and build a streak. Goals are streak lengths
              they see ahead on their calendar and celebrate on reaching; they don’t pay anything.
              Missing a day ends the streak.
            </InfoTip>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-muted-foreground text-xs font-medium">Streak goals (days)</p>
          <div className="flex flex-wrap gap-2">
            {rows.map((row) => (
              <div key={row.key} className="flex items-center gap-1">
                <Input
                  aria-label="Goal length in days"
                  inputMode="numeric"
                  className="h-9 w-20"
                  value={row.days}
                  disabled={!enabled}
                  onChange={(event) =>
                    setRows((current) =>
                      current.map((r) =>
                        r.key === row.key ? { ...r, days: event.target.value } : r,
                      ),
                    )
                  }
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove the ${row.days}-day goal`}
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
              className="h-9"
              disabled={!enabled || rows.length >= 20}
              onClick={add}
            >
              <PlusIcon className="size-4" />
              Add goal
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Switch
            id={repeatId}
            size="sm"
            checked={repeatOn}
            disabled={!enabled}
            onCheckedChange={setRepeatOn}
          />
          <Label htmlFor={repeatId} className="font-normal">
            {rows.length ? 'Then a goal every' : 'A goal every'}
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
