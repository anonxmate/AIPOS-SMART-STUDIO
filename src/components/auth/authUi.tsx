import type { ComponentType, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

/** Shared building blocks for the signed-out screens (sign-in, two-step, invitations). */

export const fieldClass =
  'w-full rounded-md border border-[var(--studio-border)] bg-[var(--studio-surface-elevated)] px-3 py-2.5 text-sm text-[var(--studio-ink)] outline-none transition-colors placeholder:text-[var(--studio-ink-muted)] focus:border-[var(--studio-accent)] focus:ring-2 focus:ring-[var(--studio-accent)]/25';

export const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--studio-ink-muted)]';

export const linkButtonClass =
  'text-sm font-medium text-[var(--studio-accent)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--studio-accent)] rounded-sm';

interface AuthLayoutProps {
  icon: ComponentType<{ className?: string }>;
  title: string;
  intro: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export function AuthLayout({ icon: Icon, title, intro, children, footer, wide }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--studio-canvas)] p-6 text-[var(--studio-ink)]">
      <div className={`w-full ${wide ? 'max-w-[480px]' : 'max-w-[400px]'}`}>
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
            {title}
          </h1>
          <div className="mt-1.5 text-sm leading-relaxed text-[var(--studio-ink-muted)]">{intro}</div>
          {children}
        </section>

        {footer && <div className="mt-4 text-center text-xs text-[var(--studio-ink-muted)]">{footer}</div>}
      </div>
    </main>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200"
    >
      {message}
    </p>
  );
}

export function PrimaryButton({ busy, children, disabled }: { busy: boolean; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      className="flex w-full items-center justify-center gap-2 rounded-md bg-[var(--studio-accent)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--studio-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--studio-surface)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong. Try again.';
}
