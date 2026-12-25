import { isPreset, parseCustomPeriod, type Period, type PeriodParam } from '@traks/shared';
import { rangeLabel } from '@/lib/days';

/** Full period names: the picker's options, and the screens' labels. */
export const PERIOD_NAMES: Record<Period, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  '6m': 'Last 6 months',
  '1y': 'Last year',
  all: 'All time',
};

/** Display name for any period: the preset's name, or the custom range's days. */
export function periodLabel(period: PeriodParam): string {
  if (isPreset(period)) return PERIOD_NAMES[period];
  const custom = parseCustomPeriod(period);
  return custom ? rangeLabel(custom.from, custom.to) : PERIOD_NAMES.today;
}
