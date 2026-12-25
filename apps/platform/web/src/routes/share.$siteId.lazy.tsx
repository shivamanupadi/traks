import { useEffect, type ReactElement } from 'react';
import { createLazyFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/lib/api';
import { getPublicSite } from '@/lib/publicApi';
import { BundleProvider, SiteProvider, useSite } from '@/lib/site';
import { useVisible } from '@/lib/useVisible';
import { TrafficCard } from '@/components/analytics/TrafficCard';
import { Logo, SiteMark } from '@/components/shell/Sidebar';
import { useTrafficTitle } from '@/components/site/Overview';
import { ScreenHead } from '@/components/site/ScreenHead';
import {
  DevicesPanel,
  EventsPanel,
  FunnelsSection,
  GoalsSection,
  PagesPanel,
  PlacesPanel,
  SourcesPanel,
} from '@/components/site/panels';

export const Route = createLazyFileRoute('/share/$siteId')({
  component: SharePage,
});

/**
 * A site's public dashboard. Anyone with the link can read it; nothing here
 * needs or uses a session. The owner decides in Share settings whether the
 * site is public and which optional sections come along.
 */
function SharePage(): ReactElement {
  const { siteId } = Route.useParams();
  const search = Route.useSearch();

  const siteQ = useQuery({
    queryKey: ['public-site', siteId],
    queryFn: () => getPublicSite(siteId),
    staleTime: 60_000,
    // A 404 is an answer (not public / no such site), not a blip.
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  });
  const site = siteQ.data?.data;

  // Share links are for the people they're sent to, not search results.
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  useEffect(() => {
    if (!site) return;
    const previous = document.title;
    document.title = `${site.name} analytics · Traks`;
    return () => {
      document.title = previous;
    };
  }, [site]);

  if (site) {
    return (
      <SiteProvider key={siteId} siteId={siteId} search={search} shared={site}>
        <SharedDashboard name={site.name} favicon={site.favicon} />
      </SiteProvider>
    );
  }
  if (siteQ.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center text-soft" aria-busy="true">
        Loading…
      </div>
    );
  }
  const notPublic = siteQ.error instanceof ApiError && siteQ.error.status === 404;
  return (
    <div className="mx-auto max-w-md px-6 py-28 text-center">
      <h1 className="text-[24px]">
        {notPublic ? 'This dashboard isn’t public' : 'Couldn’t load this dashboard'}
      </h1>
      <p className="mt-2 text-soft">
        {notPublic
          ? 'The link may be wrong, or the owner has stopped sharing it.'
          : 'Check your connection and refresh the page.'}
      </p>
    </div>
  );
}

const GRID = 'mt-[18px] grid grid-cols-1 gap-[18px] lg:grid-cols-2';

function SharedDashboard({
  name,
  favicon,
}: {
  name: string;
  favicon?: string | null;
}): ReactElement {
  return (
    <div className="mx-auto w-full max-w-[1160px] px-4 pb-16 pt-6 sm:px-8 sm:pt-9">
      <header className="mb-[30px] flex items-center gap-2.5">
        <SiteMark favicon={favicon} />
        <b className="min-w-0 truncate font-semibold">{name}</b>
        <span className="truncate text-soft max-sm:hidden">Public dashboard</span>
      </header>
      <main>
        <BundleProvider>
          <SharedPanels />
        </BundleProvider>
      </main>
      <footer className="mt-11 flex justify-center">
        <a
          href="https://traks.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 text-soft hover:text-ink"
        >
          <Logo />
          Counted by Traks, without cookies
        </a>
      </footer>
    </div>
  );
}

/** What a public page may show: the four lists, plus the sections the owner
 *  switched on. Links, bots, page flow and live visitors never are. */
function SharedPanels(): ReactElement {
  const { shared } = useSite();
  const title = useTrafficTitle();
  const [lowerRef, lowerVisible] = useVisible();
  const [ref, visible] = useVisible();
  const sections = shared!.sections;
  return (
    <>
      <ScreenHead title={title} />
      <TrafficCard />
      <div className={GRID}>
        <PagesPanel />
        <SourcesPanel />
      </div>
      <div ref={lowerRef} className={GRID}>
        <PlacesPanel enabled={lowerVisible} />
        <DevicesPanel enabled={lowerVisible} />
      </div>
      <div ref={ref}>
        {visible && (
          <>
            {sections.events && (
              <div className="mt-[18px]">
                <EventsPanel />
              </div>
            )}
            {sections.goals && (
              <>
                <h2 className="mb-3.5 mt-9 text-[20px]">Goals</h2>
                <GoalsSection />
              </>
            )}
            {sections.funnels && (
              <>
                <h2 className="mb-3.5 mt-9 text-[20px]">Funnels</h2>
                <FunnelsSection />
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
