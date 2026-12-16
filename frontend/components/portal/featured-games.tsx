/* eslint-disable @next/next/no-img-element -- game art comes from staff uploads */
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import type { components } from '@/lib/api-schema';
import { GameMark } from './night/game-mark';

type PlayerGame = components['schemas']['PlayerGameDto'];

/** Pixels a second: slow enough to read and tap a tile as it passes. */
const SPEED = 24;
/** How long the row stays put after the player lets go of it. */
const RESUME_AFTER_MS = 3000;
/** The row's start padding on phones; the loop restarts just past it so the gap never shows again. */
const INSET = 16;

function Tile({ game, copy }: { game: PlayerGame; copy: boolean }) {
  const className =
    'focus-visible:ring-ring/70 game-panel block overflow-hidden rounded-2xl outline-none focus-visible:ring-[3px]';
  const body = (
    <>
      <span className="block aspect-square">
        {game.imageUrl ? (
          <img src={game.imageUrl} alt="" draggable={false} className="size-full object-cover" />
        ) : (
          <GameMark name={game.name} className="size-full rounded-none text-3xl ring-0" />
        )}
      </span>
      <span className="font-display text-3d-white block truncate px-3 py-2 text-center text-base leading-tight">
        {game.name}
      </span>
    </>
  );

  return game.playUrl ? (
    <a
      href={game.playUrl}
      target="_blank"
      rel="noopener noreferrer"
      draggable={false}
      tabIndex={copy ? -1 : undefined}
      aria-label={`Play ${game.name} (opens outside the app)`}
      className={className}
    >
      {body}
    </a>
  ) : (
    <Link
      href="/customer/games"
      draggable={false}
      tabIndex={copy ? -1 : undefined}
      className={className}
    >
      {body}
    </Link>
  );
}

/**
 * The games the master features, drifting slowly past on Home. It is an
 * ordinary scrolling row underneath, so it can be swiped at any time:
 * touching, hovering or focusing it holds it still. With reduced motion,
 * or when every tile already fits, it does not move on its own.
 */
export function FeaturedGames({ games }: { games: PlayerGame[] }) {
  const row = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [loops, setLoops] = useState(false);

  // A second copy makes the loop seamless, but only once one copy fills the row.
  useEffect(() => {
    const rowEl = row.current;
    const listEl = list.current;
    if (!rowEl || !listEl) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const measure = () =>
      setLoops(!still.matches && listEl.offsetWidth > rowEl.clientWidth + INSET);
    const observer = new ResizeObserver(measure);
    observer.observe(rowEl);
    observer.observe(listEl);
    still.addEventListener('change', measure);
    return () => {
      observer.disconnect();
      still.removeEventListener('change', measure);
    };
  }, []);

  useEffect(() => {
    const rowEl = row.current;
    const listEl = list.current;
    if (!loops || !rowEl || !listEl) return;

    let frame = 0;
    let last = 0;
    let held = false;
    let resumeAt = 0;
    // Kept apart from scrollLeft, which some browsers round to whole pixels.
    let position = rowEl.scrollLeft;

    const step = (now: number) => {
      const elapsed = last ? Math.min(now - last, 100) : 0;
      last = now;
      const width = listEl.offsetWidth;
      if (held || now < resumeAt) {
        position = rowEl.scrollLeft;
      } else {
        position += (SPEED * elapsed) / 1000;
        if (position >= width + INSET) position -= width;
        rowEl.scrollLeft = position;
      }
      frame = requestAnimationFrame(step);
    };

    const hold = () => {
      held = true;
    };
    const release = () => {
      held = false;
      resumeAt = performance.now() + RESUME_AFTER_MS;
    };
    const enter = (event: PointerEvent) => event.pointerType === 'mouse' && hold();
    const leave = (event: PointerEvent) => event.pointerType === 'mouse' && release();
    const nudge = () => {
      resumeAt = performance.now() + RESUME_AFTER_MS;
    };
    // Only keyboard focus holds it; a tapped tile keeps focus on phones.
    const focusIn = (event: FocusEvent) =>
      (event.target as HTMLElement).matches(':focus-visible') && hold();

    rowEl.addEventListener('touchstart', hold, { passive: true });
    rowEl.addEventListener('touchend', release);
    rowEl.addEventListener('touchcancel', release);
    rowEl.addEventListener('pointerenter', enter);
    rowEl.addEventListener('pointerleave', leave);
    rowEl.addEventListener('wheel', nudge, { passive: true });
    rowEl.addEventListener('focusin', focusIn);
    rowEl.addEventListener('focusout', release);
    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
      rowEl.removeEventListener('touchstart', hold);
      rowEl.removeEventListener('touchend', release);
      rowEl.removeEventListener('touchcancel', release);
      rowEl.removeEventListener('pointerenter', enter);
      rowEl.removeEventListener('pointerleave', leave);
      rowEl.removeEventListener('wheel', nudge);
      rowEl.removeEventListener('focusin', focusIn);
      rowEl.removeEventListener('focusout', release);
    };
  }, [loops]);

  const tiles = (copy: boolean) =>
    games.map((game) => (
      <li key={game.id} className="w-36 shrink-0 pr-3 md:w-48">
        <Tile game={game} copy={copy} />
      </li>
    ));

  return (
    <section aria-labelledby="featured-games-title">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="featured-games-title" className="font-display text-3d-white text-xl leading-tight">
          Featured games
        </h2>
        <Link
          href="/customer/games"
          className="text-gold focus-visible:ring-ring/70 -mr-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold outline-none hover:underline focus-visible:ring-[3px]"
        >
          View all
        </Link>
      </div>

      <div
        ref={row}
        className="-mx-4 flex px-4 [scrollbar-width:none] overflow-x-auto md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
      >
        <ul ref={list} className="flex shrink-0">
          {tiles(false)}
        </ul>
        {loops && (
          <ul aria-hidden className="flex shrink-0">
            {tiles(true)}
          </ul>
        )}
      </div>
    </section>
  );
}
