import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import {
  createOwnerAccount,
  fetchCurrentUser,
  fetchSetupStatus,
  MFA_REQUIRED_EVENT,
  SESSION_EXPIRED_EVENT,
  signInWithPassword,
  signOut,
  type CurrentUser,
} from '../../lib/authClient';
import { InviteScreen, invitationTokenFromPath } from './InviteScreen';
import { MfaCodeScreen, MfaSetupScreen } from './MfaScreens';
import { SignInScreen } from './SignInScreen';

interface SessionValue {
  user: CurrentUser;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

/** The signed-in user. Only valid inside <AuthGate>. */
export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <AuthGate>');
  return value;
}

type GateState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'owner-setup' }
  | { status: 'sign-in' }
  | { status: 'invite'; token: string }
  | { status: 'mfa-code' }
  | { status: 'mfa-setup'; codeRequired: boolean }
  | { status: 'signed-in'; user: CurrentUser };

function leaveInvitePath() {
  if (invitationTokenFromPath(window.location.pathname)) {
    window.history.replaceState(null, '', '/');
  }
}

/** Shows owner setup, sign-in, invitations and two-step screens until there is a full session, then renders the app. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GateState>({ status: 'loading' });

  const refresh = useCallback(async () => {
    try {
      const user = await fetchCurrentUser();
      if (user) {
        leaveInvitePath();
        setState(
          user.mfaSetupPending
            ? { status: 'mfa-setup', codeRequired: user.mfaReenrolmentCodeRequired }
            : { status: 'signed-in', user }
        );
        return;
      }
      const token = invitationTokenFromPath(window.location.pathname);
      if (token) {
        setState({ status: 'invite', token });
        return;
      }
      const { needsOwner } = await fetchSetupStatus();
      setState({ status: needsOwner ? 'owner-setup' : 'sign-in' });
    } catch (err) {
      setState({ status: 'error', message: err instanceof Error ? err.message : 'Could not reach the server.' });
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onExpired = () => setState({ status: 'sign-in' });
    // Ask the server again: it knows whether a re-enrolment code is needed.
    const onMfaRequired = () => void refresh();
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    window.addEventListener(MFA_REQUIRED_EVENT, onMfaRequired);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
      window.removeEventListener(MFA_REQUIRED_EVENT, onMfaRequired);
    };
  }, [refresh]);

  const handleSignIn = async (email: string, password: string) => {
    const { needsCode } = await signInWithPassword(email, password);
    if (needsCode) {
      setState({ status: 'mfa-code' });
      return;
    }
    await refresh();
  };

  const handleCreateOwner = async (name: string, email: string, password: string) => {
    await createOwnerAccount({ name, email, password });
    await handleSignIn(email, password);
  };

  const handleSignOut = async () => {
    await signOut();
    setState({ status: 'sign-in' });
  };

  const backToSignIn = () => {
    leaveInvitePath();
    void refresh();
  };

  switch (state.status) {
    case 'loading':
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--studio-canvas)] text-[var(--studio-ink-muted)]">
          <Loader2 className="h-5 w-5 animate-spin" aria-label="Checking your session" />
        </div>
      );
    case 'error':
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--studio-canvas)] p-6">
          <div role="alert" className="max-w-sm text-center text-sm text-[var(--studio-ink)]">
            <p className="font-semibold">Can’t reach the AIPOS server.</p>
            <p className="mt-1 text-[var(--studio-ink-muted)]">{state.message}</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="mt-4 rounded-md border border-[var(--studio-border)] px-3 py-1.5 text-sm hover:bg-[var(--studio-surface-elevated)]"
            >
              Try again
            </button>
          </div>
        </div>
      );
    case 'owner-setup':
    case 'sign-in':
      return <SignInScreen mode={state.status} onSignIn={handleSignIn} onCreateOwner={handleCreateOwner} />;
    case 'invite':
      return <InviteScreen token={state.token} onAccepted={handleSignIn} onLeave={backToSignIn} />;
    case 'mfa-code':
      return <MfaCodeScreen onVerified={refresh} onCancel={() => setState({ status: 'sign-in' })} />;
    case 'mfa-setup':
      return <MfaSetupScreen codeRequired={state.codeRequired} onDone={refresh} onSignOut={handleSignOut} />;
    case 'signed-in':
      return (
        <SessionContext.Provider value={{ user: state.user, signOut: handleSignOut }}>{children}</SessionContext.Provider>
      );
  }
}
