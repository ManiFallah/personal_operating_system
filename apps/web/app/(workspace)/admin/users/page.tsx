'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../../../../lib/api';
import type { AdminUser } from '@personal-os/shared';
import { useWorkspace } from '../../../../components/workspace-provider';
import { PageHeading } from '../../../../components/layout/page-heading';
import { Dialog } from '../../../../components/ui/dialog';

type AccountForm = { email: string; name: string; password: string; role: 'owner' | 'editor' };
const blank: AccountForm = { email: '', name: '', password: '', role: 'editor' };
export default function UsersPage() {
  const { user, revision, t, errorText, switchSession, refresh } = useWorkspace();
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<AccountForm>(blank); const [temporary, setTemporary] = useState('');
  const [editing, setEditing] = useState<AdminUser | null>(null);
  useEffect(() => {
    if (user?.role !== 'owner' || user.impersonating) return;
    let cancelled = false;
    void api<AdminUser[]>('/admin/users').then(result => { if (!cancelled) setUsers(result); }).catch(problem => { if (!cancelled) setError(errorText(problem)); });
    return () => { cancelled = true; };
  }, [user?.id, user?.role, user?.impersonating, revision]);
  if (user?.role !== 'owner' || user.impersonating) return <p role="alert">{t('forbidden')}</p>;
  const run = async (work: () => Promise<void>): Promise<void> => {
    setBusy(true); setError('');
    try { await work(); } catch (problem) { setError(errorText(problem)); } finally { setBusy(false); }
  };
  const create = (event: FormEvent): void => {
    event.preventDefault();
    void run(async () => {
      const created = await api<AdminUser & { temporaryPassword: string }>('/admin/users', { method: 'POST', body: { ...form, password: form.password || undefined } });
      setTemporary(created.email + ' : ' + created.temporaryPassword); setForm(blank); await refresh();
    });
  };
  const patch = (target: AdminUser, body: unknown): void => { void run(async () => { await api('/admin/users/' + target.id, { method: 'PATCH', body }); setEditing(null); await refresh(); }); };
  const resetPassword = (target: AdminUser): void => {
    if (!window.confirm(t('resetConfirm'))) return;
    void run(async () => { const result = await api<{ temporaryPassword: string }>('/admin/users/' + target.id + '/reset-password', { method: 'POST', body: {} }); setTemporary(target.email + ' : ' + result.temporaryPassword); await refresh(); });
  };
  const remove = (target: AdminUser): void => {
    if (!window.confirm(t('deleteUserConfirm'))) return;
    void run(async () => { await api('/admin/users/' + target.id, { method: 'DELETE' }); await refresh(); });
  };
  const impersonate = (target: AdminUser): void => { void run(async () => { await switchSession('/admin/users/' + target.id + '/impersonate', {}); router.replace('/'); }); };
  return <div>
    <PageHeading title={t('users')} hint={t('usersHint')}/>
    {error ? <p className="form-error" role="alert">{error}</p> : null}
    {temporary ? <section className="temporary-password" role="status"><strong>{t('temporaryPassword')}</strong><p dir="ltr">{temporary}</p><p>{t('secretHint')}</p><button className="text-button" onClick={() => setTemporary('')}>{t('dismiss')}</button></section> : null}
    <section className="admin-users-layout">
      <form className="editor-form admin-create" onSubmit={create}><h2>{t('createUser')}</h2>
        <label>{t('name')}<input required maxLength={120} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })}/></label>
        <label>{t('email')}<input required maxLength={254} type="email" dir="ltr" autoComplete="off" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })}/></label>
        <label>{t('optionalPassword')}<input minLength={12} maxLength={256} type="password" autoComplete="new-password" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })}/><small>{t('generatedPassword')}</small></label>
        <label>{t('role')}<select value={form.role} onChange={event => setForm({ ...form, role: event.target.value as AccountForm['role'] })}><option value="editor">{t('editorRole')}</option><option value="owner">{t('ownerRole')}</option></select></label>
        <button className="button primary" disabled={busy}>{t('createUser')}</button>
      </form>
      <section className="admin-user-list" aria-busy={busy}><h2>{t('accounts')} <small>({users.length})</small></h2>
        {users.map(target => <article className="admin-user-row" key={target.id}><div><strong>{target.name}</strong><small dir="ltr">{target.email}</small><small>{t(target.role === 'owner' ? 'ownerRole' : 'editorRole')} · {t(target.status === 'active' ? 'active' : 'disabled')}{target.mustChangePassword ? ' · ' + t('mustChangePassword') : ''}</small></div>
          <div className="admin-user-actions">
            <button className="text-button" disabled={busy} onClick={() => setEditing(target)}>{t('edit')}</button>
            {target.id !== user.id ? <>
              <button className="text-button" disabled={busy} onClick={() => patch(target, { status: target.status === 'active' ? 'disabled' : 'active' })}>{t(target.status === 'active' ? 'disable' : 'enable')}</button>
              <button className="text-button" disabled={busy} onClick={() => resetPassword(target)}>{t('resetPassword')}</button>
              <button className="text-button" disabled={busy || target.status !== 'active'} onClick={() => impersonate(target)}>{t('enterWorkspace')}</button>
              <button className="text-button danger" disabled={busy} onClick={() => remove(target)}>{t('delete')}</button>
            </> : null}
          </div></article>)}
      </section>
    </section>
    {editing ? <Dialog title={t('editUser')} onClose={() => { if (!busy) setEditing(null); }}><form className="editor-form" onSubmit={event => { event.preventDefault(); patch(editing, { name: editing.name, email: editing.email, role: editing.role }); }}>
      <label>{t('name')}<input required maxLength={120} value={editing.name} onChange={event => setEditing({ ...editing, name: event.target.value })}/></label>
      <label>{t('email')}<input type="email" required dir="ltr" maxLength={254} value={editing.email} onChange={event => setEditing({ ...editing, email: event.target.value })}/></label>
      <label>{t('role')}<select value={editing.role} onChange={event => setEditing({ ...editing, role: event.target.value as AdminUser['role'] })}><option value="editor">{t('editorRole')}</option><option value="owner">{t('ownerRole')}</option></select></label>
      {error ? <p role="alert" className="form-error">{error}</p> : null}<button disabled={busy} className="button primary">{t('save')}</button>
    </form></Dialog> : null}
  </div>;
}
