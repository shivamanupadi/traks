import type { AnalyticsFilters } from '@/lib/api';
import type { TileCall } from '@/lib/site';

export interface ListTile {
  key: readonly string[];
  call: TileCall;
  bundled?: boolean;
}

/** One list request per filterable dimension, used by the panels and by the
 *  filter menu, so both always share one cache entry. */
export const LIST_TILES: Record<Exclude<keyof AnalyticsFilters, 'props'>, ListTile> = {
  page: {
    key: ['pages', 'top'],
    call: a => a.statsApi.getTopPages(a.siteId, a.period, 'top', a.filters),
    bundled: true,
  },
  source: {
    key: ['referrers'],
    call: a => a.statsApi.getTopReferrers(a.siteId, a.period, a.filters),
    bundled: true,
  },
  utmSource: {
    key: ['utm', 'source'],
    call: a => a.statsApi.getUtm(a.siteId, a.period, 'source', a.filters),
  },
  utmMedium: {
    key: ['utm', 'medium'],
    call: a => a.statsApi.getUtm(a.siteId, a.period, 'medium', a.filters),
  },
  utmCampaign: {
    key: ['utm', 'campaign'],
    call: a => a.statsApi.getUtm(a.siteId, a.period, 'campaign', a.filters),
  },
  country: {
    key: ['locations', 'country'],
    call: a => a.statsApi.getLocations(a.siteId, a.period, 'country', a.filters),
    bundled: true,
  },
  region: {
    key: ['locations', 'region'],
    call: a => a.statsApi.getLocations(a.siteId, a.period, 'region', a.filters),
  },
  city: {
    key: ['locations', 'city'],
    call: a => a.statsApi.getLocations(a.siteId, a.period, 'city', a.filters),
  },
  browser: {
    key: ['devices', 'browser'],
    call: a => a.statsApi.getDevices(a.siteId, a.period, 'browser', a.filters),
    bundled: true,
  },
  os: {
    key: ['devices', 'os'],
    call: a => a.statsApi.getDevices(a.siteId, a.period, 'os', a.filters),
    bundled: true,
  },
  device: {
    key: ['devices', 'device'],
    call: a => a.statsApi.getDevices(a.siteId, a.period, 'device', a.filters),
  },
};
