import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient, type Query, type QueryKey } from '@tanstack/react-query';
import {
  isPreset,
  MAX_PROP_FILTERS,
  propsFilterValue,
  type FunnelDef,
  type GoalStat,
  type PeriodParam,
  type PublicSiteInfo,
  type SegmentFilters,
} from '@traks/shared';
import { api, ApiError, type AnalyticsFilters } from '@/lib/api';
import { publicStatsApi, type StatsApi } from '@/lib/publicApi';
import { FILTER_LABELS } from '@/lib/filters';
import { siteQuery } from '@/lib/queries';
import { propsSearch, type SiteSearch } from '@/lib/siteSearch';
import { bundleQuery, refetchIntervalFor, staleTimeFor, NO_FILTERS } from '@/lib/stats';
import { useRealtime, type RealtimeState } from '@/lib/useRealtime';

export interface SiteInfo {
  id?: string;
  name: string;
  domain: string;
  favicon?: string | null;
  timezone?: string;
  role?: 'owner' | 'member';
  public?: boolean;
  publicGoals?: boolean;
  publicFunnels?: boolean;
  publicEvents?: boolean;
  apiKeys?: { key: string }[];
}

/** Everything the site's screens can open, so any of them can ask for any. */
export type SiteDialog =
  | { kind: 'install' }
  | { kind: 'edit' }
  | { kind: 'delete' }
  | { kind: 'share' }
  | { kind: 'segment' }
  | { kind: 'goals' }
  | {
      kind: 'goal';
      goal: Omit<GoalStat, 'uniques' | 'events' | 'conversionRate'> | null;
      draft?: any;
    }
  | { kind: 'funnels' }
  | { kind: 'funnel'; funnel: FunnelDef | null; draft?: Omit<FunnelDef, 'id'> };

interface SiteContextValue {
  siteId: string;
  /** Set on a public share page; null in the signed-in app. */
  shared: PublicSiteInfo | null;
  statsApi: StatsApi;
  site: SiteInfo | undefined;
  /** Owners only. False until the site has loaded with an owner role. */
  canManage: boolean;
  realtime: RealtimeState;

  period: PeriodParam;
  setPeriod: (period: PeriodParam) => void;

  filters: AnalyticsFilters;
  filterKey: string;
  hasFilters: boolean;
  setFilter: (key: keyof AnalyticsFilters, value: string) => void;
  removeFilter: (key: keyof AnalyticsFilters) => void;
  /** Set one custom property of the props filter, or drop it with null. */
  setPropFilter: (key: string, value: string | null) => void;
  /** Replace the whole filter set (a saved segment, or nothing). */
  replaceFilters: (filters: SegmentFilters) => void;

  refresh: () => Promise<void>;
  refreshing: boolean;

  dialog: SiteDialog | null;
  openDialog: (dialog: SiteDialog | null) => void;

  /** The funnel on screen; kept while moving between screens. */
  funnelId: string | null;
  setFunnelId: (id: string | null) => void;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used within SiteProvider');
  return ctx;
}

const FILTER_KEYS = Object.keys(FILTER_LABELS) as (keyof AnalyticsFilters)[];

export function SiteProvider({
  siteId,
  search,
  shared = null,
  children,
}: {
  siteId: string;
  search: SiteSearch;
  shared?: PublicSiteInfo | null;
  children: ReactNode;
}): ReactElement {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [dialog, openDialog] = useState<SiteDialog | null>(null);
  const [funnelId, setFunnelId] = useState<string | null>(null);

  // Share pages offer presets only (the public API refuses custom ranges), so
  // a hand-edited share link with one falls back to today.
  const period: PeriodParam =
    shared && search.period && !isPreset(search.period) ? 'today' : search.period || 'today';

  const filterKey = useMemo(() => {
    const out: AnalyticsFilters = {};
    for (const key of FILTER_KEYS) {
      const value = (search as Record<string, unknown>)[key];
      if (typeof value === 'string' && value) out[key] = value;
    }
    // The props filter is an object in the URL; the API takes its JSON text.
    const props = propsSearch(search.props);
    if (props) out.props = JSON.stringify(props);
    return JSON.stringify(out);
  }, [search]);
  const filters = useMemo(() => JSON.parse(filterKey) as AnalyticsFilters, [filterKey]);

  // Period and filters live in the URL of whichever screen is open.
  const update = useCallback(
    (change: (prev: Record<string, unknown>) => Record<string, unknown>) => {
      void navigate({ to: '.', search: change as never, replace: true, resetScroll: false });
    },
    [navigate]
  );

  const setPeriod = useCallback(
    (next: PeriodParam) => update(prev => ({ ...prev, period: next })),
    [update]
  );
  const setFilter = useCallback(
    (key: keyof AnalyticsFilters, value: string) => update(prev => ({ ...prev, [key]: value })),
    [update]
  );
  const removeFilter = useCallback(
    (key: keyof AnalyticsFilters) => update(prev => ({ ...prev, [key]: undefined })),
    [update]
  );
  const setPropFilter = useCallback(
    (key: string, value: string | null) =>
      update(prev => {
        let pairs = Object.entries(propsSearch(prev.props) ?? {}).filter(([k]) => k !== key);
        if (value !== null) pairs = [...pairs.slice(-(MAX_PROP_FILTERS - 1)), [key, value]];
        return {
          ...prev,
          props: pairs.length > 0 ? propsSearch(propsFilterValue(pairs)) : undefined,
        };
      }),
    [update]
  );
  const replaceFilters = useCallback(
    (next: SegmentFilters) =>
      update(prev => {
        const out = { ...prev };
        for (const key of FILTER_KEYS) {
          const value = (next as Record<string, string | undefined>)[key];
          out[key] = key === 'props' ? propsSearch(value) : value || undefined;
        }
        return out;
      }),
    [update]
  );

  // Live visitors (last 5 min): pushed from the site's DO over a WebSocket,
  // polled every 30s while the socket is down.
  const realtime = useRealtime(siteId, undefined, !shared);

  // A share page already has the site's public identity.
  const siteQ = useQuery({ ...siteQuery(siteId), enabled: !shared });
  const site: SiteInfo | undefined = shared
    ? {
        name: shared.name,
        domain: shared.domain,
        favicon: shared.favicon,
        timezone: shared.timezone,
        role: 'member',
      }
    : (siteQ.data as { data?: SiteInfo } | undefined)?.data;

  const live = realtime.status === 'live';
  const refresh = useCallback(async (): Promise<void> => {
    setRefreshing(true);
    // While the socket is live the realtime numbers are already pushed, and a
    // panel the bundle covers is refilled by the bundle's own refetch.
    const wanted = (q: Query): boolean =>
      !(live && q.queryKey[2] === 'realtime') && q.meta?.fromBundle !== true;
    await Promise.all([
      client.invalidateQueries({ queryKey: ['site-analytics', siteId], predicate: wanted }),
      client.invalidateQueries({ queryKey: ['site', siteId] }),
    ]);
    setTimeout(() => setRefreshing(false), 400);
  }, [client, siteId, live]);

  const value: SiteContextValue = {
    siteId,
    shared,
    statsApi: shared ? publicStatsApi : api,
    site,
    canManage: !shared && !!site && site.role !== 'member',
    realtime,
    period,
    setPeriod,
    filters,
    filterKey,
    hasFilters: filterKey !== NO_FILTERS,
    setFilter,
    removeFilter,
    setPropFilter,
    replaceFilters,
    refresh,
    refreshing,
    dialog,
    openDialog,
    funnelId,
    setFunnelId,
  };

  return (
    <SiteContext.Provider value={value}>
      {!shared && !site && !siteQ.isPending ? (
        <SiteMissing
          gone={!siteQ.isError || (siteQ.error instanceof ApiError && siteQ.error.status < 500)}
          onRetry={() => void siteQ.refetch()}
        />
      ) : (
        children
      )}
    </SiteContext.Provider>
  );
}

/** Only when there is no site to show at all: a failed refresh keeps the
 *  dashboard up, and an unreachable server is not a deleted site. */
function SiteMissing({ gone, onRetry }: { gone: boolean; onRetry: () => void }): ReactElement {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-md px-4 py-28 text-center">
      <h1 className="text-[24px]">{gone ? 'Site not found' : 'Couldn’t load this site'}</h1>
      <p className="mt-2 text-soft">
        {gone
          ? 'It may have been deleted, or this link points somewhere that no longer exists.'
          : 'Your instance didn’t answer. Check your connection and try again.'}
      </p>
      <button
        onClick={() => (gone ? void navigate({ to: '/portal/sites' }) : onRetry())}
        className="mt-6 inline-flex h-[38px] items-center rounded-[11px] bg-pri px-4 font-semibold text-onp"
      >
        {gone ? 'Back to sites' : 'Try again'}
      </button>
    </div>
  );
}

/* ---- Panels ---- */

interface BundleState {
  /** The bundle answers this view, so its panels never fetch or poll. */
  covers: boolean;
  /** The bundle has nothing in flight; panels may look at their own cache. */
  settled: boolean;
}

const BundleContext = createContext<BundleState>({ covers: false, settled: true });

/**
 * Loads the seven Overview panels with one request. It has no filtered form,
 * so with a filter on, or if it fails, every panel falls back to its own
 * request instead of an empty dashboard.
 */
export function BundleProvider({ children }: { children: ReactNode }): ReactElement {
  const { siteId, statsApi, period, hasFilters } = useSite();
  const client = useQueryClient();
  const options = bundleQuery(client, statsApi, siteId, period);
  const bundle = useQuery({
    ...options,
    enabled: !hasFilters,
    refetchInterval: refetchIntervalFor(period),
  });
  const covers = !hasFilters && !bundle.isError;
  const state = useMemo(
    () => ({ covers, settled: !covers || (bundle.isSuccess && !bundle.isFetching) }),
    [covers, bundle.isSuccess, bundle.isFetching]
  );
  return <BundleContext.Provider value={state}>{children}</BundleContext.Provider>;
}

export type TileCall = (args: {
  statsApi: StatsApi;
  siteId: string;
  period: PeriodParam;
  filters: AnalyticsFilters;
}) => Promise<any>;

export interface Tile<T> {
  data: T | undefined;
  /** The whole response, for endpoints that send more than `data`. */
  raw: any;
  loading: boolean;
  error: boolean;
  /** Showing the last period's or filter's rows while the new ones load. */
  stale: boolean;
  retry: () => void;
}

interface TileOptions {
  enabled?: boolean;
  /** /stats/all answers this panel. */
  bundled?: boolean;
  /** Another period than the one on screen. */
  period?: PeriodParam;
}

/** The same panel, whatever its period and filters (the key's last two parts). */
const samePanel = (a: QueryKey, b: QueryKey): boolean =>
  a.length === b.length && a.slice(0, -2).every((part, i) => part === b[i]);

/**
 * One panel's rows. Only mounted panels fetch, so a hidden tab costs nothing
 * (each cold query is a paid scan). A period or filter switch keeps the old
 * rows on screen until the new ones land; a different panel, funnel or page
 * never borrows another's numbers.
 */
export function useTile<T>(
  key: readonly unknown[],
  call: TileCall,
  { enabled = true, bundled = false, period: other }: TileOptions = {}
): Tile<T> {
  const { siteId, statsApi, period: current, filters, filterKey } = useSite();
  const bundle = useContext(BundleContext);
  const period = other ?? current;
  const fromBundle = bundled && bundle.covers && !other;
  const queryKey = ['site-analytics', siteId, ...key, period, filterKey];

  const q = useQuery({
    queryKey,
    queryFn: () => call({ statsApi, siteId, period, filters }),
    enabled: enabled && (!fromBundle || bundle.settled),
    staleTime: staleTimeFor(period),
    refetchInterval: fromBundle ? false : refetchIntervalFor(period),
    placeholderData: (previous, previousQuery) =>
      previousQuery && samePanel(previousQuery.queryKey, queryKey) ? previous : undefined,
    meta: { fromBundle },
  });

  return {
    data: (q.data as { data?: T } | undefined)?.data,
    raw: q.data,
    loading: enabled && q.data === undefined && !q.isError,
    error: q.isError && q.data === undefined,
    stale: q.isPlaceholderData,
    retry: () => void q.refetch(),
  };
}
