'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useWorkspace } from '../workspace-provider';
export function Dialog({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
  const {t}=useWorkspace();const titleId=useId();const ref=useRef<HTMLElement>(null);const closeRef=useRef(onClose);closeRef.current=onClose;
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    const panel=ref.current;
    const focusable=()=>Array.from(panel?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')||[]).filter(el=>el.getClientRects().length);
    (focusable()[0]||panel)?.focus();
    const key=(event:KeyboardEvent)=>{if(Array.from(document.querySelectorAll('[role=dialog]')).at(-1)!==panel)return;if(event.key==='Escape')closeRef.current();if(event.key==='Tab'){const elements=focusable(),first=elements[0],last=elements[elements.length-1];if(!first){event.preventDefault();panel?.focus();return;}if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};
    document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);document.body.style.overflow=overflow;previous?.focus();};
  },[]);
  return <div className="dialog-backdrop" onClick={event=>{if(event.target===event.currentTarget)onClose();}}><section ref={ref} className="drawer" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}><header className="drawer-header"><h2 id={titleId}>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label={t('close')}><X size={20}/></button></header><div className="drawer-body">{children}</div></section></div>;
}
