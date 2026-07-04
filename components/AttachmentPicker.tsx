'use client';

/**
 * AttachmentPicker — a paperclip button plus a live list of files being uploaded
 * to /api/attachments. Uploads run via XHR for per-file progress; the parent owns
 * the UploadItem[] state and reads finished server ids through uploadedIds().
 */

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useToast } from '@/components/ui/Toast';

/** One file tracked by the picker, from selection through upload to done/error. */
export interface UploadItem {
  tempId: string;
  id?: string; // server attachment id once uploaded
  filename: string;
  size: number;
  progress: number; // 0–100
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

/** Server attachment ids for items that finished uploading; used by parents on submit. */
export function uploadedIds(items: UploadItem[]): string[] {
  return items.filter((i) => i.status === 'done' && i.id).map((i) => i.id!);
}

/** Format a byte count as a short human-readable size (B/KB/MB). */
function humanSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Uploads files to /api/attachments with per-file progress; parent owns the list. */
export function AttachmentPicker({
  items,
  onChange,
  label,
}: {
  items: UploadItem[];
  onChange: (items: UploadItem[]) => void;
  label?: string;
}) {
  const t = useTranslations('attach');
  const { toast } = useToast();
  const resolvedLabel = label ?? t('attach');
  const inputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  function patch(tempId: string, change: Partial<UploadItem>) {
    onChange(itemsRef.current.map((i) => (i.tempId === tempId ? { ...i, ...change } : i)));
  }

  function upload(file: File) {
    const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const next: UploadItem = { tempId, filename: file.name, size: file.size, progress: 0, status: 'uploading' };
    onChange([...itemsRef.current, next]);

    const form = new FormData();
    form.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/attachments');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) patch(tempId, { progress: Math.round((e.loaded / e.total) * 100) });
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const d = JSON.parse(xhr.responseText);
          patch(tempId, { status: 'done', progress: 100, id: d.attachment.id });
        } catch {
          patch(tempId, { status: 'error', error: t('badResponse') });
        }
      } else {
        let msg = t('uploadFailed');
        try { msg = JSON.parse(xhr.responseText).error || msg; } catch { /* ignore */ }
        patch(tempId, { status: 'error', error: msg });
        toast(`${file.name}: ${msg}`, 'error');
      }
    };
    xhr.onerror = () => {
      patch(tempId, { status: 'error', error: t('networkError') });
      toast(`${file.name}: ${t('uploadFailedShort')}`, 'error');
    };
    xhr.send(form);
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    files.forEach(upload);
    e.target.value = ''; // allow re-selecting the same file
  }

  return (
    <div className="attach">
      <input ref={inputRef} type="file" multiple hidden onChange={onPick} />
      <IconButton label={resolvedLabel} onClick={() => inputRef.current?.click()}>
        <Icon n="paperclip" />
      </IconButton>
      {items.length > 0 && (
        <ul className="attach__list">
          {items.map((it) => (
            <li key={it.tempId} className={'attach__chip' + (it.status === 'error' ? ' attach__chip--error' : '')}>
              <Icon n={it.status === 'error' ? 'x' : 'paperclip'} size={13} />
              <span className="attach__name" title={it.filename}>{it.filename}</span>
              <span className="attach__size">
                {it.status === 'uploading' ? `${it.progress}%` : it.status === 'error' ? (it.error || t('failed')) : humanSize(it.size)}
              </span>
              {it.status === 'uploading' && <span className="attach__bar"><span style={{ width: `${it.progress}%` }} /></span>}
              <button className="attach__remove" aria-label={t('remove')} onClick={() => onChange(itemsRef.current.filter((x) => x.tempId !== it.tempId))}>
                <Icon n="x" size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
