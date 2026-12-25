/** The look of the three wizard pages. No request is made from here: what the
 *  screens show comes from the routes and from useConnect in ./shared. */
import { useEffect, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, Cloud, X } from 'lucide-react';
import { useTitle } from '@/lib/title';
import { Logo } from '@/ui/Logo';
import { Menu } from '@/ui/Menu';
import { INSTALLER_TOKEN_URL, type Connect, type StepEvent } from './shared';

export const Spinner = (): ReactElement => <span className="spin" aria-hidden="true" />;

/** Page frame: header, the steps on the left, one screen on the right. */
export function Wizard({
  name,
  steps,
  current,
  failed = false,
  link,
  title,
  lead,
  actions,
  children,
}: {
  name: string;
  /** Step names, and what was settled in each once it is behind us. */
  steps: { label: string; value?: string }[];
  /** Index of the current step; steps.length when finished. */
  current: number;
  failed?: boolean;
  link?: { href: string; label: string };
  title: string;
  lead: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}): ReactElement {
  useTitle(name);
  // A new screen starts at its top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [current]);
  return (
    <div className="wz">
      <header className="wtop">
        <div className="wrapx">
          <a className="brand" href="/" aria-label="Traks home">
            <Logo />
            Traks
          </a>
          <span className="soft wk">{name}</span>
          <span className="grow" />
          {link && (
            <a className="nl" href={link.href}>
              {link.label}
            </a>
          )}
          <a className="nl" href="/">
            <ArrowLeft className="i" />
            traks.dev
          </a>
        </div>
      </header>
      <div className="wg">
        <ol className="rail" aria-label="Steps">
          {steps.map((s, i) => (
            <li
              key={s.label}
              className={
                i < current ? 'dn0' : i === current ? `cu${failed ? ' er' : ''}` : undefined
              }
              aria-current={i === current ? 'step' : undefined}
            >
              <b>{s.label}</b>
              {i < current && s.value && <small>{s.value}</small>}
            </li>
          ))}
        </ol>
        <div className="railm">
          {current < steps.length
            ? `Step ${current + 1} of ${steps.length}, ${steps[current].label.toLowerCase()}`
            : 'Finished'}
          <div>
            {steps.map((s, i) => (
              <i key={s.label} className={i < current ? 'a' : undefined} />
            ))}
          </div>
        </div>
        <main>
          <h1>{title}</h1>
          <p className="lead">{lead}</p>
          {children && <div className="wb">{children}</div>}
          {actions && <div className="wf">{actions}</div>}
        </main>
      </div>
    </div>
  );
}

export function Button({
  kind = 'pri',
  busy = false,
  disabled = false,
  onClick,
  children,
}: {
  kind?: 'pri' | 'bad' | '' | 's';
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <button className={`btn ${kind}`} onClick={onClick} disabled={disabled || busy}>
      {busy && <Spinner />}
      {children}
    </button>
  );
}

export const BackButton = ({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}): ReactElement => (
  <Button kind="" onClick={onClick} disabled={disabled}>
    Back
  </Button>
);

export const ErrorBox = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="err" role="alert">
    <p>{children}</p>
  </div>
);

export const NoteBox = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="info">
    <p>{children}</p>
  </div>
);

export const OpenTraks = ({ href }: { href: string }): ReactElement => (
  <a className="btn pri" href={href} target="_blank" rel="noopener noreferrer">
    Open your Traks
    <ArrowUpRight className="i" />
  </a>
);

/** The dashboard's address on the last screen, itself a link. */
export const Address = ({ href, url }: { href: string; url: string }): ReactElement => (
  <div>
    <p className="soft">Your dashboard</p>
    <a className="addr" href={href} target="_blank" rel="noopener noreferrer">
      {url.replace('https://', '')}
    </a>
  </div>
);

export const ClaimCode = ({ code }: { code: string }): ReactElement => (
  <p className="cc">
    <span className="soft">Claim code</span> <code>{code}</code>
  </p>
);

/** The instance an "Update" or "Destroy" link in a dashboard came from. */
export const Hint = ({
  verb,
  name,
  versions,
  url,
}: {
  verb: string;
  name: string;
  versions?: string;
  url?: string;
}): ReactElement => (
  <div className="info">
    <p className="soft">{verb}</p>
    <p>
      <strong>{name}</strong>
      {versions && <span className="num"> {versions}</span>}
    </p>
    {url && <p className="soft trunc">{url.replace('https://', '')}</p>}
  </div>
);

type CheckStatus = 'checking' | 'ok' | 'bad' | undefined;

const TOKEN_HELP = 'Choose Continue to summary, then Create Token, and copy the whole value.';
export const STORAGE_TOKEN_HELP =
  'Make a new one with the button above, choose Create Token, and paste the token value, not the token ID.';

/** One token: what it is for, one button that makes it, one field to paste it. */
export function TokenField({
  id,
  title,
  why,
  linkLabel,
  linkUrl,
  value,
  onChange,
  status,
  detail,
  errorHelp,
  lead = false,
  plain = false,
}: {
  id: string;
  title: string;
  why: string;
  linkLabel: string;
  linkUrl: string;
  value: string;
  onChange: (v: string) => void;
  status?: CheckStatus;
  detail?: string;
  errorHelp?: string;
  /** This token is the next thing to do, so its button leads. */
  lead?: boolean;
  /** Inside another block: no frame of its own. */
  plain?: boolean;
}): ReactElement {
  const waiting = value.trim().length < 20;
  return (
    <section className={plain ? 'tkb pl' : 'tkb'}>
      <h2>{title}</h2>
      <p className="soft">{why}</p>
      <p className="tka">
        <a
          className={lead && waiting ? 'btn pri' : 'btn'}
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {linkLabel}
          <ArrowUpRight className="i" />
        </a>
        <span className="soft sm">Opens Cloudflare with the permissions already picked.</span>
      </p>
      <div className="f">
        <label htmlFor={id}>Paste it here</label>
        <input
          id={id}
          className={`in${status === 'bad' ? ' no' : status === 'ok' ? ' yes' : ''}`}
          type="password"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="Paste the token here"
          autoComplete="off"
          spellCheck={false}
          aria-describedby={`${id}-help`}
          aria-invalid={status === 'bad' || undefined}
        />
        <p
          id={`${id}-help`}
          className={`hp${status === 'bad' ? ' dn' : status === 'ok' ? ' up' : ''}`}
          role="status"
        >
          {status === 'checking' ? (
            <>
              <Spinner />
              Checking…
            </>
          ) : status === 'ok' ? (
            <>
              <Check className="i" />
              {detail ?? 'Looks good'}
            </>
          ) : status === 'bad' ? (
            <>
              {detail ?? 'Token check failed'}
              {errorHelp && <span>{errorHelp}</span>}
            </>
          ) : (
            TOKEN_HELP
          )}
        </p>
      </div>
    </section>
  );
}

/** Sign-in button, or who is signed in, or the installer token field; and the
 *  account to use when there are several. */
export function ConnectSection({
  connect: c,
  purpose,
}: {
  connect: Connect;
  /** What the access is used for: "deploy", "update" or "teardown". */
  purpose: string;
}): ReactElement {
  const [tokenOpen, setTokenOpen] = useState(false);
  const showToken = !c.oauthSignedIn && (!c.oauthEnabled || tokenOpen || c.installerToken !== '');
  return (
    <>
      {c.oauthSignedIn ? (
        <div className="sgn">
          <p>
            <Check className="i" />
            <b>{c.cfEmail ? `Signed in as ${c.cfEmail}` : 'Signed in with Cloudflare'}</b>
          </p>
          <p className={c.installerStatus === 'bad' ? 'dn' : 'soft'} role="status">
            {c.installerStatus === 'checking' ? (
              <>
                <Spinner />
                Checking access…
              </>
            ) : (
              c.installerStatus && c.installerDetail
            )}
          </p>
        </div>
      ) : c.oauthEnabled ? (
        <div>
          <button className={`btn big${showToken ? '' : ' pri'}`} onClick={c.signInWithCloudflare}>
            <Cloud className="i" />
            Sign in with Cloudflare
          </button>
          <p className="soft sm under">
            {showToken ? (
              'You see every permission on Cloudflare’s own screen, approve once, and you are back here.'
            ) : (
              <>
                Approve once on Cloudflare’s own screen and you are back here.{' '}
                <button className="lk" onClick={() => setTokenOpen(true)}>
                  Use a token instead
                </button>
              </>
            )}
          </p>
        </div>
      ) : null}
      {showToken && (
        <TokenField
          id="installer-token"
          title={c.oauthEnabled ? 'Or paste an installer token' : 'Installer token'}
          why={`Lets Traks work on the Workers, database, KV and pipeline in your account. Used for this ${purpose} only, never stored.`}
          linkLabel="Create installer token"
          linkUrl={INSTALLER_TOKEN_URL}
          value={c.installerToken}
          onChange={v => {
            c.setInstallerToken(v);
            c.setInstallerStatus(undefined);
          }}
          status={c.installerStatus}
          detail={c.installerDetail}
          errorHelp="Make a new one with the button above. Keep all the permissions, choose Continue to summary, then Create Token, and copy the full value."
          lead
        />
      )}
      {c.accounts.length > 1 && (
        <Picker
          id="wizard-account"
          label="Cloudflare account"
          value={c.accountId}
          options={c.accounts.map(a => ({ value: a.id, label: a.name }))}
          onChange={c.setAccountId}
        />
      )}
    </>
  );
}

/** A labelled choice from a list. */
export function Picker({
  id,
  label,
  value,
  options,
  onChange,
  help,
}: {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string; note?: string }[];
  onChange: (v: string) => void;
  help?: ReactNode;
}): ReactElement {
  return (
    <div className="f">
      <span className="lb" id={`${id}-label`}>
        {label}
      </span>
      <Menu
        className="in"
        value={value}
        groups={[{ items: options }]}
        onSelect={onChange}
        labelledBy={`${id}-label ${id}-value`}
      >
        <span id={`${id}-value`} className="trunc">
          {options.find(o => o.value === value)?.label}
        </span>
        <ChevronDown className="i" />
      </Menu>
      {help && <p className="hp">{help}</p>}
    </div>
  );
}

/* ── a run, step by step ─────────────────────────────────────── */

/** How many steps the installer usually streams. Only the width of the bars
 *  depends on it; a longer or shorter run still draws right. */
const USUAL_STEPS = 16;
const BARS_PER_REMOVAL = 4;

/** Uneven but fixed heights, so a run looks like a chart being filled in. */
const height = (i: number): CSSProperties => {
  const x = Math.sin((i * 7 + 3) * 127.1 + 31.7) * 43758.5453;
  return { '--y': (34 + (x - Math.floor(x)) * 62).toFixed(0) } as CSSProperties;
};

/** One bar per step: they rise as Traks is set up, and fall as it is removed. */
export function RunChart({
  steps,
  failed = false,
  finished = false,
  removing = false,
}: {
  steps: StepEvent[];
  failed?: boolean;
  finished?: boolean;
  removing?: boolean;
}): ReactElement {
  const bars = Math.max(USUAL_STEPS, steps.length);
  const state = (i: number): string => {
    if (finished) return 'ok';
    const step = steps[removing ? Math.floor(i / BARS_PER_REMOVAL) : i];
    if (!step) return 'todo';
    if (step.status === 'ok') return 'ok';
    return failed || step.status === 'fail' ? 'no' : 'now';
  };
  const done = steps.filter(s => s.status === 'ok').length;
  return (
    <div
      className={removing ? 'dep rm' : 'dep'}
      role="img"
      aria-label={finished ? 'All steps done' : `${done} steps done`}
    >
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className={state(i)} style={height(i)}>
          <i />
        </span>
      ))}
    </div>
  );
}

/** The bars, what is happening now, and every step so far. */
export function Run({
  steps,
  failed,
  error,
  removing,
}: {
  steps: StepEvent[];
  failed: boolean;
  error?: string;
  removing?: boolean;
}): ReactElement | null {
  const box = failed && error ? <ErrorBox>{error}</ErrorBox> : null;
  if (!steps.length) return box;
  const now = steps.find(s => s.status !== 'ok') ?? steps[steps.length - 1];
  return (
    <>
      <RunChart steps={steps} failed={failed} removing={removing} />
      {box}
      <div>
        <div className="lgh">
          <b role="status">{failed ? 'Stopped at' : now.label}</b>
          {failed && <span className="soft">{now.label}</span>}
        </div>
        <ul className="log">
          {steps.map(s => {
            const bad = s.status === 'fail' || (failed && s.status !== 'ok');
            return (
              <li key={s.stepId} className={s.status === 'ok' ? undefined : bad ? 'bad' : 'cur'}>
                {s.status === 'ok' ? (
                  <Check className="i" />
                ) : bad ? (
                  <X className="i" />
                ) : (
                  <Spinner />
                )}
                <span>
                  {s.label}
                  {s.status === 'retry' && !bad && <em> retrying</em>}
                  {s.detail && s.status !== 'ok' && (
                    <>
                      <br />
                      <small>{s.detail}</small>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
