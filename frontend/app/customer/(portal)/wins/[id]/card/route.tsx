import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

import { customerGet } from '@/lib/customer-api';
import type { components } from '@/lib/api-schema';

type WinCard = components['schemas']['WinCardDto'];

export const runtime = 'nodejs';

const W = 1080;
const H = 1350;
const NAVY = '#24095e';
const GOLD = '#f2c14e';
const COBALT = '#4b1cb0';
const DIM = '#cdbcf5';

const asset = (...parts: string[]) => readFile(path.join(process.cwd(), ...parts));
const dataUri = async (file: string) =>
  `data:image/png;base64,${(await asset('public', file)).toString('base64')}`;

function money(value: string) {
  const amount = Number(value);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

/** A five-point star, drawn: the display face has no ★. */
function Star() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24">
      <path
        fill={GOLD}
        d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"
      />
    </svg>
  );
}

/** A row of marquee bulbs, as on the app's wins ticker. */
function Bulbs() {
  return (
    <div
      style={{ display: 'flex', width: '100%', justifyContent: 'space-between', padding: '0 24px' }}
    >
      {Array.from({ length: 34 }, (_, index) => (
        <div
          key={index}
          style={{ width: 9, height: 9, borderRadius: 9, backgroundColor: GOLD, opacity: 0.6 }}
        />
      ))}
    </div>
  );
}

/**
 * The share card for one of the player's own wins: a 1080×1350 image for
 * a story, a post or a text. Only ever their own win (the API refuses any
 * other), and nothing on it identifies them beyond their first name.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let card: WinCard;
  try {
    card = await customerGet<WinCard>(`/me/wins/${id}/card`);
  } catch {
    return new Response('Not found', { status: 404 });
  }

  const fonts = path.join('node_modules', '@fontsource');
  const [display, archivoBold, archivoMedium, trophy, logo] = await Promise.all([
    asset(fonts, 'lilita-one', 'files', 'lilita-one-latin-400-normal.woff'),
    asset(fonts, 'archivo', 'files', 'archivo-latin-800-normal.woff'),
    asset(fonts, 'archivo', 'files', 'archivo-latin-500-normal.woff'),
    dataUri('brand/share/trophy.png'),
    dataUri('brand/logo-mark.png'),
  ]);

  const amount = money(card.amount);
  const amountSize = amount.length > 9 ? 150 : amount.length > 7 ? 180 : 210;

  return new ImageResponse(
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: NAVY,
        backgroundImage:
          'radial-gradient(130% 70% at 50% 0%, #6a2fd0 0%, #3a1590 45%, #24095e 85%)',
        color: 'white',
        fontFamily: 'Archivo',
        padding: '36px 0',
      }}
    >
      <Bulbs />

      <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 24 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered to an image, not the DOM */}
        <img src={logo} width={64} height={65} alt="" />
        <div style={{ display: 'flex', fontSize: 54, fontWeight: 800 }}>
          Howdi<span style={{ color: '#7090ff', fontWeight: 500, marginLeft: 12 }}>chat</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered to an image, not the DOM */}
        <img src={trophy} width={430} height={430} alt="" />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 22,
            fontFamily: 'Slab',
            fontSize: 40,
            letterSpacing: 8,
            color: GOLD,
            marginTop: 8,
          }}
        >
          <Star />
          BIG WIN
          <Star />
        </div>
        <div
          style={{
            display: 'flex',
            fontFamily: 'Slab',
            fontSize: amountSize,
            lineHeight: 1,
            color: GOLD,
            marginTop: 18,
          }}
        >
          {amount}
        </div>
        <div style={{ display: 'flex', fontSize: 46, fontWeight: 500, color: DIM, marginTop: 26 }}>
          {card.gameName
            ? `${card.firstName} won on ${card.gameName}`
            : `${card.firstName} hit it big`}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          width: 860,
          padding: '30px 40px',
          borderRadius: 28,
          backgroundColor: COBALT,
          border: `3px dashed ${GOLD}`,
        }}
      >
        <div style={{ display: 'flex', fontSize: 40, fontWeight: 800 }}>
          {card.inviteCode ? 'Join me on Howdi' : 'Come play with us'}
        </div>
        {card.inviteCode && (
          <div
            style={{
              display: 'flex',
              fontSize: 34,
              fontWeight: 500,
              marginTop: 10,
              color: '#dbe3ff',
            }}
          >
            Use my code
            <span style={{ fontFamily: 'Slab', color: 'white', marginLeft: 14, letterSpacing: 3 }}>
              {card.inviteCode}
            </span>
          </div>
        )}
      </div>

      <div
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}
      >
        <div style={{ display: 'flex', fontSize: 24, color: DIM, marginBottom: 22 }}>
          Play responsibly.
        </div>
        <Bulbs />
      </div>
    </div>,
    {
      width: W,
      height: H,
      fonts: [
        { name: 'Slab', data: display, weight: 400, style: 'normal' },
        { name: 'Archivo', data: archivoBold, weight: 800, style: 'normal' },
        { name: 'Archivo', data: archivoMedium, weight: 500, style: 'normal' },
      ],
      headers: { 'Cache-Control': 'private, no-store' },
    },
  );
}
