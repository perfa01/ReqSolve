/** Admin-defined custom fields. Server-only.
 * Definitions live here; per-ticket values are stored in tickets.customFields. */

import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { customFields } from './db/schema';

/** Supported input types for an admin-defined custom field. */
export type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox';
/** All field types, in UI display order. */
export const FIELD_TYPES: FieldType[] = ['text', 'textarea', 'number', 'select', 'checkbox'];

/** A custom-field definition (admin-configured); per-ticket values live on the ticket. */
export interface CustomFieldDef {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  options: string[];
  required: boolean;
  showOnForm: boolean;
  isActive: boolean;
  position: number;
}

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || `field_${Date.now()}`;
}

function toField(r: typeof customFields.$inferSelect): CustomFieldDef {
  return {
    id: r.id, key: r.key, label: r.label, type: r.type as FieldType,
    options: (r.options as string[]) ?? [], required: r.required, showOnForm: r.showOnForm,
    isActive: r.isActive, position: r.position,
  };
}

/** All custom-field definitions in display order. */
export async function listCustomFields(): Promise<CustomFieldDef[]> {
  return (await db.select().from(customFields).orderBy(asc(customFields.position), asc(customFields.label))).map(toField);
}
/** Active definitions only — those shown on tickets/forms. */
export async function listActiveCustomFields(): Promise<CustomFieldDef[]> {
  return (await listCustomFields()).filter((f) => f.isActive);
}

/** Creates a field, deriving a unique key from the label and appending it last. */
export async function createCustomField(input: { label: string; type?: FieldType; options?: string[]; required?: boolean; showOnForm?: boolean }): Promise<CustomFieldDef> {
  const [{ value: maxPos }] = await db.select({ value: sql<number>`coalesce(max(${customFields.position}), -1)` }).from(customFields);
  let key = slugify(input.label);
  // Ensure uniqueness.
  const existing = new Set((await db.select({ key: customFields.key }).from(customFields)).map((r) => r.key));
  if (existing.has(key)) { let i = 2; while (existing.has(`${key}_${i}`)) i++; key = `${key}_${i}`; }
  const [r] = await db.insert(customFields).values({
    key,
    label: input.label.trim(),
    type: input.type ?? 'text',
    options: input.options ?? [],
    required: input.required ?? false,
    showOnForm: input.showOnForm ?? true,
    position: Number(maxPos) + 1,
  }).returning();
  return toField(r);
}

/** Applies a partial update (key is immutable); no-op patch returns the current row. */
export async function updateCustomField(id: string, patch: { label?: string; type?: FieldType; options?: string[]; required?: boolean; showOnForm?: boolean; isActive?: boolean; position?: number }): Promise<CustomFieldDef | null> {
  const set: Record<string, unknown> = {};
  if (patch.label !== undefined) set.label = patch.label.trim();
  if (patch.type !== undefined) set.type = patch.type;
  if (patch.options !== undefined) set.options = patch.options;
  if (patch.required !== undefined) set.required = patch.required;
  if (patch.showOnForm !== undefined) set.showOnForm = patch.showOnForm;
  if (patch.isActive !== undefined) set.isActive = patch.isActive;
  if (patch.position !== undefined) set.position = patch.position;
  if (Object.keys(set).length === 0) { const [r] = await db.select().from(customFields).where(eq(customFields.id, id)); return r ? toField(r) : null; }
  const [r] = await db.update(customFields).set(set).where(eq(customFields.id, id)).returning();
  return r ? toField(r) : null;
}

/** Deletes a field definition (existing ticket values are left untouched). */
export async function deleteCustomField(id: string): Promise<{ ok: boolean }> {
  await db.delete(customFields).where(eq(customFields.id, id));
  return { ok: true };
}

/** Coerces/validates submitted values against active definitions; returns only known keys. */
export async function sanitizeCustomValues(input: Record<string, unknown> | undefined): Promise<Record<string, unknown>> {
  if (!input) return {};
  const defs = await listActiveCustomFields();
  const out: Record<string, unknown> = {};
  for (const f of defs) {
    if (!(f.key in input)) continue;
    const v = input[f.key];
    if (f.type === 'checkbox') out[f.key] = !!v;
    else if (f.type === 'number') { const n = Number(v); if (!isNaN(n)) out[f.key] = n; }
    else if (f.type === 'select') { if (typeof v === 'string' && f.options.includes(v)) out[f.key] = v; }
    else if (typeof v === 'string') out[f.key] = v.slice(0, 5000);
  }
  return out;
}
