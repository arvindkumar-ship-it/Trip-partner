'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { RequestError, send } from '@/lib/client-api';
import { Field } from '../Field';
import { Icon } from '../Icon';

export function ForgotForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Please enter the email you sign in with.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await send('POST', '/api/auth/forgot', { email });
      setSentTo(email.trim().toLowerCase());
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div className="login__form">
        <div className="notice notice--success" role="status">
          <Icon name="check" size={18} />
          <span>
            If <strong>{sentTo}</strong> has an account, a reset link has been created. It works once, for 30 minutes.
          </span>
        </div>
        <p className="login__steps">
          For now the link appears in the <strong>terminal where the website is running</strong>, on a line starting with <code>[password reset]</code>. Open that link in this browser to set a new password.
        </p>
        <button type="button" className="btn btn--block" onClick={() => setSentTo(null)}>
          Use a different email
        </button>
        <Link href="/admin/login" className="btn btn--quiet btn--block">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form className="login__form" onSubmit={submit} noValidate>
      <Field label="Email" error={error ?? undefined}>
        <input className="input" type="email" inputMode="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} autoFocus />
      </Field>
      <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={busy}>
        {busy ? (
          <>
            <span className="spinner" aria-hidden="true" /> Creating link…
          </>
        ) : (
          'Get a reset link'
        )}
      </button>
      <Link href="/admin/login" className="btn btn--quiet btn--block">
        Back to sign in
      </Link>
    </form>
  );
}
