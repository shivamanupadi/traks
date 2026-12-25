import { useState, type ReactElement } from 'react';
import { ChartColumn, Eye, EyeOff, Table2 } from 'lucide-react';
import type { MainStats, TimeseriesPoint } from '@traks/shared';
import { cn, formatCount, formatDuration } from '@/lib/utils';
import {
  alignBefore,
  axisLabel,
  bucketLabel,
  isThisWeek,
  keyGranularity,
  periodBefore,
} from '@/lib/buckets';
import { bundleQuery } from '@/lib/stats';
import { useSite, useTile, type Tile } from '@/lib/site';
import { queryClient } from '@/lib/queryClient';
import { BarChart } from './BarChart';
import { PanelError } from './PanelCard';

type ChartMetric = 'visitors' | 'sessions' | 'pageviews';

const METRIC_NAMES: Record<ChartMetric, string> = {
  visitors: 'Visitors',
  sessions: 'Visits',
  pageviews: 'Pageviews',
};

const COMPARE_KEY = 'traks-compare';

function readCompare(): boolean {
  try {
    return localStorage.getItem(COMPARE_KEY) !== 'off';
  } catch {
    return true; // storage blocked
  }
}

/** Change against the period before. `points` = percentage points. */
export function Delta({
  value,
  higherIsWorse,
  points,
  className,
}: {
  value: number;
  higherIsWorse?: boolean;
  points?: boolean;
  className?: string;
}): ReactElement {
  const good = higherIsWorse ? value <= 0 : value >= 0;
  return (
    <span
      className={cn(
        'text-[13px] tabular-nums',
        value === 0 ? 'text-soft' : good ? 'text-up' : 'text-dn',
        className
      )}
    >
      {value === 0
        ? 'No change'
        : `${value > 0 ? '↑' : '↓'} ${Math.abs(value)}${points ? ' pts' : '%'}`}
    </span>
  );
}

function Metric({
  label,
  value,
  change,
  points,
  higherIsWorse,
  active,
  onClick,
}: {
  label: string;
  value: string;
  change: number | null;
  points?: boolean;
  higherIsWorse?: boolean;
  active?: boolean;
  onClick?: () => void;
}): ReactElement {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className="t-met group" onClick={onClick} aria-pressed={onClick ? !!active : undefined}>
      <span
        className={cn(
          'block truncate text-[13px]',
          active ? 'font-semibold text-ink' : 'text-soft',
          onClick && 'group-hover:text-ink'
        )}
      >
        {label}
      </span>
      <b className="mb-px mt-[3px] block text-[24px] font-bold tracking-[-0.03em] tabular-nums">
        {value}
      </b>
      {change === null ? (
        <span className="text-[13px] text-faint">–</span>
      ) : (
        <Delta value={change} points={points} higherIsWorse={higherIsWorse} />
      )}
    </Tag>
  );
}

/** The six headline figures, shared by every screen that needs a total. */
export function useMainStats(): Tile<MainStats> {
  return useTile<MainStats>(['main'], a => a.statsApi.getMainStats(a.siteId, a.period, a.filters), {
    bundled: true,
  });
}

/** The Overview's figures and chart: pick a figure to chart it, against the
 *  period before when there is one to line up with. */
export function TrafficCard(): ReactElement {
  const { siteId, statsApi, shared, site, period, filters, hasFilters } = useSite();
  const [metric, setMetric] = useState<ChartMetric>('visitors');
  const [asTable, setAsTable] = useState(false);
  const [compare, setCompare] = useState(readCompare);

  const main = useMainStats();
  const series = useTile<TimeseriesPoint[]>(
    ['timeseries'],
    a => a.statsApi.getTimeseries(a.siteId, a.period, a.filters),
    { bundled: true }
  );
  const points = series.data;

  const before = series.stale
    ? null
    : periodBefore(period, points?.[0]?.date, points?.[points.length - 1]?.date);
  // A share page may only ask for presets.
  const canCompare = before !== null && !(shared && before !== 'yesterday');
  const beforeSeries = useTile<TimeseriesPoint[]>(
    ['timeseries'],
    async () => {
      // Yesterday unfiltered is fetched whole behind Today (its next most
      // likely click), so the ticks come out of that same request.
      if (before === 'yesterday' && !hasFilters) {
        const bundle = await queryClient.fetchQuery(
          bundleQuery(queryClient, statsApi, siteId, 'yesterday')
        );
        return { data: bundle.timeseries };
      }
      return statsApi.getTimeseries(siteId, before!, filters);
    },
    {
      enabled: canCompare && !!points && (compare || before === 'yesterday'),
      period: before ?? 'all',
    }
  );

  const toggleCompare = (): void => {
    setCompare(on => {
      try {
        localStorage.setItem(COMPARE_KEY, on ? 'off' : 'on');
      } catch {
        /* storage blocked: lasts for this visit */
      }
      return !on;
    });
  };

  const stats = main.data;
  const comparable = period !== 'all';
  const change = (n: number): number | null => (comparable ? n : null);
  const aligned =
    canCompare && compare && points && !beforeSeries.stale
      ? alignBefore(points, beforeSeries.data)
      : [];
  // Nothing before means nothing to compare with, not a row of zero marks.
  const showsBefore = aligned.some(p => p && p[metric] > 0);
  const hourly = points?.[0] ? keyGranularity(points[0].date) === 'hour' : false;
  const weekly = points?.[0] ? keyGranularity(points[0].date) === 'week' : false;
  const endsNow = weekly
    ? isThisWeek(points![points!.length - 1].date, site?.timezone)
    : period !== 'yesterday' && !period.includes('..');
  const name = METRIC_NAMES[metric];
  const rows = (points ?? []).map((p, i) => ({
    key: p.date,
    label: axisLabel(p.date),
    title: bucketLabel(p.date),
    value: p[metric],
    before: showsBefore ? aligned[i]?.[metric] : undefined,
  }));

  return (
    <section
      className={cn('t-card transition-opacity duration-200', main.stale && 'opacity-50')}
      aria-busy={main.stale}
    >
      <div className="t-mets" data-six>
        {main.error ? (
          <div className="col-span-full px-4 pb-4">
            <PanelError onRetry={main.retry} />
          </div>
        ) : !stats ? (
          Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="t-met" aria-hidden>
              <div className="h-3 w-16 animate-pulse rounded bg-well" />
              <div className="mb-2.5 mt-3 h-5 w-14 animate-pulse rounded bg-well" />
              <div className="h-3 w-10 animate-pulse rounded bg-well" />
            </div>
          ))
        ) : (
          <>
            <Metric
              label="Visitors"
              value={formatCount(stats.visitors)}
              change={change(stats.visitorsChange)}
              active={metric === 'visitors'}
              onClick={() => setMetric('visitors')}
            />
            <Metric
              label="Visits"
              value={formatCount(stats.sessions)}
              change={change(stats.sessionsChange)}
              active={metric === 'sessions'}
              onClick={() => setMetric('sessions')}
            />
            <Metric
              label="Pageviews"
              value={formatCount(stats.pageviews)}
              change={change(stats.pageviewsChange)}
              active={metric === 'pageviews'}
              onClick={() => setMetric('pageviews')}
            />
            <Metric
              label="Views per visit"
              value={stats.sessions > 0 ? (stats.pageviews / stats.sessions).toFixed(2) : '0'}
              change={null}
            />
            <Metric
              label="Bounce rate"
              value={`${stats.bounceRate}%`}
              change={change(stats.bounceRateChange)}
              points
              higherIsWorse
            />
            <Metric
              label="Time on site"
              value={formatDuration(stats.avgDuration ?? 0)}
              change={
                comparable && (stats.avgDuration || stats.avgDurationChange)
                  ? stats.avgDurationChange
                  : null
              }
            />
          </>
        )}
      </div>

      <div className="mb-1.5 mt-4 flex min-h-9 items-center justify-between gap-x-3.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-soft">
          <span className="flex items-center gap-[7px]">
            <i className="h-[11px] w-[11px] rounded-[3px] bg-pri" />
            {name}
          </span>
          {showsBefore && (
            <span className="flex items-center gap-[7px]">
              <i className="h-[2px] w-3.5 bg-[var(--tick)]" />
              {before === 'yesterday' ? 'Yesterday' : 'Period before'}
            </span>
          )}
          {endsNow && rows.length > 0 && (
            <span className="flex items-center gap-[7px]">
              <i className="t-hatch h-[11px] w-[11px] rounded-[3px]" />
              {hourly ? 'This hour' : weekly ? 'This week' : 'Today'}, so far
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {canCompare && (
            <IconButton
              label={compare ? 'Hide the period before' : 'Compare with the period before'}
              pressed={compare}
              onClick={toggleCompare}
            >
              {compare ? <Eye /> : <EyeOff />}
            </IconButton>
          )}
          <IconButton
            label={asTable ? 'Show as bars' : 'Show as a table'}
            pressed={asTable}
            onClick={() => setAsTable(t => !t)}
          >
            {asTable ? <ChartColumn /> : <Table2 />}
          </IconButton>
        </div>
      </div>

      {series.error ? (
        <div className="flex h-[282px] flex-col">
          <PanelError onRetry={series.retry} />
        </div>
      ) : !points ? (
        <div className="flex h-[282px] items-end gap-2 pb-[26px] pr-11 pt-[26px]" aria-busy="true">
          {[40, 65, 50, 80, 55, 90, 70, 60, 85, 45, 75, 95].map((h, i) => (
            <div
              key={i}
              className="flex-1 animate-pulse rounded-t bg-well"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex h-[282px] flex-col items-center justify-center text-center">
          <p className="font-semibold">No data yet</p>
          <p className="mt-0.5 text-[13px] text-soft">
            Bars appear here once the tracking code is on the site.
          </p>
        </div>
      ) : asTable ? (
        <div className="max-h-[282px] overflow-auto">
          <table className="w-full tabular-nums">
            <thead className="sticky top-0 bg-canvas text-[12.5px] text-faint">
              <tr>
                <th className="pb-2 text-left font-medium">{hourly ? 'Hour' : 'Date'}</th>
                <th className="pb-2 text-right font-medium">{name}</th>
                {showsBefore && <th className="pb-2 text-right font-medium">Before</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key} className="border-t border-line">
                  <td className="py-2.5">{r.title}</td>
                  <td className="text-right font-semibold">{formatCount(r.value)}</td>
                  {showsBefore && (
                    <td className="text-right text-soft">
                      {r.before === undefined ? '–' : formatCount(r.before)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <BarChart points={rows} unit={name} openEnded={endsNow} />
      )}
    </section>
  );
}

export function IconButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactElement;
}): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-soft hover:bg-well hover:text-ink [&>svg]:h-[18px] [&>svg]:w-[18px]"
    >
      {children}
    </button>
  );
}
