import type { ReactElement, ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { useSite, useTile } from '@/lib/site';
import { formatCount } from '@/lib/utils';
import { countryName } from '@/components/analytics/CountryFlag';
import { Button } from '@/components/ui/button';
import { ScreenHead } from './ScreenHead';
import { LIST_TILES, type ListTile } from './tiles';
import {
  AgentToolsPanel,
  BOT_TILES,
  BotsPanel,
  ConversionsSection,
  DevicesPanel,
  EventsPanel,
  FlowSection,
  FunnelsSection,
  GoalsSection,
  LinksPanel,
  PagesPanel,
  PlacesPanel,
  SourcesPanel,
  useFunnel,
  useGoalStats,
} from './panels';

const GAP = 'mt-[18px]';

/** Headline from a list's first row. The list is the one on screen, so this
 *  never adds a request. */
function useTopTitle(
  tile: ListTile,
  write: (name: string) => string,
  empty: string,
  fallback: string
): string | undefined {
  const { data, error, stale } = useTile<{ name: string }[]>(tile.key, tile.call, {
    bundled: tile.bundled,
  });
  if (error) return fallback;
  if (!data || stale) return undefined;
  const top = data.find(r => r.name);
  return top ? write(top.name) : empty;
}

export function PagesScreen(): ReactElement {
  const title = useTopTitle(
    LIST_TILES.page,
    name => `${name === '/' ? 'The home page' : name} is seen the most`,
    'No pages seen yet',
    'Pages'
  );
  return (
    <>
      <ScreenHead title={title} />
      <PagesPanel />
      <div className={GAP}>
        <FlowSection />
      </div>
    </>
  );
}

export function SourcesScreen(): ReactElement {
  const title = useTopTitle(
    LIST_TILES.source,
    name => `${name} sends the most people`,
    'No referring sites yet',
    'Sources'
  );
  return (
    <>
      <ScreenHead title={title} />
      <SourcesPanel />
      <div className={GAP}>
        <ConversionsSection />
      </div>
    </>
  );
}

export function AudienceScreen(): ReactElement {
  const title = useTopTitle(
    LIST_TILES.country,
    name => `Most people visit from ${countryName(name)}`,
    'No visitors yet',
    'Audience'
  );
  return (
    <>
      <ScreenHead title={title} />
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        <PlacesPanel />
        <DevicesPanel />
      </div>
    </>
  );
}

export function BotsScreen(): ReactElement {
  const title = useTopTitle(
    BOT_TILES.all,
    name => `${name} visits the most`,
    'No bots yet',
    'Bots & agents'
  );
  return (
    <>
      <ScreenHead title={title} />
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        <BotsPanel />
        <AgentToolsPanel />
      </div>
    </>
  );
}

function NewButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <Button onClick={onClick}>
      <Plus className="h-[17px] w-[17px]" strokeWidth={1.8} />
      {children}
    </Button>
  );
}

export function GoalsScreen(): ReactElement {
  const { canManage, openDialog } = useSite();
  const goals = useGoalStats();
  const best = [...(goals.data ?? [])].sort((a, b) => b.conversionRate - a.conversionRate)[0];
  const title = goals.error
    ? 'Goals'
    : !goals.data || goals.stale
      ? undefined
      : best
        ? `${best.conversionRate}% of visitors reach “${best.name}”`
        : canManage
          ? 'Set your first goal'
          : 'No goals yet';
  return (
    <>
      <ScreenHead
        title={title}
        actions={
          canManage && (
            <>
              {(goals.data?.length ?? 0) > 0 && (
                <Button variant="outline" onClick={() => openDialog({ kind: 'goals' })}>
                  Manage
                </Button>
              )}
              <NewButton onClick={() => openDialog({ kind: 'goal', goal: null })}>
                New goal
              </NewButton>
            </>
          )
        }
      />
      <GoalsSection />
      <div className={GAP}>
        <ConversionsSection />
      </div>
    </>
  );
}

export function FunnelsScreen(): ReactElement {
  const { canManage, openDialog } = useSite();
  const { list, stat, listError } = useFunnel();
  const last = stat.data?.steps.at(-1);
  const title =
    listError || stat.error
      ? 'Funnels'
      : !list || stat.loading || stat.stale
        ? undefined
        : list.length === 0
          ? 'See where people drop off'
          : last && (stat.data?.steps[0]?.sessions ?? 0) > 0
            ? `${last.rateFromFirst}% make it all the way`
            : 'Nobody has started this funnel yet';
  return (
    <>
      <ScreenHead
        title={title}
        actions={
          canManage && (
            <>
              {(list?.length ?? 0) > 0 && (
                <Button variant="outline" onClick={() => openDialog({ kind: 'funnels' })}>
                  Manage
                </Button>
              )}
              <NewButton onClick={() => openDialog({ kind: 'funnel', funnel: null })}>
                New funnel
              </NewButton>
            </>
          )
        }
      />
      <FunnelsSection />
    </>
  );
}

export function EventsScreen(): ReactElement {
  const events = useTile<{ count: number }[]>(['events'], a =>
    a.statsApi.getEvents(a.siteId, a.period, a.filters)
  );
  const total = events.data?.reduce((sum, e) => sum + e.count, 0) ?? 0;
  const title = events.error
    ? 'Events'
    : !events.data || events.stale
      ? undefined
      : total > 0
        ? `${formatCount(total)} ${total === 1 ? 'event' : 'events'} from your code`
        : 'No events from your code yet';
  return (
    <>
      <ScreenHead title={title} />
      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        <EventsPanel />
        <LinksPanel />
      </div>
    </>
  );
}
