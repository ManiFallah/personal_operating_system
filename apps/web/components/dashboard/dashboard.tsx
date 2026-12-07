'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Plus } from 'lucide-react';
import { getText, type Goal, type Task } from '@personal-os/shared';
import { useWorkspace } from '../workspace-provider';
import { PrintWave } from '../ui/print-wave';
import { EmptyState } from '../ui/empty-state';
import { TaskList } from '../tasks/task-list';
import { TaskEditor } from '../tasks/task-editor';
import { GoalEditor } from '../goals/goal-editor';
import { formatDate, localDayKey, formatTime } from '../../lib/dates';
export function Dashboard(){
  const {data,preferences,t,user}=useWorkspace();const [adding,setAdding]=useState(false);const [goal,setGoal]=useState<Goal|null>(null);const [task,setTask]=useState<Task|null>(null);
  const now=new Date();const today=localDayKey(now,preferences.timeZone);
  const live=data.tasks.filter(row=>!['done','archived'].includes(row.status));
  const priorities={critical:0,high:1,medium:2,low:3};
  const focus=live.filter(row=>row.status==='in_progress'||(row.scheduledStartAt&&localDayKey(row.scheduledStartAt,preferences.timeZone)===today)||(row.deadline&&localDayKey(row.deadline,preferences.timeZone)<=today)).sort((a,b)=>priorities[a.priority]-priorities[b.priority]).slice(0,3);
  const inbox=data.tasks.filter(row=>row.status==='inbox');
  const goals=data.goals.filter(row=>row.status==='active').slice(0,3);
  const deadlines=live.filter(row=>row.deadline).sort((a,b)=>Date.parse(a.deadline!)-Date.parse(b.deadline!)).slice(0,3);
  const schedule=data.tasks.filter(row=>row.scheduledStartAt&&row.status!=='archived'&&localDayKey(row.scheduledStartAt,preferences.timeZone)===today).sort((a,b)=>Date.parse(a.scheduledStartAt!)-Date.parse(b.scheduledStartAt!));
  const doneToday=data.tasks.filter(row=>row.completedAt&&localDayKey(row.completedAt,preferences.timeZone)===today).length;
  const number=(value:number)=>new Intl.NumberFormat(preferences.locale).format(value);
  return <div className="dashboard-view"><header className="dashboard-poster"><div className="poster-copy"><p className="dateline">{formatDate(now,preferences,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p><h1>{t('dashboard')}<span className="headline-dot">.</span></h1><p className="poster-subline">{t('focus')}</p><div className="day-account"><span className="day-initial">{user?.name.slice(0,1)}</span><span>{user?.name}<small>{t('owner')}</small></span></div></div><div className="poster-art"><PrintWave/><div className="art-caption"><span className="latin">A PLACE TO MAKE ROOM</span><span className="registration-mark" aria-hidden="true">+</span></div></div></header>
    <div className="dashboard-columns"><section className="focus-column"><div className="section-heading"><h2>{t('focusTitle')}</h2><span className="count-label">{number(focus.length)} {t('taskCount')}</span></div>{focus.length?<TaskList tasks={focus} showIndex/>:<EmptyState title={t('emptySchedule')} hint={t('emptyScheduleHint')} action={t('addTask')} onAction={()=>setAdding(true)}/>}<div className="focus-foot"><span><b>{number(doneToday)}</b> {t('completed')}</span><Link className="text-button" href="/inbox">{t('allTasks')}<ArrowUpRight size={16}/></Link></div><section className="daily-schedule"><div className="section-heading"><h2>{t('timeline')}</h2><Link className="text-button" href="/timeline">{t('details')}<ArrowUpRight size={15}/></Link></div>{schedule.length?<div className="schedule-list">{schedule.map(row=><button key={row.id} className="schedule-line" onClick={()=>setTask(row)}><time>{formatTime(row.scheduledStartAt!,preferences)}</time><i/><span>{getText(row.title,preferences.locale)}</span><small>{formatTime(row.scheduledEndAt!,preferences)}</small></button>)}</div>:<p className="quiet-empty">{t('emptyScheduleHint')}</p>}</section></section>
    <aside className="context-column"><section className="capture-section"><div className="section-heading"><h2>{t('inbox')}</h2><span className="inbox-number">{number(inbox.length)}</span></div><p>{t('captureHint')}</p><button className="capture-button" onClick={()=>setAdding(true)}>{t('addTask')}<Plus size={21}/></button></section><section className="goal-summary"><div className="section-heading"><h2>{t('activeGoals')}</h2><Link href="/goals" aria-label={t('goals')} className="icon-button"><ArrowUpRight size={18}/></Link></div>{goals.length?goals.map(row=><button className="goal-summary-row" key={row.id} onClick={()=>setGoal(row)}><span>{getText(row.title,preferences.locale)}</span><b>{number(row.progress)}<small>%</small></b><span className="progress-track" role="progressbar" aria-label={getText(row.title,preferences.locale)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={row.progress}><i style={{width:row.progress+'%'}}/></span><small>{number(row.completedTasks)} / {number(row.totalTasks)} {t('taskCount')}</small></button>):<p className="quiet-empty">{t('emptyGoals')}</p>}</section><section className="deadlines-section"><h2>{t('upcoming')}</h2>{deadlines.length?deadlines.map(row=><button key={row.id} onClick={()=>setTask(row)} className="deadline-row"><span>{getText(row.title,preferences.locale)}</span><time>{formatDate(row.deadline!,preferences)}</time></button>):<p className="quiet-empty">{t('noDue')}</p>}</section></aside></div>
    {adding?<TaskEditor onClose={()=>setAdding(false)}/>:null}{goal?<GoalEditor goal={goal} onClose={()=>setGoal(null)}/>:null}{task?<TaskEditor task={task} onClose={()=>setTask(null)}/>:null}
  </div>;
}
