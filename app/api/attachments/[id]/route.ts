/**
 * Access-controlled attachment download. No public URL: a session is required and
 * ticket-linked files are department-scoped to the ticket's department.
 */
import { isResponse, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { getAttachment } from '@/lib/attachments';
import { isInlineSafeMime } from '@/lib/upload-safety';
import { getKnowledgeEntryDept } from '@/lib/knowledge';
import { getTicket } from '@/lib/tickets';
import { storage } from '@/lib/storage';

// Access-controlled download. requireUser is the gate, but department isolation
// also applies: a ticket-linked attachment is only served to a member of that
// ticket's department. There is no public/guessable URL. Images render inline
// (for previews); everything else downloads.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const att = await getAttachment(params.id);
  if (!att) return new Response('Not found', { status: 404 });

  // Department isolation for ticket-linked files (404, not just hidden).
  if (att.ticketId) {
    const ticket = await getTicket(att.ticketId);
    if (!ticket || !canAccessDepartment(auth, ticket.departmentId)) {
      return new Response('Not found', { status: 404 });
    }
  }

  // Same isolation for KB source/extracted images: only a member of the entry's
  // department may download them (a null department is a global entry). Mirrors
  // the read scoping in getKnowledge() so the file can't leak what the article
  // can't. (M1)
  if (att.knowledgeEntryId) {
    const entry = await getKnowledgeEntryDept(att.knowledgeEntryId);
    if (!entry || !canAccessDepartment(auth, entry.departmentId)) {
      return new Response('Not found', { status: 404 });
    }
  }

  let data: Buffer;
  try {
    data = await storage().read(att.storagePath);
  } catch {
    return new Response('File missing', { status: 404 });
  }

  // Only passive raster images and PDFs are served inline; SVG, HTML and anything
  // else is forced to download so an opened file can't run scripts in-origin.
  const inline = isInlineSafeMime(att.mime);
  const safeName = att.filename.replace(/[\r\n"]/g, '_');
  const blob = new Blob([new Uint8Array(data)]);
  const headers: Record<string, string> = {
    'Content-Type': att.mime,
    'Content-Length': String(data.length),
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`,
    'Cache-Control': 'private, max-age=300',
    'X-Content-Type-Options': 'nosniff',
  };
  // Defense-in-depth: a downloaded file that's still opened in the browser runs
  // under a locked-down policy (no scripts), neutralizing any active content.
  if (!inline) headers['Content-Security-Policy'] = "sandbox; default-src 'none'";
  return new Response(blob, { headers });
}
