import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, Loader2, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from '../../lib/firebase';

const BOOTSTRAPPED_ADMIN_EMAIL = 'testphysics001@gmail.com';

interface AdminAuthGateProps {
  children: (user: User, handleSignOut: () => Promise<void>) => React.ReactNode;
}

export function AdminAuthGate({ children }: AdminAuthGateProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsAuthorized(false);
        setAuthReady(true);
        return;
      }

      setCheckingRole(true);
      try {
        const email = currentUser.email?.toLowerCase() || '';
        if (!currentUser.emailVerified || !email) {
          setIsAuthorized(false);
        } else if (email === BOOTSTRAPPED_ADMIN_EMAIL) {
          setIsAuthorized(true);
        } else {
          const staffDoc = await getDoc(doc(db, 'adminEmails', email));
          setIsAuthorized(staffDoc.exists());
        }
      } catch {
        setIsAuthorized(false);
      } finally {
        setCheckingRole(false);
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked by popup settings.',
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (!authReady || checkingRole) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-200">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 size={18} className="animate-spin text-amber-400" />
          <span>Verifying staff session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
        <div className="w-full max-w-md border border-slate-800 bg-slate-900 p-8">
          <div className="flex items-center gap-2.5 text-xs font-medium uppercase tracking-widest text-amber-400">
            <ShieldCheck size={16} />
            <span>Staff Operations Console</span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
            Farzi Café · Admin Sign In
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Sign in with an authorized Google staff account to manage reservations, floor tables, and restaurant availability.
          </p>

          {authError && (
            <div className="mt-4 border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignIn}
            className="mt-6 flex w-full items-center justify-center gap-2 bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-200 disabled:opacity-60"
          >
            {signingIn && <Loader2 size={15} className="animate-spin" />}
            {signingIn ? 'Signing in...' : 'Continue with Google'}
          </button>

          <p className="mt-5 text-xs leading-relaxed text-slate-500">
            Authentication & password recovery are managed securely via Google Identity. Only verified staff emails listed in the admin directory can access operational data.
          </p>

          <div className="mt-6 border-t border-slate-800 pt-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
            >
              <ArrowLeft size={13} /> Return to Farzi Café website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-100">
        <div className="w-full max-w-md border border-rose-500/30 bg-slate-900 p-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
            <ShieldAlert size={16} />
            <span>Access Restricted</span>
          </div>
          <h1 className="mt-3 text-xl font-semibold text-white">
            Unauthorized Account
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Signed in as <strong className="text-slate-200">{user.email}</strong>. This account is not registered in the Farzi Café staff directory.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 bg-slate-800 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-700"
            >
              <LogOut size={14} /> Sign Out & Switch Account
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 border border-slate-700 px-4 py-2.5 text-xs text-slate-300 hover:text-white"
            >
              Return Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children(user, handleSignOut)}</>;
}
