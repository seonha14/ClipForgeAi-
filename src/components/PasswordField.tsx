/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
  placeholder?: string;
  className?: string;
}

/**
 * PasswordField (revision batch 2, #12b)
 *
 * A password input with a show/hide ("eye") toggle, so the user can see
 * what they typed. Used by every password field in the app (login,
 * register, forgot/reset password, change password, admin create-user)
 * so the behaviour is identical everywhere.
 *
 * The toggle is type="button" (never submits the form) and tabIndex={-1}
 * (stays out of the tab order). `pr-11` leaves room for the eye button;
 * in Tailwind the `pr-*` utility overrides the `px-*` right padding of
 * the page's input class.
 */
export default function PasswordField({
  id,
  value,
  onChange,
  autoComplete,
  required,
  minLength,
  placeholder,
  className,
}: PasswordFieldProps) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        minLength={minLength}
        placeholder={placeholder}
        className={`${className ?? ''} pr-11`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
        tabIndex={-1}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-neo-text/50 hover:text-neo-text rounded-md focus:outline-none focus:ring-2 focus:ring-brand-yellow"
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
