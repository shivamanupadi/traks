import { useState, type ReactElement } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { cn, formatCount } from '@/lib/utils';
import type { AnalyticsFilters } from '@/lib/api';
import { useSite } from '@/lib/site';
import { useRealtime } from '@/lib/useRealtime';
import { CountryFlag, countryName } from '@/components/analytics/CountryFlag';
import { FilterChips } from '@/components/analytics/FilterChips';
import { PanelCard, type PanelItem } from '@/components/analytics/PanelCard';
import { SourceIcon } from '@/components/analytics/SourceIcon';
import { WorldMap } from '@/components/analytics/WorldMap';
import { Button } from '@/components/ui/button';
import { ScreenHead } from './ScreenHead';

/**
 * Who is on the site right now: a map over the pages they're on, where they
 * came from and where they are, filterable by clicking. It starts from the
 * dashboard's filters and keeps its own until they are applied back.
 */
export function LiveView(): ReactElement {
  const site = useSite();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<AnalyticsFilters>(site.filters);
  const [placeTab, setPlaceTab] = useState<'city' | 'country'>('city');
  const hasFilters = Object.values(filters).some(Boolean);
  // Unfiltered numbers already arrive on the site's own socket.
  const filtered = useRealtime(site.siteId, filters, hasFilters);
  const { data, status } = hasFilters ? filtered : site.realtime;
  const count = data?.currentVisitors ?? null;
  const live = status === 'live';

  const setFilter = (key: keyof AnalyticsFilters, value: string): void =>
    setFilters(prev => ({ ...prev, [key]: value }));

  const pages: PanelItem[] | undefined = data?.topPages.map(p => ({
    name: p.path,
    visitors: p.visitors,
  }));
  const sources: PanelItem[] | undefined = data?.referrers.map(r => ({
    name: r.name,
    visitors: r.visitors,
    icon: <SourceIcon name={r.name} />,
  }));
  const places: PanelItem[] | undefined =
    placeTab === 'city'
      ? data?.locations.map(l => ({
          // Filter value: the city when known, else the country code.
          name: l.city || l.country,
          id: `${l.latitude}:${l.longitude}:${l.city}`,
          label: l.city || countryName(l.country),
          icon: <CountryFlag code={l.country} />,
          visitors: l.visitors,
        }))
      : data?.countries.map(c => ({
          name: c.name,
          label: countryName(c.name),
          icon: <CountryFlag code={c.name} />,
          visitors: c.visitors,
        }));

  return (
    <>
      <ScreenHead
        dated={false}
        eyebrow={
          <>
            <span
              className={cn(
                'h-2 w-2 shrink-0 rounded-full',
                live ? 'animate-pulse bg-pri' : 'bg-faint'
              )}
            />
            <span title={live ? 'Updates are pushed as they happen' : undefined}>
              {live ? 'Live, last 5 minutes' : 'Last 5 minutes, updated every 30 seconds'}
            </span>
          </>
        }
        title={
          count === null
            ? undefined
            : count === 0
              ? 'Nobody is here right now'
              : `${formatCount(count)} ${count === 1 ? 'person is' : 'people are'} here now`
        }
      />

      {hasFilters && (
        <div className="-mt-2 mb-[22px]">
          <FilterChips
            filters={filters}
            onRemove={key => setFilters(prev => ({ ...prev, [key]: undefined }))}
            onRemoveProp={() => setFilters(prev => ({ ...prev, props: undefined }))}
            onClear={() => setFilters({})}
            alwaysShowClear
          >
            <Button
              variant="outline"
              className="h-[34px] rounded-[10px] px-3 text-[13.5px]"
              onClick={() => {
                site.replaceFilters(filters);
                void navigate({
                  to: '/portal/site/$siteId',
                  params: { siteId: site.siteId },
                  search: (prev: unknown) => prev,
                } as never);
              }}
            >
              Apply to dashboard
              <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
            </Button>
          </FilterChips>
        </div>
      )}

      <section className="t-card">
        <WorldMap
          locations={data?.locations ?? []}
          onSelect={l => (l.city ? setFilter('city', l.city) : setFilter('country', l.country))}
        />
      </section>

      <div className="mt-[18px] grid grid-cols-1 gap-[18px] md:grid-cols-2 xl:grid-cols-3">
        <PanelCard
          title="Pages"
          labelHeader="Page"
          valueHeader="Now"
          items={pages}
          isLoading={!data}
          emptyText="No one here right now"
          emptyHint="Pages show up as people open them."
          onItemClick={item => setFilter('page', item.name)}
        />
        <PanelCard
          title="Sources"
          labelHeader="Site"
          valueHeader="Now"
          items={sources}
          isLoading={!data}
          emptyText="No referred visitors right now"
          emptyHint="People who came directly aren't listed."
          onItemClick={item => setFilter('source', item.name)}
        />
        <PanelCard
          title="Places"
          labelHeader={placeTab === 'city' ? 'City' : 'Country'}
          valueHeader="Now"
          items={places}
          isLoading={!data}
          emptyText="No one here right now"
          emptyHint="Places show up as people arrive."
          tabs={[
            { key: 'city', label: 'Cities' },
            { key: 'country', label: 'Countries' },
          ]}
          activeTab={placeTab}
          onTabChange={key => setPlaceTab(key as 'city' | 'country')}
          onItemClick={item =>
            placeTab === 'city' && item.label !== countryName(item.name)
              ? setFilter('city', item.name)
              : setFilter('country', item.name)
          }
        />
      </div>
    </>
  );
}
