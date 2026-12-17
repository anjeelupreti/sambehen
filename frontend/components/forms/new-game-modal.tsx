'use client';

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';

import { createGame } from '@/app/(app)/games/actions';
import { FormModal } from '@/components/forms/form-modal';
import { TextField } from '@/components/forms/form-field';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ScreenshotsField } from '@/components/forms/screenshots-field';
import { useAction } from '@/hooks/use-action';
import type { StaffRole } from '@/lib/types';

const EMPTY = {
  name: '',
  code: '',
  category: '',
  description: '',
  imageUrl: '',
  playUrl: '',
  adminUrl: '',
  sortOrder: '',
  isFeatured: false,
  screenshots: [] as string[],
};

export function NewGameModal({ actorRole }: { actorRole: StaffRole }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const { run, pending, fieldErrors, clearFieldErrors } = useAction(createGame);

  const canCreate = actorRole === 'master';

  if (!canCreate) return null;

  const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setForm(EMPTY);
      clearFieldErrors();
    }
  };

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <PlusIcon className="size-4" />
        New game
      </Button>

      <FormModal
        open={open}
        onOpenChange={close}
        title="New game"
        description="Add a new game to the system. The game code is used as a unique identifier for imports and exports."
        submitLabel="Create game"
        className="sm:max-w-2xl"
        pending={pending}
        onSubmit={async () => {
          const result = await run({
            name: form.name.trim(),
            code: form.code.trim().toUpperCase(),
            category: form.category.trim() || undefined,
            description: form.description.trim() || undefined,
            imageUrl: form.imageUrl.trim() || undefined,
            playUrl: form.playUrl.trim() || undefined,
            adminUrl: form.adminUrl.trim() || undefined,
            sortOrder: form.sortOrder.trim() ? Number(form.sortOrder) : undefined,
            isFeatured: form.isFeatured,
            screenshots: form.screenshots,
          });
          if (result.ok) close(false);
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="name"
            label="Name"
            required
            autoFocus
            maxLength={150}
            value={form.name}
            onChange={(v) => set('name', v)}
            error={fieldErrors.name}
          />
          <TextField
            name="code"
            label="Code"
            required
            maxLength={50}
            value={form.code}
            onChange={(v) => set('code', v.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase())}
            error={fieldErrors.code}
            hint="Uppercase letters, digits, underscore, and hyphen only."
          />
        </div>

        <TextField
          name="category"
          label="Category"
          maxLength={80}
          value={form.category}
          onChange={(v) => set('category', v)}
          error={fieldErrors.category}
          hint="e.g. slots, table, live, sports, lottery, arcade"
        />

        <TextField
          name="playUrl"
          label="Player link"
          type="url"
          placeholder="https://"
          maxLength={2000}
          value={form.playUrl}
          onChange={(v) => set('playUrl', v)}
          error={fieldErrors.playUrl}
          hint="Opens when players tap Play in their app. Leave empty until there is one."
        />

        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <TextField
            name="adminUrl"
            label="Back-office link"
            type="url"
            placeholder="https://"
            maxLength={2000}
            value={form.adminUrl}
            onChange={(v) => set('adminUrl', v)}
            error={fieldErrors.adminUrl}
            hint="Only masters see this."
          />
          <TextField
            name="sortOrder"
            label="Position"
            inputMode="numeric"
            value={form.sortOrder}
            onChange={(v) => set('sortOrder', v)}
            error={fieldErrors.sortOrder}
            hint="Lower shows first."
          />
        </div>

        <div className="grid gap-2">
          <label className="text-sm font-medium leading-none">Game Image</label>
          <div className="flex items-center gap-4">
            {form.imageUrl ? (
              <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-md border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={form.imageUrl} alt="Preview" className="h-full w-full object-cover" />
              </div>
            ) : (
              <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded-md border bg-muted/50">
                <span className="text-xs text-muted-foreground">No image</span>
              </div>
            )}
            <div className="grid w-full max-w-sm items-center gap-1.5">
              <input
                type="file"
                accept="image/*"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const formData = new FormData();
                  formData.append('file', file);
                  try {
                    const res = await fetch('/api/upload', { method: 'POST', body: formData });
                    if (!res.ok) throw new Error('Upload failed');
                    const data = await res.json();
                    set('imageUrl', data.url);
                  } catch (err) {
                    console.error(err);
                  }
                }}
              />
              <p className="text-[0.8rem] text-muted-foreground">
                Upload a game cover image (PNG, JPG).
              </p>
              {fieldErrors.imageUrl && (
                <p className="text-[0.8rem] font-medium text-destructive">{fieldErrors.imageUrl}</p>
              )}
            </div>
          </div>
        </div>

        <ScreenshotsField
          value={form.screenshots}
          onChange={(next) => set('screenshots', next)}
          error={fieldErrors.screenshots}
        />

        <TextField
          name="description"
          label="Description"
          maxLength={1000}
          value={form.description}
          onChange={(v) => set('description', v)}
          error={fieldErrors.description}
        />

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="isFeatured"
            checked={form.isFeatured}
            onChange={(e) => set('isFeatured', e.target.checked)}
            className="size-4"
          />
          <Label htmlFor="isFeatured">Featured on players&apos; Home</Label>
        </div>
      </FormModal>
    </>
  );
}
