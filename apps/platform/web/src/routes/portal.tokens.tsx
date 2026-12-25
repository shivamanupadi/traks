import { useState, type ReactElement } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CopyButton, PageHead, SettingRow } from '@/components/shell/Page';
import {
  CreateTokenModal,
  ScopePill,
  TOKEN_LIMIT,
  formatWhen,
  maskedToken,
  type TokenRow,
} from '@/components/tokens/tokens';
import { api } from '@/lib/api';
import { useWorkspace } from '@/lib/workspace';

export const Route = createFileRoute('/portal/tokens')({
  component: TokensPage,
});

/**
 * API tokens: personal bearer tokens that agents and scripts use against the
 * API and the MCP server. Each is bound to one workspace, so this tab lists
 * the ones for the current workspace (plus legacy unscoped ones, which still
 * work everywhere and must stay revocable). The server caps tokens per person
 * across all workspaces, so the count shown is the all-workspaces one.
 */
function TokensPage(): ReactElement {
  const queryClient = useQueryClient();
  const { current } = useWorkspace();
  const [creating, setCreating] = useState(false);
  /** The one moment a full token exists client-side: right after creating. */
  const [fresh, setFresh] = useState<{ token: TokenRow; secret: string } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState('');

  // All of the person's tokens: the list filters to this workspace, the
  // limit counts across every workspace (that's how the server enforces it).
  const tokensQ = useQuery({
    queryKey: ['api-tokens', 'all'],
    queryFn: () => api.getTokens(),
    staleTime: 60_000,
  });
  const all = ((tokensQ.data as any)?.data ?? []) as TokenRow[];
  const tokens = current
    ? all.filter(t => t.workspaceId === current.id || t.workspaceId === null)
    : [];
  const atLimit = all.length >= TOKEN_LIMIT;

  const revoke = useMutation({
    mutationFn: (id: string) => api.revokeToken(id),
    onSuccess: (_res, id) => {
      setConfirmId(null);
      if (fresh?.token.id === id) setFresh(null);
      // Prefix match: also refreshes the MCP page's per-workspace list.
      queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
    },
    onError: (err: Error) => setError(err.message),
  });

  const createButton = (
    <Button
      onClick={() => setCreating(true)}
      disabled={!current || atLimit}
      title={atLimit ? `You have ${TOKEN_LIMIT} tokens - revoke one to create another` : undefined}
    >
      <Plus className="h-4 w-4" />
      Create token
    </Button>
  );

  return (
    <div>
      <PageHead
        eyebrow="API tokens"
        title={
          tokensQ.isPending || !current
            ? undefined
            : tokensQ.isError
              ? 'Your tokens'
              : tokens.length === 0
                ? 'No tokens yet'
                : `${tokens.length} ${tokens.length === 1 ? 'token' : 'tokens'}`
        }
        sub={
          <>
            A token lets an agent or a script read {current ? current.name : 'this workspace'}{' '}
            through the API or the{' '}
            <Link
              to="/portal/mcp"
              className="font-semibold text-ink underline-offset-2 hover:underline"
            >
              MCP server
            </Link>
            . Everyone creates their own.
          </>
        }
        actions={createButton}
      />

      {fresh && (
        <NewTokenPanel token={fresh.token} secret={fresh.secret} onDismiss={() => setFresh(null)} />
      )}
      {error && <p className="mb-3 text-dn">{error}</p>}

      {tokensQ.isPending ? (
        <div className="mb-8 space-y-2" aria-busy="true">
          {[0, 1].map(i => (
            <div key={i} className="h-[64px] animate-pulse rounded-[14px] bg-well" />
          ))}
        </div>
      ) : tokensQ.isError ? (
        <p className="mb-8 text-dn">Couldn&rsquo;t load your tokens. Refresh to try again.</p>
      ) : (
        tokens.length > 0 && (
          <div className="t-card mb-9">
            <div className="flex items-center gap-4 pb-2 text-[13px] text-soft max-md:hidden">
              <span className="flex-1">Token</span>
              <span className="w-[110px]">Can</span>
              <span className="w-[150px]">Last used</span>
              <span className="w-[120px]">Created</span>
              <span className="w-[84px]" />
            </div>
            <ul>
              {tokens.map(t => (
                <TokenItem
                  key={t.id}
                  token={t}
                  isNew={fresh?.token.id === t.id}
                  confirming={confirmId === t.id}
                  revoking={revoke.isPending && revoke.variables === t.id}
                  onAskRevoke={() => {
                    setError('');
                    setConfirmId(t.id);
                  }}
                  onCancel={() => setConfirmId(null)}
                  onRevoke={() => revoke.mutate(t.id)}
                />
              ))}
            </ul>
          </div>
        )
      )}

      <SettingRow title="Shown once">
        <p className="max-w-[62ch] text-soft">
          Copy a token when you create it. Afterwards Traks shows only its last four characters.
        </p>
      </SettingRow>
      <SettingRow title="One workspace each">
        <p className="max-w-[62ch] text-soft">
          A token only reaches the sites in the workspace it was created in.
        </p>
      </SettingRow>
      <SettingRow title="Manage or read-only">
        <p className="max-w-[62ch] text-soft">
          Manage can create and edit goals and funnels. Read-only sees stats. Revoking works right
          away.
        </p>
      </SettingRow>
      <SettingRow title="Limit" hint="Across all your workspaces.">
        {tokensQ.isSuccess && (
          <div className="flex max-w-[340px] items-center gap-3">
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-well2">
              <i
                className={`block h-full rounded-full ${atLimit ? 'bg-dn' : 'bg-pri'}`}
                style={{ width: `${Math.min(100, (all.length / TOKEN_LIMIT) * 100)}%` }}
              />
            </span>
            <span className={`tabular-nums ${atLimit ? 'font-semibold text-dn' : 'text-soft'}`}>
              {all.length} of {TOKEN_LIMIT} used
            </span>
          </div>
        )}
      </SettingRow>

      {current && (
        <CreateTokenModal
          open={creating}
          onOpenChange={setCreating}
          workspaceId={current.id}
          workspaceName={current.name}
          onCreated={(token, secret) => {
            setFresh({ token, secret });
            queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
          }}
        />
      )}
    </div>
  );
}

/** One token: identity, scope, when it was used and made, and revoke. */
function TokenItem({
  token,
  isNew,
  confirming,
  revoking,
  onAskRevoke,
  onCancel,
  onRevoke,
}: {
  token: TokenRow;
  isNew: boolean;
  confirming: boolean;
  revoking: boolean;
  onAskRevoke: () => void;
  onCancel: () => void;
  onRevoke: () => void;
}): ReactElement {
  if (confirming) {
    return (
      <li className="flex min-h-[64px] flex-wrap items-center gap-x-4 gap-y-2 border-t border-line py-3">
        <p className="min-w-0 flex-1 basis-[240px]">
          Revoke <b className="font-semibold">{token.name}</b>?{' '}
          <span className="text-soft">Anything using it stops working right away.</span>
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onCancel}>
            Keep
          </Button>
          <Button variant="destructive" size="sm" onClick={onRevoke} disabled={revoking}>
            {revoking ? 'Revoking…' : 'Revoke'}
          </Button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex min-h-[64px] items-center gap-4 border-t border-line py-2.5 max-md:first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2">
          <span className="truncate font-semibold">{token.name}</span>
          {isNew && (
            <span className="shrink-0 rounded-md bg-wash px-1.5 py-px text-[12.5px] font-semibold text-pt">
              New
            </span>
          )}
        </p>
        <p className="truncate font-mono text-[13px] text-soft">{maskedToken(token.suffix)}</p>
        {token.workspaceId === null && (
          <p className="text-[13px] text-soft">Older token, works in all workspaces</p>
        )}
        <p className="text-[13px] text-soft md:hidden">
          {token.scope === 'manage' ? 'Manage' : 'Read-only'},{' '}
          {token.lastUsedAt ? `used ${lower(formatWhen(token.lastUsedAt))}` : 'never used'}
          {token.createdAt && `, created ${lower(formatWhen(token.createdAt))}`}
        </p>
      </div>
      <div className="w-[110px] max-md:hidden">
        <ScopePill scope={token.scope} />
      </div>
      <span className="w-[150px] truncate text-soft max-md:hidden">
        {token.lastUsedAt ? formatWhen(token.lastUsedAt) : 'Never'}
      </span>
      <span className="w-[120px] truncate text-soft max-md:hidden">
        {token.createdAt ? formatWhen(token.createdAt) : ''}
      </span>
      <Button variant="outline" size="sm" onClick={onAskRevoke} className="md:w-[84px]">
        Revoke
      </Button>
    </li>
  );
}

/**
 * The only time the full token can be shown: straight after it's created.
 * Stays until dismissed or the page is left.
 */
function NewTokenPanel({
  token,
  secret,
  onDismiss,
}: {
  token: TokenRow;
  secret: string;
  onDismiss: () => void;
}): ReactElement {
  return (
    <section className="relative mb-7 rounded-[18px] bg-wash p-5 sm:p-6" aria-live="polite">
      <button
        onClick={onDismiss}
        aria-label="Dismiss"
        className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-[10px] hover:bg-canvas/60"
      >
        <X className="h-[18px] w-[18px]" />
      </button>
      <h2 className="pr-10 text-[18px]">Copy &ldquo;{token.name}&rdquo; now</h2>
      <p className="mt-0.5 pr-10">This is the only time the full token is shown.</p>
      <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center">
        <code
          id="new-token-secret"
          className="min-w-0 flex-1 select-all break-all rounded-[11px] bg-canvas px-[14px] py-[9px] font-mono text-[13px]"
        >
          {secret}
        </code>
        <CopyButton
          text={secret}
          label="Copy token"
          variant="default"
          fallbackId="new-token-secret"
        />
      </div>
      <Link
        to="/portal/mcp"
        className="mt-3.5 inline-flex items-center gap-1.5 font-semibold underline-offset-2 hover:underline"
      >
        Connect a client on the MCP server page
        <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}

/** "Today, 10:32" mid-sentence; month names keep their capital. */
function lower(when: string): string {
  return when.replace(/^(Today|Yesterday)/, w => w.toLowerCase());
}
