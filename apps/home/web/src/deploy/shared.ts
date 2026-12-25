/**
 * Shared pieces of the three wizard flows - /deploy (install), /update, and
 * /destroy. Each flow is its own route with its own URL and screens; what
 * lives here is the wizard session/connect logic and the SSE plumbing they all
 * share. How the screens look is in ./ui.
 */
import { useEffect, useState } from 'react';

/* ── pre-filled Cloudflare token URLs (keys mined from permission labels) ── */

const tokenUrl = (name: string, keys: { key: string; type: string }[], accountId = '*'): string =>
  `https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=${encodeURIComponent(
    JSON.stringify(keys)
  )}&name=${encodeURIComponent(name)}&accountId=${accountId}`;

export const INSTALLER_TOKEN_URL = tokenUrl('Traks Installer', [
  { key: 'workers_scripts', type: 'edit' },
  { key: 'd1', type: 'edit' },
  { key: 'workers_kv_storage', type: 'edit' },
  { key: 'pipelines', type: 'edit' },
  { key: 'workers_r2', type: 'edit' },
  { key: 'r2_catalog', type: 'edit' },
  { key: 'account_settings', type: 'read' },
  { key: 'zone', type: 'read' },
  { key: 'workers_routes', type: 'edit' },
  { key: 'user_details', type: 'read' },
]);

// Once the account is known (OAuth sign-in or installer-token verify), the
// link pre-selects it under Account Resources instead of "All accounts".
export const catalogTokenUrl = (accountId?: string): string =>
  tokenUrl(
    'Traks Catalog Token',
    [
      { key: 'workers_r2', type: 'edit' },
      { key: 'r2_catalog', type: 'edit' },
      { key: 'r2_catalog_sql', type: 'read' },
    ],
    accountId || '*'
  );

/* ── types ──────────────────────────────────────────────────── */

export type Flow = 'deploy' | 'update' | 'destroy';

export interface StepEvent {
  stepId: string;
  label: string;
  status: 'start' | 'ok' | 'fail' | 'retry';
  detail?: string;
}

export interface Account {
  id: string;
  name: string;
}

/** An instance the verified account already runs, discovered live from the
 *  account (the registry only fills gaps until it is retired). */
export interface ExistingInstall {
  id: string;
  accountId: string | null;
  instanceName: string | null;
  apiUrl: string | null;
  deployedVersion: string | null;
  customDomain: { zoneId: string; zoneName: string; subdomain: string } | null;
  /** false when the api Worker did not answer its health check; null when not probed. */
  reachable?: boolean | null;
}

export interface InstanceRow {
  status: string;
  apiUrl?: string;
  collectUrl?: string;
  instanceName?: string;
  steps?: StepEvent[];
  error?: string;
  updatedAt?: string;
  deployedVersion?: string;
  customDomain?: { zoneId: string; zoneName: string; subdomain: string } | null;
}

/** A run that hasn't touched its row for this long is considered dead. A live
 *  run heartbeats updated_at every ~20 s (even while the smoke test waits on
 *  DNS + certificates), so three quiet minutes means the worker is gone.
 *  Mirrors RUN_STALE_MS in the API. */
export const RUN_STALE_MS = 3 * 60_000;

export const runIsFresh = (row: InstanceRow): boolean =>
  Boolean(row.updatedAt) && Date.now() - new Date(row.updatedAt!).getTime() < RUN_STALE_MS;

/** Keep one row per stepId, latest status wins (streams re-emit on retry). */
export function collapse(events: StepEvent[]): StepEvent[] {
  const map = new Map<string, StepEvent>();
  for (const e of events) map.set(e.stepId, e);
  return [...map.values()];
}

/** Read an SSE response body, invoking onEvent per parsed `data:` payload. */
export async function readSse<T>(res: Response, onEvent: (payload: T) => void): Promise<void> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    for (const raw of events) {
      const line = raw.trim();
      if (!line.startsWith('data: ')) continue;
      onEvent(JSON.parse(line.slice(6)) as T);
    }
  }
}

/** Create a fresh wizard session row; returns its id. */
export async function createSession(): Promise<string> {
  const res = await fetch('/api/deploy/instance', { method: 'POST' });
  if (!res.ok) throw new Error(`could not start a session (${res.status})`);
  const { data } = (await res.json()) as { data: { id: string } };
  return data.id;
}

/* ── connect logic shared by every flow ─────────────────────── */

export interface Connect {
  oauthEnabled: boolean;
  oauthSignedIn: boolean;
  cfEmail: string;
  installerToken: string;
  setInstallerToken: (v: string) => void;
  installerStatus: 'checking' | 'ok' | 'bad' | undefined;
  setInstallerStatus: (v: 'checking' | 'ok' | 'bad' | undefined) => void;
  installerDetail: string | undefined;
  accounts: Account[];
  accountId: string;
  setAccountId: (v: string) => void;
  existingInstalls: ExistingInstall[];
  setExistingInstalls: (
    updater: ExistingInstall[] | ((prev: ExistingInstall[]) => ExistingInstall[])
  ) => void;
  signInWithCloudflare: () => void;
  oauthError: string;
}

/**
 * Account connection: "Sign in with Cloudflare" (flow-aware return URL) or a
 * pasted installer token, auto-verified into accounts + existing installs.
 */
export function useConnect(flow: Flow, sessionId: string | undefined): Connect {
  const [oauthEnabled, setOauthEnabled] = useState(false);
  const [oauthSignedIn, setOauthSignedIn] = useState(false);
  const [cfEmail, setCfEmail] = useState('');
  const [installerToken, setInstallerToken] = useState('');
  const [installerStatus, setInstallerStatus] = useState<'checking' | 'ok' | 'bad' | undefined>();
  const [installerDetail, setInstallerDetail] = useState<string | undefined>();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState('');
  const [existingInstalls, setExistingInstalls] = useState<ExistingInstall[]>([]);
  const [oauthError, setOauthError] = useState('');

  // Instance capabilities (is "Sign in with Cloudflare" configured?).
  useEffect(() => {
    void fetch('/api/config')
      .then(r => r.json() as Promise<{ oauthEnabled?: boolean }>)
      .then(cfg => setOauthEnabled(Boolean(cfg.oauthEnabled)))
      .catch(() => undefined);
  }, []);

  const checkInstaller = async (token: string, session = sessionId): Promise<void> => {
    if (token.trim().length < 20) return;
    setInstallerStatus('checking');
    try {
      const res = await fetch(`/api/deploy/instance/${session}/accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiToken: token.trim() }),
      });
      const body = (await res.json()) as {
        data?: Account[];
        email?: string;
        installs?: ExistingInstall[];
        error?: string;
      };
      if (res.ok && body.data) {
        setAccounts(body.data);
        setAccountId(prev => (body.data!.some(a => a.id === prev) ? prev : body.data![0].id));
        setExistingInstalls(body.installs ?? []);
        if (body.email) setCfEmail(body.email);
        setInstallerStatus('ok');
        setInstallerDetail(
          body.data.length === 1
            ? `Account: ${body.data[0].name}`
            : `${body.data.length} accounts available`
        );
      } else {
        setInstallerStatus('bad');
        setInstallerDetail(body.error ?? 'Token check failed');
      }
    } catch {
      setInstallerStatus('bad');
      setInstallerDetail('Could not reach the server. Check your connection and try again.');
    }
  };

  // Returning from the Cloudflare consent screen: the access token arrives in
  // the URL fragment (never sent to our server); an aborted sign-in arrives as
  // ?oauth_error=. Either way, scrub the URL immediately.
  useEffect(() => {
    if (!sessionId) return;
    const hashToken = new URLSearchParams(window.location.hash.slice(1)).get('cf_token');
    const err = new URLSearchParams(window.location.search).get('oauth_error');
    if (!hashToken && !err) return;
    window.history.replaceState(null, '', `/${flow}?instance=${encodeURIComponent(sessionId)}`);
    if (hashToken) {
      setInstallerToken(hashToken);
      setOauthSignedIn(true);
      void checkInstaller(hashToken, sessionId);
    } else {
      setOauthError(
        err === 'access_denied'
          ? 'Cloudflare sign-in was cancelled. Try again, or paste a token instead.'
          : 'Cloudflare sign-in failed. Try again, or paste a token instead.'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Auto-verify a pasted token shortly after typing stops - no extra clicks.
  useEffect(() => {
    if (oauthSignedIn || installerStatus !== undefined || installerToken.trim().length < 20) {
      return;
    }
    const t = window.setTimeout(() => void checkInstaller(installerToken), 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [installerToken, installerStatus, oauthSignedIn]);

  return {
    oauthEnabled,
    oauthSignedIn,
    cfEmail,
    installerToken,
    setInstallerToken,
    installerStatus,
    setInstallerStatus,
    installerDetail,
    accounts,
    accountId,
    setAccountId,
    existingInstalls,
    setExistingInstalls,
    signInWithCloudflare: () => {
      window.location.href = `/api/deploy/oauth/start?instance=${encodeURIComponent(
        sessionId ?? ''
      )}&flow=${flow}`;
    },
    oauthError,
  };
}
