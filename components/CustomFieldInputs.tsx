'use client';

/**
 * Shared renderer that turns a list of custom-field definitions into the right
 * form control per field `type` (text, textarea, number, checkbox, select),
 * driving them off a flat values map. Used wherever tickets/requesters expose
 * admin-defined custom fields.
 */

import { useTranslations } from 'next-intl';
import { Input, Textarea } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';

/** One admin-defined custom field; `type` selects the control and `options`
 *  supplies choices for select fields. `key` is the stable values-map key. */
export interface CustomFieldDef { id: string; key: string; label: string; type: string; options: string[]; required: boolean; showOnForm: boolean }

/** Renders inputs for a set of custom-field definitions against a values map. */
export function CustomFieldInputs({
  fields,
  values,
  onChange,
}: {
  fields: CustomFieldDef[];
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
}) {
  const t = useTranslations('customFields');
  if (fields.length === 0) return null;
  return (
    <>
      {fields.map((f) => {
        const v = values[f.key];
        const label = f.required ? `${f.label} *` : f.label;
        if (f.type === 'textarea') return <Textarea key={f.id} label={label} value={(v as string) ?? ''} onChange={(e) => onChange(f.key, e.target.value)} rows={3} />;
        if (f.type === 'number') return <Input key={f.id} label={label} type="number" value={v == null ? '' : String(v)} onChange={(e) => onChange(f.key, e.target.value === '' ? null : Number(e.target.value))} />;
        if (f.type === 'checkbox') return (
          <label key={f.id} className="settings-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <input type="checkbox" checked={!!v} onChange={(e) => onChange(f.key, e.target.checked)} /> {label}
          </label>
        );
        if (f.type === 'select') return <Select key={f.id} label={label} value={(v as string) ?? ''} onChange={(e) => onChange(f.key, e.target.value)} options={[{ value: '', label: t('selectPlaceholder') }, ...f.options.map((o) => ({ value: o, label: o }))]} />;
        return <Input key={f.id} label={label} value={(v as string) ?? ''} onChange={(e) => onChange(f.key, e.target.value)} />;
      })}
    </>
  );
}
