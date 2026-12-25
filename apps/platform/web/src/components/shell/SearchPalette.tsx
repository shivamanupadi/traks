import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Search, X, type LucideIcon } from 'lucide-react';
import type { Period } from '@traks/shared';
import { PERIOD_NAMES } from '@/lib/periods';
import { sitesQuery } from '@/lib/queries';
import { useWorkspace } from '@/lib/workspace';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { SiteMark, useActiveSiteId } from './Sidebar';
import { HOME_NAV, SITE_NAV, SITE_SETTINGS } from './nav';

interface Result {
  id: string;
  label: string;
  hint: string;
  icon?: LucideIcon;
  favicon?: string | null;
  run: () => void;
}

/** ⌘K: jump to a screen, a site or a period by name. */
export function SearchPalette({ onClose }: { onClose: () => void }): ReactElement {
  const navigate = useNavigate();
  const siteId = useActiveSiteId();
  const { current } = useWorkspace();
  const sitesQ = useQuery(sitesQuery(current?.id));
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  const results = useMemo(() => {
    const go = (to: string, params: object = {}, search: unknown = {}): (() => void) => {
      return () => void navigate({ to, params, search } as never);
    };
    const all: Result[] = [];
    if (siteId) {
      for (const item of [...SITE_NAV.flatMap(g => g.items), SITE_SETTINGS]) {
        all.push({
          id: item.to,
          label: item.label,
          hint: 'This site',
          icon: item.icon,
          run: go(item.to, { siteId }, (prev: unknown) => prev),
        });
      }
    }
    const sites = ((sitesQ.data as any)?.data ?? []) as {
      id: string;
      name: string;
      domain: string;
      favicon?: string | null;
    }[];
    for (const s of sites) {
      if (s.id === siteId) continue;
      all.push({
        id: s.id,
        label: s.name || s.domain,
        hint: s.domain,
        favicon: s.favicon ?? null,
        run: go('/portal/site/$siteId', { siteId: s.id }),
      });
    }
    if (siteId) {
      for (const [period, label] of Object.entries(PERIOD_NAMES) as [Period, string][]) {
        all.push({
          id: `period:${period}`,
          label,
          hint: 'Dates',
          icon: Calendar,
          run: () =>
            void navigate({
              to: '.',
              search: (prev: object) => ({ ...prev, period }),
              replace: true,
            } as never),
        });
      }
    }
    for (const item of HOME_NAV.flatMap(g => g.items)) {
      if (item.ownerOnly && current?.role !== 'owner') continue;
      all.push({
        id: item.to,
        label: item.label,
        hint: 'Traks',
        icon: item.icon,
        run: go(item.to),
      });
    }
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter(r => {
      const text = `${r.label} ${r.hint}`.toLowerCase();
      return words.every(w => text.includes(w));
    });
  }, [siteId, sitesQ.data, query, navigate, current?.role]);

  useEffect(() => setAt(0), [query]);
  useEffect(() => {
    list.current?.children[at]?.scrollIntoView({ block: 'nearest' });
  }, [at]);

  const run = (r: Result | undefined): void => {
    if (!r) return;
    onClose();
    r.run();
  };

  return (
    <Dialog open dismissable onOpenChange={onClose}>
      <DialogContent className="max-w-[560px]">
        <div className="flex items-center gap-3 border-b border-line px-5">
          <Search className="h-[18px] w-[18px] shrink-0 text-faint" strokeWidth={1.8} />
          <input
            autoFocus
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
              if (step) {
                e.preventDefault();
                setAt(i => Math.max(0, Math.min(results.length - 1, i + step)));
              } else if (e.key === 'Enter') run(results[at]);
            }}
            role="combobox"
            aria-expanded
            aria-controls="palette-results"
            aria-activedescendant={results[at] ? `palette-${at}` : undefined}
            aria-label="Search screens, sites and dates"
            placeholder="Go to a screen, site or date"
            className="h-14 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint"
          />
          <kbd className="rounded-[7px] bg-well px-2 py-0.5 font-sans text-[12.5px] text-soft max-sm:hidden">
            esc
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="-mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-soft sm:hidden"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>
        <div
          ref={list}
          id="palette-results"
          role="listbox"
          aria-label="Results"
          className="max-h-[min(420px,60vh)] overflow-y-auto p-2"
        >
          {results.map((r, i) => (
            <div
              key={r.id}
              id={`palette-${i}`}
              role="option"
              aria-selected={i === at}
              onClick={() => run(r)}
              onMouseMove={() => setAt(i)}
              className={cn(
                'flex min-h-[42px] cursor-pointer items-center gap-3 rounded-[10px] px-3',
                i === at && 'bg-well'
              )}
            >
              {r.icon ? (
                <span className="grid h-7 w-7 place-items-center text-soft">
                  <r.icon className="h-[17px] w-[17px]" strokeWidth={1.8} />
                </span>
              ) : (
                <SiteMark favicon={r.favicon} className="h-7 w-7" />
              )}
              <span className="min-w-0 flex-1 truncate font-semibold">{r.label}</span>
              <span className="truncate text-[13px] text-faint">{r.hint}</span>
            </div>
          ))}
          {results.length === 0 && (
            <p className="px-3 py-8 text-center text-soft">Nothing called “{query}”</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
