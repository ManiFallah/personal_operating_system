'use client';
import type { ReactNode } from 'react';
import { useWorkspace } from '../workspace-provider';
import { formatDate } from '../../lib/dates';
export function PageHeading({title,hint,action}:{title:string;hint:string;action?:ReactNode}){
  const {preferences}=useWorkspace();
  return <header className="page-heading"><div><p className="dateline">{formatDate(new Date(),preferences,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p><h1>{title}</h1><p className="page-hint">{hint}</p></div>{action?<div className="page-heading-action">{action}</div>:null}</header>;
}
