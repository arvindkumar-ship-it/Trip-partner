'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { send } from '@/lib/client-api';
import { useSlow } from '@/lib/use-slow';
import { Field } from '../Field';
import { Icon } from '../Icon';
import { PasswordInput } from './PasswordInput';

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slow = useSlow(busy);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await send('POST', '/api/auth/login', { email, password });
      router.replace('/admin/tours');
      router.refresh();
    } catch (caught) {
      setError((caught as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className="login__form" onSubmit={submit} noValidate>
      <Field label="Email">
        <input className="input" type="email" inputMode="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} autoFocus />
      </Field>
      <Field label="Password">
        <PasswordInput autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </Field>
      {error ? (
        <div className="notice notice--error" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
        </div>
      ) : null}
      <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={busy}>
        {busy ? (
          <>
            <span className="spinner" aria-hidden="true" /> {slow ? 'Still signing in…' : 'Signing in…'}
          </>
        ) : (
          'Sign in'
        )}
      </button>
    </form>
  );
}
