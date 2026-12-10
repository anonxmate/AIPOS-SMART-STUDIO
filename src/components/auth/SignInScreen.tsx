import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, ShieldCheck } from 'lucide-react';

export type SignInMode = 'sign-in' | 'owner-setup';

interface SignInScreenProps {
  mode: SignInMode;
  onSignIn: (email: string, password: string) => Promise<void>;
  onCreateOwner: (name: string, email: string, password: string) => Promise<void>;
}

const MIN_PASSWORD_LENGTH = 12;

const fieldClass =
  'w-full rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface-elevated)] px-3 py-2.5 text-sm text-[var(--studio-ink)] outline-none transition-colors placeholder:text-[var(--studio-ink-muted)] focus:border-[var(--studio-accent)] focus:ring-2 focus:ring-[var(--studio-accent)]/25';

const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--studio-ink-muted)]';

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
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  }

  const Icon = isSetup ? ShieldCheck : KeyRound;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--studio-canvas)] p-6 text-[var(--studio-ink)]">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--studio-accent)] text-white shadow-sm">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-base font-bold tracking-tight">AIPOS STUDIOS</p>
            <p className="text-xs text-[var(--studio-ink-muted)]">Autonomous Intelligent Production OS</p>
          </div>
        </div>

        <section
          aria-labelledby="auth-heading"
          className="rounded-xl border border-[var(--studio-border)] bg-[var(--studio-surface)] p-6 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_12px_32px_-12px_rgba(15,23,42,0.18)]"
        >
          <h1 id="auth-heading" className="font-display text-xl font-bold tracking-tight">
            {isSetup ? 'Create the Owner account' : 'Sign in'}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--studio-ink-muted)]">
            {isSetup
              ? 'This is a new workspace. The first account becomes the Owner, who approves spend, providers and knowledge, and invites everyone else.'
              : 'Use the account your workspace Owner created for you.'}
          </p>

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

            {error && (
              <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[var(--studio-accent)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--studio-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--studio-surface)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {isSetup ? 'Create Owner account' : 'Sign in'}
            </button>
          </form>
        </section>

        <p className="mt-4 text-center text-xs text-[var(--studio-ink-muted)]">
          Sessions use secure, HTTP-only cookies. AIPOS never stores your password in the browser.
        </p>
      </div>
    </main>
  );
}
