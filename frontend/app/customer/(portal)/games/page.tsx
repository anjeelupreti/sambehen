/* eslint-disable @next/next/no-img-element -- game covers come from staff uploads */
import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLinkIcon, MessageSquareIcon } from 'lucide-react';

import { GameMark } from '@/components/portal/night/game-mark';
import { PlayResponsibly } from '@/components/portal/play-responsibly';
import { Button } from '@/components/ui/button';
import { customerGet } from '@/lib/customer-api';
import type { components } from '@/lib/api-schema';

type PlayerGame = components['schemas']['PlayerGameDto'];

export const metadata: Metadata = { title: 'Games' };

/**
 * The operator's games, in the master's order. Play opens the game's own
 * link (an app download or a web lobby) outside the app; a game without a
 * link yet points the player to their store instead.
 */
export default async function GamesPage() {
  const games = await customerGet<PlayerGame[]>('/me/games').catch(() => [] as PlayerGame[]);

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3d-white text-[1.9rem] leading-tight">Games</h1>

      {games.length === 0 ? (
        <p className="game-panel text-muted-foreground rounded-2xl px-5 py-10 text-center text-sm">
          No games yet
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {games.map((game) => (
            <li key={game.id} className="game-panel flex flex-col overflow-hidden rounded-2xl">
              <div className="relative aspect-square">
                {game.imageUrl ? (
                  <img
                    src={game.imageUrl}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <GameMark name={game.name} className="size-full rounded-none text-4xl ring-0" />
                )}
              </div>
              <div className="flex flex-1 flex-col gap-2 p-3">
                <h2 className="font-display text-3d-white truncate text-lg leading-tight">
                  {game.name}
                </h2>
                {game.playUrl ? (
                  <Button asChild size="sm" className="mt-auto w-full">
                    <a
                      href={game.playUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Play ${game.name} (opens outside the app)`}
                    >
                      Play
                      <ExternalLinkIcon className="size-3.5" aria-hidden />
                    </a>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="outline" className="mt-auto w-full">
                    <Link href="/customer/messages">
                      <MessageSquareIcon className="size-3.5" aria-hidden />
                      Ask your store
                    </Link>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <PlayResponsibly />
    </div>
  );
}
