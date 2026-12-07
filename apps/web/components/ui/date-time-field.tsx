'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays, X } from 'lucide-react';
import { useWorkspace } from '../workspace-provider';
import { dateFor, todayFor, monthDays, formatDate, dayKey, fromInputTime, toInputTime } from '../../lib/dates';
export function DateTimeField({label,value,onChange}:{label:string;value?:string|null;onChange:(value:string|null)=>void}){
  const {preferences,t}=useWorkspace();const [open,setOpen]=useState(false);const [error,setError]=useState(false);
  const [anchor,setAnchor]=useState(()=>value?dateFor(new Date(value),preferences):todayFor(preferences));
  const local=toInputTime(value,preferences);const time=local.slice(11)||'09:00';
  const update=(day:string,hour:string):void=>{try{onChange(fromInputTime(day+'T'+hour,preferences));setError(false);}catch{setError(true);}};
  const days=monthDays(anchor,preferences);
  return <div className="date-field"><span className="field-label">{label}</span><div className="date-control"><button type="button" onClick={()=>{setAnchor(value?dateFor(new Date(value),preferences):todayFor(preferences));setOpen(!open);}} aria-expanded={open} aria-label={label}><CalendarDays size={16}/>{value?formatDate(value,preferences,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):t('none')}</button>{value?<button type="button" className="icon-button" onClick={()=>onChange(null)} aria-label={t('clearSchedule')}><X size={14}/></button>:null}</div>
    {open?<div className="date-picker"><div className="date-picker-nav"><button type="button" className="icon-button" aria-label={t('previous')} onClick={()=>setAnchor(anchor.subtract({months:1}))}><ChevronLeft size={16}/></button><strong>{formatDate(anchor.toDate(preferences.timeZone),preferences,{month:'long',year:'numeric'})}</strong><button type="button" className="icon-button" aria-label={t('next')} onClick={()=>setAnchor(anchor.add({months:1}))}><ChevronRight size={16}/></button></div><div className="mini-calendar">{days.map(({date,inMonth})=><button key={date.toString()} type="button" className={(inMonth?'':'outside ')+(value&&dayKey(date,preferences)===local.slice(0,10)?'selected':'')} aria-label={formatDate(date.toDate(preferences.timeZone),preferences,{dateStyle:'full'})} onClick={()=>update(dayKey(date,preferences),time)}>{new Intl.NumberFormat(preferences.locale).format(date.day)}</button>)}</div><label className="time-input"><span>{preferences.timeZone}</span><input type="time" aria-label={label} value={time} onInput={event=>{if(event.currentTarget.value)update(local.slice(0,10)||dayKey(todayFor(preferences),preferences),event.currentTarget.value);}}/></label><button type="button" className="text-button" onClick={()=>setOpen(false)}>{t('close')}</button>{error?<p role="alert" className="form-error">{t('invalid')}</p>:null}</div>:null}
  </div>;
}
