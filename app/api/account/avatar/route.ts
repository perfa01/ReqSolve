/**
 * Account: the signed-in user's own profile picture. Accepts a small data-URL
 * image (downscaled client-side to a square thumbnail) and stores it on the user;
 * DELETE clears it back to initials. Validates the payload is a reasonably small
 * data:image to avoid storing arbitrarily large blobs.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { updateUser } from '@/lib/auth';

// ~256 KB of base64 — plenty for a downscaled square thumbnail, bounded so the
// users row can't be stuffed with a multi-megabyte image.
const MAX_LEN = 256 * 1024;

export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const body = await req.json().catch(() => ({}));
  const avatar = typeof body.avatar === 'string' ? body.avatar : '';
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(avatar)) return error('A valid image is required.');
  if (avatar.length > MAX_LEN) return error('Image is too large. Please choose a smaller picture.');
  const user = await updateUser(auth.id, { avatar });
  return json({ user });
}

export async function DELETE() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const user = await updateUser(auth.id, { avatar: null });
  return json({ user });
}
