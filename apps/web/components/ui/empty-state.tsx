'use client';
import { ArrowUpRight } from 'lucide-react';
export function EmptyState({title,hint,action,onAction}:{title:string;hint?:string;action?:string;onAction?:()=>void}){
  return <div className="empty-state"><span className="empty-mark" aria-hidden="true">↗</span><h3>{title}</h3>{hint?<p>{hint}</p>:null}{action&&onAction?<button className="text-button" onClick={onAction}>{action}<ArrowUpRight size={16}/></button>:null}</div>;
}
