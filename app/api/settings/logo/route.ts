// Instance logo: public read, admin upload/delete; stored via the storage abstraction.
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { deleteSetting, getSetting, setSetting } from '@/lib/settings';
import { saveSystemSettings } from '@/lib/settings/system';
import { storage } from '@/lib/storage';
import { sanitizeSvg } from '@/lib/svg';

export const dynamic = 'force-dynamic';

interface StoredLogo { path: string; mime: string }

const MAX_BYTES = 512 * 1024;
const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml']);

// Serves the stored logo (public — it's branding, shown in the shell).
export async function GET() {
  const logo = await getSetting<StoredLogo>('logo');
  if (!logo) return error('No logo set.', 404);
  try {
    const buf = await storage().read(logo.path);
    // The logo displays via an <img> (where SVG scripts never run); these headers
    // also neutralize a DIRECT hit to this URL — `sandbox` disables scripting in a
    // navigated SVG document and nosniff blocks MIME confusion.
    return new Response(new Blob([new Uint8Array(buf)]), {
      headers: {
        'Content-Type': logo.mime,
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': 'sandbox',
      },
    });
  } catch {
    return error('Logo file missing.', 404);
  }
}

// Uploads a new logo (admin). Stored on disk; logoUrl points back at this route.
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;

  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return error('No file provided.');
  if (!ALLOWED.has(file.type)) return error('Logo must be a PNG, JPEG, GIF, WebP or SVG image.');
  if (file.size > MAX_BYTES) return error('Logo must be under 512 KB.');

  let buffer = Buffer.from(await file.arrayBuffer());
  // Strip scripts/handlers/external refs from an uploaded SVG before it's ever
  // stored or served (defense-in-depth alongside the sandbox/nosniff serve headers).
  if (file.type === 'image/svg+xml') {
    const clean = sanitizeSvg(buffer.toString('utf8'));
    if (!clean) return error('That SVG could not be processed safely.');
    buffer = Buffer.from(clean, 'utf8');
  }
  // Replace any previous file.
  const prev = await getSetting<StoredLogo>('logo');
  if (prev) await storage().remove(prev.path).catch(() => {});

  const path = await storage().save(buffer, file.name || 'logo');
  await setSetting('logo', { path, mime: file.type });
  // Cache-busting version so the new image shows immediately.
  await saveSystemSettings({ general: { logoUrl: `/api/settings/logo?v=${Date.now()}` } } as never);
  return json({ ok: true });
}

// Removes the logo and falls back to the built-in mark.
export async function DELETE() {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const prev = await getSetting<StoredLogo>('logo');
  if (prev) await storage().remove(prev.path).catch(() => {});
  await deleteSetting('logo');
  await saveSystemSettings({ general: { logoUrl: '' } } as never);
  return json({ ok: true });
}
