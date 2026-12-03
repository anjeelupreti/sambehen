'use client';

/* eslint-disable @next/next/no-img-element -- the card is generated per win */
import { useEffect, useState } from 'react';
import { DownloadIcon, Loader2Icon, Share2Icon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/**
 * Shows the share card for one of the player's wins, and hands it to the
 * phone's share sheet as an image. Where a browser can't share files (most
 * computers), the image is saved instead.
 */
export function ShareWinDialog({
  winId,
  inviteLink,
  onClose,
}: {
  winId: string | null;
  inviteLink: string | null;
  onClose: () => void;
}) {
  const src = winId ? `/customer/wins/${winId}/card` : null;
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [canShareFile, setCanShareFile] = useState(false);

  useEffect(() => {
    setFile(null);
    setPreview(null);
    setFailed(false);
    if (!src) return;
    let cancelled = false;
    fetch(src)
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        const image = new File([blob], 'howdi-big-win.png', { type: 'image/png' });
        setFile(image);
        setPreview(URL.createObjectURL(image));
        setCanShareFile(Boolean(navigator.canShare?.({ files: [image] })));
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const save = () => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({
        files: [file],
        text: inviteLink ? `Join me on Howdi: ${inviteLink}` : 'Big win on Howdi!',
      });
    } catch (error) {
      if ((error as Error).name !== 'AbortError')
        toast.error('That didn’t share. Save the image instead.');
    }
  };

  return (
    <Dialog open={Boolean(winId)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm gap-4" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Share your win</DialogTitle>
        </DialogHeader>

        <div className="bg-muted grid aspect-[4/5] place-items-center overflow-hidden rounded-xl">
          {failed ? (
            <p className="text-muted-foreground text-sm">The card didn’t load. Try again.</p>
          ) : preview ? (
            <img src={preview} alt="Your big win card" className="size-full object-cover" />
          ) : (
            <Loader2Icon
              className="text-muted-foreground size-6 animate-spin"
              aria-label="Making your card"
            />
          )}
        </div>

        <div className="flex gap-2">
          {canShareFile && (
            <Button className="flex-1" disabled={!file} onClick={() => void share()}>
              <Share2Icon className="size-4" />
              Share
            </Button>
          )}
          <Button
            variant={canShareFile ? 'outline' : 'default'}
            className="flex-1"
            disabled={!file}
            onClick={save}
          >
            <DownloadIcon className="size-4" />
            Save image
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
