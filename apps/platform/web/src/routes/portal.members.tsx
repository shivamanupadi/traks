import { useState, type ReactElement, type ReactNode } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { emailError } from '@traks/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CopyButton, PageHead, Segmented } from '@/components/shell/Page';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field-error';
import { api, ApiError } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { useWorkspace } from '@/lib/workspace';

export const Route = createFileRoute('/portal/members')({
  component: MembersPage,
});

type Role = 'owner' | 'member';

interface Member {
  userId: string;
  role: Role;
  email: string;
  name: string | null;
  joinedAt: string | null;
}

interface Invite {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

/**
 * Members (owners only): invite with a link at the top, then everyone who has
 * access and the invites nobody has used yet.
 */
function MembersPage(): ReactElement {
  const { current } = useWorkspace();
  const isOwner = current?.role === 'owner';

  if (isOwner && current) {
    return <OwnerView workspaceId={current.id} workspaceName={current.name} />;
  }
  return (
    <PageHead
      eyebrow="Members"
      title={current ? 'Owners manage members' : undefined}
      sub={current && 'Only a workspace owner can see and invite people here.'}
    />
  );
}

function OwnerView({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName: string;
}): ReactElement {
  const queryClient = useQueryClient();
  const { data: session } = authClient.useSession();
  const myUserId: string | undefined = session?.user?.id;

  const [confirmMember, setConfirmMember] = useState<Member | null>(null);
  const [actionError, setActionError] = useState('');

  const membersQ = useQuery({
    queryKey: ['members', workspaceId],
    queryFn: () => api.getMembers(workspaceId),
  });
  const members = ((membersQ.data as any)?.data ?? []) as Member[];

  const invitesQ = useQuery({
    queryKey: ['invitations', workspaceId],
    queryFn: () => api.getInvitations(workspaceId),
  });
  const invites = ((invitesQ.data as any)?.data ?? []) as Invite[];

  const removeMember = useMutation({
    // Self-removal is "leave" in the org plugin; removing others goes by email.
    mutationFn: (member: Member) =>
      member.userId === myUserId
        ? api.leaveWorkspace(workspaceId)
        : api.removeMember(workspaceId, member.email),
    onSuccess: (_res, member) => {
      setActionError('');
      setConfirmMember(null);
      queryClient.invalidateQueries({ queryKey: ['members', workspaceId] });
      if (member.userId === myUserId) {
        queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      }
    },
    onError: err => {
      setConfirmMember(null);
      setActionError(err instanceof ApiError ? err.message : 'Could not remove the member');
    },
  });

  const revokeInvite = useMutation({
    mutationFn: (invitationId: string) => api.revokeInvitation(workspaceId, invitationId),
    onSuccess: () => {
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['invitations', workspaceId] });
    },
    onError: err =>
      setActionError(err instanceof ApiError ? err.message : 'Could not revoke the invite'),
  });

  const owners = members.filter(m => m.role === 'owner').length;

  return (
    <div>
      <PageHead
        eyebrow="Members"
        title={
          membersQ.isPending
            ? undefined
            : membersQ.isError
              ? 'Members'
              : `${members.length} ${members.length === 1 ? 'person has' : 'people have'} access`
        }
        sub={`Members view the dashboards of ${workspaceName}. Owners also manage sites and invites.`}
      />

      <InvitePanel workspaceId={workspaceId} />

      {actionError && <p className="mb-3 text-dn">{actionError}</p>}

      <h2 className="mb-1 mt-9 text-[17px]">
        People{' '}
        {members.length > 0 && (
          <span className="font-medium text-soft">
            {owners} {owners === 1 ? 'owner' : 'owners'}
          </span>
        )}
      </h2>
      {membersQ.isPending ? (
        <div className="mt-3 space-y-2" aria-busy="true">
          {[0, 1].map(i => (
            <div key={i} className="h-[64px] animate-pulse rounded-[14px] bg-well" />
          ))}
        </div>
      ) : membersQ.isError ? (
        <p className="mt-2 text-dn">Couldn&rsquo;t load the members. Refresh to try again.</p>
      ) : (
        <ul>
          {members.map(m => {
            const isMe = m.userId === myUserId;
            return (
              <PersonRow
                key={m.userId}
                mark={initials(m.name || m.email)}
                name={
                  <>
                    <span className="truncate font-semibold">
                      {m.name || m.email.split('@')[0]}
                    </span>
                    {isMe && <span className="shrink-0 text-soft">you</span>}
                  </>
                }
                detail={m.email}
                role={m.role}
                when={m.joinedAt ? `Joined ${formatDate(m.joinedAt)}` : ''}
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmMember(m)}
                  disabled={removeMember.isPending}
                >
                  {isMe ? 'Leave' : 'Remove'}
                </Button>
              </PersonRow>
            );
          })}
        </ul>
      )}

      {invites.length > 0 && (
        <>
          <h2 className="mb-1 mt-9 text-[17px]">
            Waiting to join{' '}
            <span className="font-medium text-soft">
              {invites.length} {invites.length === 1 ? 'invite' : 'invites'}
            </span>
          </h2>
          <ul>
            {invites.map(inv => (
              <PersonRow
                key={inv.id}
                mark={<Mail className="h-[17px] w-[17px] text-soft" strokeWidth={1.8} />}
                name={<span className="truncate font-semibold">{inv.email}</span>}
                detail={`Expires ${formatRelative(inv.expiresAt)}`}
                role={inv.role === 'owner' ? 'owner' : 'member'}
                when=""
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => revokeInvite.mutate(inv.id)}
                  disabled={revokeInvite.isPending}
                >
                  Revoke
                </Button>
              </PersonRow>
            ))}
          </ul>
        </>
      )}

      <Dialog open={!!confirmMember} onOpenChange={open => !open && setConfirmMember(null)}>
        <DialogContent onClose={() => setConfirmMember(null)} className="max-w-md">
          {confirmMember && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {confirmMember.userId === myUserId
                    ? `Leave ${workspaceName}?`
                    : `Remove ${confirmMember.name || confirmMember.email}?`}
                </DialogTitle>
                <DialogDescription>
                  {confirmMember.userId === myUserId
                    ? 'You immediately lose access to this workspace. As an owner, you can only leave while the workspace has another owner. If this was your only workspace on this instance, your account here is removed as well and you would need a new invitation to come back.'
                    : `${confirmMember.email} immediately loses access to ${workspaceName}. If this is their only workspace on this instance, their account here is removed entirely and a new invitation would be needed to bring them back. Sites and analytics data stay in the workspace.`}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setConfirmMember(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => removeMember.mutate(confirmMember)}
                  isLoading={removeMember.isPending}
                  variant="destructive"
                >
                  {confirmMember.userId === myUserId ? 'Leave workspace' : 'Remove member'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Always-visible invite form; the created link replaces it, shown once. */
function InvitePanel({ workspaceId }: { workspaceId: string }): ReactElement {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [role, setRole] = useState<Role>('member');
  const [inviteUrl, setInviteUrl] = useState('');
  const [invitedEmail, setInvitedEmail] = useState('');
  const emailErr = emailError(email);

  const createInvite = useMutation({
    mutationFn: () => api.createInvitation(workspaceId, { email: email.trim(), role }),
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ['invitations', workspaceId] });
      setInvitedEmail(email.trim());
      setInviteUrl(`${window.location.origin}/invite/${result.token}`);
      setEmail('');
      setEmailTouched(false);
    },
  });

  const submit = (): void => {
    setEmailTouched(true);
    if (!emailErr && !createInvite.isPending) createInvite.mutate();
  };

  const reset = (): void => {
    setInviteUrl('');
    setInvitedEmail('');
    setRole('member');
    createInvite.reset();
  };

  if (inviteUrl) {
    return (
      <section className="rounded-[18px] bg-wash p-5 sm:p-6" aria-live="polite">
        <h2 className="text-[18px] [overflow-wrap:anywhere]">Send this link to {invitedEmail}</h2>
        <p className="mt-0.5">
          It is shown once, works once and lasts 7 days. They join as{' '}
          {role === 'owner' ? 'an owner' : 'a member'}.
        </p>
        <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center">
          <code
            id="invite-url"
            className="min-w-0 flex-1 select-all truncate rounded-[11px] bg-canvas px-[14px] py-[9px] font-mono text-[13px]"
          >
            {inviteUrl}
          </code>
          <CopyButton
            text={inviteUrl}
            label="Copy link"
            variant="default"
            fallbackId="invite-url"
          />
        </div>
        <button onClick={reset} className="mt-3.5 font-semibold underline-offset-2 hover:underline">
          Invite someone else
        </button>
      </section>
    );
  }

  return (
    <form
      className="t-card"
      noValidate
      onSubmit={e => {
        e.preventDefault();
        submit();
      }}
    >
      <label htmlFor="invite-email" className="mb-2.5 block text-[16px] font-bold">
        Invite someone
      </label>
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-[1_1_240px]">
          <Input
            id="invite-email"
            type="email"
            placeholder="them@example.com"
            value={email}
            maxLength={256}
            aria-invalid={emailTouched && !!emailErr}
            onChange={e => setEmail(e.target.value)}
            onBlur={() => setEmailTouched(true)}
          />
          {emailTouched && emailErr && <FieldError message={emailErr} />}
        </div>
        <Segmented
          label="Role"
          className="max-sm:flex max-sm:w-full"
          value={role}
          onChange={setRole}
          options={[
            { value: 'member', label: 'Member' },
            { value: 'owner', label: 'Owner' },
          ]}
        />
        <Button
          type="submit"
          size="lg"
          isLoading={createInvite.isPending}
          className="px-4 max-sm:w-full"
        >
          Create invite link
        </Button>
      </div>
      {createInvite.isError && <p className="mt-2 text-dn">{createInvite.error.message}</p>}
      <p className="mt-3 text-soft">
        {role === 'owner'
          ? 'Owners do everything members can, and manage sites and invites.'
          : 'Members see the dashboards and stats of every site here.'}{' '}
        You get a link to send yourself; no email goes out.
      </p>
    </form>
  );
}

/** One person or invite. The role joins the detail line on phones. */
function PersonRow({
  mark,
  name,
  detail,
  role,
  when,
  children,
}: {
  mark: ReactNode;
  name: ReactNode;
  detail: string;
  role: Role;
  when: string;
  children: ReactNode;
}): ReactElement {
  const roleName = role === 'owner' ? 'Owner' : 'Member';
  return (
    <li className="flex min-h-[68px] items-center gap-3.5 border-t border-line py-2.5 first:border-t-0">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-well font-bold">
        {mark}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5">{name}</p>
        <p className="truncate text-soft">{detail}</p>
        <p className="text-[13px] text-soft md:hidden">
          {roleName}
          {when && `, ${when.replace('Joined', 'joined')}`}
        </p>
      </div>
      <span
        className={`w-[90px] max-md:hidden ${role === 'owner' ? 'font-semibold' : 'text-soft'}`}
      >
        {roleName}
      </span>
      <span className="w-[150px] text-soft max-md:hidden">{when}</span>
      <div className="flex justify-end md:w-[84px]">{children}</div>
    </li>
  );
}

function initials(name: string): string {
  const parts = name
    .replace(/@.*/, '')
    .split(/[\s._-]+/)
    .filter(Boolean);
  return (parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

function formatRelative(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return 'now';
  const days = Math.round(ms / 86_400_000);
  if (days >= 1) return `in ${days} ${days === 1 ? 'day' : 'days'}`;
  const hours = Math.max(1, Math.round(ms / 3_600_000));
  return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}
