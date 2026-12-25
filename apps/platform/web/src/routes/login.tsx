import { useEffect, useState, type ReactElement, type FormEvent } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SoloPage } from '@/components/shell/SoloPage';
import { authClient } from '@/lib/auth-client';

export const Route = createFileRoute('/login')({
  component: LoginPage,
});

function LoginPage(): ReactElement {
  const navigate = useNavigate();
  const { data: session, isPending } = authClient.useSession();
  // null = loading; false = claimed (sign in); true = first run (create owner)
  const [firstRun, setFirstRun] = useState<boolean | null>(null);
  // The wizard's done card links here with ?claim=<code>&email=<owner>; the
  // code is what authorises the first sign-up (instance URLs are guessable).
  const urlParams = new URLSearchParams(window.location.search);
  const [claimCode, setClaimCode] = useState(urlParams.get('claim') ?? '');
  const [needsCode, setNeedsCode] = useState(false);
  const [email, setEmail] = useState(urlParams.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isPending && session) {
      navigate({ to: '/portal/sites' });
    }
  }, [isPending, session, navigate]);

  useEffect(() => {
    fetch('/api/claim-status')
      .then(res => res.json() as Promise<{ claimed: boolean; needsCode?: boolean }>)
      .then(data => {
        setFirstRun(!data.claimed);
        setNeedsCode(Boolean(data.needsCode));
      })
      .catch(() => setFirstRun(false));
  }, []);

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const result = firstRun
      ? await authClient.signUp.email({
          email,
          password,
          name: email.split('@')[0],
          // Validated by the API's sign-up hook against the CLAIM_TOKEN secret.
          claimToken: claimCode.trim(),
        } as Parameters<typeof authClient.signUp.email>[0])
      : await authClient.signIn.email({ email, password });
    setSubmitting(false);
    if (result.error) {
      setError(result.error.message || 'Something went wrong');
      return;
    }
    navigate({ to: '/portal/sites' });
  };

  return (
    <SoloPage>
      {firstRun === null ? (
        <p className="py-8 text-soft">Loading…</p>
      ) : (
        <>
          <div className="mb-6">
            <h1>{firstRun ? 'Create your owner account' : 'Welcome back'}</h1>
            <p className="mt-2 text-soft">
              {firstRun
                ? 'This instance is unclaimed. The account you create here becomes its owner, and sign-ups close afterwards.'
                : 'Sign in to your dashboard.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-ink">Email</label>
              <Input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="h-11 px-4 text-[14px]"
                autoFocus={!email}
              />
              {firstRun && (
                <p className="mt-1.5 text-[12.5px] text-faint">
                  Deployed with Sign in with Cloudflare? Use that account’s email.
                </p>
              )}
            </div>
            {firstRun && needsCode && !urlParams.get('claim') && (
              <div>
                <label className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                  Claim code
                </label>
                <Input
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  value={claimCode}
                  onChange={e => setClaimCode(e.target.value)}
                  className="h-11 px-4 font-mono text-[14px]"
                />
                <p className="mt-1.5 text-[12.5px] text-faint">
                  Shown on the traks.dev deploy page when this instance was created. Lost it? Run
                  Update there to get a new one.
                </p>
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-ink">Password</label>
              <Input
                type="password"
                required
                minLength={8}
                autoComplete={firstRun ? 'new-password' : 'current-password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="h-11 px-4 text-[14px]"
                autoFocus={Boolean(email)}
              />
              {firstRun && <p className="mt-1.5 text-[12.5px] text-faint">At least 8 characters</p>}
            </div>

            {error && <p className="text-[13px] text-dn">{error}</p>}

            <Button
              type="submit"
              isLoading={submitting}
              className="mt-1 h-[46px] w-full text-[14px]"
            >
              {firstRun ? 'Create account' : 'Sign in'}
            </Button>
          </form>
        </>
      )}
      <p className="mt-7 truncate text-[13px] text-faint">{window.location.host}</p>
    </SoloPage>
  );
}
