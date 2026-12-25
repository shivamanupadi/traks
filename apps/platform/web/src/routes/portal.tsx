import { lazy, Suspense, useEffect, useState } from 'react';
import { createFileRoute, Outlet, useLocation, useNavigate } from '@tanstack/react-router';
import { authClient } from '@/lib/auth-client';
import { overlayOpen } from '@/lib/escape';
import { useWorkspace, WorkspaceProvider } from '@/lib/workspace';
import { Sidebar } from '@/components/shell/Sidebar';
import { PhoneTabs, PhoneTop, UpdateNotice } from '@/components/shell/PhoneBars';
import { ErrorBoundary } from '@/components/ErrorBoundary';

const SearchPalette = lazy(() =>
  import('@/components/shell/SearchPalette').then(m => ({ default: m.SearchPalette }))
);
const AddSiteWizard = lazy(() =>
  import('@/components/sites/AddSiteWizard').then(m => ({ default: m.AddSiteWizard }))
);
const CreateWorkspaceDialog = lazy(() =>
  import('@/components/shell/CreateWorkspaceDialog').then(m => ({
    default: m.CreateWorkspaceDialog,
  }))
);

export const Route = createFileRoute('/portal')({
  component: PortalLayout,
});

function PortalLayout(): React.ReactNode {
  const navigate = useNavigate();
  const { data: session, isPending } = authClient.useSession();

  useEffect(() => {
    if (!isPending && !session) {
      navigate({ to: '/login' });
    }
  }, [isPending, session, navigate]);

  // Redirect /portal to /portal/sites
  useEffect(() => {
    if (!isPending && session && window.location.pathname === '/portal') {
      navigate({ to: '/portal/sites' });
    }
  }, [isPending, session, navigate]);

  if (isPending) return <ShellSkeleton />;
  if (!session) return null;

  return (
    <WorkspaceProvider>
      <Shell />
    </WorkspaceProvider>
  );
}

/** The frame without its contents, while the session is checked. */
function ShellSkeleton(): React.ReactNode {
  return (
    <div className="min-h-dvh desk:grid desk:grid-cols-[252px_minmax(0,1fr)]" aria-busy="true">
      <div className="hidden border-r border-line bg-side desk:block" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

function Shell(): React.ReactNode {
  const { current, setCurrentId } = useWorkspace();
  const { pathname } = useLocation();
  const [open, setOpen] = useState<'search' | 'site' | 'workspace' | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        // Never on top of an open form or drawer.
        setOpen(o => (o === 'search' ? null : overlayOpen() ? o : 'search'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const actions = {
    onSearch: () => setOpen('search'),
    onAddSite: () => setOpen('site'),
    onNewWorkspace: () => setOpen('workspace'),
  };
  const toggle =
    (which: 'site' | 'workspace') =>
    (on: boolean): void =>
      setOpen(on ? which : null);

  return (
    <div className="min-h-dvh desk:grid desk:grid-cols-[252px_minmax(0,1fr)]">
      <Sidebar {...actions} />
      <div className="min-w-0">
        <PhoneTop {...actions} />
        <UpdateNotice />
        <main className="mx-auto w-full max-w-[1240px] px-4 pb-[110px] pt-[22px] desk:px-10 desk:pb-[90px] desk:pt-[34px]">
          {/* A screen that fails leaves the navigation working. */}
          <ErrorBoundary resetKey={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      <PhoneTabs />
      <Suspense>
        {open === 'search' && <SearchPalette onClose={() => setOpen(null)} />}
        {open === 'site' && (
          <AddSiteWizard open onOpenChange={toggle('site')} workspaceId={current?.id} />
        )}
        {open === 'workspace' && (
          <CreateWorkspaceDialog open onOpenChange={toggle('workspace')} onCreated={setCurrentId} />
        )}
      </Suspense>
    </div>
  );
}
