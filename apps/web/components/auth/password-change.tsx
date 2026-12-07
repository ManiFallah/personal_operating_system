'use client';
import { useState, type FormEvent } from 'react';
import { useWorkspace } from '../workspace-provider';

export function PasswordChangeForm({ required = false }: { required?: boolean }) {
  const { user, switchSession, logout, t, errorText } = useWorkspace();
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [current, setCurrent] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault(); setError('');
    if (password.length < 12 || password !== confirm) { setError(t('passwordMismatch')); return; }
    setBusy(true);
    try { await switchSession('/auth/change-password', { newPassword: password, ...(!required ? { currentPassword: current } : {}) }); }
    catch (problem) { setError(errorText(problem)); } finally { setBusy(false); }
  };
  return <form className="editor-form password-change-form" onSubmit={submit}>
    <h2>{t(required ? 'mustChangePassword' : 'changePassword')}</h2>
    {required ? <p dir="ltr">{user?.email}</p> : <label>{t('currentPassword')}<input required type="password" autoComplete="current-password" value={current} onChange={event => setCurrent(event.target.value)}/></label>}
    <label>{t('newPassword')}<input required minLength={12} maxLength={256} type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)}/></label>
    <label>{t('confirmPassword')}<input required minLength={12} maxLength={256} type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)}/></label>
    {error ? <p role="alert" className="form-error">{error}</p> : null}
    <button className="button primary" disabled={busy}>{t('save')}</button>
    {required ? <button type="button" className="text-button" disabled={busy} onClick={() => { void logout().catch(problem => setError(errorText(problem))); }}>{t('signOut')}</button> : null}
  </form>;
}
export function PasswordChangeRequired() { return <main className="workspace-loading"><PasswordChangeForm required/></main>; }
