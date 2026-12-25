import { useState, type FormEvent, type ReactElement } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { SoloPage } from '@/components/shell/SoloPage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { api, ApiError } from '@/lib/api';
import { FieldError } from '@/components/ui/field-error';
import { emailError, passwordError, requiredTextError } from '@traks/shared';

export const Route = createFileRoute('/invite/$token')({
  component: InvitePage,
});

function InvitePage(): ReactElement {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const { data: session, isPending: sessionPending } = authClient.useSession();

  const {
    data: inviteData,
    isLoading,
    error: inviteError,
  } = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => api.getInvitation(token),
    retry: false,
  });
  const invite = (inviteData as any)?.data;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldsTouched, setFieldsTouched] = useState(false);

  const lockedEmail: string | null = invite?.email ?? null;

  const joinAsExisting = async (): Promise<void> => {
    setError('');
    setSubmitting(true);
    try {
      const result = await api.acceptInvitation(token);
      localStorage.setItem('traks-workspace', result.data.workspaceId);
      navigate({ to: '/portal/sites' });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
      setSubmitting(false);
    }
  };

  const signUpAndJoin = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setError('');
    setFieldsTouched(true);
    const signUpEmail = lockedEmail ?? email;
    // Checked here as well as by the browser: the same rules run on the API,
    // and a rejection there costs a round trip to say the same thing.
    const firstProblem =
      requiredTextError(name, 100, 'Your name') ??
      (lockedEmail ? null : emailError(signUpEmail)) ??
      passwordError(password);
    if (firstProblem) {
      setError(firstProblem);
      return;
    }
    setSubmitting(true);
    // inviteToken rides along in the sign-up body; the API's auth hooks
    // validate it and attach the workspace membership.
    const result = await authClient.signUp.email({
      email: signUpEmail,
      password,
      name: name.trim() || signUpEmail.split('@')[0],
      inviteToken: token,
    } as Parameters<typeof authClient.signUp.email>[0]);
    if (result.error) {
      setError(result.error.message || 'Something went wrong');
      setSubmitting(false);
      return;
    }
    navigate({ to: '/portal/sites' });
  };

  return (
    <SoloPage>
      {isLoading || sessionPending ? (
        <p className="py-8 text-soft">Loading invitation…</p>
      ) : inviteError || !invite ? (
        <div>
          <h1>This invitation isn&rsquo;t valid</h1>
          <p className="mt-2 text-soft">
            It may have expired, been revoked, or already been used. Ask the workspace owner for a
            new link.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-flex h-10 items-center rounded-[10px] bg-pri px-5 text-[13px] font-semibold text-onp transition-colors hover:bg-pri/85"
          >
            Go to sign in
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-6">
            <h1>Join {invite.workspaceName}</h1>
            <p className="mt-2 text-soft">
              {invite.invitedBy} invited you to the{' '}
              <span className="font-semibold text-ink">{invite.workspaceName}</span> workspace as{' '}
              {invite.role === 'owner' ? 'an owner' : 'a member'}.
            </p>
          </div>

          {session ? (
            <div>
              <p className="mb-4 text-[13px] text-faint">
                You&rsquo;re signed in as{' '}
                <span className="font-semibold text-ink">{session.user.email}</span>.
              </p>
              <Button
                onClick={() => void joinAsExisting()}
                isLoading={submitting}
                className="w-full text-[13.5px]"
              >
                <UserPlus className="h-4 w-4" />
                Join workspace
              </Button>
            </div>
          ) : (
            <form onSubmit={e => void signUpAndJoin(e)} className="space-y-4">
              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink">Your name</label>
                <Input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  maxLength={100}
                  required
                  aria-invalid={fieldsTouched && !!requiredTextError(name, 100, 'Your name')}
                  className="h-11 px-4 text-[14px]"
                  autoFocus
                />
                <FieldError
                  message={fieldsTouched ? requiredTextError(name, 100, 'Your name') : null}
                />
              </div>
              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink">Email</label>
                <Input
                  type="email"
                  value={lockedEmail ?? email}
                  onChange={e => setEmail(e.target.value)}
                  disabled={!!lockedEmail}
                  required
                  placeholder="you@example.com"
                  className="h-11 px-4 text-[14px]"
                />
                {lockedEmail && (
                  <p className="mt-1.5 text-[12.5px] text-faint">
                    This invitation is for {lockedEmail}
                  </p>
                )}
              </div>
              <div>
                <label className="mb-2 block text-[13px] font-medium text-ink">Password</label>
                <Input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="At least 8 characters"
                  className="h-11 px-4 text-[14px]"
                />
              </div>
              {error && <p className="text-[13px] text-dn">{error}</p>}
              <Button type="submit" isLoading={submitting} className="w-full text-[13.5px]">
                <UserPlus className="h-4 w-4" />
                Create account &amp; join
              </Button>
              <p className="text-center text-[12.5px] text-faint">
                Already have an account here?{' '}
                <Link to="/login" className="font-semibold text-ink hover:underline">
                  Sign in
                </Link>{' '}
                first, then open this link again.
              </p>
            </form>
          )}
          {session && error && <p className="mt-3 text-[13px] text-dn">{error}</p>}
        </>
      )}
    </SoloPage>
  );
}
