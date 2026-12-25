import { useState, type ReactElement, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { BotGroup, FunnelDef, FunnelStat, GoalStat } from '@traks/shared';
import { api, type AnalyticsFilters } from '@/lib/api';
import { useSite, useTile } from '@/lib/site';
import { useQuery } from '@tanstack/react-query';
import { funnelsQuery } from '@/lib/queries';
import {
  ConversionsPanel,
  type AttributionDim,
  type AttributionRow,
} from '@/components/analytics/ConversionsPanel';
import { CountryFlag, countryName } from '@/components/analytics/CountryFlag';
import { DimensionIcon } from '@/components/analytics/DimensionIcon';
import { FunnelsPanel } from '@/components/analytics/FunnelsPanel';
import { GoalsPanel } from '@/components/analytics/GoalsPanel';
import { PageFlowPanel, type PathRow, type PathTotals } from '@/components/analytics/PageFlowPanel';
import { PanelCard, type PanelItem } from '@/components/analytics/PanelCard';
import { SourceIcon } from '@/components/analytics/SourceIcon';
import { useMainStats } from '@/components/analytics/TrafficCard';
import { LIST_TILES, type ListTile } from './tiles';

type Row = PanelItem & { country?: string };

interface PanelProps {
  limit?: number;
  footer?: ReactNode;
  /** False holds the panel's own request back until it is near the screen. */
  enabled?: boolean;
}

/** Runs only the open tab's request: `tiles` maps tab keys to requests. */
function useTab(
  tiles: Record<string, ListTile>,
  first: string,
  enabled = true
): {
  tab: string;
  setTab: (key: string) => void;
  tile: ReturnType<typeof useTile<Row[]>>;
} {
  const [tab, setTab] = useState(first);
  const active = tiles[tab];
  const tile = useTile<Row[]>(active.key, active.call, { bundled: active.bundled, enabled });
  return { tab, setTab, tile };
}

const cardState = (
  tile: ReturnType<typeof useTile<Row[]>>
): { isLoading: boolean; isError: boolean; isStale: boolean; onRetry: () => void } => ({
  isLoading: tile.loading,
  isError: tile.error,
  isStale: tile.stale,
  onRetry: tile.retry,
});

const PAGE_TILES: Record<string, ListTile> = {
  top: LIST_TILES.page,
  entry: {
    key: ['pages', 'entry'],
    call: a => a.statsApi.getTopPages(a.siteId, a.period, 'entry', a.filters),
  },
  exit: {
    key: ['pages', 'exit'],
    call: a => a.statsApi.getTopPages(a.siteId, a.period, 'exit', a.filters),
  },
};

export function PagesPanel({ limit, footer }: PanelProps): ReactElement {
  const { setFilter } = useSite();
  const { tab, setTab, tile } = useTab(PAGE_TILES, 'top');
  const total = useMainStats().data?.visitors;
  return (
    <PanelCard
      title="Pages"
      labelHeader={tab === 'top' ? 'Page' : tab === 'entry' ? 'Entry page' : 'Exit page'}
      // The API ranks pages by views; visitors is the column being compared.
      items={tile.data && [...tile.data].sort((a, b) => b.visitors - a.visitors)}
      {...cardState(tile)}
      showPageviews={tab === 'top'}
      total={tab === 'top' ? total : undefined}
      tabs={[
        { key: 'top', label: 'Top' },
        { key: 'entry', label: 'Entry' },
        { key: 'exit', label: 'Exit' },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      onItemClick={item => setFilter('page', item.name)}
      limit={limit}
      footer={footer}
    />
  );
}

const SOURCE_TILES: Record<string, ListTile> = {
  source: LIST_TILES.source,
  utmSource: LIST_TILES.utmSource,
  utmMedium: LIST_TILES.utmMedium,
  utmCampaign: LIST_TILES.utmCampaign,
  ai: {
    key: ['ai-sources'],
    call: a => a.statsApi.getAiSources(a.siteId, a.period, a.filters),
  },
};

const SOURCE_HEADERS: Record<string, string> = {
  source: 'Site',
  utmSource: 'UTM source',
  utmMedium: 'UTM medium',
  utmCampaign: 'UTM campaign',
  ai: 'AI assistant',
};

export function SourcesPanel({ limit, footer }: PanelProps): ReactElement {
  const { setFilter } = useSite();
  const { tab, setTab, tile } = useTab(SOURCE_TILES, 'source');
  const total = useMainStats().data?.visitors;
  return (
    <PanelCard
      title="Sources"
      labelHeader={SOURCE_HEADERS[tab]}
      items={tile.data?.map(r => ({
        ...r,
        icon:
          tab === 'utmMedium' || tab === 'utmCampaign' ? undefined : <SourceIcon name={r.name} />,
      }))}
      {...cardState(tile)}
      total={total}
      emptyText={tab === 'ai' ? 'No AI traffic yet' : undefined}
      tabs={[
        { key: 'source', label: 'Sites' },
        { key: 'utmSource', label: 'Source' },
        { key: 'utmMedium', label: 'Medium' },
        { key: 'utmCampaign', label: 'Campaign' },
        { key: 'ai', label: 'AI' },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      // An assistant spans several referrer hostnames, so no single
      // exact-match filter value exists for it.
      onItemClick={
        tab === 'ai' ? undefined : item => setFilter(tab as keyof AnalyticsFilters, item.name)
      }
      limit={limit}
      footer={footer}
    />
  );
}

const PLACE_TILES: Record<string, ListTile> = {
  country: LIST_TILES.country,
  region: LIST_TILES.region,
  city: LIST_TILES.city,
};

export function PlacesPanel({ limit, footer, enabled }: PanelProps): ReactElement {
  const { setFilter } = useSite();
  const { tab, setTab, tile } = useTab(PLACE_TILES, 'country', enabled);
  const total = useMainStats().data?.visitors;
  return (
    <PanelCard
      title="Places"
      labelHeader={tab === 'country' ? 'Country' : tab === 'region' ? 'Region' : 'City'}
      // `name` stays the raw filter value (the ISO code for a country).
      items={tile.data?.map(r => {
        const cc = tab === 'country' ? r.name : r.country;
        return {
          ...r,
          label: tab === 'country' ? countryName(r.name) : r.name,
          icon: <CountryFlag code={cc} />,
          id: `${cc ?? ''}|${r.name}`,
        };
      })}
      {...cardState(tile)}
      total={total}
      tabs={[
        { key: 'country', label: 'Countries' },
        { key: 'region', label: 'Regions' },
        { key: 'city', label: 'Cities' },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      onItemClick={item => setFilter(tab as keyof AnalyticsFilters, item.name)}
      limit={limit}
      footer={footer}
    />
  );
}

const DEVICE_TILES: Record<string, ListTile> = {
  browser: LIST_TILES.browser,
  os: LIST_TILES.os,
  device: LIST_TILES.device,
  size: {
    key: ['devices', 'size'],
    call: a => a.statsApi.getDevices(a.siteId, a.period, 'size', a.filters),
  },
};

const DEVICE_TABS = [
  { key: 'browser', label: 'Browser' },
  { key: 'os', label: 'OS' },
  { key: 'device', label: 'Device' },
  { key: 'size', label: 'Size' },
];

export function DevicesPanel({ limit, footer, enabled }: PanelProps): ReactElement {
  const { setFilter } = useSite();
  const { tab, setTab, tile } = useTab(DEVICE_TILES, 'browser', enabled);
  return (
    <PanelCard
      title="Devices"
      labelHeader={DEVICE_TABS.find(t => t.key === tab)!.label}
      items={tile.data?.map(r => ({
        ...r,
        icon: <DimensionIcon kind={tab as 'browser' | 'os' | 'device' | 'size'} name={r.name} />,
      }))}
      showPercentage
      {...cardState(tile)}
      tabs={DEVICE_TABS}
      activeTab={tab}
      onTabChange={setTab}
      // Screen sizes are computed buckets, not a stored column: no filter.
      onItemClick={
        tab === 'size' ? undefined : item => setFilter(tab as keyof AnalyticsFilters, item.name)
      }
      limit={limit}
      footer={footer}
    />
  );
}

/** Custom events; a click lists the properties one event was sent with. */
export function EventsPanel(): ReactElement {
  const { setPropFilter } = useSite();
  const [event, setEvent] = useState<string | null>(null);
  const events = useTile<{ name: string; count: number }[]>(['events'], a =>
    a.statsApi.getEvents(a.siteId, a.period, a.filters)
  );
  const props = useTile<{ key: string; value: string; events: number }[]>(
    ['event-props', event],
    a => a.statsApi.getEventProps(a.siteId, a.period, event!, a.filters),
    { enabled: event !== null }
  );
  if (event === null) {
    return (
      <PanelCard
        title="Events"
        labelHeader="Event"
        valueHeader="Count"
        items={events.data?.map(e => ({ name: e.name, visitors: e.count }))}
        isLoading={events.loading}
        isError={events.error}
        isStale={events.stale}
        onRetry={events.retry}
        emptyText="No custom events yet"
        emptyHint="Send one from your code and it shows up here."
        onItemClick={item => setEvent(item.name)}
        itemTitle={label => `See what ${label} was sent with`}
      />
    );
  }
  return (
    <PanelCard
      title={<span className="font-mono text-[15px]">{event}</span>}
      labelHeader="Property"
      valueHeader="Events"
      items={props.data?.map(p => ({ name: `${p.key}: ${p.value}`, visitors: p.events }))}
      isLoading={props.loading}
      isError={props.error}
      isStale={props.stale}
      onRetry={props.retry}
      emptyText="No properties on this event"
      emptyHint="Add some when you send it to compare them here."
      onItemClick={item => {
        const row = props.data?.find(p => `${p.key}: ${p.value}` === item.name);
        if (row) setPropFilter(row.key, row.value);
      }}
      headerAction={
        <button
          onClick={() => setEvent(null)}
          className="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-[10px] bg-well px-3 text-[13.5px] font-semibold hover:bg-well2"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
          All events
        </button>
      }
    />
  );
}

const LINK_TILES: Record<string, ListTile> = {
  outbound: {
    key: ['links', 'outbound'],
    call: a => a.statsApi.getLinks(a.siteId, a.period, 'outbound', a.filters),
  },
  download: {
    key: ['links', 'download'],
    call: a => a.statsApi.getLinks(a.siteId, a.period, 'download', a.filters),
  },
};

export function LinksPanel(): ReactElement {
  const { tab, setTab, tile } = useTab(LINK_TILES, 'outbound');
  return (
    <PanelCard
      title="Links people click"
      labelHeader={tab === 'outbound' ? 'Link' : 'File'}
      items={tile.data}
      {...cardState(tile)}
      tabs={[
        { key: 'outbound', label: 'To other sites' },
        { key: 'download', label: 'Downloads' },
      ]}
      activeTab={tab}
      onTabChange={setTab}
      emptyText={tab === 'outbound' ? 'No outbound clicks yet' : 'No file downloads yet'}
    />
  );
}

export const BOT_TABS: { key: 'all' | BotGroup; label: string; empty: string }[] = [
  { key: 'all', label: 'All', empty: 'No bot traffic yet' },
  { key: 'search', label: 'Search', empty: 'No search engine crawlers yet' },
  { key: 'ai', label: 'AI', empty: 'No AI crawlers yet' },
  { key: 'social', label: 'Social', empty: 'No link preview bots yet' },
  { key: 'other', label: 'Other', empty: 'No other bots yet' },
];

// 'All' keeps the short key; each group is its own request.
export const BOT_TILES: Record<string, ListTile> = Object.fromEntries(
  BOT_TABS.map(({ key }) => [
    key,
    {
      key: key === 'all' ? ['bots'] : ['bots', key],
      call: a => a.statsApi.getBots(a.siteId, a.period, a.filters, key === 'all' ? undefined : key),
    } satisfies ListTile,
  ])
);

export function BotsPanel(): ReactElement {
  const { tab, setTab, tile } = useTab(BOT_TILES, 'all');
  return (
    <PanelCard
      title="Who crawled"
      labelHeader="Bot"
      items={tile.data}
      showPageviews
      {...cardState(tile)}
      tabs={BOT_TABS}
      activeTab={tab}
      onTabChange={setTab}
      emptyText={BOT_TABS.find(t => t.key === tab)!.empty}
      emptyHint="They are kept out of your visitor numbers."
    />
  );
}

/** Calls agents made to the tools a page offers through WebMCP. */
export function AgentToolsPanel(): ReactElement {
  const tile = useTile<{ name: string; calls: number; errors: number }[]>(['webmcp'], a =>
    a.statsApi.getWebmcp(a.siteId, a.period, a.filters)
  );
  return (
    <PanelCard
      title="Tools agents used"
      labelHeader="Tool"
      valueHeader="Calls"
      items={tile.data?.map(t => ({
        name: t.errors > 0 ? `${t.name} · ${t.errors} failed` : t.name,
        visitors: t.calls,
      }))}
      isLoading={tile.loading}
      isError={tile.error}
      isStale={tile.stale}
      onRetry={tile.retry}
      emptyText="No agent tool calls yet"
      emptyHint="Counts tools your pages offer through WebMCP."
    />
  );
}

function useFlowSide(
  kind: 'prev' | 'next',
  page: string | null
): ReturnType<typeof useTile<PathRow[]>> {
  return useTile<PathRow[]>(
    ['paths', kind, page],
    a => api.getPaths(a.siteId, a.period, kind, page!, a.filters),
    { enabled: page !== null }
  );
}

/** Starts from the page filter, else the period's top page. */
export function FlowSection(): ReactElement {
  const { filters } = useSite();
  const [picked, setPicked] = useState<string | null>(null);
  const top = useTile<{ name: string }[]>(LIST_TILES.page.key, LIST_TILES.page.call, {
    bundled: true,
  });
  const names = (top.data ?? []).map(r => r.name).filter(Boolean);
  const page = picked ?? filters.page ?? names[0] ?? null;
  const prev = useFlowSide('prev', page);
  const next = useFlowSide('next', page);
  return (
    <PageFlowPanel
      page={page}
      pages={names}
      totals={(prev.raw?.totals ?? next.raw?.totals) as PathTotals | undefined}
      onSelect={setPicked}
      prev={{ rows: prev.data, isLoading: prev.loading, isError: prev.error }}
      next={{ rows: next.data, isLoading: next.loading, isError: next.error }}
    />
  );
}

export function useGoalStats(enabled = true): ReturnType<typeof useTile<GoalStat[]>> {
  return useTile<GoalStat[]>(
    ['goals'],
    a => a.statsApi.getGoalStats(a.siteId, a.period, a.filters),
    { enabled }
  );
}

/** The add form filled with a copy. Names cap at 100 characters. */
export function copyOf<T extends { id: string; name: string }>({
  id: _id,
  ...rest
}: T): Omit<T, 'id'> {
  return { ...rest, name: `${rest.name.slice(0, 95)} copy` };
}

export function GoalsSection(): ReactElement {
  const { siteId, canManage, openDialog } = useSite();
  const goals = useGoalStats();
  return (
    <GoalsPanel
      siteId={siteId}
      goals={goals.data}
      isLoading={goals.loading}
      isError={goals.error}
      isStale={goals.stale}
      onRetry={goals.retry}
      onAdd={canManage ? () => openDialog({ kind: 'goal', goal: null }) : undefined}
      onEdit={canManage ? goal => openDialog({ kind: 'goal', goal }) : undefined}
      onDuplicate={
        canManage
          ? goal => openDialog({ kind: 'goal', goal: null, draft: copyOf(goal) })
          : undefined
      }
    />
  );
}

/** Which tagged sources convert; needs at least one goal to count. */
export function ConversionsSection(): ReactElement | null {
  const { siteId } = useSite();
  const goals = useGoalStats().data ?? [];
  const [goalId, setGoalId] = useState<string | null>(null);
  const [dim, setDim] = useState<AttributionDim>('source');
  // A deleted goal falls back to "any goal".
  const active = goalId && goals.some(g => g.id === goalId) ? goalId : null;
  const rows = useTile<AttributionRow[]>(
    ['attribution', dim, active ?? '*'],
    a => api.getAttribution(siteId, a.period, dim, active ?? undefined, a.filters),
    { enabled: goals.length > 0 }
  );
  if (goals.length === 0) return null;
  return (
    <ConversionsPanel
      goals={goals}
      goalId={active}
      onGoalChange={setGoalId}
      dim={dim}
      onDimChange={setDim}
      rows={rows.data}
      isLoading={rows.loading}
      isError={rows.error}
    />
  );
}

/** The site's funnels, the one on screen, and its steps. Definitions are cheap;
 *  numbers are one scan per funnel, so only the open one's are fetched. */
export function useFunnel(): {
  list: FunnelDef[] | undefined;
  activeId: string | null;
  stat: ReturnType<typeof useTile<FunnelStat>>;
  listError: boolean;
} {
  const { siteId, shared, funnelId } = useSite();
  const listQ = useQuery({ ...funnelsQuery(siteId), enabled: !shared });
  // A share page gets its (shared) funnel list with the site info.
  const list = shared
    ? (shared.funnels ?? [])
    : ((listQ.data as { data?: FunnelDef[] } | undefined)?.data ??
      (listQ.isLoading ? undefined : []));
  const activeId =
    funnelId && list?.some(f => f.id === funnelId) ? funnelId : (list?.[0]?.id ?? null);
  const stat = useTile<FunnelStat>(
    ['funnel', activeId],
    a => a.statsApi.getFunnelStats(siteId, activeId!, a.period, a.filters),
    { enabled: activeId !== null }
  );
  return { list, activeId, stat, listError: listQ.isError };
}

export function FunnelsSection(): ReactElement {
  const { siteId, canManage, openDialog, setFunnelId } = useSite();
  const { list, activeId, stat, listError } = useFunnel();
  return (
    <FunnelsPanel
      siteId={siteId}
      funnels={list}
      selectedId={activeId}
      onSelect={setFunnelId}
      stat={stat.data}
      isLoading={stat.loading}
      isError={stat.error || listError}
      onAdd={canManage ? () => openDialog({ kind: 'funnel', funnel: null }) : undefined}
      onEdit={canManage ? funnel => openDialog({ kind: 'funnel', funnel }) : undefined}
      onDuplicate={
        canManage
          ? funnel => openDialog({ kind: 'funnel', funnel: null, draft: copyOf(funnel) })
          : undefined
      }
    />
  );
}
