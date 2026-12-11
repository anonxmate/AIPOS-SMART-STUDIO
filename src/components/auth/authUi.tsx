import type { ComponentType, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

/** Shared building blocks for the signed-out screens (sign-in, two-step, invitations). */

export const fieldClass =
  'w-full border border-[var(--studio-border)] bg-[var(--studio-surface)] px-3 py-2.5 text-[15px] text-[var(--studio-ink)] outline-none transition-colors placeholder:text-[var(--studio-ink-muted)] focus:border-[var(--studio-ink)]';

export const labelClass = 'mb-1.5 block text-[13px] font-semibold text-[var(--studio-ink)]';

export const linkButtonClass =
  'text-sm font-medium text-[var(--studio-accent)] underline underline-offset-4 decoration-1 hover:decoration-2';

interface AuthLayoutProps {
  icon: ComponentType<{ className?: string }>;
  title: string;
  intro: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/**
 * Signed-out screens: the wordmark is set large on a ruled column at the left (hidden on
 * phones), the form sits on the right under a heavy rule.
 */
export function AuthLayout({ icon: Icon, title, intro, children, footer, wide }: AuthLayoutProps) {
  return (
    <main className="grid min-h-screen bg-[var(--studio-canvas)] text-[var(--studio-ink)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden flex-col justify-between border-r border-[var(--studio-border)] bg-[var(--studio-surface)] p-12 lg:flex">
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[var(--studio-ink-muted)]">
          Production operating system
        </p>
        <div>
          <p className="font-display text-[clamp(3rem,6vw,5.5rem)] leading-[0.9] font-bold tracking-[-0.045em]">
            {'AIPOS '}
            <br />
            Studios
          </p>
          <div className="mt-8 h-[3px] w-16 bg-[var(--studio-accent)]" aria-hidden="true" />
        </div>
        <p className="max-w-xs text-[13px] leading-relaxed text-[var(--studio-ink-muted)]">
          DEMO prototype. External providers are not connected and nothing is published.
        </p>
      </aside>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className={`w-full ${wide ? 'max-w-[480px]' : 'max-w-[400px]'}`}>
          <p className="mb-10 font-display text-xl font-bold tracking-[-0.03em] lg:hidden">AIPOS Studios</p>

          <section aria-labelledby="auth-heading" className="border-t-2 border-[var(--studio-ink)] pt-6">
            <div className="flex items-start justify-between gap-4">
              <h1 id="auth-heading" className="font-display text-3xl font-bold tracking-[-0.03em]">
                {title}
              </h1>
              <Icon className="mt-2 h-5 w-5 shrink-0 text-[var(--studio-accent)]" aria-hidden="true" />
            </div>
            <div className="mt-2 text-[15px] leading-relaxed text-[var(--studio-ink-muted)]">{intro}</div>
            {children}
          </section>

          {footer && (
            <div className="mt-8 border-t border-[var(--studio-border)] pt-4 text-[13px] text-[var(--studio-ink-muted)]">
              {footer}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="border-l-2 border-rose-600 py-1 pl-3 text-sm text-rose-800 dark:border-rose-400 dark:text-rose-200"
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
      className="flex w-full items-center justify-center gap-2 bg-[var(--studio-accent)] px-4 py-3 text-[15px] font-semibold text-[var(--studio-on-accent)] transition-colors hover:bg-[var(--studio-ink)] hover:text-[var(--studio-canvas)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
    >
      {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong. Try again.';
}
