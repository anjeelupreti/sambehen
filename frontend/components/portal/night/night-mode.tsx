'use client';

import { useEffect } from 'react';

/**
 * Puts the page in the portal's night look while the portal is open. The
 * inline script in the portal layout sets it before first paint; this
 * keeps it set through client navigation and removes it on the way out.
 */
export function NightMode({ fontClass }: { fontClass?: string }) {
  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.colorScheme;
    html.classList.add('night');
    // The display face, for dialogs too: they render outside the portal's tree.
    if (fontClass) html.classList.add(fontClass);
    html.style.colorScheme = 'dark';
    return () => {
      html.classList.remove('night');
      if (fontClass) html.classList.remove(fontClass);
      html.style.colorScheme = previous;
    };
  }, [fontClass]);
  return null;
}
