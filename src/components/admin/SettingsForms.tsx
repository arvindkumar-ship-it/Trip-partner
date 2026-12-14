'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { RequestError, send } from '@/lib/client-api';
import { SETTING_KEYS, SETTING_LIMITS, type SiteSettings } from '@/lib/settings-defaults';
import { Field, focusFirstError } from '../Field';
import { Icon } from '../Icon';
import { useFeedback } from './Feedback';
import { PasswordInput } from './PasswordInput';

type Member = { id: number; email: string; name: string; role: 'owner' | 'member' };
type Me = { id: number; email: string; role: 'owner' | 'member' };

export function SettingsForms({ settings, members, me }: { settings: SiteSettings; members: Member[]; me: Me }) {
  return (
    <div className="admin-page">
      <div className="admin-head">
        <div>
          <h1 className="admin-head__title">Settings</h1>
          <p className="admin-head__sub">Company details shown on the website, your password and who can sign in.</p>
        </div>
      </div>
      <CompanyForm settings={settings} />
      <TeamSection members={members} me={me} />
      <PasswordForm email={me.email} />
      <SignOutCard />
    </div>
  );
}

function CompanyForm({ settings }: { settings: SiteSettings }) {
  const router = useRouter();
  const { toast } = useFeedback();
  const ref = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(settings);
  const [saved, setSaved] = useState(settings);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { settings: result } = await send<{ settings: SiteSettings }>('PUT', '/api/admin/settings', values);
      setValues(result);
      setSaved(result);
      setErrors({});
      toast({ tone: 'success', message: 'Company details saved. The website shows them now.', link: { label: 'View website', href: '/' } });
      router.refresh();
    } catch (error) {
      if (error instanceof RequestError && Object.keys(error.fields).length) {
        setErrors(error.fields);
        focusFirstError(ref.current);
      } else toast({ tone: 'error', message: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={ref} className="settings-card" onSubmit={submit} noValidate>
      <div className="settings-card__head">
        <h2 className="settings-card__title">Company details</h2>
        <p className="settings-card__text">Used in the header, home page, contact page and footer.</p>
      </div>
      <div className="form-grid">
        {SETTING_KEYS.map((key) => {
          const limit = SETTING_LIMITS[key];
          const long = key === 'intro' || key === 'tagline';
          return (
            <Field
              key={key}
              label={limit.label}
              hint={limit.hint}
              optional={!limit.required}
              error={errors[key]}
              className={long || key === 'address' ? 'form-grid__full' : ''}
              count={long ? { value: values[key].trim().length, max: limit.max } : undefined}
            >
              {key === 'intro' ? (
                <textarea className="input" rows={5} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
              ) : (
                <input
                  className="input"
                  type={key === 'email' ? 'email' : key === 'phone' || key === 'whatsapp' ? 'tel' : 'text'}
                  value={values[key]}
                  onChange={(event) => setValues({ ...values, [key]: event.target.value })}
                />
              )}
            </Field>
          );
        })}
      </div>
      <div className="settings-card__actions">
        {dirty ? (
          <button type="button" className="btn btn--quiet" onClick={() => (setValues(saved), setErrors({}))}>
            Undo changes
          </button>
        ) : null}
        <button type="submit" className="btn btn--primary" disabled={busy || !dirty}>
          {busy ? (
            <>
              <span className="spinner" aria-hidden="true" /> Saving…
            </>
          ) : dirty ? (
            'Save company details'
          ) : (
            'Saved'
          )}
        </button>
      </div>
    </form>
  );
}

function TeamSection({ members, me }: { members: Member[]; me: Me }) {
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const ref = useRef<HTMLFormElement>(null);
  const [adding, setAdding] = useState(false);
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const isOwner = me.role === 'owner';
  const owner = members.find((member) => member.role === 'owner');

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await send('POST', '/api/admin/team', values);
      toast({ tone: 'success', message: `${values.name.trim()} can now sign in with ${values.email.trim()}. Share the password with them in person or by phone.`, duration: 10000 });
      setValues({ name: '', email: '', password: '' });
      setErrors({});
      setAdding(false);
      router.refresh();
    } catch (error) {
      if (error instanceof RequestError && Object.keys(error.fields).length) {
        setErrors(error.fields);
        focusFirstError(ref.current);
      } else toast({ tone: 'error', message: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(member: Member) {
    const ok = await confirm({
      title: `Remove ${member.name}?`,
      body: <p>{member.email} will no longer be able to sign in to the control panel. Tours and offers they added stay as they are.</p>,
      confirmLabel: 'Remove access',
      danger: true,
    });
    if (!ok) return;
    try {
      await send('DELETE', `/api/admin/team/${member.id}`);
      toast({ tone: 'success', message: `${member.name} can no longer sign in.` });
      router.refresh();
    } catch (error) {
      toast({ tone: 'error', message: (error as Error).message });
    }
  }

  return (
    <section className="settings-card" aria-labelledby="team-title">
      <div className="settings-card__head">
        <h2 className="settings-card__title" id="team-title">
          Team
        </h2>
        <p className="settings-card__text">Everyone here can add and change tours, offers and company details. Only the owner can add or remove people.</p>
      </div>
      <ul className="member-list">
        {members.map((member) => (
          <li key={member.id} className="member">
            <span className="member__avatar" aria-hidden="true">
              {member.name.trim().charAt(0).toUpperCase()}
            </span>
            <span className="member__text">
              <span className="member__name">
                {member.name}
                {member.role === 'owner' ? <span className="member__owner">Owner</span> : null}
                {member.id === me.id ? <span className="member__you">You</span> : null}
              </span>
              <span className="member__email">{member.email}</span>
            </span>
            {isOwner && member.role !== 'owner' ? (
              <button type="button" className="btn btn--sm btn--danger-quiet" onClick={() => remove(member)}>
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {!isOwner ? (
        <p className="team-note">
          <Icon name="lock" size={16} />
          <span>To add or remove someone, ask the owner{owner ? ` (${owner.name}, ${owner.email})` : ''}.</span>
        </p>
      ) : adding ? (
        <form ref={ref} className="member-form" onSubmit={add} noValidate>
          <div className="form-grid">
            <Field label="Name" error={errors.name}>
              <input className="input" value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} autoFocus />
            </Field>
            <Field label="Email" error={errors.email}>
              <input className="input" type="email" autoComplete="off" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
            </Field>
            <Field label="Password for them" error={errors.password} hint="At least 8 characters. They can change it after signing in." className="form-grid__full">
              <PasswordInput autoComplete="new-password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} />
            </Field>
          </div>
          <div className="settings-card__actions">
            <button type="button" className="btn btn--quiet" onClick={() => (setAdding(false), setErrors({}))}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? 'Adding…' : 'Give access'}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          <Icon name="plus" size={17} /> Add a team member
        </button>
      )}
    </section>
  );
}

/**
 * Changing a password works the way people know from other apps: first the
 * current password is checked, and only then are they asked for a new one.
 * A wrong current password offers "Forgot your password?".
 */
function PasswordForm({ email }: { email: string }) {
  const { toast } = useFeedback();
  const [step, setStep] = useState<'current' | 'new'>('current');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [wrongOnce, setWrongOnce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  function startOver() {
    setStep('current');
    setCurrent('');
    setNext('');
    setRepeat('');
    setErrors({});
  }

  async function checkCurrent(event: FormEvent) {
    event.preventDefault();
    if (!current) {
      setErrors({ current: 'Please enter your current password.' });
      return;
    }
    setBusy(true);
    try {
      await send('POST', '/api/admin/password/verify', { current });
      setErrors({});
      setWrongOnce(false);
      setStep('new');
    } catch (error) {
      if (error instanceof RequestError && error.fields.current) {
        setErrors({ current: error.fields.current });
        setWrongOnce(true);
      } else {
        setErrors({ current: (error as Error).message });
        if (error instanceof RequestError && error.status === 429) setWrongOnce(true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveNew(event: FormEvent) {
    event.preventDefault();
    const local: Record<string, string> = {};
    if (next.length < 8) local.next = 'Please use at least 8 characters.';
    else if (next === current) local.next = 'Please choose a password different from your current one.';
    else if (repeat !== next) local.repeat = 'The two passwords do not match.';
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      await send('POST', '/api/admin/password', { current, next });
      toast({ tone: 'success', message: 'Password changed. Any other phone or computer signed in to your account has been signed out.', duration: 8000 });
      startOver();
    } catch (error) {
      if (error instanceof RequestError && error.fields.current) {
        startOver();
        setErrors({ current: 'Your current password changed in the meantime. Please enter it again.' });
      } else if (error instanceof RequestError && Object.keys(error.fields).length) setErrors(error.fields);
      else toast({ tone: 'error', message: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    setBusy(true);
    try {
      await send('POST', '/api/auth/forgot', { email });
      setResetSent(true);
    } catch (error) {
      toast({ tone: 'error', message: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="settings-card" aria-labelledby="password-title">
      <div className="settings-card__head">
        <h2 className="settings-card__title" id="password-title">
          Your password
        </h2>
        <p className="settings-card__text">
          {step === 'current' ? 'Step 1 of 2: confirm your current password.' : 'Step 2 of 2: choose a new password.'}
        </p>
      </div>

      {step === 'current' ? (
        <form className="password-step" onSubmit={checkCurrent} noValidate>
          <Field label="Current password" error={errors.current}>
            <PasswordInput autoComplete="current-password" value={current} onChange={(event) => (setCurrent(event.target.value), errors.current && setErrors({}))} />
          </Field>
          {wrongOnce ? (
            <div className="password-step__forgot">
              {resetSent ? (
                <p>
                  A reset link for <strong>{email}</strong> has been created. For now it appears in the terminal where the website is running, on a line starting with <code>[password reset]</code>. It works once, for 30 minutes.
                </p>
              ) : (
                <>
                  <p>Forgot your password? We can create a link to set a new one without the current password.</p>
                  <button type="button" className="btn btn--sm" onClick={forgot} disabled={busy}>
                    Forgot your password?
                  </button>
                </>
              )}
            </div>
          ) : null}
          <div className="settings-card__actions">
            <button type="submit" className="btn btn--primary" disabled={busy || !current}>
              {busy ? 'Checking…' : 'Continue'}
            </button>
          </div>
        </form>
      ) : (
        <form className="password-step" onSubmit={saveNew} noValidate>
          <p className="password-step__confirmed">
            <Icon name="check" size={17} /> Current password confirmed
          </p>
          <Field label="New password" hint="At least 8 characters." error={errors.next}>
            <PasswordInput autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} autoFocus />
          </Field>
          <Field label="Type the new password again" error={errors.repeat}>
            <PasswordInput autoComplete="new-password" value={repeat} onChange={(event) => setRepeat(event.target.value)} />
          </Field>
          <div className="settings-card__actions">
            <button type="button" className="btn btn--quiet" onClick={startOver}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? 'Changing…' : 'Change password'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function SignOutCard() {
  const router = useRouter();
  return (
    <div className="settings-card settings-card--row">
      <div>
        <h2 className="settings-card__title">Sign out</h2>
        <p className="settings-card__text">Do this on shared or borrowed phones.</p>
      </div>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          await send('POST', '/api/auth/logout').catch(() => undefined);
          router.replace('/admin/login');
          router.refresh();
        }}
      >
        <Icon name="logout" size={17} /> Sign out
      </button>
    </div>
  );
}
