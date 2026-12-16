/* eslint-disable @next/next/no-img-element -- game art comes from staff-entered URLs */
import { cn } from '@/lib/utils';

const TONES = [
  'bg-[linear-gradient(140deg,#ff5fa2_0%,#a3127a_100%)]',
  'bg-[linear-gradient(140deg,#3ec9ff_0%,#2a4fd6_100%)]',
  'bg-[linear-gradient(140deg,#ffb23e_0%,#e2481b_100%)]',
  'bg-[linear-gradient(140deg,#4fe08a_0%,#0f8a7a_100%)]',
  'bg-[linear-gradient(140deg,#b07bff_0%,#5a1fc4_100%)]',
  'bg-[linear-gradient(140deg,#ffd84a_0%,#d68a00_100%)]',
];

function tone(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

/** A game's art, or a two-letter mark on a deep tone when there is none. */
export function GameMark({
  name,
  src,
  className,
}: {
  name: string | null;
  src?: string | null;
  className?: string;
}) {
  const label = name ?? 'Win';
  const letters = label
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span
      aria-hidden
      className={cn(
        'font-display text-3d-white relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl text-sm ring-1 ring-white/20',
        tone(label),
        className,
      )}
    >
      {src ? <img src={src} alt="" className="size-full object-cover" loading="lazy" /> : letters}
    </span>
  );
}
