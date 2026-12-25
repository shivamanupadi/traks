import { useEffect, useRef, useState, type ReactElement } from 'react';
import { EVENTS, track } from '@/lib/track';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import {
  catalogTokenUrl,
  collapse,
  createSession,
  readSse,
  useConnect,
  type ExistingInstall,
  type StepEvent,
} from '../deploy/shared';
import {
  BackButton,
  Button,
  ConnectSection,
  ErrorBox,
  Hint,
  NoteBox,
  Run,
  TokenField,
  Wizard,
} from '../deploy/ui';

/** `url` and `name` are the hint an instance's own Destroy link carries about
 *  itself: shown before sign-in and used to sort it first after. Display only;
 *  the teardown is authorized by the Cloudflare token and the typed name. */
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
export const Route = createFileRoute('/destroy')({
  component: DestroyWizard,
  validateSearch: (
    search: Record<string, unknown>
  ): { instance?: string; url?: string; name?: string } => ({
    instance: str(search.instance),
    url: str(search.url)?.match(/^https:\/\/[a-z0-9.-]+$/i) ? str(search.url) : undefined,
    name: str(search.name)?.match(/^[a-z][a-z0-9-]{2,20}$/) ? str(search.name) : undefined,
  }),
});

type Phase = 'connect' | 'confirm' | 'destroying' | 'destroyed';

const PHASE_INDEX: Record<Phase, number> = {
  connect: 0,
  confirm: 1,
  destroying: 2,
  destroyed: 3,
};

/**
 * Teardown flow, on its own page so it can never be mistaken for a deploy or
 * an update. Connect → pick the instance → type its name → destroy.
 */
function DestroyWizard(): ReactElement {
  const { instance: urlSession, url: hintUrl, name: hintName } = Route.useSearch();
  const navigate = useNavigate();
  const [sessionId, setSessionId] = useState(urlSession);
  const connect = useConnect('destroy', sessionId);

  const [phase, setPhase] = useState<Phase>('connect');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [target, setTarget] = useState<ExistingInstall | null>(null);
  const [confirmName, setConfirmName] = useState('');
  /** The instance the current session row is bound to (null = unbound). */
  const boundRef = useRef<string | null>(null);

  const [catalogToken, setCatalogToken] = useState('');
  // Whether the purge needs a storage token (OAuth sign-ins can't sign S3
  // deletes). `undefined` while the preflight probe is in flight so the
  // warning doesn't flash in and out; a failed probe resolves to true.
  const [catalogRequired, setCatalogRequired] = useState<boolean | undefined>(undefined);
  const [catalogReason, setCatalogReason] = useState<string | null>(null);

  const [steps, setSteps] = useState<StepEvent[]>([]);
  const [retainedBucket, setRetainedBucket] = useState<string | null>(null);
  const [retainedReason, setRetainedReason] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (connect.oauthError) setError(connect.oauthError);
  }, [connect.oauthError]);

  // A session is needed for OAuth state and every API call - mint one when
  // the page is opened directly without ?instance=.
  useEffect(() => {
    if (sessionId) return;
    void createSession()
      .then(id => {
        setSessionId(id);
        void navigate({
          to: '/destroy',
          search: { instance: id, url: hintUrl, name: hintName },
          replace: true,
        });
      })
      .catch(() =>
        setError('Could not reach the server to start. Check your connection and try again.')
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Learn what the ?instance= session is bound to, so a mismatched target
  // gets a fresh session instead of a server-side 403.
  useEffect(() => {
    if (!sessionId || startedRef.current) return;
    startedRef.current = true;
    void fetch(`/api/deploy/instance/${sessionId}`)
      .then(r => (r.ok ? (r.json() as Promise<{ data: { instanceName?: string } }>) : null))
      .then(res => {
        if (res?.data.instanceName) boundRef.current = res.data.instanceName;
      })
      .catch(() => undefined);
  }, [sessionId]);

  const ensureSessionFor = async (inst: ExistingInstall): Promise<string> => {
    if (!sessionId || (boundRef.current && boundRef.current !== inst.instanceName)) {
      const id = await createSession();
      boundRef.current = null;
      setSessionId(id);
      void navigate({ to: '/destroy', search: { instance: id }, replace: true });
      return id;
    }
    return sessionId;
  };

  const runPreflight = async (session: string, inst: ExistingInstall): Promise<void> => {
    const token = connect.installerToken.trim();
    if (token.length < 20 || !inst.accountId || !inst.instanceName) return;
    setCatalogRequired(undefined);
    setCatalogReason(null);
    try {
      const res = await fetch(`/api/deploy/instance/${session}/preflight`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiToken: token,
          accountId: inst.accountId,
          instanceName: inst.instanceName,
          intent: 'destroy',
        }),
      });
      if (!res.ok) {
        // A probe that could not answer must not be read as "nothing needed".
        setCatalogRequired(true);
        return;
      }
      const { data } = (await res.json()) as {
        data: { catalogTokenNeeded: boolean; reason: string | null };
      };
      setCatalogRequired(data.catalogTokenNeeded);
      setCatalogReason(data.reason);
    } catch {
      setCatalogRequired(true);
    }
  };

  const pickTarget = async (inst: ExistingInstall): Promise<void> => {
    setBusy(true);
    try {
      const session = await ensureSessionFor(inst);
      setTarget(inst);
      setConfirmName('');
      setError('');
      setPhase('confirm');
      void runPreflight(session, inst);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const destroyRun = async (): Promise<void> => {
    if (!target?.instanceName || !target.accountId || !sessionId) return;
    setBusy(true);
    setError('');
    setSteps([]);
    setPhase('destroying');
    try {
      const res = await fetch(`/api/deploy/instance/${sessionId}/destroy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiToken: connect.installerToken.trim(),
          ...(catalogToken.trim().length >= 20 ? { catalogToken: catalogToken.trim() } : {}),
          accountId: target.accountId,
          instanceName: target.instanceName,
          confirmName: confirmName.trim(),
        }),
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `destroy request failed (${res.status})`);
      }
      await readSse<
        | ({ type: 'step' } & StepEvent)
        | { type: 'done'; retainedBucket?: string | null; retainedReason?: string | null }
        | { type: 'error'; message: string }
      >(res, payload => {
        if (payload.type === 'step') {
          setSteps(prev => collapse([...prev, payload]));
        } else if (payload.type === 'done') {
          track(EVENTS.DESTROY_SUCCESS);
          setRetainedBucket(payload.retainedBucket ?? null);
          setRetainedReason(payload.retainedReason ?? null);
          connect.setExistingInstalls(prev =>
            prev.filter(
              i => !(i.accountId === target.accountId && i.instanceName === target.instanceName)
            )
          );
          setPhase('destroyed');
        } else if (payload.type === 'error') {
          setError(payload.message);
        }
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'destroy failed');
    } finally {
      setBusy(false);
    }
  };

  // The instance that sent the user here sorts first once discovered.
  const installs = [...connect.existingInstalls].sort((a, b) => {
    if (!hintName) return 0;
    return (b.instanceName === hintName ? 1 : 0) - (a.instanceName === hintName ? 1 : 0);
  });

  const connected = connect.installerStatus === 'ok';
  const name = target?.instanceName;
  const accountName = (id: string | null | undefined): string =>
    connect.accounts.find(a => a.id === id)?.name ?? 'account';
  const frame = {
    name: 'Destroy',
    current: PHASE_INDEX[phase],
    steps: [
      {
        label: 'Connect',
        value: connect.oauthSignedIn
          ? connect.cfEmail || 'Signed in'
          : connected
            ? `${accountName(connect.accountId)}, by token`
            : undefined,
      },
      { label: 'Confirm', value: name ?? undefined },
      { label: 'Destroy', value: 'Finished' },
    ],
  };

  if (phase === 'confirm' && target && name) {
    return (
      <Wizard
        {...frame}
        title={`Destroy ${name}?`}
        lead={
          <>
            This permanently deletes the instance and <strong>all of its analytics data</strong>. It
            cannot be undone.
          </>
        }
        actions={
          <>
            <Button
              kind="bad"
              onClick={() => void destroyRun()}
              busy={busy}
              // Deliberately NOT gated on the storage token. Teardown
              // survives an un-emptiable bucket - everything else is
              // removed and the bucket is reported back - so a missing
              // token is a disclosed consequence, not a dead end.
              disabled={confirmName.trim() !== name}
            >
              Destroy instance
            </Button>
            <BackButton onClick={() => setPhase('connect')} disabled={busy} />
          </>
        }
      >
        <div>
          <p className="lb0">Deleted from your Cloudflare account</p>
          <ul className="res">
            {[
              [
                `${name}-api`,
                `Worker, your dashboard${target.customDomain ? '. Its domain is detached' : ''}`,
              ],
              [`${name}-collect`, 'Worker, the tracker'],
              [`${name}-db`, 'D1 database: sites, users, settings'],
              [`${name}-events`, 'R2 bucket: every analytics event ever collected'],
              [`${name}-r2sql-cache`, 'KV namespace: query cache'],
              [`${name.replaceAll('-', '_')}_events`, 'Pipeline, stream and sink'],
            ].map(([resource, what]) => (
              <li key={resource}>
                <code>{resource}</code>
                <span>{what}</span>
              </li>
            ))}
          </ul>
          <p className="soft sm under">
            The ingest-failure metrics have no delete option. They expire on their own within 90
            days.
          </p>
        </div>
        {catalogRequired === true && catalogToken.trim().length < 20 && (
          <>
            <ErrorBox>
              {catalogReason ??
                'Removing your stored analytics needs a Cloudflare API token; the sign-in alone cannot delete R2 objects.'}{' '}
              Paste a storage token below, or destroy without it: everything else is removed and the
              events bucket stays, still costing R2 storage until you delete it yourself.
            </ErrorBox>
            <TokenField
              id="catalog-token"
              title="Storage token, optional"
              why="Lets the teardown empty and delete the events bucket."
              linkLabel="Create storage token"
              linkUrl={catalogTokenUrl(target.accountId ?? undefined)}
              value={catalogToken}
              onChange={setCatalogToken}
            />
          </>
        )}
        <div className="f">
          <label htmlFor="destroy-confirm">Type {name} to confirm</label>
          <input
            id="destroy-confirm"
            className="in"
            value={confirmName}
            onChange={e => setConfirmName(e.target.value)}
            placeholder={name}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </div>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Wizard>
    );
  }

  if (phase === 'destroying') {
    return (
      <Wizard
        {...frame}
        failed={Boolean(error)}
        title={error ? `Destroying ${name} stopped` : `Destroying ${name}`}
        lead={
          steps.length || error
            ? 'Removing everything from your Cloudflare account.'
            : 'Starting the teardown…'
        }
        actions={
          error && (
            <>
              <Button kind="bad" onClick={() => void destroyRun()} busy={busy}>
                Retry destroy
              </Button>
              <BackButton onClick={() => setPhase('confirm')} disabled={busy} />
            </>
          )
        }
      >
        <Run
          steps={steps}
          failed={Boolean(error)}
          error={`${error}. Retries are safe; already-deleted resources are skipped.`}
          removing
        />
      </Wizard>
    );
  }

  if (phase === 'destroyed') {
    return (
      <Wizard
        {...frame}
        title={retainedBucket ? 'Instance destroyed, one thing left' : 'Instance destroyed'}
        lead={
          retainedBucket
            ? 'The Workers, database, KV namespace and pipeline are gone. Your tokens were used for this teardown only, so you can revoke them now.'
            : 'Everything was removed from your Cloudflare account. Your tokens were used for this teardown only, so you can revoke them in the Cloudflare dashboard now.'
        }
        actions={
          <a className="btn pri" href="/">
            Back to traks.dev
          </a>
        }
      >
        {retainedBucket && (
          <div className="err">
            <b>
              Your events bucket <code>{retainedBucket}</code> is still there
            </b>
            <p>
              {retainedReason ?? 'It could not be emptied during teardown.'} It keeps costing R2
              storage until you delete it. Do that from R2 in the Cloudflare dashboard, or run this
              destroy again with a storage token.
            </p>
          </div>
        )}
        <p className="soft">Changed your mind later? Installing fresh takes about two minutes.</p>
      </Wizard>
    );
  }

  const listed = connected && installs.length > 0;
  return (
    <Wizard
      {...frame}
      title={
        listed
          ? installs.length > 1
            ? 'Your instances'
            : 'Your instance'
          : 'Destroy a Traks instance'
      }
      lead={
        listed
          ? 'Choose what to remove. You confirm on the next screen.'
          : 'Connect your Cloudflare account so we can find the instance to remove. The access is used for this teardown only and never stored.'
      }
    >
      {error && <ErrorBox>{error}</ErrorBox>}
      {hintName && !connected && <Hint verb="Removing" name={hintName} url={hintUrl} />}
      <ConnectSection connect={connect} purpose="teardown" />
      {connected && installs.length === 0 && (
        <NoteBox>
          No Traks instance was found in{' '}
          {connect.accounts.length === 1 ? 'this account' : 'these accounts'}, nothing to destroy.
        </NoteBox>
      )}
      {listed && (
        <div>
          {installs.map(inst => (
            <div key={inst.id} className="inst">
              <div className="row">
                <div className="grow">
                  <h3>
                    {inst.instanceName}
                    {connect.accounts.length > 1 && (
                      <span className="soft"> in {accountName(inst.accountId)}</span>
                    )}
                  </h3>
                  {inst.deployedVersion && <p className="num">Version {inst.deployedVersion}</p>}
                  {inst.apiUrl && (
                    <p className="soft trunc">{inst.apiUrl.replace('https://', '')}</p>
                  )}
                </div>
                <Button kind="bad" onClick={() => void pickTarget(inst)} busy={busy}>
                  Destroy…
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Wizard>
  );
}
