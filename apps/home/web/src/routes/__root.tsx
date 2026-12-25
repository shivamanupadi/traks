import { useEffect, type ReactElement } from 'react';
import { createRootRoute, Link, Outlet } from '@tanstack/react-router';
import { useTitle } from '@/lib/title';
import { EVENTS, track } from '@/lib/track';
import { Site } from '@/ui/Site';

export const Route = createRootRoute({
  component: Outlet,
  notFoundComponent: NotFound,
});

/** Unknown paths: reported as a '404' event so broken inbound links show up
 *  in the dashboard (the SPA serves index.html for every path). */
function NotFound(): ReactElement {
  useTitle('Page not found');
  useEffect(() => {
    track(EVENTS.NOT_FOUND, { path: location.pathname.slice(0, 500) });
  }, []);
  return (
    <Site>
      <main className="wrapx lost">
        <h1>That page is not here</h1>
        <p className="lead">
          The address may have changed. The docs and the wizard are both a click away.
        </p>
        <div className="row wrap">
          <Link className="btn pri" to="/">
            Go to the home page
          </Link>
          <Link className="btn" to="/docs">
            Open the docs
          </Link>
          <Link className="btn" to="/deploy">
            Deploy Traks
          </Link>
        </div>
      </main>
    </Site>
  );
}
