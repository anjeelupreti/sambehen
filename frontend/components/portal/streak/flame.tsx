/* eslint-disable @next/next/no-img-element -- small static artwork */
import { FlameIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * The streak flame: the 3D art once it's in place, a plain flame until
 * then. `lit` is false before today's check-in, so the header nudges.
 */
export function Flame({
  art,
  lit = true,
  className,
}: {
  art: string | null;
  lit?: boolean;
  className?: string;
}) {
  if (art) {
    return (
      <img
        src={art}
        alt=""
        className={cn('select-none', !lit && 'opacity-45 grayscale', className)}
      />
    );
  }
  return (
    <FlameIcon
      aria-hidden
      fill="currentColor"
      className={cn(lit ? 'text-[#ff8a1f]' : 'text-muted-foreground', className)}
    />
  );
}
