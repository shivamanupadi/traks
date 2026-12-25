import { useEffect, useRef, useState, type ReactElement } from 'react';
import { EVENTS, failedStep, track } from '@/lib/track';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import {
  catalogTokenUrl,
  collapse,
  createSession,
  readSse,
  runIsFresh,
  useConnect,
  type ExistingInstall,
  type InstanceRow,
  type StepEvent,
} from '../deploy/shared';
import {
  Address,
  BackButton,
  Button,
  ClaimCode,
  ConnectSection,
  ErrorBox,
  Hint,
  NoteBox,
  OpenTraks,
  Run,
  RunChart,
  STORAGE_TOKEN_HELP,
  TokenField,
  Wizard,
} from '../deploy/ui';
import { entriesBetween, compareVersions, useChangelog } from '@/changelog/data';
import { Release } from '@/changelog/Release';

/**
 * Search params. `instance` is a wizard session to resume. `url`, `name`
 * and `version` are the hint an instance's own Update link carries about
 * itself: shown immediately and used to pre-select the instance after
 * connecting. Display only - the update is authorized by the Cloudflare
 * token, which must actually own a Worker of that name.
 */
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
export const Route = createFileRoute('/update')({
  component: UpdateWizard,
  validateSearch: (
    search: Record<string, unknown>
  ): { instance?: string; url?: string; name?: string; version?: string } => ({
    instance: str(search.instance),
    url: str(search.url)?.match(/^https:\/\/[a-z0-9.-]+$/i) ? str(search.url) : undefined,
    name: str(search.name)?.match(/^[a-z][a-z0-9-]{2,20}$/) ? str(search.name) : undefined,
    version: str(search.version)?.match(/^\d+\.\d+\.\d+$/) ? str(search.version) : undefined,
  }),
});

type Phase = 'connect' | 'updating' | 'failed' | 'done';

const PHASE_INDEX: Record<Phase, number> = {
  connect: 0,
  updating: 1,
  failed: 1,
  done: 3,
};

const INTERRUPTED_MSG =
  'The previous update was interrupted before it finished. Re-connect and run it again; updates are safe to re-run.';

/**
 * Update flow: connect, then one "Update" click on the instance. There is no
 * separate confirm screen: the click runs the preflight probe, and only when
 * that probe says this instance is missing part of its storage does a token
 * field unfold under the row. A healthy instance updates in a single click.
 * Its URL is what the dashboards' "new version available" banner links to.
 */
function UpdateWizard(): ReactElement {
  const {
    instance: urlSession,
    url: hintUrl,
    name: hintName,
    version: hintVersion,
  } = Route.useSearch();
  const navigate = useNavigate();
  const [sessionId, setSessionId] = useState(urlSession);
  const connect = useConnect('update', sessionId);

  const [phase, setPhase] = useState<Phase>('connect');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [target, setTarget] = useState<ExistingInstall | null>(null);
  /** The instance the current session row is bound to (null = unbound). */
  const boundRef = useRef<{ accountId: string; instanceName: string } | null>(null);

  // Storage-token repair state, scoped to the row that needs it.
  const [tokenFor, setTokenFor] = useState<string | null>(null);
  const [tokenReason, setTokenReason] = useState<string | null>(null);
  const [catalogToken, setCatalogToken] = useState('');
  const [catalogStatus, setCatalogStatus] = useState<'checking' | 'ok' | 'bad' | undefined>();
  const [catalogDetail, setCatalogDetail] = useState<string | undefined>();

  const [versions, setVersions] = useState<{ current?: string; latest?: string }>({});
  const changelog = useChangelog();
  const [steps, setSteps] = useState<StepEvent[]>([]);
  const [result, setResult] = useState<{
    apiUrl: string;
    collectUrl: string;
    claimCode?: string;
  } | null>(null);
  const startedRef = useRef(false);
  const pollRef = useRef<number | undefined>(undefined);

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
          to: '/update',
          search: { instance: id, url: hintUrl, name: hintName, version: hintVersion },
          replace: true,
        });
      })
      .catch(() =>
        setError('Could not reach the server to start. Check your connection and try again.')
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    if (hintVersion) setVersions(v => ({ ...v, current: v.current ?? hintVersion }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintVersion]);

  useEffect(() => {
    void fetch(`/api/deploy/latest-version?bust=${Date.now()}`)
      .then(r => (r.ok ? (r.json() as Promise<{ data: { version?: string } }>) : Promise.reject(r)))
      .then(({ data }) => setVersions(v => ({ ...v, latest: data.version })))
      .catch(() => undefined);
  }, []);

  const stopPolling = (): void => {
    if (pollRef.current !== undefined) {
      window.clearInterval(pollRef.current);
      pollRef.current = undefined;
    }
  };
  useEffect(() => stopPolling, []);

  const startPolling = (session: string): void => {
    stopPolling();
    pollRef.current = window.setInterval(() => {
      void fetch(`/api/deploy/instance/${session}`)
        .then(r => (r.ok ? (r.json() as Promise<{ data: InstanceRow }>) : Promise.reject(r)))
        .then(({ data }) => {
          if (data.steps) setSteps(collapse(data.steps));
          if (data.status === 'ready' && data.apiUrl && data.collectUrl) {
            stopPolling();
            setResult({ apiUrl: data.apiUrl, collectUrl: data.collectUrl });
            setVersions(v => ({ ...v, current: v.latest }));
            setPhase('done');
          } else if (data.status === 'failed') {
            stopPolling();
            setError(data.error ?? INTERRUPTED_MSG);
            setPhase('failed');
          } else if (!runIsFresh(data)) {
            stopPolling();
            setError(INTERRUPTED_MSG);
            setPhase('connect');
          }
        })
        .catch(() => undefined);
    }, 3000);
  };

  // Resume the ?instance= session: a running row gets watched live; a
  // failed one explains itself; a fresh row just connects.
  useEffect(() => {
    if (!sessionId || startedRef.current) return;
    startedRef.current = true;
    void (async () => {
      const res = await fetch(`/api/deploy/instance/${sessionId}`);
      if (!res.ok) return;
      const { data } = (await res.json()) as { data: InstanceRow };
      if (data.instanceName) {
        boundRef.current = { accountId: '', instanceName: data.instanceName };
      }
      if (data.deployedVersion) setVersions(v => ({ ...v, current: data.deployedVersion }));
      if (data.status === 'destroyed') {
        setError('This instance was destroyed. Deploy a fresh one instead.');
        return;
      }
      if (data.status === 'deploying' && runIsFresh(data)) {
        if (data.steps) setSteps(collapse(data.steps));
        setPhase('updating');
        startPolling(sessionId);
      } else if (data.status === 'failed') {
        setError(data.error ? `The previous run failed: ${data.error}` : INTERRUPTED_MSG);
      }
    })().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  /**
   * A session row bound to one instance can only drive that instance - pick
   * a different target and we mint a fresh session for it.
   */
  const ensureSessionFor = async (inst: ExistingInstall): Promise<string> => {
    const bound = boundRef.current;
    if (!sessionId || (bound && bound.instanceName !== inst.instanceName)) {
      const id = await createSession();
      boundRef.current = null;
      setSessionId(id);
      void navigate({ to: '/update', search: { instance: id }, replace: true });
      return id;
    }
    return sessionId;
  };

  /** Does this update need a storage token? A probe that cannot answer is
   *  read conservatively as "yes". */
  const preflight = async (
    session: string,
    inst: ExistingInstall
  ): Promise<{ needed: boolean; reason: string | null }> => {
    const token = connect.installerToken.trim();
    if (token.length < 20 || !inst.accountId || !inst.instanceName) {
      return { needed: false, reason: null };
    }
    try {
      const res = await fetch(`/api/deploy/instance/${session}/preflight`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiToken: token,
          accountId: inst.accountId,
          instanceName: inst.instanceName,
          intent: 'update',
        }),
      });
      if (!res.ok) return { needed: true, reason: null };
      const { data } = (await res.json()) as {
        data: { catalogTokenNeeded: boolean; reason: string | null };
      };
      return { needed: data.catalogTokenNeeded, reason: data.reason };
    } catch {
      return { needed: true, reason: null };
    }
  };

  const checkCatalog = async (session: string, inst: ExistingInstall): Promise<boolean> => {
    setCatalogStatus('checking');
    try {
      const res = await fetch(`/api/deploy/instance/${session}/verify-catalog`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          catalogToken: catalogToken.trim(),
          accountId: inst.accountId ?? connect.accountId,
        }),
      });
      const body = (await res.json()) as { data?: { ok: boolean; reason?: string } };
      if (res.ok && body.data?.ok) {
        setCatalogStatus('ok');
        setCatalogDetail('Permissions verified');
        return true;
      }
      setCatalogStatus('bad');
      setCatalogDetail(body.data?.reason ?? 'Token check failed');
      return false;
    } catch {
      setCatalogStatus('bad');
      setCatalogDetail('Could not reach the server. Check your connection and try again.');
      return false;
    }
  };

  const provision = async (session: string, inst: ExistingInstall): Promise<void> => {
    const pastedToken = catalogToken.trim().length >= 20;
    track(EVENTS.UPDATE_START);
    // This run's steps, for the failure event (state is stale in here).
    let runSteps: StepEvent[] = [];
    setSteps([]);
    setPhase('updating');
    try {
      const res = await fetch(`/api/deploy/instance/${session}/provision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiToken: connect.installerToken.trim(),
          ...(pastedToken ? { catalogToken: catalogToken.trim() } : {}),
          accountId: inst.accountId,
          instanceName: inst.instanceName,
          customDomain: inst.customDomain ?? undefined,
        }),
      });
      if (res.status === 409) {
        startPolling(session);
        return;
      }
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `update request failed (${res.status})`);
      }
      await readSse<
        | ({ type: 'step' } & StepEvent)
        | { type: 'done'; apiUrl: string; collectUrl: string; claimCode?: string }
        | { type: 'error'; message: string }
      >(res, payload => {
        if (payload.type === 'step') {
          runSteps = [...runSteps, payload];
          setSteps(prev => collapse([...prev, payload]));
        } else if (payload.type === 'done') {
          track(EVENTS.UPDATE_SUCCESS);
          setResult({
            apiUrl: payload.apiUrl,
            collectUrl: payload.collectUrl,
            claimCode: payload.claimCode,
          });
          setVersions(v => ({ ...v, current: v.latest }));
          setPhase('done');
        } else if (payload.type === 'error') {
          track(EVENTS.UPDATE_FAIL, { step: failedStep(runSteps) });
          setError(payload.message);
          setPhase('failed');
        }
      });
    } catch (err) {
      track(EVENTS.UPDATE_FAIL, { step: failedStep(runSteps) });
      setError(err instanceof Error ? err.message : 'update failed');
      setPhase('failed');
    }
  };

  /**
   * The one click. Binds the session, probes the instance, and either
   * starts the update or unfolds the storage-token field under the row.
   */
  const update = async (inst: ExistingInstall): Promise<void> => {
    if (!inst.instanceName || !inst.accountId) return;
    setBusy(true);
    setError('');
    try {
      const session = await ensureSessionFor(inst);
      setTarget(inst);
      connect.setAccountId(inst.accountId);
      setVersions(v => ({ ...v, current: inst.deployedVersion ?? undefined }));

      const hasToken = catalogToken.trim().length >= 20;
      if (tokenFor !== inst.id) {
        const probe = await preflight(session, inst);
        if (probe.needed && !hasToken) {
          setTokenFor(inst.id);
          setTokenReason(probe.reason);
          return;
        }
      }
      // A pasted token is verified before it is used; a healthy instance
      // updates without one and the server double-checks anyway.
      if (hasToken && catalogStatus !== 'ok' && !(await checkCatalog(session, inst))) return;
      if (tokenFor === inst.id && !hasToken) return;
      await provision(session, inst);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const retry = async (): Promise<void> => {
    if (!target || !sessionId) return;
    setBusy(true);
    setError('');
    try {
      await provision(sessionId, target);
    } finally {
      setBusy(false);
    }
  };

  // The instance that sent the user here sorts first once discovered.
  const installs = [...connect.existingInstalls].sort((a, b) => {
    if (!hintName) return 0;
    return (b.instanceName === hintName ? 1 : 0) - (a.instanceName === hintName ? 1 : 0);
  });
  const hintMissing =
    Boolean(hintName) &&
    connect.installerStatus === 'ok' &&
    !installs.some(i => i.instanceName === hintName);
  const latest = versions.latest;

  // "What this update brings": every release newer than the oldest connected
  // instance, up to the latest. Before connecting (or when no version is
  // known) only the latest release is shown; older ones stay collapsed.
  const oldestInstalled = installs
    .map(i => i.deployedVersion)
    .filter((v): v is string => Boolean(v))
    .sort(compareVersions)[0];
  const notesFrom = oldestInstalled ?? versions.current;
  const pending = changelog
    ? notesFrom
      ? entriesBetween(changelog, notesFrom, latest)
      : changelog.slice(0, 1)
    : [];
  const olderNotes = changelog ? changelog.filter(e => !pending.includes(e)) : [];
  const accountName = (id: string | null | undefined): string =>
    connect.accounts.find(a => a.id === id)?.name ?? 'your account';

  const connected = connect.installerStatus === 'ok';
  const several = connect.accounts.length > 1;
  const frame = {
    name: 'Update',
    link: { href: '/changelog', label: latest ? `What’s new in ${latest}` : 'Release notes' },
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
      { label: 'Update', value: target?.instanceName ?? undefined },
      { label: 'Done' },
    ],
  };

  if (phase === 'connect') {
    const listed = connected && installs.length > 0;
    return (
      <Wizard
        {...frame}
        title={listed ? (installs.length > 1 ? 'Your instances' : 'Your instance') : 'Update Traks'}
        lead={
          listed
            ? 'The deploy runs again on the same instance. Sites, data and domain stay exactly as they are.'
            : `${latest ? `The latest release is ${latest}. ` : ''}Connect your Cloudflare account so we can find your instance. The access is used for this update only and never stored.`
        }
      >
        {error && <ErrorBox>{error}</ErrorBox>}
        {hintName && !connected && (
          <Hint
            verb="Updating"
            name={hintName}
            versions={hintVersion && `${hintVersion} to ${latest ?? '…'}`}
            url={hintUrl}
          />
        )}
        <ConnectSection connect={connect} purpose="update" />
        {hintMissing && (
          <NoteBox>
            No instance named <strong>{hintName}</strong> was found in the connected{' '}
            {connect.accounts.length === 1 ? 'account' : 'accounts'}. Sign in with the Cloudflare
            account that runs it.
          </NoteBox>
        )}
        {connected && installs.length === 0 && (
          <NoteBox>
            No Traks instance was found in{' '}
            {connect.accounts.length === 1 ? 'this account' : 'these accounts'}. Looking to install
            one?{' '}
            <Link className="lk" to="/deploy">
              Deploy Traks
            </Link>
          </NoteBox>
        )}
        {listed && (
          <div>
            {installs.map(inst => {
              const upToDate = Boolean(latest && latest === inst.deployedVersion);
              const needsToken = tokenFor === inst.id;
              const rowBusy = busy && target?.id === inst.id;
              const canRun = !needsToken || catalogToken.trim().length >= 20;
              return (
                <div key={inst.id} className="inst">
                  <div className="row">
                    <div className="grow">
                      <h3>
                        {inst.instanceName}
                        {several && <span className="soft"> in {accountName(inst.accountId)}</span>}
                      </h3>
                      <p className="num">
                        {upToDate ? (
                          <span className="up">{inst.deployedVersion}, up to date</span>
                        ) : (
                          `${inst.deployedVersion ?? 'Version unknown'} to ${latest ?? '…'}`
                        )}
                      </p>
                      {inst.apiUrl && (
                        <p className="soft trunc">{inst.apiUrl.replace('https://', '')}</p>
                      )}
                      {inst.reachable === false && (
                        <p className="dn sm">Not responding. Updating still works.</p>
                      )}
                    </div>
                    <Button
                      kind={upToDate ? '' : 'pri'}
                      onClick={() => void update(inst)}
                      busy={rowBusy}
                      disabled={(busy && !rowBusy) || !canRun}
                    >
                      {upToDate ? 'Run again' : 'Update'}
                    </Button>
                  </div>
                  {needsToken && (
                    <div className="rep">
                      <ErrorBox>
                        {tokenReason ??
                          'This instance is missing part of its analytics storage, so this update needs a storage token to repair it.'}
                      </ErrorBox>
                      <TokenField
                        id={`catalog-token-${inst.id}`}
                        title="Storage token"
                        why="Needed for this one repair. It stays with your instance."
                        linkLabel="Create storage token"
                        linkUrl={catalogTokenUrl(inst.accountId ?? undefined)}
                        value={catalogToken}
                        onChange={v => {
                          setCatalogToken(v);
                          setCatalogStatus(undefined);
                        }}
                        status={catalogStatus}
                        detail={catalogDetail}
                        errorHelp={STORAGE_TOKEN_HELP}
                        lead
                        plain
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {changelog && changelog.length > 0 && (
          <div className="nts">
            <h2>
              {pending.length > 1
                ? `What this update brings, ${pending.length} releases`
                : notesFrom && pending.length === 1
                  ? 'What this update brings'
                  : 'Latest release'}
            </h2>
            {pending.length === 0 && (
              <p className="soft">You are on the latest release. Nothing new to install.</p>
            )}
            {pending.map(entry => (
              <Release key={entry.version} entry={entry} />
            ))}
            {olderNotes.length > 0 && (
              <details>
                <summary>
                  <ChevronRight className="i" />
                  Earlier releases, {olderNotes.length}
                </summary>
                {olderNotes.map(entry => (
                  <Release key={entry.version} entry={entry} />
                ))}
              </details>
            )}
            <p className="soft sm">
              Full history in the{' '}
              <a className="lk" href="/changelog">
                changelog
              </a>
              .
            </p>
          </div>
        )}
      </Wizard>
    );
  }

  if (phase === 'done' && result) {
    const href = result.claimCode
      ? `${result.apiUrl}/login?claim=${encodeURIComponent(result.claimCode)}`
      : result.apiUrl;
    return (
      <Wizard
        {...frame}
        title={`Updated to ${latest ?? 'the latest release'}`}
        lead="Your data and settings are untouched. The new version is live now."
        actions={<OpenTraks href={href} />}
      >
        <RunChart steps={steps} finished />
        {result.claimCode && (
          <div className="info">
            <b>This instance is still unclaimed</b>
            <p>
              A fresh claim code was issued. Open it from this page to create the owner account.
            </p>
            <ClaimCode code={result.claimCode} />
          </div>
        )}
        <Address href={href} url={result.apiUrl} />
      </Wizard>
    );
  }

  const failed = phase === 'failed';
  const which = target?.instanceName;
  return (
    <Wizard
      {...frame}
      failed={failed}
      title={
        failed
          ? which
            ? `${which} did not finish updating`
            : 'The update did not finish'
          : `Updating${which ? ` ${which}` : ''}${latest ? ` to ${latest}` : ''}`
      }
      lead={
        failed
          ? 'Retries are safe; updates use everything already in place.'
          : steps.length
            ? 'Safe to leave open, safe to come back to.'
            : 'Starting the update…'
      }
      actions={
        failed && (
          <>
            {target && (
              <Button onClick={() => void retry()} busy={busy}>
                Retry update
              </Button>
            )}
            <BackButton onClick={() => setPhase('connect')} disabled={busy} />
          </>
        )
      }
    >
      <Run steps={steps} failed={failed} error={error} />
    </Wizard>
  );
}
