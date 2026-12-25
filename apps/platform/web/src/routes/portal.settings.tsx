import { useEffect, useRef, useState, type ReactElement } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { requiredTextError } from '@traks/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHead, SettingRow } from '@/components/shell/Page';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field-error';
import { TimezoneSelect, offsetLabel } from '@/components/ui/timezone-select';
import { SiteFavicon } from '@/components/sites/SiteFavicon';
import { api, ApiError } from '@/lib/api';
import { useWorkspace } from '@/lib/workspace';

export const Route = createFileRoute('/portal/settings')({
  component: SettingsPage,
});

interface SiteRow {
  id: string;
  name: string;
  domain: string;
  timezone?: string | null;
  favicon?: string | null;
}

/**
 * Settings for the CURRENT workspace (sidebar switcher): the page title with
 * the workspace's role and counts, then one row per setting. Other workspaces
 * are managed by switching to them.
 */
function SettingsPage(): ReactElement {
  const { current, workspaces } = useWorkspace();
  const isOwner = current?.role === 'owner';

  // One sites read serves the header count and the timezone card.
  const sitesQ = useQuery({
    queryKey: ['sites', current?.id],
    queryFn: () => api.getSites(current!.id),
    enabled: !!current,
    staleTime: 60_000,
  });
  const sites = ((sitesQ.data as any)?.data ?? []) as SiteRow[];

  return (
    <div>
      <PageHeader />
      {current && (
        <div>
          {isOwner && <WorkspaceSection />}
          <TimezoneSection sites={sites} sitesLoaded={sitesQ.isSuccess} />
          <DangerSection isLastWorkspace={workspaces.length <= 1} />
        </div>
      )}
    </div>
  );
}

/** Title like every other tab, plus the workspace's role, sites and members. */
function PageHeader(): ReactElement {
  const { current } = useWorkspace();
  const isOwner = current?.role === 'owner';
  // The roster is owner-only on the server; members just don't see a count.
  const membersQ = useQuery({
    queryKey: ['members', current?.id],
    queryFn: () => api.getMembers(current!.id),
    enabled: !!current && isOwner,
    staleTime: 60_000,
  });
  const memberCount = ((membersQ.data as any)?.data as unknown[] | undefined)?.length;

  return (
    <PageHead
      eyebrow={
        current
          ? [
              `${current.siteCount} ${current.siteCount === 1 ? 'site' : 'sites'}`,
              memberCount !== undefined &&
                `${memberCount} ${memberCount === 1 ? 'member' : 'members'}`,
            ]
              .filter(Boolean)
              .join(', ')
          : ' '
      }
      title={current ? `${current.name} settings` : undefined}
      sub={
        current &&
        (isOwner
          ? 'You are an owner, so you can rename it, set its time zone and delete it.'
          : 'You are a member. You can view its dashboards; only an owner can change these settings.')
      }
    />
  );
}

/** Owners only: rename. The page header shows the name to everyone. */
function WorkspaceSection(): ReactElement | null {
  const queryClient = useQueryClient();
  const { current } = useWorkspace();
  const [name, setName] = useState(current?.name ?? '');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // Track workspace switches: the field always reflects the active workspace.
  useEffect(() => {
    setName(current?.name ?? '');
    setError('');
  }, [current?.id, current?.name]);

  const rename = useMutation({
    mutationFn: () => api.updateWorkspace(current!.id, { name: name.trim() }),
    onSuccess: () => {
      setError('');
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
    onError: err =>
      setError(err instanceof ApiError ? err.message : 'Could not rename the workspace'),
  });

  if (!current) return null;
  const wsNameError = requiredTextError(name, 100, 'Workspace name');
  const dirty = name.trim() !== current.name;
  const nameChanged = !wsNameError && dirty;

  return (
    <SettingRow title="Name" hint="Shown in the sidebar and on invitations.">
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-start"
        onSubmit={e => {
          e.preventDefault();
          if (nameChanged && !rename.isPending) rename.mutate();
        }}
      >
        <div className="w-full sm:max-w-[360px] sm:flex-1">
          <Input
            value={name}
            maxLength={100}
            aria-label="Workspace name"
            aria-invalid={!!wsNameError}
            onChange={e => setName(e.target.value)}
          />
          <FieldError message={wsNameError} />
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="submit"
            disabled={!nameChanged || rename.isPending}
            isLoading={rename.isPending}
            size="lg"
            className="px-4"
          >
            {saved ? (
              <>
                <Check className="h-4 w-4" />
                Saved
              </>
            ) : (
              'Save'
            )}
          </Button>
          {dirty && !rename.isPending && (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="px-4"
              onClick={() => setName(current.name)}
            >
              Cancel
            </Button>
          )}
        </div>
      </form>
      {error && <p className="mt-2.5 text-dn">{error}</p>}
    </SettingRow>
  );
}

/** Current wall-clock time in `tz`, refreshed every 30s. */
function useZoneClock(tz: string): { time: string; day: string } | null {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!tz) return null;
  try {
    return {
      time: new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
      }).format(now),
      day: new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }).format(now),
    };
  } catch {
    return null;
  }
}

/**
 * One reporting zone for every site. Owners pick and apply it (the bulk
 * endpoint skips member workspaces); members see it read-only, since it
 * shapes every chart they read.
 */
function TimezoneSection({
  sites,
  sitesLoaded,
}: {
  sites: SiteRow[];
  sitesLoaded: boolean;
}): ReactElement | null {
  const queryClient = useQueryClient();
  const { current } = useWorkspace();
  const isOwner = current?.role === 'owner';
  const [timezone, setTimezone] = useState('');
  const [applied, setApplied] = useState(false);

  const zoneOf = (s: SiteRow): string => s.timezone || 'UTC';
  const distinctZones = [...new Set(sites.map(zoneOf))];
  const uniformZone = distinctZones.length === 1 ? distinctZones[0] : null;

  // Seed the picker once per workspace, as soon as its sites load: the
  // shared zone if uniform, else the browser's zone as the suggested value to
  // unify on. Keyed by workspace so switching re-seeds instead of carrying
  // the previous workspace's pick over.
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    if (!current || !sitesLoaded || sites.length === 0) return;
    if (seededFor.current === current.id) return;
    seededFor.current = current.id;
    setTimezone(uniformZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, sitesLoaded, sites]);

  const applyTimezone = useMutation({
    mutationFn: () => api.setAllSitesTimezone(timezone, current!.id),
    onSuccess: () => {
      // Every bucket window depends on the zone - refetch everything.
      queryClient.invalidateQueries({ queryKey: ['sites'] });
      queryClient.invalidateQueries({ queryKey: ['site-analytics'] });
      queryClient.invalidateQueries({ queryKey: ['site'] });
      setApplied(true);
      setTimeout(() => setApplied(false), 2500);
    },
  });
  const applyError = applyTimezone.isError
    ? ((applyTimezone.error as Error)?.message ?? 'Could not apply the timezone')
    : '';
  const timezoneChanged = timezone !== '' && (uniformZone === null || timezone !== uniformZone);
  const shownZone = isOwner ? timezone : (uniformZone ?? '');
  const clock = useZoneClock(shownZone);

  if (!current) return null;

  const clockLine = clock && (
    <p className="mt-2.5 text-soft">
      It is <b className="font-semibold tabular-nums text-ink">{clock.time}</b> there now,{' '}
      {clock.day}.
    </p>
  );

  const siteList = sites.length > 0 && (
    <ul className="mt-4">
      {sites.map(s => {
        const zone = zoneOf(s);
        const willChange = isOwner && timezone !== '' && zone !== timezone;
        return (
          <li
            key={s.id}
            className="flex min-h-[44px] min-w-0 items-center justify-between gap-3 border-t border-line"
          >
            <span className="flex min-w-0 items-center gap-2">
              <SiteFavicon favicon={s.favicon} size={16} fallbackClassName="text-faint" />
              <span className="truncate">{s.domain || s.name}</span>
            </span>
            <span
              title={zone}
              className={`min-w-0 truncate ${willChange ? 'font-semibold text-pt' : 'text-soft'}`}
            >
              {zone.replaceAll('_', ' ')}
              {willChange && ', will change'}
            </span>
          </li>
        );
      })}
    </ul>
  );

  if (!isOwner) {
    return (
      <SettingRow title="Time zone" hint="Set by the workspace owner.">
        <p>
          {uniformZone ? (
            <>
              <b className="font-semibold">{uniformZone.replaceAll('_', ' ')}</b>{' '}
              <span className="text-soft">{offsetLabel(uniformZone)}</span>
            </>
          ) : sites.length > 0 ? (
            'Sites use different zones.'
          ) : (
            <span className="text-soft">No sites yet.</span>
          )}
        </p>
        {clockLine}
        {uniformZone === null && siteList}
      </SettingRow>
    );
  }

  return (
    <SettingRow title="Time zone" hint="Where every site’s days start and end.">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <TimezoneSelect value={timezone} onChange={setTimezone} className="sm:w-[360px]" />
        <Button
          onClick={() => applyTimezone.mutate()}
          disabled={!timezoneChanged || applyTimezone.isPending || sites.length === 0}
          isLoading={applyTimezone.isPending}
          size="lg"
          className="px-4"
        >
          {applied ? (
            <>
              <Check className="h-4 w-4" />
              Applied
            </>
          ) : sites.length > 1 ? (
            `Apply to ${sites.length} sites`
          ) : (
            'Apply'
          )}
        </Button>
      </div>
      {clockLine}
      {sitesLoaded && sites.length === 0 && (
        <p className="mt-2.5 text-soft">Add a site first; the zone applies per site.</p>
      )}
      {siteList}
      {uniformZone === null && sites.length > 0 && (
        <p className="mt-2.5 text-dn">
          Your sites use different timezones ({distinctZones.join(', ')}). Applying puts them all on
          one.
        </p>
      )}
      {applyError && (
        <p className="mt-2.5 text-dn">
          {applyError}. Nothing was changed. Check your connection and try again.
        </p>
      )}
      <p className="mt-3 max-w-[62ch] text-soft">
        Takes effect on new data within a minute. Already-collected events keep their original
        bucketing, so past days may look shifted until new data accumulates.
      </p>
    </SettingRow>
  );
}

/** Delete (owners) or leave (members), with the existing confirmations. */
function DangerSection({ isLastWorkspace }: { isLastWorkspace: boolean }): ReactElement | null {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { current, setCurrentId, workspaces } = useWorkspace();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [error, setError] = useState('');

  const remove = useMutation({
    mutationFn: () => api.deleteWorkspace(current!.id),
    onSuccess: () => {
      setError('');
      setConfirmOpen(false);
      // Fall back to another workspace before the deleted one vanishes.
      const next = workspaces.find(w => w.id !== current!.id);
      if (next) setCurrentId(next.id);
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
    },
    onError: err => {
      setConfirmOpen(false);
      setError(err instanceof ApiError ? err.message : 'Could not delete the workspace');
    },
  });

  const leave = useMutation({
    mutationFn: () => api.leaveWorkspace(current!.id),
    onSuccess: () => {
      setError('');
      setLeaveOpen(false);
      const next = workspaces.find(w => w.id !== current!.id);
      if (next) setCurrentId(next.id);
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      // If this was their last workspace the account is gone too - the next
      // request 401s and lands on /login by itself.
      navigate({ to: '/portal/sites' });
    },
    onError: err => {
      setLeaveOpen(false);
      setError(err instanceof ApiError ? err.message : 'Could not leave the workspace');
    },
  });

  if (!current) return null;
  const isOwner = current.role === 'owner';
  // Deletion blockers are explained inside the dialog, not by disabling the
  // button - a dead button never tells anyone why.
  const deleteBlocked = current.siteCount > 0 || isLastWorkspace;

  return (
    <>
      <SettingRow
        title={isOwner ? 'Delete workspace' : 'Leave workspace'}
        hint={
          isOwner
            ? current.siteCount > 0
              ? `Delete its ${
                  current.siteCount === 1 ? 'site' : `${current.siteCount} sites`
                } first; it must be empty.`
              : isLastWorkspace
                ? 'This is your only workspace. Create another first.'
                : 'It is empty. Members lose access and pending invites stop working.'
            : workspaces.length <= 1
              ? 'This is your only workspace here, so leaving also removes your account on this instance.'
              : 'You give up access to its sites. Your other workspaces are unaffected.'
        }
      >
        <Button
          variant="outline"
          className="text-dn"
          onClick={() => (isOwner ? setConfirmOpen(true) : setLeaveOpen(true))}
          disabled={isOwner ? remove.isPending : leave.isPending}
        >
          {isOwner ? 'Delete workspace' : 'Leave workspace'}
        </Button>
        {error && <p className="mt-2.5 text-dn">{error}</p>}
      </SettingRow>

      <Dialog open={leaveOpen} onOpenChange={setLeaveOpen}>
        <DialogContent onClose={() => setLeaveOpen(false)} className="max-w-md">
          <DialogHeader>
            <DialogTitle>Leave {current.name}?</DialogTitle>
            <DialogDescription>
              {workspaces.length <= 1
                ? 'You immediately lose access to its sites and dashboards. Since this is your only workspace on this instance, your account here is removed as well, and you would need a new invitation to come back. Nothing happens to the sites or their data.'
                : 'You immediately lose access to its sites and dashboards. Your other workspaces are unaffected, and you can only return if an owner invites you again.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setLeaveOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => leave.mutate()}
              isLoading={leave.isPending}
              variant="destructive"
            >
              Leave workspace
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent onClose={() => setConfirmOpen(false)} className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {deleteBlocked ? `${current.name} can’t be deleted yet` : `Delete ${current.name}?`}
            </DialogTitle>
            <DialogDescription>
              {current.siteCount > 0
                ? `This workspace still has ${current.siteCount} ${
                    current.siteCount === 1 ? 'site' : 'sites'
                  }. Deleting a workspace would take its analytics with it, so a workspace must be empty first: delete its sites, then come back here.`
                : isLastWorkspace
                  ? 'This is your only workspace, and your account needs at least one. Create another workspace from the menu at the top of the sidebar first, then delete this one.'
                  : 'Its members lose access and any pending invites stop working. The workspace is empty, so no sites or analytics data are affected.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            {deleteBlocked ? (
              <Button onClick={() => setConfirmOpen(false)}>Got it</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => remove.mutate()}
                  isLoading={remove.isPending}
                  variant="destructive"
                >
                  Delete workspace
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
