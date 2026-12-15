'use client';

import { useMemo } from 'react';

const COLORS = ['#ffd23f', '#ff5fa2', '#3ddc6f', '#5fd4ff', '#ffffff', '#ff9a3d'];

/**
 * A one-shot burst of confetti and coins from the middle of its parent,
 * for a check-in or a win. Purely decorative and silent for screen readers;
 * with reduced motion it is over at once.
 */
export function Burst({ seed = 0, count = 28 }: { seed?: number; count?: number }) {
  const bits = useMemo(() => {
    let state = seed * 9301 + 49297;
    const rand = () => {
      state = (state * 9301 + 49297) % 233280;
      return state / 233280;
    };
    return Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2 + rand() * 0.6;
      const distance = 90 + rand() * 90;
      const coin = index % 4 === 0;
      return {
        x: `${Math.cos(angle) * distance}px`,
        y: `${Math.sin(angle) * distance - 30}px`,
        r: `${Math.round(rand() * 540 - 270)}deg`,
        color: COLORS[index % COLORS.length],
        coin,
        size: coin ? 12 : 6 + Math.round(rand() * 5),
        delay: `${Math.round(rand() * 120)}ms`,
      };
    });
  }, [seed, count]);

  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
      {bits.map((bit, index) => (
        <span
          key={index}
          className="burst-bit absolute top-1/2 left-1/2 block"
          style={
            {
              '--x': bit.x,
              '--y': bit.y,
              '--r': bit.r,
              width: bit.size,
              height: bit.coin ? bit.size : bit.size * 0.45,
              borderRadius: bit.coin ? '9999px' : '2px',
              background: bit.coin
                ? 'radial-gradient(circle at 35% 35%, #fff6b0, #ffd23f 45%, #d08a00)'
                : bit.color,
              boxShadow: bit.coin ? 'inset 0 -1px 0 rgb(0 0 0 / 0.3)' : undefined,
              animationDelay: bit.delay,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}
