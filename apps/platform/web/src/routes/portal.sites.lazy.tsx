import { lazy, Suspense, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { createLazyFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { Plus, Search, X, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { sitesQuery } from '@/lib/queries';
import { useWorkspace } from '@/lib/workspace';
import { SiteTile } from '@/components/sites/SiteTile';
import { SiteSortMenu, SITE_SORT_NAMES, type SiteSort } from '@/components/sites/SiteSortMenu';

const AddSiteWizard = lazy(() =>
  import('@/components/sites/AddSiteWizard').then(m => ({ default: m.AddSiteWizard }))
);

export const Route = createLazyFileRoute('/portal/sites')({
  component: SitesPage,
});

const PAGE_SIZE = 6;
// The batch stats endpoint caps a request at 100 sites.
const MAX_BATCH_SITES = 100;
const SORT_STORAGE_KEY = 'traks.sites.sort';

function storedSort(): SiteSort {
  try {
    const value = localStorage.getItem(SORT_STORAGE_KEY);
    if (value && Object.hasOwn(SITE_SORT_NAMES, value)) return value as SiteSort;
  } catch {
    /* storage blocked */
  }
  return 'added';
}

const byName = (a: any, b: any): number =>
  (a.name || a.domain).localeCompare(b.name || b.domain, undefined, { sensitivity: 'base' });

function SitesPage(): ReactElement {
  const queryClient = useQueryClient();
  const { current: workspace, isLoading: workspaceLoading } = useWorkspace();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [sort, setSort] = useState<SiteSort>(storedSort);

  const {
    data: sitesData,
    isLoading: sitesLoading,
    isFetching,
    isError,
    refetch,
  } = useQuery(sitesQuery(workspace?.id));

  const isLoading = sitesLoading || workspaceLoading || !workspace;
  const isWorkspaceOwner = workspace?.role === 'owner';
  const allSites = useMemo(() => (sitesData as any)?.data || [], [sitesData]);

  // Client-side search: case-insensitive match on name or domain
  const filteredSites = useMemo(() => {
    if (!search.trim()) return allSites;
    const q = search.toLowerCase();
    return allSites.filter(
      (site: any) => site.name.toLowerCase().includes(q) || site.domain.toLowerCase().includes(q)
    );
  }, [allSites, search]);

  // Date added keeps the API's order. Sorting by name needs no stats, so it
  // happens before the fetch: the tiles shown are the ones fetched.
  const orderedSites = useMemo(
    () => (sort === 'name' ? [...filteredSites].sort(byName) : filteredSites),
    [filteredSites, sort]
  );

  // Sorting by visitors needs today's stats for every matching site, not
  // just the visible page, so that sort fetches them all (up to the batch
  // cap); the other sorts keep fetching stats for the visible tiles only.
  const sortsByStats = sort === 'visitors';
  const statsPool = orderedSites.slice(0, sortsByStats ? MAX_BATCH_SITES : visibleCount);

  // Stable string key for the fetched site IDs - prevents unnecessary refetches
  const idsJoined = statsPool.map((s: any) => s.id).join(',');
  const statsSiteIdsKey = useMemo(() => idsJoined, [idsJoined]);
  const statsSiteIds = useMemo(
    () => (statsSiteIdsKey ? statsSiteIdsKey.split(',') : []),
    [statsSiteIdsKey]
  );

  const {
    data: batchStatsData,
    isLoading: batchStatsLoading,
    isPlaceholderData,
  } = useQuery({
    queryKey: ['stats', 'batch', 'today', statsSiteIdsKey],
    queryFn: () => api.getBatchStats('today', statsSiteIds),
    enabled: statsSiteIds.length > 0,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });

  const batchStats = useMemo(() => (batchStatsData as any)?.data || {}, [batchStatsData]);

  // Busiest first; ties fall back to the name. Sites past the batch cap have
  // no stats and sort last. While switching to this sort, the placeholder only
  // holds the previous page's stats; sorting on those would reorder the grid
  // twice, so the order holds until every fetched site has its numbers.
  const statsReady =
    !isPlaceholderData || statsPool.every((s: any) => batchStats[s.id] !== undefined);
  const sortedSites = useMemo(() => {
    if (!sortsByStats || !statsReady) return orderedSites;
    return [...orderedSites].sort(
      (a: any, b: any) =>
        (batchStats[b.id]?.visitors ?? -1) - (batchStats[a.id]?.visitors ?? -1) || byName(a, b)
    );
  }, [orderedSites, sortsByStats, statsReady, batchStats]);

  // Paginate: show only `visibleCount` sites
  const visibleSites = sortedSites.slice(0, visibleCount);
  const hasMore = sortedSites.length > visibleCount;

  // Reset pagination when search changes
  const handleSearchChange = (value: string): void => {
    setSearch(value);
    setVisibleCount(PAGE_SIZE);
  };

  const handleSortChange = (value: SiteSort): void => {
    setSort(value);
    setVisibleCount(PAGE_SIZE);
    try {
      localStorage.setItem(SORT_STORAGE_KEY, value);
    } catch {
      /* storage blocked: the choice lasts for this visit only */
    }
  };

  const handleRefresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['workspaces'] });
    void queryClient.invalidateQueries({ queryKey: ['sites'] });
    void queryClient.invalidateQueries({ queryKey: ['stats', 'batch'] });
  };

  const count = allSites.length;
  return (
    <>
      <div className="mb-[26px] flex flex-wrap items-end gap-x-5 gap-y-4">
        <div className="min-w-0 flex-[1_1_300px]">
          <p className="mb-[5px] min-h-[20px] truncate text-soft">{workspace?.name}</p>
          <h1>
            {isLoading || count === 0 ? 'Sites' : `${count} ${count === 1 ? 'site' : 'sites'}`}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          {count > 0 && (
            <div className="relative max-sm:flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
                strokeWidth={1.8}
              />
              <Input
                aria-label="Find a site"
                placeholder="Find a site"
                value={search}
                onChange={e => handleSearchChange(e.target.value)}
                className="h-[38px] w-full pl-9 pr-9 sm:w-[200px]"
              />
              {search && (
                <button
                  onClick={() => handleSearchChange('')}
                  aria-label="Clear"
                  className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center text-faint hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.8} />
                </button>
              )}
            </div>
          )}
          {count > 1 && <SiteSortMenu value={sort} onChange={handleSortChange} />}
          <Button
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            disabled={isFetching}
            aria-label="Refresh sites"
            title="Refresh sites"
          >
            <RefreshCw
              className={`h-[17px] w-[17px] ${isFetching ? 'animate-spin' : ''}`}
              strokeWidth={1.8}
            />
          </Button>
          {isWorkspaceOwner && (
            <Button
              onClick={() => setWizardOpen(true)}
              className={count > 0 ? 'max-sm:w-full' : undefined}
            >
              <Plus className="h-[17px] w-[17px]" strokeWidth={1.8} />
              Add site
            </Button>
          )}
        </div>
      </div>

      <Suspense>
        {wizardOpen && (
          <AddSiteWizard open onOpenChange={setWizardOpen} workspaceId={workspace?.id} />
        )}
      </Suspense>

      {isError && count === 0 ? (
        <Empty
          title="Couldn’t load your sites"
          text="Your sites are safe; this instance just couldn’t be reached. Check your connection and try again."
        >
          <Button onClick={() => void refetch()}>Try again</Button>
        </Empty>
      ) : isLoading ? (
        <div className={GRID} aria-busy="true">
          {[0, 1, 2].map(i => (
            <div key={i} className="t-card h-[206px] animate-pulse" />
          ))}
        </div>
      ) : count === 0 ? (
        <Empty
          title="No sites yet"
          text={
            isWorkspaceOwner
              ? 'Add your first website to start counting its visitors.'
              : 'A workspace owner needs to add a site before there is anything to see here.'
          }
        >
          {isWorkspaceOwner && (
            <Button onClick={() => setWizardOpen(true)}>
              <Plus className="h-[17px] w-[17px]" strokeWidth={1.8} />
              Add your first site
            </Button>
          )}
        </Empty>
      ) : filteredSites.length === 0 ? (
        <Empty title={`No site matches “${search}”`} text="Try part of its name or domain." />
      ) : (
        <>
          <div className={GRID}>
            {visibleSites.map((site: any) => (
              <SiteTile
                key={site.id}
                site={site}
                stats={batchStats[site.id]}
                isStatsLoading={batchStatsLoading}
              />
            ))}
          </div>
          {hasMore && (
            <div className="mt-8 text-center">
              <Button variant="outline" onClick={() => setVisibleCount(n => n + PAGE_SIZE)}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}

const GRID = 'grid grid-cols-1 gap-[18px] md:grid-cols-2 xl:grid-cols-3';

function Empty({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}): ReactElement {
  return (
    <section className="t-card flex flex-col items-center py-14 text-center">
      <h2 className="text-[18px]">{title}</h2>
      <p className="mb-5 mt-1 max-w-[44ch] text-soft">{text}</p>
      {children}
    </section>
  );
}
