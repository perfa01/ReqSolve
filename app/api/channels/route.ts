// Intake channel configuration (collection): list and create.
// Channels are global, so writes are admin-only.
import { z } from 'zod';
import { error, isResponse, json, requireAdmin, requireUser } from '@/lib/api';
import { createChannel, listChannels } from '@/lib/channels';

// GET: list all channels (any authenticated user).
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ channels: await listChannels() });
}

const schema = z.object({ label: z.string().trim().min(1).max(40) });

// POST: create a channel (System Admin only).
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? 'Invalid channel.');
  return json({ channel: await createChannel(parsed.data) }, 201);
}
