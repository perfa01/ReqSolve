'use client';

/**
 * SlaScreen — admin configuration for SLA plans and business-hours calendars.
 * SLA plans carry response/resolution targets (stored in minutes, edited in
 * hours) and optionally reference a business-hours schedule; calendars define
 * per-weekday working windows plus holiday dates. Backed by /api/sla-plans and
 * /api/business-hours.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface Plan { id: string; name: string; responseMinutes: number | null; resolutionMinutes: number | null; businessHoursId: string | null }
interface BH { id: string; name: string; schedule: Record<string, [string, string][]>; holidays: string[] }

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

// Storage is in minutes but the UI edits in hours: mins() formats for display,
// toMins() parses back (rounded to whole minutes; blank/invalid -> null).
function mins(v: number | null): string { return v == null ? '' : String(Math.round((v / 60) * 100) / 100); }
function toMins(h: string): number | null { const n = parseFloat(h); return isNaN(n) ? null : Math.round(n * 60); }

/** SLA plans + business-hours admin screen. */
export function SlaScreen() {
  const t = useTranslations('sla');
  const { toast } = useToast();
  const confirm = useConfirm();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [bhs, setBhs] = useState<BH[]>([]);
  const [newPlan, setNewPlan] = useState('');
  const [newBh, setNewBh] = useState('');

  async function load() {
    const [p, b] = await Promise.all([
      fetch('/api/sla-plans', { cache: 'no-store' }),
      fetch('/api/business-hours', { cache: 'no-store' }),
    ]);
    if (p.ok) setPlans((await p.json()).plans);
    if (b.ok) setBhs((await b.json()).businessHours);
  }
  useEffect(() => { load(); }, []);

  async function patchPlan(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/sla-plans/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('couldNotSave'), 'error'); return; }
    await load();
  }
  async function addPlan() {
    if (!newPlan.trim()) return;
    const res = await fetch('/api/sla-plans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newPlan.trim(), resolutionMinutes: 24 * 60 }) });
    if (res.ok) { setNewPlan(''); await load(); toast(t('planAdded'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotAdd'), 'error');
  }
  async function removePlan(p: Plan) {
    if (!(await confirm({ title: t('deletePlanTitle'), message: t('deleteConfirm', { name: p.name }), confirmLabel: t('delete'), danger: true }))) return;
    const res = await fetch(`/api/sla-plans/${p.id}`, { method: 'DELETE' });
    if (res.ok) { await load(); toast(t('deleted'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotDelete'), 'error');
  }

  async function patchBh(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/business-hours/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('couldNotSave'), 'error'); return; }
    await load();
  }
  async function addBh() {
    if (!newBh.trim()) return;
    const res = await fetch('/api/business-hours', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newBh.trim() }) });
    if (res.ok) { setNewBh(''); await load(); toast(t('scheduleAdded'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotAdd'), 'error');
  }
  async function removeBh(b: BH) {
    if (!(await confirm({ title: t('deleteScheduleTitle'), message: t('deleteConfirm', { name: b.name }), confirmLabel: t('delete'), danger: true }))) return;
    const res = await fetch(`/api/business-hours/${b.id}`, { method: 'DELETE' });
    if (res.ok) { await load(); toast(t('deleted'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('couldNotDelete'), 'error');
  }

  // Enabling a day seeds a default 09:00–17:00 window; disabling drops the key entirely.
  function toggleDay(b: BH, day: string) {
    const sched = { ...b.schedule };
    if (sched[day]?.length) delete sched[day];
    else sched[day] = [['09:00', '17:00']];
    patchBh(b.id, { schedule: sched });
  }
  function setWindow(b: BH, day: string, idx: 0 | 1, value: string) {
    const sched = { ...b.schedule };
    const win = [...(sched[day]?.[0] ?? ['09:00', '17:00'])] as [string, string];
    win[idx] = value;
    sched[day] = [win];
    patchBh(b.id, { schedule: sched });
  }

  const bhOptions = [{ value: '', label: t('calendarTime') }, ...bhs.map((b) => ({ value: b.id, label: b.name }))];

  return (
    <div className="settings-screen" style={{ maxWidth: 760 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('plansTitle')}</h2>
        <p className="settings-hint">{t('plansIntro')}</p>
      </div>

      <div className="settings-section">
        <div className="rules-list">
          {plans.map((p) => (
            <div className="active-rule" key={p.id}>
              <div className="active-rule__top">
                <input className="tv-input" defaultValue={p.name} onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && patchPlan(p.id, { name: e.target.value.trim() })} style={{ maxWidth: 200 }} />
                <IconButton label={t('delete')} size="sm" onClick={() => removePlan(p)}><Icon n="trash-2" size={15} /></IconButton>
              </div>
              <div style={{ display: 'flex', gap: 14, marginTop: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ maxWidth: 120 }}>
                  <Input label={t('responseHours')} type="number" defaultValue={mins(p.responseMinutes)} onBlur={(e) => patchPlan(p.id, { responseMinutes: toMins(e.target.value) })} />
                </div>
                <div style={{ maxWidth: 120 }}>
                  <Input label={t('resolutionHours')} type="number" defaultValue={mins(p.resolutionMinutes)} onBlur={(e) => patchPlan(p.id, { resolutionMinutes: toMins(e.target.value) })} />
                </div>
                <div style={{ minWidth: 200 }}>
                  <Select label={t('businessHours')} value={p.businessHoursId ?? ''} onChange={(e) => patchPlan(p.id, { businessHoursId: e.target.value || null })} options={bhOptions} />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 14 }}>
          <div style={{ flex: 1, maxWidth: 240 }}><Input label={t('newPlan')} value={newPlan} onChange={(e) => setNewPlan(e.target.value)} placeholder={t('newPlanPlaceholder')} /></div>
          <Button variant="primary" onClick={addPlan} disabled={!newPlan.trim()} leadingIcon={<Icon n="plus" size={16} />}>{t('add')}</Button>
        </div>
      </div>

      <div className="settings-section" style={{ borderBottom: 'none' }}>
        <h2 className="settings-section__title">{t('businessHoursTitle')}</h2>
        <p className="settings-hint">{t('businessHoursIntro')}</p>
        <div className="rules-list">
          {bhs.map((b) => (
            <div className="active-rule" key={b.id}>
              <div className="active-rule__top">
                <input className="tv-input" defaultValue={b.name} onBlur={(e) => e.target.value.trim() && e.target.value !== b.name && patchBh(b.id, { name: e.target.value.trim() })} style={{ maxWidth: 240 }} />
                <IconButton label={t('delete')} size="sm" onClick={() => removeBh(b)}><Icon n="trash-2" size={15} /></IconButton>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                {DAY_KEYS.map((dk) => {
                  const win = b.schedule[dk]?.[0];
                  const on = !!win;
                  return (
                    <div key={dk} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: 90 }}>
                        <input type="checkbox" checked={on} onChange={() => toggleDay(b, dk)} /> {t(`days.${dk}`)}
                      </label>
                      {on && (
                        <>
                          <input type="time" className="tv-input" value={win[0]} onChange={(e) => setWindow(b, dk, 0, e.target.value)} style={{ width: 120 }} />
                          <span className="settings-hint" style={{ margin: 0 }}>{t('to')}</span>
                          <input type="time" className="tv-input" value={win[1]} onChange={(e) => setWindow(b, dk, 1, e.target.value)} style={{ width: 120 }} />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <div style={{ maxWidth: 420, marginTop: 10 }}>
                <Input label={t('holidays')} defaultValue={b.holidays.join(', ')} placeholder="2026-12-25, 2027-01-01" onBlur={(e) => patchBh(b.id, { holidays: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 14 }}>
          <div style={{ flex: 1, maxWidth: 240 }}><Input label={t('newSchedule')} value={newBh} onChange={(e) => setNewBh(e.target.value)} placeholder={t('newSchedulePlaceholder')} /></div>
          <Button variant="primary" onClick={addBh} disabled={!newBh.trim()} leadingIcon={<Icon n="plus" size={16} />}>{t('add')}</Button>
        </div>
      </div>
    </div>
  );
}
