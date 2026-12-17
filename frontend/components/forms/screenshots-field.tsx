/* eslint-disable @next/next/no-img-element -- previews of staff uploads */
'use client';

import { useId, useState } from 'react';
import { ArrowLeftIcon, ImagePlusIcon, Loader2Icon, XIcon } from 'lucide-react';

import { Label } from '@/components/ui/label';

export const MAX_SCREENSHOTS = 6;

async function upload(file: File): Promise<string> {
  const body = new FormData();
  body.append('file', file);
  const res = await fetch('/api/upload', { method: 'POST', body });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? 'Upload failed');
  return data.url;
}

/** A game's screenshots: add several at once, reorder by moving one left, or remove. */
export function ScreenshotsField({
  value,
  onChange,
  error,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const room = MAX_SCREENSHOTS - value.length;

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setUploadError(null);
    const added: string[] = [];
    try {
      for (const file of [...files].slice(0, room)) added.push(await upload(file));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    }
    if (added.length) onChange([...value, ...added]);
    setBusy(false);
  };

  const move = (index: number) => {
    const next = [...value];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  };

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>Screenshots</Label>
      <ul className="flex flex-wrap gap-2">
        {value.map((url, index) => (
          <li key={url} className="relative h-20 w-36 overflow-hidden rounded-md border">
            <img src={url} alt={`Screenshot ${index + 1}`} className="size-full object-cover" />
            <div className="absolute top-1 right-1 flex gap-1">
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => move(index)}
                  aria-label={`Move screenshot ${index + 1} earlier`}
                  className="grid size-6 place-items-center rounded-full bg-black/70 text-white hover:bg-black"
                >
                  <ArrowLeftIcon className="size-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                aria-label={`Remove screenshot ${index + 1}`}
                className="grid size-6 place-items-center rounded-full bg-black/70 text-white hover:bg-black"
              >
                <XIcon className="size-3.5" />
              </button>
            </div>
          </li>
        ))}
        {room > 0 && (
          <li>
            <label
              htmlFor={id}
              className="text-muted-foreground hover:bg-muted/60 focus-within:ring-ring/50 flex h-20 w-36 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs focus-within:ring-[3px]"
            >
              {busy ? (
                <Loader2Icon className="size-5 animate-spin" />
              ) : (
                <ImagePlusIcon className="size-5" />
              )}
              {busy ? 'Uploading' : 'Add'}
              <input
                id={id}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                disabled={busy}
                className="sr-only"
                onChange={(e) => {
                  void add(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </li>
        )}
      </ul>
      {(uploadError || error) && (
        <p className="text-destructive text-[0.8rem] font-medium">{uploadError ?? error}</p>
      )}
    </div>
  );
}
