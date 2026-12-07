import React, { useEffect, useState } from 'react';
import { Atom, Eye, EyeOff, LockKeyhole, Moon, Sun } from 'lucide-react';

interface AccessGateProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onUnlock: (token: string) => void;
}

type GateTransport = 'checking' | 'server' | 'static';

const VERIFIER_PREFIX = 'ElementAtlas::v2::';
const VERIFIER_DIGEST =
  '0c5ee42a4b362bbea83c5cb79833e91ff273aa5d8d7fc82b80d73cd028de1802';

function sha256Pure(ascii: string): string {
  const rightRotate = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));

  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';

  const words: number[] = [];
  const bytes = new TextEncoder().encode(ascii);
  const asciiBitLength = bytes.length * 8;

  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;

  const isComposite: Record<number, boolean> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = true;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  const padded = Array.from(bytes);
  padded.push(0x80);
  while ((padded.length % 64) - 56) padded.push(0);
  for (let i = 0; i < padded.length; i++) {
    const j = padded[i];
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength | 0;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

async function computeSaltedDigest(input: string): Promise<string> {
  const text = `${VERIFIER_PREFIX}${input}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const buf = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256Pure(text);
}

export const AccessGate: React.FC<AccessGateProps> = ({
  isDark,
  onToggleTheme,
  onUnlock,
}) => {
  const [transport, setTransport] = useState<GateTransport>('checking');
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/status')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') ?? '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('Static deployment mode');
        }
        await res.json();
        if (!cancelled) setTransport('server');
      })
      .catch(() => {
        // Static CDN hosting (no Express backend) uses client-side SHA-256 verification cleanly
        if (!cancelled) setTransport('static');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const verifyStatic = async (code: string): Promise<boolean> => {
    const digest = await computeSaltedDigest(code);
    return digest === VERIFIER_DIGEST;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);
    const trimmed = passcode.trim();
    if (!trimmed) {
      setErrorMsg('Please enter the access password.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (transport === 'server') {
        try {
          const res = await fetch('/api/auth/unlock', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ passcode: trimmed }),
          });
          const contentType = res.headers.get('content-type') ?? '';
          if (contentType.includes('application/json')) {
            const data = (await res.json()) as { token?: string; error?: string };
            if (res.ok && data.token) {
              onUnlock(data.token);
              return;
            }
            if (res.status === 401 || res.status === 429 || res.status === 400) {
              setErrorMsg(data.error ?? 'Incorrect access password.');
              return;
            }
          }
        } catch {
          // Fall through to static SHA-256 verification if backend route is unreachable
        }
      }

      const valid = await verifyStatic(trimmed);
      if (valid) {
        onUnlock('verified-session');
      } else {
        setErrorMsg('Incorrect access password.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#F5F7FB] dark:bg-[#080C15] text-slate-900 dark:text-slate-100 transition-colors">
      <div className="h-[2px] w-full shrink-0 prism-hairline" aria-hidden="true" />

      {/* Slim Header */}
      <header className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1624] px-4 sm:px-6 h-12 flex items-center justify-between">
        <div className="flex items-center gap-2 font-extrabold tracking-tight text-base sm:text-lg text-slate-900 dark:text-slate-50">
          <Atom className="w-5 h-5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
          <span>
            Element<span className="text-indigo-600 dark:text-cyan-400">Atlas</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#162033] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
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
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 shadow-lg p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-cyan-950/60 border border-indigo-200 dark:border-cyan-800/70 flex items-center justify-center shrink-0">
              <LockKeyhole className="w-5 h-5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Workspace Access Required
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                Enter the access password to open the Periodic Table, Trends Lab, and Atomic Spectroscopy modules.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="lab-access-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Access Password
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
                  autoComplete="current-password"
                  spellCheck={false}
                  placeholder="Enter password"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#080C15] px-3.5 py-2.5 pr-10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 dark:focus:border-cyan-400 focus:ring-2 focus:ring-indigo-500/20"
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
              disabled={isSubmitting || transport === 'checking'}
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-cyan-500 dark:hover:bg-cyan-400 disabled:opacity-50 text-white dark:text-slate-950 font-semibold text-sm py-2.5 px-4 transition-colors cursor-pointer"
            >
              {isSubmitting ? 'Verifying...' : 'Unlock Workspace'}
            </button>
          </form>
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
