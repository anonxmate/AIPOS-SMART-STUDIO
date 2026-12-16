import { useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { AuthLayout, ErrorNote, errorText, fieldClass, labelClass, PrimaryButton } from './authUi';

export type SignInMode = 'sign-in' | 'owner-setup';

interface SignInScreenProps {
  mode: SignInMode;
  onSignIn: (email: string, password: string) => Promise<void>;
  onCreateOwner: (name: string, email: string, password: string) => Promise<void>;
}

const MIN_PASSWORD_LENGTH = 12;

export function SignInScreen({ mode, onSignIn, onCreateOwner }: SignInScreenProps) {
  const isSetup = mode === 'owner-setup';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (isSetup && password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`);
      return;
    }
    setBusy(true);
    try {
      if (isSetup) {
        await onCreateOwner(name.trim(), email.trim(), password);
      } else {
        await onSignIn(email.trim(), password);
      }
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      icon={isSetup ? ShieldCheck : KeyRound}
      title={isSetup ? 'Create the Owner account' : 'Sign in'}
      intro={
        isSetup
          ? 'This is a new workspace. The first account becomes the Owner, who approves spend, providers and knowledge, and invites everyone else. You will add an authenticator app next.'
          : 'Use the account from your invitation.'
      }
      footer="Sessions use secure, HTTP-only cookies. AIPOS never stores your password in the browser."
    >
      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        {isSetup && (
          <div>
            <label htmlFor="auth-name" className={labelClass}>
              Full name
            </label>
            <input
              id="auth-name"
              className={fieldClass}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </div>
        )}
        <div>
          <label htmlFor="auth-email" className={labelClass}>
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            className={fieldClass}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <label htmlFor="auth-password" className={labelClass}>
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            className={fieldClass}
            autoComplete={isSetup ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            aria-describedby={isSetup ? 'auth-password-hint' : undefined}
          />
          {isSetup && (
            <p id="auth-password-hint" className="mt-1.5 text-xs text-[var(--studio-ink-muted)]">
              At least {MIN_PASSWORD_LENGTH} characters.
            </p>
          )}
        </div>

        <ErrorNote message={error} />
        <PrimaryButton busy={busy}>{isSetup ? 'Create Owner account' : 'Sign in'}</PrimaryButton>
      </form>
    </AuthLayout>
  );
}
