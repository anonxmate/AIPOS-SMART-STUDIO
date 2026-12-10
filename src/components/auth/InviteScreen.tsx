import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, MailOpen } from 'lucide-react';
import { acceptInvitation, fetchInvitation, type InvitationPreview } from '../../lib/authClient';
import { AuthLayout, ErrorNote, errorText, fieldClass, labelClass, linkButtonClass, PrimaryButton } from './authUi';

const MIN_PASSWORD_LENGTH = 12;

/** The token from a `/invite/<token>` address, or null. */
export function invitationTokenFromPath(pathname: string): string | null {
  const match = /^\/invite\/([A-Za-z0-9_-]{40,64})\/?$/.exec(pathname);
  return match ? match[1] : null;
}

interface InviteScreenProps {
  token: string;
  /** Called with the new account's credentials so the gate can sign in. */
  onAccepted: (email: string, password: string) => Promise<void>;
  onLeave: () => void;
}

type LoadState = { status: 'loading' } | { status: 'invalid'; message: string } | { status: 'ready'; invite: InvitationPreview };

export function InviteScreen({ token, onAccepted, onLeave }: InviteScreenProps) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetchInvitation(token)
      .then((invite) => active && setLoad({ status: 'ready', invite }))
      .catch((err: unknown) => active && setLoad({ status: 'invalid', message: errorText(err) }));
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`);
      return;
    }
    if (password !== confirm) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const { email } = await acceptInvitation(token, { name: name.trim(), password });
      await onAccepted(email, password);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  if (load.status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--studio-canvas)] text-[var(--studio-ink-muted)]">
        <Loader2 className="h-5 w-5 animate-spin" aria-label="Checking your invitation" />
      </div>
    );
  }

  const leave = (
    <button type="button" className={linkButtonClass} onClick={onLeave}>
      Go to sign-in
    </button>
  );

  if (load.status === 'invalid') {
    return (
      <AuthLayout icon={MailOpen} title="Invitation not available" intro={load.message} footer={leave}>
        <p className="mt-4 text-sm text-[var(--studio-ink-muted)]">Ask the workspace Owner for a new link.</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={MailOpen}
      title="Join AIPOS Studios"
      intro={
        <>
          You’ve been invited as <strong className="text-[var(--studio-ink)]">{load.invite.roleLabel}</strong>. Choose your
          name and password to create your account.
        </>
      }
      footer={leave}
    >
      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <span className={labelClass}>Email</span>
          <p className="rounded-md bg-[var(--studio-surface-elevated)] px-3 py-2.5 text-sm">{load.invite.email}</p>
        </div>
        <div>
          <label htmlFor="invite-name" className={labelClass}>
            Full name
          </label>
          <input id="invite-name" className={fieldClass} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="invite-password" className={labelClass}>
            Password
          </label>
          <input
            id="invite-password"
            type="password"
            className={fieldClass}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            aria-describedby="invite-password-hint"
          />
          <p id="invite-password-hint" className="mt-1.5 text-xs text-[var(--studio-ink-muted)]">
            At least {MIN_PASSWORD_LENGTH} characters.
          </p>
        </div>
        <div>
          <label htmlFor="invite-confirm" className={labelClass}>
            Confirm password
          </label>
          <input
            id="invite-confirm"
            type="password"
            className={fieldClass}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>
        <ErrorNote message={error} />
        <PrimaryButton busy={busy}>Create account</PrimaryButton>
      </form>
    </AuthLayout>
  );
}
