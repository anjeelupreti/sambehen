/* eslint-disable @next/next/no-img-element -- game art comes from staff uploads */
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
 * The operator's games, one per row in the master's order: the game's
 * mark and name, a swipeable row of its screenshots, then Play. Play opens
 * the game's own link (an app download or a web lobby) outside the app; a
 * game without a link yet points the player to their store instead.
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
        <ul className="space-y-4">
          {games.map((game) => (
            <li key={game.id} className="game-panel overflow-hidden rounded-2xl">
              <div className="flex items-center gap-3 p-4">
                <GameMark
                  name={game.name}
                  src={game.imageUrl}
                  className="size-14 rounded-2xl text-lg"
                />
                <div className="min-w-0">
                  <h2 className="font-display text-3d-white truncate text-2xl leading-tight">
                    {game.name}
                  </h2>
                  {game.description && (
                    <p className="text-muted-foreground line-clamp-2 text-sm">{game.description}</p>
                  )}
                </div>
              </div>

              {game.screenshots.length > 0 && (
                <ul
                  aria-label={`${game.name} screenshots`}
                  className="flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {game.screenshots.map((src, index) => (
                    <li
                      key={src}
                      className={
                        game.screenshots.length === 1
                          ? 'w-full shrink-0'
                          : 'w-[86%] shrink-0 snap-start sm:w-[calc(50%-4px)]'
                      }
                    >
                      <img
                        src={src}
                        alt={`${game.name} screenshot ${index + 1}`}
                        loading="lazy"
                        className="aspect-video w-full rounded-xl object-cover ring-1 ring-white/10"
                      />
                    </li>
                  ))}
                </ul>
              )}

              <div className="p-4">
                {game.playUrl ? (
                  <Button asChild className="w-full">
                    <a
                      href={game.playUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Play ${game.name} (opens outside the app)`}
                    >
                      Play
                      <ExternalLinkIcon className="size-4" aria-hidden />
                    </a>
                  </Button>
                ) : (
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/customer/messages">
                      <MessageSquareIcon className="size-4" aria-hidden />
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
