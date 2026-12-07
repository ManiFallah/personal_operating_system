'use client';
import { useState } from 'react';
import { Plus, ArrowUpRight } from 'lucide-react';
import { getText, type Goal } from '@personal-os/shared';
import { useWorkspace } from '../workspace-provider';
import { PageHeading } from '../layout/page-heading';
import { EmptyState } from '../ui/empty-state';
import { GoalEditor } from './goal-editor';
import { horizonKey, statusKey } from '../../lib/i18n';
export function GoalsView(){
  const {data,t,preferences}=useWorkspace();const [adding,setAdding]=useState(false);const [editing,setEditing]=useState<Goal|null>(null);const [archived,setArchived]=useState(false);
  const rows=data.goals.filter(goal=>archived?goal.status==='archived':goal.status!=='archived');
  const depth=(goal:Goal):number=>{let count=0,parent=goal.parentId;const seen=new Set<string>();while(parent&&!seen.has(parent)){seen.add(parent);count++;parent=data.goals.find(row=>row.id===parent)?.parentId;}return Math.min(count,4);};
  const ordered:Goal[]=[];const visit=(parent:string|null):void=>{rows.filter(row=>(row.parentId||null)===parent).forEach(row=>{if(!ordered.some(item=>item.id===row.id)){ordered.push(row);visit(row.id);}});};visit(null);rows.forEach(row=>{if(!ordered.some(item=>item.id===row.id)){ordered.push(row);visit(row.id);}});
  const number=(value:number)=>new Intl.NumberFormat(preferences.locale).format(value);
  return <div><PageHeading title={t('goals')} hint={t('goalsHint')} action={<button className="button secondary" onClick={()=>setAdding(true)}><Plus size={18}/>{t('addGoal')}</button>}/><div className="goals-filter"><button className={'tab-button '+(!archived?'selected':'')} onClick={()=>setArchived(false)}>{t('activeGoals')}</button><button className={'tab-button '+(archived?'selected':'')} onClick={()=>setArchived(true)}>{t('showArchived')}</button></div>{ordered.length?<div className="goals-list">{ordered.map((goal,index)=>{
    const area=data.areas.find(area=>area.id===goal.areaId);const next=data.tasks.find(task=>task.id===goal.nextActionId&&!['done','archived'].includes(task.status));
    return <button key={goal.id} className="goal-row" style={{paddingInlineStart:'calc('+depth(goal)+' * 20px)'}} onClick={()=>setEditing(goal)}><span className="goal-index">{String(index+1).padStart(2,'0')}</span><div className="goal-copy"><div className="goal-eyebrow">{area?<span><i style={{background:area.color}}/>{getText(area.name,preferences.locale)}</span>:null}<span>{t(horizonKey(goal.horizon))}</span><span>{t(statusKey(goal.status))}</span></div><h2>{depth(goal)>0?'↳ ':''}{getText(goal.title,preferences.locale)}</h2><p className={next?'next-action':'needs-planning'}>{next?t('nextStep')+': '+getText(next.title,preferences.locale):t('needsPlanning')}</p></div><div className="goal-progress"><strong>{number(goal.progress)}<small>%</small></strong><span className="progress-track" role="progressbar" aria-label={getText(goal.title,preferences.locale)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={goal.progress}><i style={{width:goal.progress+'%'}}/></span><small>{number(goal.completedTasks)} / {number(goal.totalTasks)} {t('taskCount')}</small></div><ArrowUpRight className="goal-arrow" size={24}/></button>;
  })}</div>:<EmptyState title={t('emptyGoals')} hint={t('emptyGoalsHint')} action={t('addGoal')} onAction={()=>setAdding(true)}/>}<div className="goals-bottom-word latin" aria-hidden="true">IN THE MAKING<span>↗</span></div>{adding?<GoalEditor onClose={()=>setAdding(false)}/>:null}{editing?<GoalEditor goal={editing} onClose={()=>setEditing(null)}/>:null}</div>;
}
