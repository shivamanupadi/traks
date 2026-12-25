import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import type { TimeseriesPoint } from '@traks/shared';
import { api } from '@/lib/api';
import { cn, formatCount } from '@/lib/utils';
import { MiniBars } from '@/components/analytics/BarChart';
import { SiteFavicon } from './SiteFavicon';

type Stats = { visitors: number; pageviews: number; sessions: number };

/** One site and its day so far. */
export function SiteTile({
  site,
  stats,
  isStatsLoading,
}: {
  site: { id: string; name: string; domain: string; favicon?: string | null };
  /** Absent once loaded = the request failed, so the figures show a dash. */
  stats: Stats | undefined;
  isStatsLoading: boolean;
}): ReactElement {
  // Today's hours, matching the figures below them. 'today' is served live
  // from the site's own store, so this stays cheap per tile.
  const { data: sparkData, isLoading: sparkLoading } = useQuery({
    queryKey: ['site-analytics', site.id, 'spark', 'today'],
    queryFn: () => api.getTimeseries(site.id, 'today'),
    staleTime: 60_000,
  });
  const points = ((sparkData as any)?.data ?? []) as TimeseriesPoint[];
  const figure = (value: number | undefined): ReactElement | string =>
    value !== undefined ? (
      formatCount(value)
    ) : isStatsLoading ? (
      <span className="inline-block h-[0.7em] w-9 animate-pulse rounded bg-well" />
    ) : (
      '–'
    );

  return (
    <Link
      to="/portal/site/$siteId"
      params={{ siteId: site.id }}
      search={{} as never}
      className="t-card block min-w-0 hover:shadow-[inset_0_0_0_1px_var(--faint)]"
    >
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-well">
          <SiteFavicon favicon={site.favicon} size={24} fallbackClassName="text-soft" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px]">{site.name}</h2>
          <span className="block truncate text-soft">{site.domain}</span>
        </div>
      </div>
      <div className="mt-5 flex items-end gap-5">
        <div className="w-[104px] shrink-0">
          <b className="block text-[30px] font-bold leading-[1.15] tracking-[-0.035em] tabular-nums">
            {figure(stats?.visitors)}
          </b>
          <span className="text-soft">visitors today</span>
        </div>
        <div className={cn('min-w-0 flex-1', sparkLoading && 'animate-pulse')}>
          <MiniBars values={points.length > 0 ? points.map(p => p.visitors) : Array(24).fill(0)} />
        </div>
      </div>
      <div className="mt-4 flex gap-5 border-t border-line pt-3 text-[13px] text-soft">
        <span>
          <b className="font-semibold tabular-nums text-ink">{figure(stats?.sessions)}</b> visits
        </span>
        <span>
          <b className="font-semibold tabular-nums text-ink">{figure(stats?.pageviews)}</b>{' '}
          pageviews
        </span>
      </div>
    </Link>
  );
}
