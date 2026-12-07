'use client';
import { useState } from 'react';
import { Check, ArrowUpRight } from 'lucide-react';
import { getText, type Task } from '@personal-os/shared';
import { useWorkspace } from '../workspace-provider';
import { TaskEditor } from './task-editor';
import { statusKey } from '../../lib/i18n';
import { formatDate } from '../../lib/dates';
export function TaskList({tasks,showIndex=false}:{tasks:Task[];showIndex?:boolean}){
  const {data,preferences,t,mutate,errorText}=useWorkspace();const [editing,setEditing]=useState<Task|null>(null);const [busy,setBusy]=useState<string|null>(null);const [error,setError]=useState('');
  const toggle=async(task:Task):Promise<void>=>{setBusy(task.id);setError('');try{await mutate('/tasks/'+task.id,{status:task.status==='done'?'planned':'done'},'PATCH');}catch(problem){setError(errorText(problem));}finally{setBusy(null);}};
  return <>{error?<p role="alert" className="form-error">{error}</p>:null}<div className="task-list">{tasks.map((task,index)=>{
    const area=data.areas.find(area=>area.id===task.areaId);const goal=data.goals.find(goal=>goal.id===task.goalId);
    return <article key={task.id} className={'task-row '+(task.status==='done'?'is-done':'')}>
      {showIndex?<span className="row-index" aria-hidden="true">{String(index+1).padStart(2,'0')}</span>:null}
      <button className="task-check" disabled={busy===task.id} aria-label={t('toggleDone')+': '+getText(task.title,preferences.locale)} aria-pressed={task.status==='done'} onClick={()=>void toggle(task)}>{task.status==='done'?<Check size={16}/>:null}</button>
      <button className="task-main" onClick={()=>setEditing(task)}><span className="task-title">{getText(task.title,preferences.locale)}</span><span className="task-meta">{area?<span><i style={{backgroundColor:area.color}}/>{getText(area.name,preferences.locale)}</span>:null}{goal?<span className="goal-path">↳ {getText(goal.title,preferences.locale)}</span>:null}{task.deadline?<span>{t('due')} {formatDate(task.deadline,preferences)}</span>:null}</span></button>
      <div className="task-flags"><span className={'priority priority-'+task.priority}>{t(task.priority)}</span><span className={'status status-'+task.status}>{t(statusKey(task.status))}</span></div><button className="icon-button row-open" onClick={()=>setEditing(task)} aria-label={t('details')+': '+getText(task.title,preferences.locale)}><ArrowUpRight size={18}/></button>
    </article>;
  })}</div>{editing?<TaskEditor key={editing.id} task={editing} onClose={()=>setEditing(null)}/>:null}</>;
}
