/** Choosing a password: typed once, with an eye to check it, and what is missing said under it. */
'use client';
import { useState } from 'react';
import { PasswordInput } from '@/components/ui';
import { newPasswordProblem, PASSWORD_HELP } from '@/lib/checks';

export function useNewPassword() {
  const [value, set] = useState('');
  const [error, setError] = useState<string>();
  return {
    value, error,
    onValue: (v: string) => { set(v); setError(undefined); },
    /** True when it can be used; otherwise the field says why not. */
    check: () => { const e = newPasswordProblem(value); setError(e); return !e; },
  };
}

export function NewPassword({ label = 'New password', value, error, onValue, autoFocus }: { label?: string; autoFocus?: boolean } & Omit<ReturnType<typeof useNewPassword>, 'check'> & { check?: unknown }) {
  return <PasswordInput big label={label} name="new-password" autoComplete="new-password" autoFocus={autoFocus} help={PASSWORD_HELP} value={value} error={error} onChange={(e) => onValue(e.target.value)} />;
}
