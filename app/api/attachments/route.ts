/**
 * Attachment upload endpoint. Files are stored unlinked and later claimed by the
 * ticket/reply/note that references them. Session required.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { checkUpload, createAttachment } from '@/lib/attachments';
import { getSystemSettings } from '@/lib/settings/system';

// Uploads a single file (multipart/form-data, field "file"). The attachment is
// stored unlinked; it's claimed when the ticket/reply/note is created.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return error('Expected multipart form data.');
  }
  const file = form.get('file');
  if (!(file instanceof File)) return error('No file provided.');

  const check = checkUpload(file.name, file.size, (await getSystemSettings()).attachments);
  if (!check.ok) return error(check.error);

  const buffer = Buffer.from(await file.arrayBuffer());
  const meta = await createAttachment({
    buffer,
    filename: file.name,
    mime: file.type,
    uploadedBy: auth.id,
  });
  return json({ attachment: meta }, 201);
}
