'use client';

/* eslint-disable @next/next/no-img-element -- the wheel art, when there is one */
import { HeartIcon, StarIcon, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

const SEGMENTS: { color: string; icon: LucideIcon }[] = [
  { color: '#ff4d8d', icon: StarIcon },
  { color: '#7b3cff', icon: HeartIcon },
  { color: '#ffb800', icon: StarIcon },
  { color: '#18b8ff', icon: HeartIcon },
  { color: '#ff4d8d', icon: StarIcon },
  { color: '#7b3cff', icon: HeartIcon },
  { color: '#ffb800', icon: StarIcon },
  { color: '#18b8ff', icon: HeartIcon },
];
const SLICE = 360 / SEGMENTS.length;
const BULBS = 16;

/**
 * The check-in wheel. It has no prizes: every slice is a lucky symbol and
 * any of them means "checked in". Spinning is the ceremony, not a draw.
 * Uses the wheel art from public/brand/game once it's there; until then the
 * face is drawn from the brand colours.
 */
export function CheckInWheel({
  rotation,
  face,
  className,
}: {
  /** Degrees; changing it spins the wheel there. */
  rotation: number;
  face: string | null;
  className?: string;
}) {
  return (
    <div className={cn('relative mx-auto aspect-square w-60 select-none', className)}>
      {/* Pointer */}
      <div
        aria-hidden
        className="absolute top-[-6px] left-1/2 z-20 h-8 w-7 -translate-x-1/2 drop-shadow-[0_3px_0_#7a4200]"
        style={{
          clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
          background: 'linear-gradient(180deg, #fff3a8, #ffcf2e 55%, #e08e00)',
        }}
      />
      {/* Rim with bulbs */}
      <div
        aria-hidden
        className="absolute inset-0 rounded-full bg-[linear-gradient(180deg,#ffe56b,#e8a400)] p-3 shadow-[0_8px_0_#8a4f00,0_14px_24px_rgb(0_0_0/0.45)]"
      >
        {Array.from({ length: BULBS }, (_, index) => (
          <span
            key={index}
            className="absolute top-1/2 left-1/2 size-2.5 rounded-full bg-[#fffbe0] shadow-[0_0_6px_2px_rgb(255_240_160/0.8)]"
            style={{
              transform: `rotate(${(360 / BULBS) * index}deg) translateY(calc(-50% + -7.1rem)) translateX(-50%)`,
              transformOrigin: '0 0',
            }}
          />
        ))}
        {/* Face */}
        <div
          className="wheel-spin relative size-full overflow-hidden rounded-full border-4 border-[#7a4200]/60"
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          {face ? (
            <img src={face} alt="" className="size-full object-cover" />
          ) : (
            <>
              <div
                className="absolute inset-0"
                style={{
                  background: `conic-gradient(${SEGMENTS.map(
                    (segment, index) =>
                      `${segment.color} ${index * SLICE}deg ${(index + 1) * SLICE}deg`,
                  ).join(', ')})`,
                }}
              />
              {SEGMENTS.map((segment, index) => {
                const Icon = segment.icon;
                return (
                  <span
                    key={index}
                    className="absolute top-1/2 left-1/2"
                    style={{
                      transform: `rotate(${index * SLICE + SLICE / 2}deg) translateY(-4.6rem)`,
                      transformOrigin: '0 0',
                    }}
                  >
                    <Icon
                      className="size-6 -translate-x-1/2 text-white drop-shadow-[0_2px_0_rgb(0_0_0/0.35)]"
                      fill="currentColor"
                    />
                  </span>
                );
              })}
            </>
          )}
        </div>
      </div>
      {/* Hub */}
      <div
        aria-hidden
        className="absolute top-1/2 left-1/2 z-10 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-[#7a4200] bg-[radial-gradient(circle_at_35%_30%,#fff6b0,#ffd23f_45%,#d08a00)] shadow-[0_3px_0_#5a3000]"
      />
    </div>
  );
}
