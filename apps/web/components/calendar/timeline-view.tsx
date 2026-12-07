'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { getText, type Task } from '@personal-os/shared';
import { useWorkspace } from '../workspace-provider';
import { PageHeading } from '../layout/page-heading';
import { EmptyState } from '../ui/empty-state';
import { TaskEditor } from '../tasks/task-editor';
import { todayFor, overlapsDay, formatDate, formatTime } from '../../lib/dates';
import { statusKey } from '../../lib/i18n';
export function TimelineView(){
  const {data,preferences,t}=useWorkspace();const [offset,setOffset]=useState(0);const day=todayFor(preferences).add({days:offset});const [adding,setAdding]=useState(false);const [editing,setEditing]=useState<Task|null>(null);
  const schedule=data.tasks.filter(task=>task.status!=='archived'&&overlapsDay(task.scheduledStartAt,task.scheduledEndAt,day,preferences)).sort((a,b)=>Date.parse(a.scheduledStartAt!)-Date.parse(b.scheduledStartAt!));
  return <div><PageHeading title={t('timeline')} hint={t('timelineHint')} action={<button className="button secondary" onClick={()=>setAdding(true)}><Plus size={18}/>{t('planTask')}</button>}/><div className="calendar-toolbar"><div className="date-navigation"><button className="icon-button" aria-label={t('previous')} onClick={()=>setOffset(offset-1)}><ChevronLeft size={19}/></button><h2>{formatDate(day.toDate(preferences.timeZone),preferences,{weekday:'long',day:'numeric',month:'long'})}</h2><button className="icon-button" aria-label={t('next')} onClick={()=>setOffset(offset+1)}><ChevronRight size={19}/></button></div><button className="text-button" onClick={()=>setOffset(0)}>{t('today')}</button></div>{schedule.length?<div className="timeline">{schedule.map((task,index)=>{
    const goal=data.goals.find(goal=>goal.id===task.goalId);const duration=Math.round((Date.parse(task.scheduledEndAt!)-Date.parse(task.scheduledStartAt!))/60000);
    return <button key={task.id} className={'timeline-event '+(task.status==='done'?'is-done':'')} onClick={()=>setEditing(task)}><div className="timeline-time"><time>{formatTime(task.scheduledStartAt!,preferences)}</time><small>{formatTime(task.scheduledEndAt!,preferences)}</small></div><div className="timeline-marker"><i/><span/></div><div className="timeline-event-copy"><div className="event-overline"><span>{String(index+1).padStart(2,'0')}</span><span>{t(statusKey(task.status))}</span><span>{new Intl.NumberFormat(preferences.locale).format(duration)} {t('minutes')}</span></div><h3>{getText(task.title,preferences.locale)}</h3>{goal?<p>↳ {getText(goal.title,preferences.locale)}</p>:null}{task.reason?<p>{task.reason}</p>:null}</div></button>;
  })}</div>:<EmptyState title={t('emptySchedule')} hint={t('emptyScheduleHint')} action={t('planTask')} onAction={()=>setAdding(true)}/>}
  {adding?<TaskEditor initialStart={day.toDate(preferences.timeZone).toISOString()} onClose={()=>setAdding(false)}/>:null}{editing?<TaskEditor task={editing} onClose={()=>setEditing(null)}/>:null}</div>;
}
