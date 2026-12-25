import {
  customPeriod,
  isPreset,
  parseCustomPeriod,
  type PeriodParam,
  type TimeseriesPoint,
} from '@traks/shared';
import { dayCount, shiftDay } from '@/lib/days';

/**
 * Bucket keys are pre-computed at ingest in the *site's* IANA timezone
 * (see packages/shared/src/queries.ts → computeBucketKeys). Labels therefore
 * render them as local wall-clock values without any Date-parsing
 * translation, so an IST site's "11 AM bucket" shows as "11 AM" - not as
 * whatever the viewer's browser would convert UTC 11:00 to.
 *
 * Shapes produced by the server:
 *  - day   "YYYY-MM-DD"       (7d / 30d / 90d / 6m)
 *  - hour  "YYYY-MM-DDTHH"    (today)
 *  - week  "YYYY-Www"         (1y / all)
 */
export type Granularity = 'hour' | 'week' | 'day';

export function keyGranularity(key: string): Granularity {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}$/.test(key)) return 'hour';
  if (/^\d{4}-W\d{2}$/.test(key)) return 'week';
  return 'day';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function hourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

const monthDay = (month: number, day: number): string => `${MONTHS[month - 1]} ${day}`;

/**
 * Compute the Monday of a given ISO-8601 week number. Used purely for display,
 * so UTC arithmetic is fine - we only need the Y/M/D components out.
 */
function mondayOfIsoWeek(key: string): { month: number; day: number } {
  const [year, week] = key.split('-W').map(Number);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - jan4Day + 1 + (week - 1) * 7);
  return { month: monday.getUTCMonth() + 1, day: monday.getUTCDate() };
}

/** True when a weekly bucket holds today, by the site's own calendar. Quiet
 *  weeks are missing from the series, so its last one may be long over. */
export function isThisWeek(key: string, timeZone = 'UTC'): boolean {
  const [year, week] = key.split('-W').map(Number);
  const jan4 = Date.UTC(year, 0, 4);
  const monday = jan4 + ((week - 1) * 7 - ((new Date(jan4).getUTCDay() || 7) - 1)) * 86_400_000;
  const today = Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date()));
  return today >= monday && today < monday + 7 * 86_400_000;
}

/** Short axis label. */
export function axisLabel(key: string): string {
  switch (keyGranularity(key)) {
    case 'hour':
      return hourLabel(Number(key.slice(11, 13)));
    case 'week': {
      const { month, day } = mondayOfIsoWeek(key);
      return monthDay(month, day);
    }
    default:
      return monthDay(Number(key.slice(5, 7)), Number(key.slice(8, 10)));
  }
}

/** Fuller label for the tooltip and the table. */
export function bucketLabel(key: string): string {
  switch (keyGranularity(key)) {
    case 'hour':
      return `${monthDay(Number(key.slice(5, 7)), Number(key.slice(8, 10)))}, ${hourLabel(Number(key.slice(11, 13)))}`;
    case 'week': {
      const { month, day } = mondayOfIsoWeek(key);
      return `Week of ${monthDay(month, day)}`;
    }
    default:
      return `${monthDay(Number(key.slice(5, 7)), Number(key.slice(8, 10)))}, ${key.slice(0, 4)}`;
  }
}

/**
 * The period whose series lines up, bucket for bucket, with the one on
 * screen - or null when there is nothing to line up with ('all' has no
 * period before it, and weekly buckets don't tile a day-counted window).
 * `first` and `last` are the series' own first and last keys, so the days are
 * the site's, never the viewer's.
 */
export function periodBefore(
  period: PeriodParam,
  first: string | undefined,
  last: string | undefined
): PeriodParam | null {
  if (period === 'all' || !first || !last || keyGranularity(first) === 'week') return null;
  if (period === 'today') return 'yesterday';
  // A custom range names its own days; a preset's come from its series.
  const custom = isPreset(period) ? null : parseCustomPeriod(period);
  const from = custom?.from ?? first.slice(0, 10);
  const to = custom?.to ?? last.slice(0, 10);
  const days = dayCount(from, to);
  return customPeriod(shiftDay(from, -days), shiftDay(from, -1));
}

/** Previous-period points in the current series' order. Hours are matched by
 *  position in the day (a DST day has 23 or 25), days by index. */
export function alignBefore(
  current: TimeseriesPoint[],
  before: TimeseriesPoint[] | undefined
): (TimeseriesPoint | undefined)[] {
  if (!before || before.length === 0) return [];
  if (keyGranularity(before[0].date) !== keyGranularity(current[0]?.date ?? '')) return [];
  if (keyGranularity(before[0].date) === 'hour' && before.length <= 25 && current.length <= 25) {
    const byHour = new Map(before.map(p => [p.date.slice(11), p]));
    return current.map(p => byHour.get(p.date.slice(11)));
  }
  return current.map((_, i) => before[i]);
}
