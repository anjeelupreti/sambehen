import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LogOutIcon } from 'lucide-react';

import { LiveUnreadProvider } from '@/components/customer/live-unread';
import { PortalBottomNav, PortalTopNav } from '@/components/customer/portal-nav';
import { NightMode } from '@/components/portal/night/night-mode';
import { CheckInPrompt } from '@/components/portal/streak/check-in-prompt';
import { StreakButton } from '@/components/portal/streak/streak-button';
import { StreakCalendar } from '@/components/portal/streak/streak-calendar';
import { StreakProvider } from '@/components/portal/streak/streak-provider';
import type { CheckInStatus } from './check-in-actions';
import { WinPop } from '@/components/portal/win-pop';
import { publicAsset } from '@/lib/public-asset';
import { display } from '@/lib/fonts';
import { customerGet } from '@/lib/customer-api';
import { Button } from '@/components/ui/button';
import { getCustomerActor } from '@/lib/customer-session';
import { SkipLink } from '@/components/skip-link';
import { ChatSocketProvider } from '@/components/chat/socket';
import { Logo } from '@/components/logo';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { AppPrompts } from '@/components/pwa/app-prompts';

/**
 * The customer portal shell.
 *
 * Deliberately much smaller than the staff app. A customer can **read**
 * their own record and message the business; they cannot change anything
 * about themselves, including their password — every edit is made by the
 * staff above them. So there is no settings area and no edit affordance
 * anywhere in here, by design rather than omission.
 */
export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCustomerActor();

  // Middleware already refused anything without a customer session; reaching
  // here without an actor means the cookie is unreadable.
  if (!actor) redirect('/login');

  const [unread, streak] = await Promise.all([
    customerGet<{ unreadCount: number }>('/me/messages/unread-count')
      .then((result) => result.unreadCount)
      .catch(() => 0),
    customerGet<CheckInStatus>('/me/check-in').catch(() => null),
  ]);

  const shell = (children: React.ReactNode) =>
    streak ? (
      <StreakProvider
        initial={streak}
        flame={publicAsset('brand/streak/flame.webp')}
        wheelFace={publicAsset('brand/game/wheel.webp')}
      >
        {children}
        <CheckInPrompt />
        <StreakCalendar />
      </StreakProvider>
    ) : (
      children
    );

  return (
    <ChatSocketProvider realm="customer">
      <LiveUnreadProvider initial={unread}>
        {shell(
          <>
            {/* Before first paint, so the portal never flashes the light theme. */}
            <script
              dangerouslySetInnerHTML={{
                __html: "document.documentElement.classList.add('night');",
              }}
            />
            <NightMode fontClass={display.variable} />
            <div className={`${display.variable} flex min-h-svh flex-col`}>
              <SkipLink />
              <header className="sticky top-0 z-10 border-b-2 border-[#ffd23f]/35 bg-[linear-gradient(180deg,#4a1bb0_0%,#2a0d72_100%)] shadow-[0_6px_16px_-6px_rgb(0_0_0/0.6)]">
                <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
                  <Link href="/customer" className="rounded">
                    <Logo />
                  </Link>

                  <PortalTopNav />

                  <div className="flex items-center gap-1">
                    <StreakButton />
                    <NotificationBell realm="customer" />
                    {/* A plain <a>, not <Link>: production Next.js prefetches visible
                links, and prefetching this route runs it, which clears the
                session cookies the moment any portal page renders. */}
                    <Button asChild variant="ghost" size="sm" aria-label="Sign out">
                      <a href="/customer/logout">
                        <LogOutIcon className="size-4" />
                      </a>
                    </Button>
                  </div>
                </div>
              </header>

              <main
                id="main"
                tabIndex={-1}
                className="mx-auto w-full max-w-3xl flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:p-6 md:pb-10"
              >
                {children}
              </main>

              <AppPrompts
                realm="customer"
                className="bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6"
              />
              <WinPop art={publicAsset('brand/mascot/trophy.webp')} />
              <PortalBottomNav />
            </div>
          </>,
        )}
      </LiveUnreadProvider>
    </ChatSocketProvider>
  );
}
