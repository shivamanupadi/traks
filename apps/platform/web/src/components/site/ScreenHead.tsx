import { lazy, Suspense, useState, type ReactElement, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  Bookmark,
  BookmarkPlus,
  Code2,
  Ellipsis,
  Filter,
  Pencil,
  RefreshCw,
  Share2,
  Trash2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import type { SegmentDef } from '@traks/shared';
import type { AnalyticsFilters } from '@/lib/api';
import { describeFilter, FILTER_LABELS } from '@/lib/filters';
import { periodLabel } from '@/lib/periods';
import { segmentsQuery } from '@/lib/queries';
import { useSite } from '@/lib/site';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FilterChips } from '@/components/analytics/FilterChips';
import { PeriodPicker } from '@/components/layout/PeriodPicker';

const FilterValues = lazy(() => import('./FilterValues').then(m => ({ default: m.FilterValues })));

const SQUARE =
  'grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] shadow-[inset_0_0_0_1px_var(--line)] hover:bg-well';
const ITEM_ICON = 'h-[17px] w-[17px] shrink-0 text-soft';

/** Dimensions the filter menu offers. Properties are picked on Events. */
const DIMENSIONS: (keyof AnalyticsFilters)[] = [
  'page',
  'source',
  'country',
  'region',
  'city',
  'device',
  'browser',
  'os',
  'utmSource',
  'utmMedium',
  'utmCampaign',
];

/**
 * Top of every site screen: what the numbers say, and the controls that
 * change them. `title` is undefined while its number loads.
 */
export function ScreenHead({
  title,
  eyebrow,
  actions,
  dated = true,
}: {
  title: ReactNode | undefined;
  /** Replaces "domain, period". */
  eyebrow?: ReactNode;
  /** The screen's own buttons, before the shared ones. */
  actions?: ReactNode;
  /** Shows the date, filter and refresh controls. */
  dated?: boolean;
}): ReactElement {
  const {
    site,
    shared,
    period,
    setPeriod,
    filters,
    hasFilters,
    removeFilter,
    setPropFilter,
    replaceFilters,
    refresh,
    refreshing,
    openDialog,
  } = useSite();

  return (
    <>
      <div
        className={cn(
          'mb-[26px] flex items-end gap-x-5 gap-y-4',
          // Only the menu to show: it sits beside the title at any width.
          (dated || actions) && 'flex-wrap'
        )}
      >
        <div className={cn('min-w-0', dated || actions ? 'flex-[1_1_340px]' : 'flex-1')}>
          <div className="mb-[5px] flex min-h-[20px] items-center gap-2 text-soft">
            {eyebrow ?? (
              <span className="truncate">
                {site ? `${site.domain}, ${periodLabel(period).toLowerCase()}` : ' '}
              </span>
            )}
          </div>
          {title === undefined ? (
            <h1 aria-busy="true">
              <span className="inline-block h-[0.8em] w-[min(340px,80%)] animate-pulse rounded-lg bg-well" />
            </h1>
          ) : (
            <h1>{title}</h1>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Phones: the shared controls keep one row, the screen's own go under. */}
          {actions && (
            <div className="flex items-center gap-2 max-sm:order-last max-sm:w-full">{actions}</div>
          )}
          {dated && (
            <>
              <PeriodPicker value={period} onChange={setPeriod} allowCustom={!shared} />
              <FilterMenu />
              <button
                onClick={() => void refresh()}
                aria-label="Refresh data"
                title="Refresh data"
                className={SQUARE}
              >
                <RefreshCw
                  className={cn('h-[17px] w-[17px]', refreshing && 'animate-spin')}
                  strokeWidth={1.8}
                />
              </button>
            </>
          )}
          {!shared && <SiteMenu />}
        </div>
      </div>
      {dated && hasFilters && (
        <div className="-mt-2 mb-[22px]">
          <FilterChips
            filters={filters}
            onRemove={removeFilter}
            onRemoveProp={key => setPropFilter(key, null)}
            onClear={() => replaceFilters({})}
          >
            {!shared && (
              <button
                onClick={() => openDialog({ kind: 'segment' })}
                className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] px-3 text-[13.5px] font-semibold text-soft hover:bg-well hover:text-ink"
              >
                <BookmarkPlus className="h-4 w-4" strokeWidth={1.8} />
                Save as segment
              </button>
            )}
          </FilterChips>
        </div>
      )}
    </>
  );
}

function FilterMenu(): ReactElement {
  const { siteId, shared, filters, setFilter, replaceFilters } = useSite();
  const [open, setOpen] = useState(false);
  const [dim, setDim] = useState<keyof AnalyticsFilters | null>(null);
  // Listed only once the menu opens: the closed button doesn't need them.
  const segmentsQ = useQuery({ ...segmentsQuery(siteId), enabled: open && !shared });
  const segments = ((segmentsQ.data as any)?.data ?? []) as SegmentDef[];

  return (
    <DropdownMenu
      open={open}
      onOpenChange={next => {
        setDim(null);
        setOpen(next);
      }}
    >
      <DropdownMenuTrigger
        aria-expanded={open}
        className="inline-flex h-[38px] items-center gap-[7px] rounded-[11px] px-3.5 font-semibold shadow-[inset_0_0_0_1px_var(--line)] hover:bg-well"
      >
        <Filter className="h-[17px] w-[17px]" strokeWidth={1.8} />
        Filter
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[260px]">
        {dim ? (
          <>
            <button
              autoFocus
              onClick={() => setDim(null)}
              className="flex min-h-[38px] w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left hover:bg-well"
            >
              <ArrowLeft className={ITEM_ICON} strokeWidth={1.8} />
              {FILTER_LABELS[dim]}
            </button>
            <DropdownMenuSeparator />
            <Suspense fallback={<p className="px-2.5 py-2 text-soft">Loading…</p>}>
              <FilterValues
                dim={dim}
                selected={filters[dim]}
                onPick={value => {
                  setFilter(dim, value);
                  setOpen(false);
                }}
              />
            </Suspense>
          </>
        ) : (
          <>
            {!shared && (
              <>
                <DropdownMenuLabel>Saved segments</DropdownMenuLabel>
                {segmentsQ.isPending ? (
                  <p className="px-2.5 pb-2 text-[13px] text-soft">Loading…</p>
                ) : segmentsQ.isError ? (
                  <p className="px-2.5 pb-2 text-[13px] text-dn">
                    Couldn&rsquo;t load your segments.
                  </p>
                ) : segments.length === 0 ? (
                  <p className="px-2.5 pb-2 text-[13px] text-soft">
                    Filter by anything, then save it to use again.
                  </p>
                ) : (
                  segments.map(s => (
                    <DropdownMenuItem key={s.id} onClick={() => replaceFilters(s.filters)}>
                      <Bookmark className={ITEM_ICON} strokeWidth={1.8} />
                      <span className="min-w-0">
                        <span className="block truncate">{s.name}</span>
                        <span className="block truncate text-[12.5px] text-faint">
                          {segmentText(s)}
                        </span>
                      </span>
                    </DropdownMenuItem>
                  ))
                )}
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuLabel>Show only visits by</DropdownMenuLabel>
            {DIMENSIONS.map(key => (
              <button
                key={key}
                role="menuitem"
                onClick={() => setDim(key)}
                className="flex min-h-[34px] w-full items-center justify-between gap-3 rounded-[9px] px-2.5 text-left hover:bg-well"
              >
                {FILTER_LABELS[key]}
                {filters[key] && (
                  <span className="max-w-[120px] truncate text-[12.5px] text-faint">
                    {filters[key]}
                  </span>
                )}
              </button>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** What a segment holds, on one line. */
export function segmentText(segment: SegmentDef): string {
  return Object.entries(segment.filters)
    .filter(([, v]) => v)
    .map(([k, v]) => describeFilter(k as keyof AnalyticsFilters, v as string))
    .join(' · ');
}

function SiteMenu(): ReactElement {
  const { siteId, site, canManage, openDialog } = useSite();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="More for this site" title="More" className={SQUARE}>
        <Ellipsis className="h-[17px] w-[17px]" strokeWidth={1.8} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[210px]">
        <DropdownMenuItem onClick={() => openDialog({ kind: 'install' })}>
          <Code2 className={ITEM_ICON} strokeWidth={1.8} />
          Tracking code
        </DropdownMenuItem>
        {canManage && (
          <>
            <DropdownMenuItem onClick={() => openDialog({ kind: 'share' })}>
              <Share2 className={ITEM_ICON} strokeWidth={1.8} />
              <span className="flex-1">Share</span>
              {site?.public && <span className="text-[12.5px] text-up">Public</span>}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => openDialog({ kind: 'edit' })}>
              <Pencil className={ITEM_ICON} strokeWidth={1.8} />
              Edit site
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => openDialog({ kind: 'delete' })} className="text-dn">
              <Trash2 className={cn(ITEM_ICON, 'text-dn')} strokeWidth={1.8} />
              Delete site
            </DropdownMenuItem>
          </>
        )}
        {!canManage && (
          <DropdownMenuItem asChild>
            <Link to={'/portal/site/$siteId/settings' as never} params={{ siteId } as never}>
              <Pencil className={ITEM_ICON} strokeWidth={1.8} />
              Site settings
            </Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
