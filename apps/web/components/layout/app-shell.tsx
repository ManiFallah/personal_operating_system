'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Sun, Inbox, Target, AlignLeft, CalendarDays, SlidersHorizontal, Plus, LogOut, PanelRightOpen, Menu, Asterisk, Users } from 'lucide-react';
import { useWorkspace } from '../workspace-provider';
import { TaskEditor } from '../tasks/task-editor';
import { PreferencesPanel } from '../settings/preferences-panel';
import { Dialog } from '../ui/dialog';
import { EmptyState } from '../ui/empty-state';
import type { MessageKey } from '../../lib/i18n';
import { PasswordChangeRequired } from '../auth/password-change';
const navigation=[{href:'/',key:'dashboard',Icon:Sun},{href:'/inbox',key:'inbox',Icon:Inbox},{href:'/goals',key:'goals',Icon:Target},{href:'/timeline',key:'timeline',Icon:AlignLeft},{href:'/calendar',key:'calendar',Icon:CalendarDays},{href:'/admin/users',key:'users',Icon:Users}] as const;
export function AppShell({children}:{children:ReactNode}){
  const {phase,t,user,preferences,logout,refresh,data,errorText,realtime,switchSession}=useWorkspace();const router=useRouter();const pathname=usePathname();
  const [expanded,setExpanded]=useState(false);const [menu,setMenu]=useState(false);const [settings,setSettings]=useState(false);const [newTask,setNewTask]=useState(false);const [error,setError]=useState('');const [leaving,setLeaving]=useState(false);
  useEffect(()=>{if(phase==='anonymous')router.replace('/login?next='+encodeURIComponent(pathname));},[phase,pathname,router]);
  useEffect(()=>{setMenu(false);},[pathname]);
  const leave=async():Promise<void>=>{setError('');try{await logout();}catch(problem){setError(errorText(problem));}};
  if(phase==='loading'||phase==='anonymous')return <div className="workspace-loading"><Asterisk size={30}/><p>{t('loading')}</p><div className="loading-rule"/></div>;
  if(phase==='error')return <div className="workspace-loading"><EmptyState title={t('error')} hint={t('connectionError')} action={t('retry')} onAction={()=>void refresh()}/></div>;
  if(user?.mustChangePassword&&!user.impersonating)return <PasswordChangeRequired/>;
  const visibleNavigation=navigation.filter(item=>item.key!=='users'||(user?.role==='owner'&&!user.impersonating));
  const current=visibleNavigation.find(item=>item.href===pathname);
  const inboxCount=data.tasks.filter(task=>task.status==='inbox').length;
  return <div key={user?.id+':'+user?.impersonating} className={'app-shell '+(expanded?'nav-expanded':'')}>
    <a href="#workspace" className="skip-link">{t('dashboard')}</a>
    <aside className="sidebar"><Link href="/" className="brand-seal" aria-label="Personal OS"><Asterisk size={35} strokeWidth={1.3}/></Link><span className="rail-caption latin">PERSONAL OS</span><nav className="rail-nav" aria-label={t('menu')}>{visibleNavigation.map(({href,key,Icon})=><Link key={href} href={href} aria-label={t(key)} title={t(key)} aria-current={pathname===href?'page':undefined} className={'rail-link '+(pathname===href?'active':'')}><Icon size={21} strokeWidth={1.6}/><span>{t(key)}</span>{key==='inbox'&&inboxCount>0?<b className="nav-count" aria-hidden="true">{inboxCount}</b>:null}</Link>)}</nav><div className="rail-bottom"><button className="rail-link" aria-label={t('settings')} title={t('settings')} onClick={()=>setSettings(true)}><SlidersHorizontal size={21}/><span>{t('settings')}</span></button><button className="rail-link expand-button" aria-label={t(expanded?'closeNav':'expandNav')} title={t('expandNav')} onClick={()=>setExpanded(!expanded)}><PanelRightOpen size={20}/><span>{t('closeNav')}</span></button></div></aside>
    <div className="workspace-frame">{user?.impersonating?<div className="impersonation-banner" role="status"><span>{t('impersonating')} <strong>{user.name}</strong> <bdi>{user.email}</bdi></span><button className="button secondary" disabled={leaving} onClick={()=>{setLeaving(true);setError('');void switchSession('/admin/impersonation/exit',{}).then(()=>router.replace('/admin/users')).catch(problem=>setError(errorText(problem))).finally(()=>setLeaving(false));}}>{t('exitImpersonation')}</button></div>:null}<header className="workspace-toolbar"><Link href="/" className="wordmark">{preferences.locale==='fa-IR'?'مانی':'MĀNI'}<span className="wordmark-dot">.</span></Link><span className="toolbar-path">{t((current?.key||'dashboard') as MessageKey)}</span><div className="toolbar-actions"><button className="icon-button mobile-settings" aria-label={t('settings')} onClick={()=>setSettings(true)}><SlidersHorizontal size={19}/></button><button className="button primary toolbar-add" onClick={()=>setNewTask(true)}><Plus size={18}/><span>{t('addTask')}</span></button><button className="account-button" aria-label={t('signOut')} title={t('signOut')+' · '+user?.name} onClick={()=>void leave()}><span>{user?.name.slice(0,1)}</span><LogOut size={15}/></button></div></header>
    <main id="workspace" className="workspace-content">{error?<p role="alert" className="form-error">{error}</p>:null}{children}</main><footer className="workspace-footer"><span className="latin">PERSONAL OS / {new Date().getFullYear()}</span><span className={'connection-status '+realtime} role="status">{t(realtime==='connected'?'liveConnected':realtime==='reconnecting'?'liveReconnecting':'liveOffline')}</span><bdi>{preferences.timeZone}</bdi></footer></div>
    <nav className="bottom-nav" aria-label={t('menu')}>{visibleNavigation.filter(row=>row.key!=='timeline'&&row.key!=='users').map(({href,key,Icon})=><Link key={href} href={href} aria-label={t(key)} aria-current={pathname===href?'page':undefined} className={pathname===href?'active':''}><Icon size={20}/><span>{t(key)}</span></Link>)}<button onClick={()=>setMenu(true)} aria-label={t('menu')}><Menu size={20}/><span>{t('menu')}</span></button></nav>
    {menu?<Dialog title={t('menu')} onClose={()=>setMenu(false)}><nav className="mobile-drawer-nav">{visibleNavigation.map(({href,key,Icon})=><Link key={href} href={href} onClick={()=>setMenu(false)}><Icon size={20}/>{t(key)}</Link>)}<button onClick={()=>{setMenu(false);setSettings(true);}}><SlidersHorizontal size={20}/>{t('settings')}</button></nav></Dialog>:null}
    {settings?<PreferencesPanel onClose={()=>setSettings(false)}/>:null}{newTask?<TaskEditor onClose={()=>setNewTask(false)}/>:null}
  </div>;
}
