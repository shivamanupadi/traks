import type { ReactElement } from 'react';
import { createLazyFileRoute, Outlet } from '@tanstack/react-router';
import { SiteProvider } from '@/lib/site';
import { SiteDialogs } from '@/components/site/SiteDialogs';

export const Route = createLazyFileRoute('/portal/site/$siteId')({
  component: SiteLayout,
});

/** Holds what a site's screens share (live socket, dates, filters, dialogs),
 *  so moving between them reconnects and refetches nothing. */
function SiteLayout(): ReactElement {
  const { siteId } = Route.useParams();
  const search = Route.useSearch();
  return (
    <SiteProvider key={siteId} siteId={siteId} search={search}>
      <Outlet />
      <SiteDialogs />
    </SiteProvider>
  );
}
