import { api } from '@/lib/api';

/** Queries used from more than one place, so they always share one entry. */
interface SharedQuery {
  queryKey: readonly unknown[];
  queryFn: () => Promise<any>;
  staleTime?: number;
  enabled?: boolean;
}

export const siteQuery = (siteId: string): SharedQuery => ({
  queryKey: ['site', siteId],
  queryFn: () => api.getSite(siteId),
  staleTime: 300_000,
});

export const sitesQuery = (workspaceId: string | undefined): SharedQuery => ({
  queryKey: ['sites', workspaceId],
  queryFn: () => api.getSites(workspaceId!),
  enabled: !!workspaceId,
});

/** Goal and funnel definitions live in D1, so listing them is cheap. */
export const goalsQuery = (siteId: string): SharedQuery => ({
  queryKey: ['site-goals', siteId],
  queryFn: () => api.getGoals(siteId),
  staleTime: 60_000,
});

export const funnelsQuery = (siteId: string): SharedQuery => ({
  queryKey: ['site-funnels', siteId],
  queryFn: () => api.getFunnels(siteId),
  staleTime: 60_000,
});

export const segmentsQuery = (siteId: string): SharedQuery => ({
  queryKey: ['site-segments', siteId],
  queryFn: () => api.getSegments(siteId),
  staleTime: 60_000,
});
