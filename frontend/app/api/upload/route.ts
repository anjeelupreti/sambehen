import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'crypto';
import { storeFile } from '@/lib/server/storage';
import { verifiedStaff } from '@/lib/server/verify-session';

/**
 * Game cover image upload.
 *
 * Reachable only with a staff session — middleware redirects anything else
 * to /login before this handler ever runs, the same as every other page —
 * but nothing beyond that gated who could call it or what they could send.
 * The extension used to come straight from the client's filename, so a
 * request naming itself `x.svg` would land in `public/uploads` and be
 * served as a static file: an SVG executes any script it carries when
 * opened directly, which a PNG never would. The extension is now derived
 * from a validated MIME type instead, and both size and type are capped
 * before anything touches disk.
 */
const ALLOWED_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  // Checked here as well as in middleware: an upload must never depend on
  // a single gate further up.
  const actor = await verifiedStaff();
  if (!actor) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  if (actor.role !== 'master') {
    return NextResponse.json({ error: 'Only a master can change game images.' }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const extension = ALLOWED_TYPES[file.type];
    if (!extension) {
      return NextResponse.json(
        { error: 'Only PNG, JPG, WEBP or GIF images are accepted.' },
        { status: 400 },
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Image must be 5MB or smaller.' }, { status: 400 });
    }

    const url = await storeFile({
      key: `games/${randomUUID()}.${extension}`,
      body: Buffer.from(await file.arrayBuffer()),
      contentType: file.type,
    });

    return NextResponse.json({ url });
  } catch (error) {
    console.error('Error uploading file:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
