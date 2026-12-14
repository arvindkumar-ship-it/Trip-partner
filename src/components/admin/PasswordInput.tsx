'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { Icon } from '../Icon';

/** A password box with a Show button, so people on phones can check what they typed. */
export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-input">
      <input {...props} className="input" type={show ? 'text' : 'password'} />
      <button type="button" className="password-input__toggle" onClick={() => setShow((value) => !value)} aria-pressed={show}>
        <Icon name={show ? 'eyeOff' : 'eye'} size={18} />
        <span>{show ? 'Hide' : 'Show'}</span>
      </button>
    </div>
  );
}
