import { lazy, Suspense, type ReactElement } from 'react';
import { periodLabel } from '@/lib/periods';
import { useSite } from '@/lib/site';
import { copyOf, useFunnel, useGoalStats } from './panels';

const InstallModal = lazy(() =>
  import('@/components/sites/InstallModal').then(m => ({ default: m.InstallModal }))
);
const EditSiteModal = lazy(() =>
  import('@/components/sites/EditSiteModal').then(m => ({ default: m.EditSiteModal }))
);
const DeleteSiteModal = lazy(() =>
  import('@/components/sites/DeleteSiteModal').then(m => ({ default: m.DeleteSiteModal }))
);
const ShareDialog = lazy(() =>
  import('@/components/sites/ShareDialog').then(m => ({ default: m.ShareDialog }))
);
const SaveSegmentDialog = lazy(() =>
  import('./SaveSegmentDialog').then(m => ({ default: m.SaveSegmentDialog }))
);
const GoalFormModal = lazy(() =>
  import('@/components/analytics/GoalFormModal').then(m => ({ default: m.GoalFormModal }))
);
const FunnelFormModal = lazy(() =>
  import('@/components/analytics/FunnelFormModal').then(m => ({ default: m.FunnelFormModal }))
);
const GoalsDrawer = lazy(() =>
  import('@/components/analytics/GoalsDrawer').then(m => ({ default: m.GoalsDrawer }))
);
const FunnelsDrawer = lazy(() =>
  import('@/components/analytics/FunnelsDrawer').then(m => ({ default: m.FunnelsDrawer }))
);

/** The one dialog the site's screens have open. Only one shows at a time, so
 *  a form always replaces the drawer it was opened from. */
export function SiteDialogs(): ReactElement | null {
  const { siteId, site, canManage, dialog, openDialog } = useSite();
  if (!dialog) return null;
  const props = {
    open: true,
    onOpenChange: (open: boolean) => {
      if (!open) openDialog(null);
    },
    siteId,
  };
  const sitePart = site ? { name: site.name, domain: site.domain, timezone: site.timezone } : null;

  return (
    <Suspense>
      {dialog.kind === 'install' && <InstallModal {...props} site={site as never} />}
      {dialog.kind === 'segment' && <SaveSegmentDialog onClose={() => openDialog(null)} />}
      {canManage && site && (
        <>
          {dialog.kind === 'edit' && <EditSiteModal {...props} site={sitePart as never} />}
          {dialog.kind === 'delete' && <DeleteSiteModal {...props} site={sitePart as never} />}
          {dialog.kind === 'share' && (
            <ShareDialog
              {...props}
              siteName={site.name}
              sharing={{
                public: Boolean(site.public),
                publicGoals: Boolean(site.publicGoals),
                publicFunnels: Boolean(site.publicFunnels),
                publicEvents: Boolean(site.publicEvents),
              }}
            />
          )}
          {dialog.kind === 'goal' && (
            <GoalFormModal
              {...props}
              domain={site.domain}
              goal={dialog.goal}
              draft={dialog.draft}
            />
          )}
          {dialog.kind === 'funnel' && (
            <FunnelFormModal
              {...props}
              domain={site.domain}
              funnel={dialog.funnel}
              draft={dialog.draft}
            />
          )}
          {dialog.kind === 'goals' && <GoalsDialog {...props} />}
          {dialog.kind === 'funnels' && <FunnelsDialog {...props} />}
        </>
      )}
    </Suspense>
  );
}

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  siteId: string;
}

function GoalsDialog(props: DrawerProps): ReactElement {
  const { site, period, openDialog } = useSite();
  const goals = useGoalStats();
  return (
    <GoalsDrawer
      {...props}
      siteLabel={site?.domain}
      stats={goals.data}
      periodLabel={periodLabel(period)}
      onAdd={() => openDialog({ kind: 'goal', goal: null })}
      onEdit={goal => openDialog({ kind: 'goal', goal })}
      onDuplicate={goal => openDialog({ kind: 'goal', goal: null, draft: copyOf(goal) })}
    />
  );
}

function FunnelsDialog(props: DrawerProps): ReactElement {
  const { site, openDialog, setFunnelId } = useSite();
  const { activeId } = useFunnel();
  return (
    <FunnelsDrawer
      {...props}
      siteLabel={site?.domain}
      selectedId={activeId}
      onAdd={() => openDialog({ kind: 'funnel', funnel: null })}
      onEdit={funnel => openDialog({ kind: 'funnel', funnel })}
      onSelect={id => {
        setFunnelId(id);
        openDialog(null);
      }}
      onDuplicate={funnel => openDialog({ kind: 'funnel', funnel: null, draft: copyOf(funnel) })}
    />
  );
}
