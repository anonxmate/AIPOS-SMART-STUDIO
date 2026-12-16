import { useMemo, useState, type FormEvent } from 'react';
import { Copy, Smartphone, ShieldCheck } from 'lucide-react';
import { renderSVG } from 'uqr';
import { confirmMfaSetup, startMfaSetup, verifySignInCode } from '../../lib/authClient';
import { AuthLayout, ErrorNote, errorText, fieldClass, labelClass, linkButtonClass, PrimaryButton } from './authUi';

const CODE_PATTERN = /^\d{6}$/;

function CodeField({ id, value, onChange, label }: { id: string; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        className={`${fieldClass} font-mono text-lg tracking-[0.4em]`}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        required
        autoFocus
      />
    </div>
  );
}

interface MfaCodeScreenProps {
  onVerified: () => Promise<void>;
  onCancel: () => void;
}

/** Second sign-in step: a code from the authenticator app, or a one-time backup code. */
export function MfaCodeScreen({ onVerified, onCancel }: MfaCodeScreenProps) {
  const [useBackup, setUseBackup] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!useBackup && !CODE_PATTERN.test(code)) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    try {
      await verifySignInCode(code, useBackup ? 'backup' : 'totp');
      await onVerified();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  function switchMode() {
    setUseBackup((v) => !v);
    setCode('');
    setError(null);
  }

  return (
    <AuthLayout
      icon={Smartphone}
      title="Enter your sign-in code"
      intro={
        useBackup
          ? 'Enter one of the backup codes you saved. Each code works once.'
          : 'Open your authenticator app and enter the 6-digit code for AIPOS Studios.'
      }
    >
      <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
        {useBackup ? (
          <div>
            <label htmlFor="mfa-backup" className={labelClass}>
              Backup code
            </label>
            <input
              id="mfa-backup"
              className={`${fieldClass} font-mono`}
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              autoFocus
            />
          </div>
        ) : (
          <CodeField id="mfa-code" label="Code" value={code} onChange={setCode} />
        )}
        <ErrorNote message={error} />
        <PrimaryButton busy={busy}>Verify</PrimaryButton>
      </form>
      <div className="mt-4 flex items-center justify-between">
        <button type="button" className={linkButtonClass} onClick={switchMode}>
          {useBackup ? 'Use authenticator code' : 'Use a backup code'}
        </button>
        <button type="button" className={linkButtonClass} onClick={onCancel}>
          Back to sign-in
        </button>
      </div>
    </AuthLayout>
  );
}

interface MfaSetupScreenProps {
  /** The authenticator was reset by an operator, who gave the person a re-enrolment code. */
  codeRequired: boolean;
  onDone: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

type SetupStep = { step: 'password' } | { step: 'scan'; totpURI: string; backupCodes: string[] };

/** Required Owner setup: confirm password, scan the QR code, save backup codes, confirm a code. */
export function MfaSetupScreen({ codeRequired, onDone, onSignOut }: MfaSetupScreenProps) {
  const [state, setState] = useState<SetupStep>({ step: 'password' });
  const [password, setPassword] = useState('');
  const [reenrolmentCode, setReenrolmentCode] = useState('');
  const [code, setCode] = useState('');
  const [savedCodes, setSavedCodes] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const qrSrc = useMemo(
    () =>
      state.step === 'scan'
        ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderSVG(state.totpURI, { border: 2, ecc: 'M' }))}`
        : '',
    [state]
  );
  const manualKey = state.step === 'scan' ? new URL(state.totpURI).searchParams.get('secret') ?? '' : '';

  async function handlePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await startMfaSetup(password, codeRequired ? reenrolmentCode : undefined);
      setPassword('');
      setReenrolmentCode('');
      setState({ step: 'scan', ...result });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!CODE_PATTERN.test(code)) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    try {
      await confirmMfaSetup(code);
      await onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function copyCodes(codes: string[]) {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setCopied(true);
    } catch {
      setError('Could not copy. Select the codes and copy them by hand.');
    }
  }

  const signOutLink = (
    <button type="button" className={linkButtonClass} onClick={() => void onSignOut()}>
      Sign out
    </button>
  );

  if (state.step === 'password') {
    return (
      <AuthLayout
        icon={ShieldCheck}
        title={codeRequired ? 'Link a new authenticator' : 'Set up two-step sign-in'}
        intro={
          codeRequired
            ? 'Your authenticator was reset. Enter your password and the re-enrolment code your administrator gave you, then scan the new QR code.'
            : 'The Owner account controls spend, providers and people, so it needs a code from an authenticator app (such as Google Authenticator, Microsoft Authenticator or 1Password) as well as the password. Confirm your password to start.'
        }
        footer={signOutLink}
      >
        <form className="mt-6 space-y-4" onSubmit={handlePassword} noValidate>
          {codeRequired && (
            <div>
              <label htmlFor="mfa-reenrolment" className={labelClass}>
                Re-enrolment code
              </label>
              <input
                id="mfa-reenrolment"
                className={`${fieldClass} font-mono uppercase tracking-[0.15em]`}
                autoComplete="off"
                spellCheck={false}
                placeholder="XXXX-XXXX-XXXX"
                value={reenrolmentCode}
                onChange={(e) => setReenrolmentCode(e.target.value)}
                required
                aria-describedby="mfa-reenrolment-hint"
              />
              <p id="mfa-reenrolment-hint" className="mt-1.5 text-xs text-[var(--studio-ink-muted)]">
                Twelve letters and numbers. Dashes and spaces do not matter.
              </p>
            </div>
          )}
          <div>
            <label htmlFor="mfa-password" className={labelClass}>
              Password
            </label>
            <input
              id="mfa-password"
              type="password"
              className={fieldClass}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoFocus
            />
          </div>
          <ErrorNote message={error} />
          <PrimaryButton busy={busy}>Continue</PrimaryButton>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      wide
      icon={ShieldCheck}
      title="Scan, save, confirm"
      intro="Scan the code with your authenticator app, save the backup codes somewhere safe, then enter the code the app shows."
      footer={signOutLink}
    >
      <ol className="mt-6 space-y-6">
        <li>
          <p className="text-sm font-semibold">1. Scan this QR code</p>
          <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
            <img
              src={qrSrc}
              width={160}
              height={160}
              className="h-40 w-40 shrink-0 rounded-lg bg-white p-1"
              alt="QR code for your authenticator app"
            />
            <div className="min-w-0 text-xs text-[var(--studio-ink-muted)]">
              <p>Can’t scan? Add an account by hand with this key:</p>
              <p data-testid="mfa-manual-key" className="mt-1 select-all break-all rounded bg-[var(--studio-surface-elevated)] px-2 py-1.5 font-mono text-[var(--studio-ink)]">
                {manualKey}
              </p>
            </div>
          </div>
        </li>
        <li>
          <p className="text-sm font-semibold">2. Save your backup codes</p>
          <p className="mt-1 text-xs text-[var(--studio-ink-muted)]">
            Each code signs you in once if you lose your phone. They are shown only now.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg bg-[var(--studio-surface-elevated)] p-3 font-mono text-sm">
            {state.backupCodes.map((c) => (
              <li key={c} className="select-all">
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-center justify-between gap-3">
            <button type="button" className={`${linkButtonClass} inline-flex items-center gap-1`} onClick={() => void copyCodes(state.backupCodes)}>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copied ? 'Copied' : 'Copy codes'}
            </button>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={savedCodes} onChange={(e) => setSavedCodes(e.target.checked)} />
              I have saved these codes
            </label>
          </div>
        </li>
        <li>
          <p className="text-sm font-semibold">3. Enter the code from the app</p>
          <form className="mt-3 space-y-4" onSubmit={handleConfirm} noValidate>
            <CodeField id="mfa-confirm" label="Code" value={code} onChange={setCode} />
            <ErrorNote message={error} />
            <PrimaryButton busy={busy} disabled={!savedCodes}>
              Turn on two-step sign-in
            </PrimaryButton>
          </form>
        </li>
      </ol>
    </AuthLayout>
  );
}
