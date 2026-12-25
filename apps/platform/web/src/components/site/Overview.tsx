import type { ReactElement, ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { describeFilter } from '@/lib/filters';
import type { AnalyticsFilters } from '@/lib/api';
import { BundleProvider, useSite } from '@/lib/site';
import { useVisible } from '@/lib/useVisible';
import { formatCount } from '@/lib/utils';
import { TrafficCard, useMainStats } from '@/components/analytics/TrafficCard';
import { PanelError } from '@/components/analytics/PanelCard';
import { ScreenHead } from './ScreenHead';
import { DevicesPanel, PagesPanel, PlacesPanel, SourcesPanel, useGoalStats } from './panels';

const GRID = 'mt-[18px] grid grid-cols-1 gap-[18px] lg:grid-cols-2';

/** A link to another of this site's screens, keeping dates and filters. */
export function ScreenLink({
  screen,
  children,
}: {
  screen: string;
  children: ReactNode;
}): ReactElement {
  const { siteId } = useSite();
  return (
    <Link
      to={`/portal/site/$siteId/${screen}` as never}
      params={{ siteId } as never}
      search={((prev: unknown) => prev) as never}
      className="font-semibold text-pt underline-offset-[3px] hover:underline"
    >
      {children}
    </Link>
  );
}

/** "41.2k visitors, up 6%": the Overview's headline. */
export function useTrafficTitle(): string | undefined {
  const { period, filters } = useSite();
  const main = useMainStats();
  if (main.error) return 'Overview';
  if (!main.data || main.stale) return undefined;
  const { visitors, visitorsChange: change } = main.data;
  const active = Object.entries(filters).filter(([, v]) => v) as [keyof AnalyticsFilters, string][];
  const who =
    active.length === 1
      ? ` for ${describeFilter(...active[0]).replace(/^[^:]+: /, '')}`
      : active.length > 1
        ? ` across ${active.length} filters`
        : '';
  const count =
    visitors === 0
      ? `No visitors${who} yet`
      : `${formatCount(visitors)} ${visitors === 1 ? 'visitor' : 'visitors'}${who}`;
  if (period === 'all' || visitors === 0) return count;
  if (change === 0) return count;
  return `${count}, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)}%`;
}

export function Overview(): ReactElement {
  return (
    <BundleProvider>
      <OverviewScreen />
    </BundleProvider>
  );
}

function OverviewScreen(): ReactElement {
  const title = useTrafficTitle();
  const [lowerRef, lowerVisible] = useVisible();
  const [ref, visible] = useVisible();
  return (
    <>
      <ScreenHead title={title} />
      <TrafficCard />
      <div className={GRID}>
        <PagesPanel limit={7} footer={<ScreenLink screen="pages">See all in Pages</ScreenLink>} />
        <SourcesPanel
          limit={7}
          footer={<ScreenLink screen="sources">See all in Sources</ScreenLink>}
        />
      </div>
      <div ref={lowerRef} className={GRID}>
        <PlacesPanel
          enabled={lowerVisible}
          limit={7}
          footer={<ScreenLink screen="audience">See all in Audience</ScreenLink>}
        />
        <DevicesPanel enabled={lowerVisible} limit={7} />
      </div>
      <div ref={ref} className="mt-[18px]">
        <GoalsCard visible={visible} />
      </div>
    </>
  );
}

/** The best-converting goals, on a 0–100 track each. */
function GoalsCard({ visible }: { visible: boolean }): ReactElement {
  const { canManage, openDialog } = useSite();
  const goals = useGoalStats(visible);
  const rows = [...(goals.data ?? [])].sort((a, b) => b.uniques - a.uniques).slice(0, 6);
  return (
    <section className="t-card">
      <div className="mb-1.5 flex min-h-[34px] items-center justify-between gap-3">
        <h2 className="text-[16px]">Goals</h2>
        {rows.length > 0 && <ScreenLink screen="goals">All goals</ScreenLink>}
      </div>
      {goals.error ? (
        <PanelError onRetry={goals.retry} />
      ) : !goals.data ? (
        <div className="grid gap-x-10 lg:grid-cols-2" aria-busy="true">
          {[0, 1].map(i => (
            <div key={i} className="py-[11px]">
              <div className="mb-[9px] h-4 w-1/2 animate-pulse rounded bg-well" />
              <div className="h-2 animate-pulse rounded-lg bg-well" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
          <p className="text-soft">Mark a page or an event as a goal to see how many reach it.</p>
          {canManage && (
            <button
              onClick={() => openDialog({ kind: 'goal', goal: null })}
              className="h-[34px] rounded-[10px] bg-well px-3 text-[13.5px] font-semibold hover:bg-well2"
            >
              Add your first goal
            </button>
          )}
        </div>
      ) : (
        <div className={`grid gap-x-10 lg:grid-cols-2 ${goals.stale ? 'opacity-50' : ''}`}>
          {rows.map(g => (
            <div key={g.id} className="py-[11px]">
              <div className="mb-[7px] flex items-center gap-2.5">
                <span className="min-w-0 flex-1 truncate">{g.name}</span>
                <span className="tabular-nums text-soft">{formatCount(g.uniques)}</span>
                <b className="w-[52px] text-right font-bold tabular-nums">{g.conversionRate}%</b>
              </div>
              <Meter value={g.conversionRate} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function Meter({ value }: { value: number }): ReactElement {
  return (
    <div className="h-2 overflow-hidden rounded-lg bg-well">
      <div
        className="h-full rounded-lg bg-pri"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
