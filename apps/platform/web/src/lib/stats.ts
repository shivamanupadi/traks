import type { QueryClient, UseQueryOptions } from '@tanstack/react-query';
import type { MainStats, PeriodParam, TimeseriesPoint } from '@traks/shared';
import type { StatsApi } from '@/lib/publicApi';

/** Filter key of an unfiltered view: what the bundle's panels are cached under. */
export const NO_FILTERS = '{}';

/**
 * Auto-poll only 'today' - it's served live from the site's Durable Object
 * (millisecond queries, zero ingest delay), so a 15s poll gives a live feel
 * at negligible cost. Historical periods barely change and are covered by
 * staleTime + the manual refresh button.
 */
export function refetchIntervalFor(period: PeriodParam): number | false {
  return period === 'today' ? 15_000 : false;
}

/** Longer periods change less often, so they stay fresh for longer. */
export function staleTimeFor(period: PeriodParam): number {
  switch (period) {
    case 'today':
      return 15_000;
    case '7d':
      return 60_000;
    case '30d':
      return 120_000;
    default:
      return 300_000;
  }
}

/** /stats/all: seven panels in one round trip. */
export interface Bundle {
  main: MainStats;
  timeseries: TimeseriesPoint[];
  pages: unknown[];
  referrers: unknown[];
  locations: unknown[];
  browsers: unknown[];
  os: unknown[];
}

const PANELS: [readonly string[], keyof Bundle][] = [
  [['main'], 'main'],
  [['timeseries'], 'timeseries'],
  [['pages', 'top'], 'pages'],
  [['referrers'], 'referrers'],
  [['locations', 'country'], 'locations'],
  [['devices', 'browser'], 'browsers'],
  [['devices', 'os'], 'os'],
];

/**
 * The whole unfiltered view as one query. Each panel's cache entry is written
 * inside the fetch, before the bundle itself resolves, so a panel that is
 * waiting on the bundle always finds its rows and never sends a second
 * request. Period and site come from the closure, so a slow answer for the
 * last period can only ever fill the last period's entries.
 */
export function bundleQuery(
  client: QueryClient,
  statsApi: StatsApi,
  siteId: string,
  period: PeriodParam
): Pick<UseQueryOptions<Bundle>, 'staleTime'> & {
  queryKey: readonly unknown[];
  queryFn: () => Promise<Bundle>;
} {
  return {
    queryKey: ['site-analytics', siteId, 'all', period],
    staleTime: staleTimeFor(period),
    queryFn: async () => {
      const { data } = (await statsApi.getAllStats(siteId, period)) as { data: Bundle };
      for (const [key, field] of PANELS) {
        client.setQueryData(['site-analytics', siteId, ...key, period, NO_FILTERS], {
          data: data[field],
        });
      }
      return data;
    },
  };
}
