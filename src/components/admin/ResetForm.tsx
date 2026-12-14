'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { RequestError, send } from '@/lib/client-api';
import { Field } from '../Field';
import { Icon } from '../Icon';
import { PasswordInput } from './PasswordInput';

export function ResetForm({ token, email }: { token: string; email: string }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (password.length < 8) local.password = 'Please use at least 8 characters.';
    else if (confirm !== password) local.confirm = 'The two passwords do not match.';
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    setFormError(null);
    try {
      await send('POST', '/api/auth/reset', { token, password });
      setDone(true);
    } catch (caught) {
      if (caught instanceof RequestError && Object.keys(caught.fields).length) setErrors(caught.fields);
      else setFormError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="login__form">
        <div className="notice notice--success" role="status">
          <Icon name="check" size={18} />
          <span>Your password is changed. For safety, every device signed in to this account has been signed out.</span>
        </div>
        <Link href="/admin/login" className="btn btn--primary btn--lg btn--block">
          Sign in with the new password
        </Link>
      </div>
    );
  }

  return (
    <form className="login__form" onSubmit={submit} noValidate>
      <p className="login__steps">
        Setting a new password for <strong>{email}</strong>.
      </p>
      <Field label="New password" hint="At least 8 characters." error={errors.password}>
        <PasswordInput autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} autoFocus />
      </Field>
      <Field label="Type it again" error={errors.confirm}>
        <PasswordInput autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
      </Field>
      {formError ? (
        <div className="notice notice--error" role="alert">
          <Icon name="alert" size={18} />
          <span>{formError}</span>
        </div>
      ) : null}
      <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={busy}>
        {busy ? 'Saving…' : 'Set new password'}
      </button>
    </form>
  );
}
