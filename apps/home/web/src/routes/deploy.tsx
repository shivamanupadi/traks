import { useEffect, useRef, useState, type ReactElement } from 'react';
import { EVENTS, failedStep, track } from '@/lib/track';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { Cloud, KeyRound, Server, ShieldCheck } from 'lucide-react';
import {
  catalogTokenUrl,
  collapse,
  createSession,
  readSse,
  runIsFresh,
  useConnect,
  type InstanceRow,
  type StepEvent,
} from '../deploy/shared';
import {
  BackButton,
  Button,
  ClaimCode,
  ConnectSection,
  Address,
  ErrorBox,
  OpenTraks,
  Picker,
  Run,
  RunChart,
  STORAGE_TOKEN_HELP,
  TokenField,
  Wizard,
} from '../deploy/ui';

export const Route = createFileRoute('/deploy')({
  component: DeployWizard,
  validateSearch: (search: Record<string, unknown>): { instance?: string } => ({
    instance: typeof search.instance === 'string' ? search.instance : undefined,
  }),
});

type Phase = 'intro' | 'tokens' | 'setup' | 'deploying' | 'failed' | 'done';

/** Dashboard link; carries the one-time claim code (and owner email) while the
 *  instance is unclaimed so the first sign-up is authorised by this page. */
function claimUrl(result: { apiUrl: string; claimCode?: string }, email?: string): string {
  if (!result.claimCode) return result.apiUrl;
  const q = new URLSearchParams({ claim: result.claimCode });
  if (email) q.set('email', email);
  return `${result.apiUrl}/login?${q.toString()}`;
}

const PHASE_INDEX: Record<Phase, number> = {
  intro: 0,
  tokens: 1,
  setup: 2,
  deploying: 3,
  failed: 3,
  done: 4,
};

const INTERRUPTED_MSG =
  'The previous deploy was interrupted before it finished. Everything already created is reused. Re-enter your tokens and deploy again to pick up where it left off.';

const failedMsg = (detail: string): string =>
  `The previous deploy failed: ${detail}. Fix what it points at, re-enter your tokens, and deploy again; everything already created is reused.`;

/**
 * Install flow only. A session that already finished (`ready`) belongs to the
 * update flow and is redirected to /update - older instances' dashboards
 * still link their update banner here.
 */
function DeployWizard(): ReactElement {
  const { instance: sessionId } = Route.useSearch();
  const navigate = useNavigate();
  const connect = useConnect('deploy', sessionId);

  const [phase, setPhase] = useState<Phase>('intro');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [catalogToken, setCatalogToken] = useState('');
  const [catalogStatus, setCatalogStatus] = useState<'checking' | 'ok' | 'bad' | undefined>();
  const [catalogDetail, setCatalogDetail] = useState<string | undefined>();

  const [instanceName, setInstanceName] = useState('traks');
  const [zones, setZones] = useState<{ id: string; name: string }[]>([]);
  const [zoneId, setZoneId] = useState('');
  const [domainSub, setDomainSub] = useState('analytics');
  const [showNameEdit, setShowNameEdit] = useState(false);

  const [steps, setSteps] = useState<StepEvent[]>([]);
  const [result, setResult] = useState<{
    apiUrl: string;
    collectUrl: string;
    claimCode?: string;
  } | null>(null);
  const startedRef = useRef(false);
  const pollRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (connect.oauthError) {
      setError(connect.oauthError);
      setPhase('tokens');
    } else if (connect.oauthSignedIn) {
      setPhase('tokens');
    }
  }, [connect.oauthError, connect.oauthSignedIn]);

  const stopPolling = (): void => {
    if (pollRef.current !== undefined) {
      window.clearInterval(pollRef.current);
      pollRef.current = undefined;
    }
  };
  useEffect(() => stopPolling, []);

  // Reattach to a deploy that's running server-side (this tab refreshed
  // mid-run, or another tab owns the SSE stream): watch the instance row.
  const startPolling = (): void => {
    stopPolling();
    pollRef.current = window.setInterval(() => {
      void fetch(`/api/deploy/instance/${sessionId}`)
        .then(r => (r.ok ? (r.json() as Promise<{ data: InstanceRow }>) : Promise.reject(r)))
        .then(({ data }) => {
          if (data.steps) setSteps(collapse(data.steps));
          if (data.status === 'ready' && data.apiUrl && data.collectUrl) {
            stopPolling();
            setResult({ apiUrl: data.apiUrl, collectUrl: data.collectUrl });
            setPhase('done');
          } else if (data.status === 'failed') {
            stopPolling();
            setError(data.error ? failedMsg(data.error) : INTERRUPTED_MSG);
            setPhase('tokens');
          } else if (!runIsFresh(data)) {
            stopPolling();
            setError(INTERRUPTED_MSG);
            setPhase('tokens');
          }
        })
        .catch(() => undefined);
    }, 3000);
  };

  // Resume a returning ?instance= session - or hand it to the right flow.
  useEffect(() => {
    if (!sessionId || startedRef.current) return;
    startedRef.current = true;
    void (async () => {
      const res = await fetch(`/api/deploy/instance/${sessionId}`);
      if (!res.ok) return;
      const { data } = (await res.json()) as { data: InstanceRow };
      if (data.status === 'ready') {
        // A finished session means "manage this instance" - that's /update.
        void navigate({ to: '/update', search: { instance: sessionId }, replace: true });
        return;
      }
      track(EVENTS.DEPLOY_RESUME);
      if (data.instanceName) setInstanceName(data.instanceName);
      if (data.steps) setSteps(collapse(data.steps));
      if (data.customDomain) {
        // Restore the domain choice so a resumed run re-deploys onto the
        // same hostnames; the zones fetch replaces this seed once verified.
        setZones([{ id: data.customDomain.zoneId, name: data.customDomain.zoneName }]);
        setZoneId(data.customDomain.zoneId);
        setDomainSub(data.customDomain.subdomain);
      }
      if (data.status === 'deploying' && runIsFresh(data)) {
        // The run is still going server-side - show it live, no tokens needed.
        setPhase('deploying');
        startPolling();
      } else if (data.status === 'failed' || data.status === 'deploying') {
        // A failed or abandoned run resumes by re-running (idempotent)  -
        // tokens are never stored, so ask for them again.
        setError(data.error ? failedMsg(data.error) : INTERRUPTED_MSG);
        setPhase('tokens');
      }
    })().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const begin = async (): Promise<void> => {
    if (sessionId) {
      setPhase('tokens');
      return;
    }
    setBusy(true);
    try {
      const id = await createSession();
      track(EVENTS.DEPLOY_START);
      void navigate({ to: '/deploy', search: { instance: id }, replace: true });
      setError('');
      setPhase('tokens');
    } catch {
      setError('Could not reach the server to start. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const checkCatalog = async (chosenAccount: string): Promise<boolean> => {
    setCatalogStatus('checking');
    try {
      const res = await fetch(`/api/deploy/instance/${sessionId}/verify-catalog`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ catalogToken: catalogToken.trim(), accountId: chosenAccount }),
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

  // Auto-verify the storage token shortly after it's pasted.
  useEffect(() => {
    if (connect.installerStatus !== 'ok' || !connect.accountId) return;
    if (catalogStatus !== undefined || catalogToken.trim().length < 20) return;
    const t = window.setTimeout(() => void checkCatalog(connect.accountId), 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogToken, catalogStatus, connect.installerStatus, connect.accountId]);

  const continueFromTokens = async (): Promise<void> => {
    setBusy(true);
    try {
      if (catalogStatus === 'ok' || (await checkCatalog(connect.accountId))) {
        track(EVENTS.DEPLOY_CONNECTED, { method: connect.oauthSignedIn ? 'oauth' : 'token' });
        setError('');
        setPhase('setup');
      }
    } finally {
      setBusy(false);
    }
  };

  // Domains available for the custom-domain picker (per chosen account).
  useEffect(() => {
    if (phase !== 'setup' || !connect.accountId || !sessionId) return;
    void fetch(`/api/deploy/instance/${sessionId}/zones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiToken: connect.installerToken.trim(),
        accountId: connect.accountId,
      }),
    })
      .then(r =>
        r.ok ? (r.json() as Promise<{ data: { id: string; name: string }[] }>) : Promise.reject(r)
      )
      .then(({ data }) => {
        setZones(data);
        // Keep a restored/previous choice only if this account still has it.
        setZoneId(prev => (data.some(z => z.id === prev) ? prev : ''));
      })
      .catch(() => {
        setZones([]);
        setZoneId('');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, connect.accountId, sessionId]);

  const zoneName = zones.find(z => z.id === zoneId)?.name ?? '';
  // A selected zone must exist in the loaded list - otherwise the deploy
  // request would carry an empty zoneName and fail server-side validation.
  const zoneKnown = zoneId === '' || zones.some(z => z.id === zoneId);
  // Mirrors the server's schema so a bad name is caught here, not as a 400.
  const nameOk = /^[a-z][a-z0-9-]{2,20}$/.test(instanceName.trim());
  const sub = domainSub.trim();
  const subOk = sub === '' || /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(sub);
  const previewApiHost = sub ? `${sub}.${zoneName}` : zoneName;
  const previewCollectHost = sub ? `${sub}-collect.${zoneName}` : `collect.${zoneName}`;

  const deploy = async (): Promise<void> => {
    setBusy(true);
    setError('');
    // Fresh installs always need the storage token - verify before running.
    const catalogOk = await checkCatalog(connect.accountId);
    if (!catalogOk) {
      setBusy(false);
      setPhase('tokens');
      return;
    }
    track(EVENTS.DEPLOY_RUN, {
      domain: zoneId ? 'custom' : 'workers.dev',
      attempt: phase === 'failed' ? 'retry' : 'first',
    });
    // This run's steps, for the failure event (state is stale in here).
    let runSteps: StepEvent[] = [];
    setSteps([]);
    setPhase('deploying');
    try {
      const res = await fetch(`/api/deploy/instance/${sessionId}/provision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiToken: connect.installerToken.trim(),
          catalogToken: catalogToken.trim(),
          accountId: connect.accountId,
          instanceName: instanceName.trim(),
          customDomain: zoneId
            ? {
                zoneId,
                zoneName: zones.find(z => z.id === zoneId)?.name ?? '',
                subdomain: domainSub.trim(),
              }
            : undefined,
        }),
      });
      if (res.status === 409) {
        // A run for this instance is already going (e.g. another tab)  -
        // watch it instead of erroring out.
        startPolling();
        return;
      }
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `deploy request failed (${res.status})`);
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
          track(EVENTS.DEPLOY_SUCCESS);
          setResult({
            apiUrl: payload.apiUrl,
            collectUrl: payload.collectUrl,
            claimCode: payload.claimCode,
          });
          setPhase('done');
        } else if (payload.type === 'error') {
          track(EVENTS.DEPLOY_FAIL, { step: failedStep(runSteps) });
          setError(payload.message);
          setPhase('failed');
        }
      });
    } catch (err) {
      track(EVENTS.DEPLOY_FAIL, { step: failedStep(runSteps) });
      setError(err instanceof Error ? err.message : 'deploy failed');
      setPhase('failed');
    } finally {
      setBusy(false);
    }
  };

  const account = connect.accounts.find(a => a.id === connect.accountId)?.name;
  const frame = {
    name: 'Deploy',
    link: { href: '/changelog', label: 'Release notes' },
    current: PHASE_INDEX[phase],
    steps: [
      { label: 'What happens' },
      {
        label: 'Connect',
        value: connect.oauthSignedIn
          ? connect.cfEmail || 'Signed in'
          : account && `${account}, by token`,
      },
      {
        label: 'Name and address',
        value: result?.apiUrl.replace('https://', '') ?? (zoneId ? previewApiHost : instanceName),
      },
      { label: 'Deploy', value: 'Finished' },
    ],
  };

  if (phase === 'intro') {
    return (
      <Wizard
        {...frame}
        title="Deploy Traks to your Cloudflare account"
        lead="Here is what will happen."
        actions={
          <>
            <Button onClick={() => void begin()} busy={busy}>
              Get started
            </Button>
            <Link className="btn" to="/">
              Back to traks.dev
            </Link>
          </>
        }
      >
        {error && <ErrorBox>{error}</ErrorBox>}
        <ul className="facts">
          <li>
            <KeyRound className="i" />
            {connect.oauthEnabled ? (
              <div>
                <b>Sign in with Cloudflare</b>
                <p>
                  Approve the exact permissions on Cloudflare’s own screen. Access is temporary and
                  never stored. You paste one storage token separately; it stays with your instance.
                </p>
              </div>
            ) : (
              <div>
                <b>Create two tokens, one click each</b>
                <p>
                  The links open Cloudflare with the permissions already picked. Create, copy,
                  paste. We check both before touching anything.
                </p>
              </div>
            )}
          </li>
          <li>
            <Server className="i" />
            <div>
              <b>We set Traks up for you</b>
              <p>
                Two Workers, a D1 database, KV, R2 with Data Catalog and an event pipeline. Live on
                your workers.dev address in about two minutes.
              </p>
            </div>
          </li>
          <li>
            <ShieldCheck className="i" />
            <div>
              <b>Yours, entirely</b>
              <p>
                Everything runs in your account. traks.dev keeps no tokens: the storage token goes
                to your instance and stays there. No cookies, no consent banners.
              </p>
            </div>
          </li>
        </ul>
      </Wizard>
    );
  }

  if (phase === 'tokens') {
    return (
      <Wizard
        {...frame}
        title={connect.oauthEnabled ? 'Connect your Cloudflare account' : 'Two tokens, two clicks'}
        lead={
          connect.oauthEnabled
            ? 'Sign in to approve what Traks needs. That access ends within the hour and is never stored. Then paste one storage token, which stays with your instance.'
            : 'Each button opens Cloudflare with the permissions already picked. The installer token is used for this deploy only and never stored. The storage token stays with your instance.'
        }
        actions={
          <>
            <Button
              onClick={() => void continueFromTokens()}
              busy={busy}
              disabled={connect.installerStatus !== 'ok' || catalogToken.trim().length < 20}
            >
              Continue
            </Button>
            <BackButton onClick={() => setPhase('intro')} disabled={busy} />
          </>
        }
      >
        {error && <ErrorBox>{error}</ErrorBox>}
        <ConnectSection connect={connect} purpose="deploy" />
        {connect.existingInstalls.map(inst => (
          <div key={inst.id} className="info">
            <div className="row wrap">
              <div className="grow">
                <b>
                  Traks is already installed in{' '}
                  {connect.accounts.find(a => a.id === inst.accountId)?.name ?? 'this account'}
                </b>
                <p className="soft num">
                  {inst.instanceName}
                  {inst.deployedVersion && `, version ${inst.deployedVersion}`}
                </p>
              </div>
              <Button
                kind="s"
                onClick={() =>
                  void navigate({
                    to: '/update',
                    search: { instance: sessionId, name: inst.instanceName ?? undefined },
                  })
                }
              >
                Update it
              </Button>
            </div>
            <p>
              Continuing below installs a separate, second instance.{' '}
              <button
                className="lk"
                onClick={() => void navigate({ to: '/destroy', search: { instance: sessionId } })}
              >
                Destroy an instance
              </button>
            </p>
          </div>
        ))}
        <TokenField
          id="catalog-token"
          title="Storage token"
          why="Your instance uses this to read its own history. It stays with your instance."
          linkLabel="Create storage token"
          linkUrl={catalogTokenUrl(connect.accountId)}
          value={catalogToken}
          onChange={v => {
            setCatalogToken(v);
            setCatalogStatus(undefined);
          }}
          status={catalogStatus}
          detail={catalogDetail}
          errorHelp={STORAGE_TOKEN_HELP}
          lead={connect.installerStatus === 'ok'}
        />
      </Wizard>
    );
  }

  if (phase === 'setup') {
    const name = instanceName.trim();
    return (
      <Wizard
        {...frame}
        title="Name your instance"
        lead="Where Traks goes, and what its parts are called."
        actions={
          <>
            <Button
              onClick={() => void deploy()}
              busy={busy}
              disabled={!nameOk || !zoneKnown || (zoneId !== '' && !subOk)}
            >
              Deploy Traks
            </Button>
            <BackButton onClick={() => setPhase('tokens')} disabled={busy} />
          </>
        }
      >
        {connect.accounts.length > 0 && (
          <p className="who">
            <Cloud className="i" />
            <span>
              Deploying into <b>{account}</b>
            </span>
          </p>
        )}
        <div className="f">
          {showNameEdit ? (
            <>
              <label htmlFor="instance-name">Instance name</label>
              <input
                id="instance-name"
                className={nameOk ? 'in' : 'in no'}
                value={instanceName}
                onChange={e => setInstanceName(e.target.value)}
                placeholder="traks"
                autoFocus
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-describedby="instance-name-help"
                aria-invalid={!nameOk || undefined}
              />
            </>
          ) : (
            <>
              <span className="lb">Instance name</span>
              <div className="in fix">
                <b>{instanceName}</b>
                <button className="lk" onClick={() => setShowNameEdit(true)}>
                  Change
                </button>
              </div>
            </>
          )}
          <p id="instance-name-help" className={nameOk ? 'hp' : 'hp dn'}>
            {nameOk ? (
              <>
                Everything created in your account starts with it, such as <b>{name}-api</b>, your
                dashboard, and <b>{name}-collect</b>, the tracker.
                {!showNameEdit && ' Keep it unless you run several, for example a staging copy.'}
              </>
            ) : (
              '3 to 21 characters, starting with a letter: lowercase letters, digits and dashes only.'
            )}
          </p>
        </div>
        <Picker
          id="deploy-domain"
          label="Domain"
          value={zoneId}
          options={[
            { value: '', label: 'workers.dev', note: 'Default, no setup' },
            ...zones.map(z => ({ value: z.id, label: z.name })),
          ]}
          onChange={setZoneId}
          help={
            !zoneId && (
              <>
                Your dashboard will live at {nameOk ? name : 'traks'}
                -api.&lt;your-subdomain&gt;.workers.dev.
                {zones.length === 0 && ' Add a domain to Cloudflare to use your own.'}
              </>
            )
          }
        />
        {zoneId && (
          <div className="f">
            <label htmlFor="domain-sub">Subdomain</label>
            <div className="subr">
              <input
                id="domain-sub"
                className={subOk ? 'in' : 'in no'}
                value={domainSub}
                onChange={e => setDomainSub(e.target.value)}
                placeholder="analytics"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                aria-describedby="domain-sub-help"
                aria-invalid={!subOk || undefined}
              />
              <span>.{zoneName}</span>
            </div>
            <p id="domain-sub-help" className={subOk ? 'hp' : 'hp dn'}>
              {subOk ? (
                <>
                  Dashboard at <b>{previewApiHost}</b>, tracker at <b>{previewCollectHost}</b>. DNS
                  records and certificates are made for you. Leave it empty to use the domain
                  itself.
                </>
              ) : (
                'Lowercase letters, digits and dashes, or empty for the domain itself.'
              )}
            </p>
          </div>
        )}
      </Wizard>
    );
  }

  if (phase === 'done' && result) {
    const href = claimUrl(result, connect.cfEmail);
    return (
      <Wizard
        {...frame}
        title="Your Traks is live"
        lead="Everything is deployed and checked in your account."
        actions={<OpenTraks href={href} />}
      >
        <RunChart steps={steps} finished />
        <Address href={href} url={result.apiUrl} />
        <div className="info">
          <b>Claim your instance</b>
          <p>
            {result.claimCode ? (
              <>
                Open it from this page and pick a password. The link carries a one-time claim code,
                so only you can create the owner account.
                {connect.cfEmail && (
                  <>
                    {' '}
                    Sign up as <strong>{connect.cfEmail}</strong>.
                  </>
                )}{' '}
                Lost the link? Run Update here to get a fresh code.
              </>
            ) : (
              <>
                Open it and create your owner account
                {connect.cfEmail && (
                  <>
                    {' '}
                    as <strong>{connect.cfEmail}</strong>
                  </>
                )}
                . Sign-ups close afterwards. Then add your site and paste the tracking snippet it
                gives you.
              </>
            )}
          </p>
          {result.claimCode && <ClaimCode code={result.claimCode} />}
        </div>
      </Wizard>
    );
  }

  const failed = phase === 'failed';
  return (
    <Wizard
      {...frame}
      failed={failed}
      title={failed ? 'The deploy stopped' : 'Deploying Traks'}
      lead={
        failed
          ? 'Everything already created is used again.'
          : steps.length
            ? 'Setting everything up in your Cloudflare account.'
            : 'Starting the deploy…'
      }
      actions={
        failed && (
          <>
            <Button onClick={() => void deploy()} busy={busy}>
              Retry deploy
            </Button>
            <BackButton onClick={() => setPhase('setup')} disabled={busy} />
          </>
        )
      }
    >
      <Run steps={steps} failed={failed} error={error} />
    </Wizard>
  );
}
