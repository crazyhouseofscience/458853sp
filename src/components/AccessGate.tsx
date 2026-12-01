import React, { useEffect, useState } from 'react';
import { Atom, Eye, EyeOff, LockKeyhole, Moon, ShieldCheck, Sun } from 'lucide-react';

interface AccessGateProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onUnlock: (token: string) => void;
}

type GateStatus = 'loading' | 'configured' | 'unset' | 'error';

export const AccessGate: React.FC<AccessGateProps> = ({
  isDark,
  onToggleTheme,
  onUnlock,
}) => {
  const [status, setStatus] = useState<GateStatus>('loading');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const checkStatus = () => {
      fetch('/api/auth/status')
        .then(async (res) => {
          if (!res.ok) throw new Error('Unable to check lock status');
          return (await res.json()) as { configured: boolean; source: string };
        })
        .then((data) => {
          if (cancelled) return;
          setStatus(data.configured ? 'configured' : 'unset');
        })
        .catch(() => {
          if (!cancelled) {
            setStatus('error');
            setErrorMsg('Unable to connect to the server to verify access.');
          }
        });
    };

    checkStatus();
    const onFocus = () => checkStatus();
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const attemptUnlock = async (codeToTry: string) => {
    const res = await fetch('/api/auth/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: codeToTry }),
    });
    const data = (await res.json()) as { token?: string; error?: string };
    if (!res.ok || !data.token) {
      setErrorMsg(data.error ?? 'Incorrect access code.');
      return;
    }
    onUnlock(data.token);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);
    const trimmed = passcode.trim();

    if (status === 'unset') {
      if (trimmed.length < 4) {
        setErrorMsg('Please enter an access code of at least 4 characters.');
        return;
      }
      setIsSubmitting(true);
      try {
        if (confirmPasscode && trimmed !== confirmPasscode.trim()) {
          setErrorMsg('Access codes do not match.');
          return;
        }
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: trimmed }),
        });
        const data = (await res.json()) as { token?: string; error?: string };
        if (!res.ok || !data.token) {
          if (res.status === 409) {
            setStatus('configured');
            setConfirmPasscode('');
            await attemptUnlock(trimmed);
          } else {
            setErrorMsg(data.error ?? 'Could not save access code.');
          }
          return;
        }
        onUnlock(data.token);
      } catch {
        setErrorMsg('Network error while configuring access code.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!trimmed) {
      setErrorMsg('Please enter the access code.');
      return;
    }

    setIsSubmitting(true);
    try {
      await attemptUnlock(trimmed);
    } catch {
      setErrorMsg('Network error while verifying access code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#F4F7FB] dark:bg-[#0D1526] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Slim Header */}
      <header className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#152036] px-4 sm:px-6 h-12 flex items-center justify-between">
        <div className="flex items-center gap-2 font-extrabold tracking-tight text-base sm:text-lg text-slate-900 dark:text-slate-50">
          <Atom className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <span>ElementAtlas</span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1C2A45] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors"
        >
          {isDark ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              <span>Dark</span>
            </>
          )}
        </button>
      </header>

      {/* Centered Access Card */}
      <main className="flex-1 min-h-0 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#152036] border border-slate-200 dark:border-slate-700/80 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800/80 flex items-center justify-center shrink-0">
              {status === 'unset' ? (
                <ShieldCheck className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              ) : (
                <LockKeyhole className="w-5 h-5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              )}
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                {status === 'unset' ? 'First-Run Access Setup' : 'Workspace Access Required'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {status === 'unset'
                  ? 'Set the classroom access password to lock ElementAtlas (or configure APP_PASSCODE in server Secrets).'
                  : 'Enter the access password to open the Periodic Table, Trends Lab, and Atomic Spectroscopy modules.'}
              </p>
            </div>
          </div>

          {status === 'loading' ? (
            <div className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Checking access configuration...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="lab-access-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {status === 'unset' ? 'Create Access Password' : 'Access Password'}
                </label>
                <div className="relative">
                  <input
                    id="lab-access-password"
                    type={showPasscode ? 'text' : 'password'}
                    value={passcode}
                    onChange={(e) => {
                      setPasscode(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    autoFocus
                    autoComplete={status === 'unset' ? 'new-password' : 'current-password'}
                    placeholder={status === 'unset' ? 'Enter password to set' : 'Enter password'}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1526] px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((prev) => !prev)}
                    aria-label={showPasscode ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showPasscode ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {status === 'unset' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="lab-access-confirm"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Confirm Access Password
                  </label>
                  <input
                    id="lab-access-confirm"
                    type={showPasscode ? 'text' : 'password'}
                    value={confirmPasscode}
                    onChange={(e) => {
                      setConfirmPasscode(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0D1526] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || status === 'error'}
                className="w-full rounded-lg bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-50 text-white dark:text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors cursor-pointer"
              >
                {isSubmitting
                  ? 'Verifying...'
                  : status === 'unset'
                    ? 'Set Password & Open Lab'
                    : 'Unlock Workspace'}
              </button>
            </form>
          )}
        </div>
      </main>

      {/* Document Footer */}
      <footer className="shrink-0 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#10192D] px-4 sm:px-6 h-8 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Designed by Keith Chapman 2026 v2.0 using Google AI Studio</span>
        <span className="font-mono text-[11px] hidden sm:inline">ElementAtlas v2.0</span>
      </footer>
    </div>
  );
};
