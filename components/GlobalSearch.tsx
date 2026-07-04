'use client';

/**
 * GlobalSearch — the header search box with a live suggestions dropdown. As you
 * type (debounced), it queries the department-scoped ticket and requester search
 * and shows the top matches; picking a ticket opens it, picking a person jumps to
 * the people list. Keyboard-navigable (↑/↓/Enter/Esc). When `onQueryChange` is
 * given (on the inbox) the query is mirrored up so the list filters live too.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface TicketHit { id: string; subject: string; status: string }
interface PersonHit { id: string; name: string; email: string }
type Item = { kind: 'ticket'; hit: TicketHit } | { kind: 'person'; hit: PersonHit };

export function GlobalSearch({
  onOpenTicket,
  onNavigate,
  onQueryChange,
}: {
  onOpenTicket?: (id: string) => void;
  onNavigate?: (route: string) => void;
  onQueryChange?: (q: string) => void;
}) {
  const t = useTranslations('nav');
  const [q, setQ] = useState('');
  const [tickets, setTickets] = useState<TicketHit[]>([]);
  const [people, setPeople] = useState<PersonHit[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hi, setHi] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);

  // Debounced search of both tickets and people; mirror the query up for the
  // inbox filter when a handler is provided.
  useEffect(() => {
    onQueryChange?.(q);
    const query = q.trim();
    if (query.length < 2) { setTickets([]); setPeople([]); setLoading(false); return; }
    setLoading(true);
    const h = setTimeout(async () => {
      try {
        const [tr, pr] = await Promise.all([
          fetch(`/api/tickets?q=${encodeURIComponent(query)}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { tickets: [] })),
          fetch(`/api/requesters?q=${encodeURIComponent(query)}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { requesters: [] })),
        ]);
        setTickets((tr.tickets ?? []).slice(0, 6));
        setPeople((pr.requesters ?? []).slice(0, 4));
        setOpen(true);
        setHi(-1);
      } catch {
        setTickets([]); setPeople([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(h);
  }, [q, onQueryChange]);

  // Close on outside click.
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const items: Item[] = [
    ...tickets.map((hit) => ({ kind: 'ticket' as const, hit })),
    ...people.map((hit) => ({ kind: 'person' as const, hit })),
  ];

  function choose(item: Item) {
    if (item.kind === 'ticket') onOpenTicket?.(item.hit.id);
    else onNavigate?.('requesters');
    setOpen(false);
    setQ('');
    setTickets([]);
    setPeople([]);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) { setOpen(true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((i) => Math.min(items.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter') { const pick = items[hi] ?? items[0]; if (pick) { e.preventDefault(); choose(pick); } }
    else if (e.key === 'Escape') { setOpen(false); }
  }

  const showDropdown = open && q.trim().length >= 2;

  return (
    <div className="topbar__search gsearch" ref={boxRef}>
      <Icon n="search" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => items.length && setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={t('searchPlaceholder')}
        role="combobox"
        aria-expanded={showDropdown}
        aria-controls="gsearch-list"
      />
      {showDropdown && (
        <div className="gsearch__menu" id="gsearch-list" role="listbox">
          {loading && items.length === 0 && <div className="gsearch__empty">{t('searching')}</div>}
          {!loading && items.length === 0 && <div className="gsearch__empty">{t('noResults')}</div>}
          {tickets.length > 0 && <div className="gsearch__group">{t('searchTickets')}</div>}
          {items.map((item, idx) => {
            if (item.kind !== 'ticket') return null;
            return (
              <button
                key={`t-${item.hit.id}`}
                type="button"
                role="option"
                aria-selected={hi === idx}
                className={'gsearch__item' + (hi === idx ? ' gsearch__item--hi' : '')}
                onMouseEnter={() => setHi(idx)}
                onMouseDown={(e) => { e.preventDefault(); choose(item); }}
              >
                <span className="gsearch__id">{item.hit.id}</span>
                <span className="gsearch__label">{item.hit.subject}</span>
                <StatusBadge status={item.hit.status} />
              </button>
            );
          })}
          {people.length > 0 && <div className="gsearch__group">{t('searchPeople')}</div>}
          {items.map((item, idx) => {
            if (item.kind !== 'person') return null;
            return (
              <button
                key={`p-${item.hit.id}`}
                type="button"
                role="option"
                aria-selected={hi === idx}
                className={'gsearch__item' + (hi === idx ? ' gsearch__item--hi' : '')}
                onMouseEnter={() => setHi(idx)}
                onMouseDown={(e) => { e.preventDefault(); choose(item); }}
              >
                <Icon n="contact" size={14} />
                <span className="gsearch__label">{item.hit.name}</span>
                <span className="gsearch__sub">{item.hit.email}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
