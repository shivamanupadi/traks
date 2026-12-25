import { createFileRoute } from '@tanstack/react-router';
import { queryClient } from '@/lib/queryClient';
import { siteQuery } from '@/lib/queries';
import { validateSiteSearch } from '@/lib/siteSearch';

export const Route = createFileRoute('/portal/site/$siteId')({
  validateSearch: validateSiteSearch,
  // Start the site record while the screen's code and the session check are
  // still on their way. Never awaited: the screens own loading and errors.
  loader: ({ params }) => {
    void queryClient.prefetchQuery(siteQuery(params.siteId));
  },
});
