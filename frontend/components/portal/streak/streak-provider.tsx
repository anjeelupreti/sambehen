'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';

import { checkInToday, type CheckInStatus } from '@/app/customer/(portal)/check-in-actions';

interface StreakValue {
  status: CheckInStatus;
  /** The 3D flame art, or null until it's in public/brand/streak. */
  flame: string | null;
  /** The check-in wheel art, or null until it's in public/brand/game. */
  wheelFace: string | null;
  pending: boolean;
  checkIn: () => Promise<CheckInStatus | null>;
  calendarOpen: boolean;
  setCalendarOpen: (open: boolean) => void;
  /** The spin-to-check-in popup. */
  promptOpen: boolean;
  setPromptOpen: (open: boolean) => void;
}

const StreakContext = createContext<StreakValue | null>(null);

/**
 * The player's streak, shared by the header button, the daily popup and
 * the calendar, so a check-in in one updates the others at once.
 */
export function StreakProvider({
  initial,
  flame,
  wheelFace,
  children,
}: {
  initial: CheckInStatus;
  flame: string | null;
  wheelFace: string | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initial);
  const [pending, setPending] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const params = useSearchParams();
  const pathname = usePathname();

  // The evening reminder links here with ?streak=1: open the calendar.
  useEffect(() => {
    if (params.get('streak') !== '1') return;
    setCalendarOpen(true);
    router.replace(pathname, { scroll: false });
  }, [params, pathname, router]);

  const checkIn = useCallback(async () => {
    setPending(true);
    try {
      const result = await checkInToday();
      if (!result) {
        toast.error('That didn’t go through. Try again.');
        return null;
      }
      setStatus(result);
      return result;
    } finally {
      setPending(false);
    }
  }, []);

  return (
    <StreakContext.Provider
      value={{
        status,
        flame,
        wheelFace,
        pending,
        checkIn,
        calendarOpen,
        setCalendarOpen,
        promptOpen,
        setPromptOpen,
      }}
    >
      {children}
    </StreakContext.Provider>
  );
}

export function useStreak(): StreakValue | null {
  return useContext(StreakContext);
}
