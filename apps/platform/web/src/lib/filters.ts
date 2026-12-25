import { parsePropsFilter } from '@traks/shared';
import type { AnalyticsFilters } from '@/lib/api';
import { countryName } from '@/components/analytics/CountryFlag';

export const FILTER_LABELS: Record<keyof AnalyticsFilters, string> = {
  page: 'Page',
  source: 'Source',
  utmSource: 'UTM Source',
  utmMedium: 'UTM Medium',
  utmCampaign: 'UTM Campaign',
  country: 'Country',
  region: 'Region',
  city: 'City',
  browser: 'Browser',
  os: 'OS',
  device: 'Device',
  props: 'Property',
};

/** One-line text for a filter, e.g. "Country: Germany" or "spaceid: a · eventid: b". */
export function describeFilter(key: keyof AnalyticsFilters, value: string): string {
  if (key === 'props') {
    return (parsePropsFilter(value) ?? []).map(([k, v]) => `${k}: ${v}`).join(' · ');
  }
  return `${FILTER_LABELS[key] ?? key}: ${key === 'country' ? countryName(value) : value}`;
}
