'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Asterisk } from 'lucide-react';
import { useWorkspace } from '../../components/workspace-provider';
import { PrintWave } from '../../components/ui/print-wave';
export default function LoginPage(){
  const {t,preferences,phase,login,errorText,setGuestLocale}=useWorkspace();const router=useRouter();
  const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  useEffect(()=>{if(phase==='ready'){const target=new URLSearchParams(window.location.search).get('next')||'/';router.replace(target.startsWith('/')&&!target.startsWith('//')&&!target.startsWith('/login')?target:'/');}},[phase,router]);
  const submit=async(event:FormEvent):Promise<void>=>{event.preventDefault();setError('');setBusy(true);try{await login(email,password);}catch(problem){setError(errorText(problem));}finally{setBusy(false);}};
  return <main className="login-page"><section className="login-poster"><div className="login-brand"><Asterisk size={38}/><span className="latin">PERSONAL OS</span></div><div className="login-art"><PrintWave/><span className="poster-word">{preferences.locale==='fa-IR'?'مانی':'MĀNI'}<i>.</i></span></div><div className="poster-foot"><span>{t('ownerSetup')}</span><span className="latin">YOUR TIME. YOUR DIRECTION.</span></div></section><section className="login-form-side"><button className="language-button latin" onClick={setGuestLocale}>{preferences.locale==='fa-IR'?'EN / فارسی':'فارسی / EN'}</button><div className="login-form-wrap"><span className="overline">01 / PERSONAL ACCESS</span><h1>{t('login')}</h1><p>{t('loginHint')}</p><form onSubmit={submit} className="editor-form"><label>{t('email')}<input type="email" dir="ltr" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>{t('password')}<input type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>{error?<p className="form-error" role="alert">{error}</p>:null}<button className="button primary login-submit" disabled={busy||phase==='loading'}>{busy?t('signingIn'):t('signIn')}<ArrowUpRight size={20}/></button></form><p className="setup-hint">{t('setupHint')}</p></div><span className="login-edition latin">MANI / PERSONAL LIFE OS</span></section></main>;
}
