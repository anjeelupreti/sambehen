import { Archivo, Lilita_One } from 'next/font/google';

/*
 * The public pages' typeface. Archivo's width axis gives headlines an
 * expanded, confident cut while body text stays at normal width. Shared so
 * the landing page and the sign-in pages load it once and look the same.
 */
export const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});

/*
 * The player portal's display face: rounded and heavy, the lettering of
 * arcade and lobby screens. Only for big numbers and a few headings;
 * everything else stays Archivo.
 */
export const display = Lilita_One({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-lilita',
  display: 'swap',
});
