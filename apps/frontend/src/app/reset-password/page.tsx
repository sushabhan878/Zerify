'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import AuthAlert from '@/components/auth/subcomponents/AuthAlert';
import { apiRequest } from '@/services/api';

const inputClass = 'w-full rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2.5 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 light:border-slate-300 light:bg-white light:text-slate-900';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<'requested' | 'completed' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get('token');
    if (value) {
      setToken(value);
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
    setReady(true);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError('');
    if (token && password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }

    setPending(true);
    try {
      const action = token ? 'complete' : 'request';
      await apiRequest(`/auth/password-reset/${action}`, {
        method: 'POST',
        body: JSON.stringify(token ? { token, password } : { email }),
      });
      setResult(token ? 'completed' : 'requested');
      setPassword('');
      setConfirmation('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password recovery failed. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 p-5 text-white light:bg-slate-100 light:text-slate-900">
      <section className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-slate-900 p-7 shadow-2xl light:border-slate-200 light:bg-white">
        <Link href="/login" className="text-sm text-purple-300 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-purple-400 light:text-purple-700">
          Back to sign in
        </Link>
        <h1 className="text-2xl font-bold">{token ? 'Choose a new password' : 'Reset your password'}</h1>
        <AuthAlert message={error} />
        {result ? (
          <p role="status" className="text-sm text-slate-300 light:text-slate-700">
            {result === 'completed'
              ? 'Your password has been changed. You can now sign in with it.'
              : 'If this email has a Zerify password, a reset link will arrive shortly.'}
          </p>
        ) : ready && (
          <form onSubmit={submit} className="space-y-4">
            {token ? (
              <>
                <label className="block space-y-1 text-sm">
                  <span>New password</span>
                  <input className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
                </label>
                <label className="block space-y-1 text-sm">
                  <span>Confirm new password</span>
                  <input className={inputClass} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} type="password" autoComplete="new-password" required />
                </label>
              </>
            ) : (
              <label className="block space-y-1 text-sm">
                <span>Account email</span>
                <input className={inputClass} value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" maxLength={254} required />
              </label>
            )}
            <button type="submit" disabled={pending} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-purple-700 px-4 py-2.5 font-semibold text-white hover:bg-purple-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 disabled:opacity-50">
              {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {token ? 'Change password' : 'Send reset link'}
            </button>
            {token && (
              <button type="button" disabled={pending} onClick={() => { setToken(''); setError(''); }} className="text-sm text-purple-300 hover:underline focus-visible:ring-2 focus-visible:ring-purple-400 light:text-purple-700">
                Request another reset link
              </button>
            )}
          </form>
        )}
      </section>
    </main>
  );
}
