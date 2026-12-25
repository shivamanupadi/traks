import { createFileRoute } from '@tanstack/react-router';
import { isPeriodParam, type PeriodParam } from '@traks/shared';
import { api } from '@/lib/api';
import { FILTER_LABELS } from '@/lib/filters';
import { queryClient } from '@/lib/queryClient';
import { bundleQuery } from '@/lib/stats';

export const Route = createFileRoute('/portal/site/$siteId/')({
  loaderDeps: ({ search }) => {
    const s = search as Record<string, unknown>;
    return {
      period: (isPeriodParam(s.period) ? s.period : 'today') as PeriodParam,
      filtered: Object.keys(FILTER_LABELS).some(key => Boolean(s[key])),
    };
  },
  // The Overview's numbers, asked for as soon as the address is known: on a
  // cold load that is a round trip earlier than waiting for the screen. Not
  // awaited, and the bundle has no filtered form.
  loader: ({ params, deps, preload }) => {
    // Pointing at a link loads code only; numbers cost a query.
    if (deps.filtered || preload) return;
    void queryClient.prefetchQuery(bundleQuery(queryClient, api, params.siteId, deps.period));
  },
});
