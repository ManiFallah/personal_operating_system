'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { defaultPreferences, type User, type Workspace, type UserPreferences } from '@personal-os/shared';
import { api, ApiError, setCsrfToken } from '../lib/api';
import { translate, type MessageKey } from '../lib/i18n';

type Phase = 'loading' | 'ready' | 'anonymous' | 'error';
interface WorkspaceContext {
  phase: Phase; user: User | null; data: Workspace; preferences: UserPreferences; toast: string; revision: number;
  realtime: 'connected' | 'reconnecting' | 'offline';
  t: (key: MessageKey) => string; errorText: (error: unknown) => string; refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>; logout: () => Promise<void>;
  switchSession: (path: string, body?: unknown) => Promise<void>;
  mutate: <T>(path: string, body: unknown, method?: string) => Promise<T>;
  savePreferences: (preferences: UserPreferences) => Promise<void>; setGuestLocale: () => void;
}
const Context = createContext<WorkspaceContext | null>(null);
const empty: Workspace = { tasks: [], goals: [], areas: [], preferences: defaultPreferences };
type SessionResult = { user: User; csrfToken: string };

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<Workspace>(empty);
  const [guestPreferences, setGuestPreferences] = useState(defaultPreferences);
  const [toast, setToast] = useState('');
  const [revision, setRevision] = useState(0);
  const [realtime, setRealtime] = useState<WorkspaceContext['realtime']>('offline');
  const generation = useRef(0);
  const sessionChannel = useRef<BroadcastChannel | null>(null);
  const context = useRef('');
  const refresh = useCallback(async (loading = false): Promise<void> => {
    const version = ++generation.current;
    if (loading) setPhase('loading');
    try {
      const account = await api<User>('/auth/me');
      const next = account.mustChangePassword && !account.impersonating ? empty : await api<Workspace>('/workspace');
      if (version !== generation.current) return;
      const key = account.id + ':' + account.impersonating + ':' + account.mustChangePassword;
      if (context.current !== key) { setCsrfToken(null); setToast(''); context.current = key; }
      setUser(account); setData(next); setRevision(value => value + 1); setPhase('ready');
    } catch (error) {
      if (version !== generation.current) return;
      if (error instanceof ApiError && error.status === 401) {
        context.current = ''; setUser(null); setData(empty); setCsrfToken(null); setPhase('anonymous');
      } else if (error instanceof ApiError && error.code === 'MUST_CHANGE_PASSWORD') {
        // A password reset can race the two reads; the next sync will render the password gate.
        void refresh();
      } else { setRealtime('offline'); if (loading) setPhase('error'); }
    }
  }, []);
  const preferences = phase === 'ready' ? data.preferences : guestPreferences;
  const t = (key: MessageKey): string => translate(preferences.locale, key);
  const errorText = (error: unknown): string => {
    if (error instanceof ApiError) return t(({ INVALID_CREDENTIALS: 'credentials', RATE_LIMITED: 'rateLimit', VALIDATION_ERROR: 'invalid', GOAL_CYCLE: 'goalCycle', INVALID_NEXT_ACTION: 'invalidNextAction', CONFLICT: 'conflict', INVALID_CSRF: 'retry', FORBIDDEN: 'forbidden', MUST_CHANGE_PASSWORD: 'mustChangePassword', LAST_OWNER: 'lastOwner', INVALID_ACCOUNT: 'invalidAccount', CURRENT_PASSWORD_REQUIRED: 'currentPasswordRequired' } as Record<string, MessageKey>)[error.code] || (error.status >= 500 ? 'connectionError' : 'error'));
    return t(error instanceof TypeError ? 'connectionError' : 'invalid');
  };
  useEffect(() => { void refresh(true); return () => { generation.current++; }; }, [refresh]);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('personal-os.session'); sessionChannel.current = channel;
    channel.onmessage = () => { setCsrfToken(null); setData(empty); void refresh(true); };
    return () => { channel.close(); sessionChannel.current = null; };
  }, [refresh]);
  useEffect(() => { document.documentElement.lang = preferences.locale === 'fa-IR' ? 'fa' : 'en'; document.documentElement.dir = preferences.direction; document.documentElement.dataset.reducedMotion = String(preferences.reducedMotion); }, [preferences]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 4000); return () => clearTimeout(timer); }, [toast]);
  const canStream = phase === 'ready' && user && (!user.mustChangePassword || user.impersonating);
  useEffect(() => {
    if (!canStream) return;
    const source = new EventSource('/api/v1/events');
    const seen = new Set<string>();
    let connected = false;
    setRealtime('reconnecting');
    source.onopen = () => { connected = true; setRealtime('connected'); void refresh(); };
    source.addEventListener('update', (event: MessageEvent<string>) => {
      if (event.lastEventId && seen.has(event.lastEventId)) return;
      if (seen.size >= 256) seen.clear();
      if (event.lastEventId) seen.add(event.lastEventId);
      void refresh();
    });
    // EventSource reconnects automatically. Polling reconciles missed events and expired sessions.
    source.onerror = () => { connected = false; setRealtime('reconnecting'); void refresh(); };
    const poll = setInterval(() => { if (!connected) void refresh(); }, 10000);
    const wake = () => { if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('online', wake); window.addEventListener('focus', wake);
    document.addEventListener('visibilitychange', wake);
    return () => { source.close(); clearInterval(poll); window.removeEventListener('online', wake); window.removeEventListener('focus', wake); document.removeEventListener('visibilitychange', wake); setRealtime('offline'); };
  }, [Boolean(canStream), user?.id, user?.impersonating, refresh]);
  async function mutate<T>(path: string, body: unknown, method = 'POST'): Promise<T> {
    try {
      const result = await api<T>(path, { method, body });
      await refresh(); setToast(translate(preferences.locale, 'saved')); return result;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.code === 'MUST_CHANGE_PASSWORD' || error.code === 'FORBIDDEN')) await refresh();
      throw error;
    }
  }
  const switchSession = async (path: string, body?: unknown): Promise<void> => {
    let result: SessionResult;
    try { result = await api<SessionResult>(path, { method: 'POST', body }); }
    catch (error) { if (error instanceof ApiError && error.status === 401) await refresh(); throw error; }
    sessionChannel.current?.postMessage('changed');
    generation.current++; context.current = ''; setCsrfToken(result.csrfToken); setData(empty); setUser(result.user);
    await refresh(true);
  };
  const login = async (email: string, password: string): Promise<void> => { await switchSession('/auth/login', { email, password }); };
  const logout = async (): Promise<void> => {
    await api('/auth/logout', { method: 'POST' }); sessionChannel.current?.postMessage('changed'); generation.current++; context.current = '';
    setCsrfToken(null); setUser(null); setData(empty); setPhase('anonymous');
  };
  const savePreferences = async (next: UserPreferences): Promise<void> => { await mutate('/preferences', next, 'PATCH'); };
  return <Context.Provider value={{ phase, user, data, preferences, toast, realtime, revision, t, errorText, refresh: () => refresh(phase !== 'ready'), login, logout, switchSession, mutate, savePreferences, setGuestLocale: () => setGuestPreferences(value => ({ ...value, locale: value.locale === 'fa-IR' ? 'en-US' : 'fa-IR', direction: value.locale === 'fa-IR' ? 'ltr' : 'rtl' })) }}>{children}{toast ? <div className="toast" role="status">{toast}</div> : null}</Context.Provider>;
}
export function useWorkspace(): WorkspaceContext { const value = useContext(Context); if (!value) throw new Error('WorkspaceProvider is missing.'); return value; }
