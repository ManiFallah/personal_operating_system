'use client';
import { useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { getText, taskStatuses } from '@personal-os/shared';
import { useWorkspace } from '../workspace-provider';
import { PageHeading } from '../layout/page-heading';
import { TaskEditor } from './task-editor';
import { TaskList } from './task-list';
import { EmptyState } from '../ui/empty-state';
import { statusKey } from '../../lib/i18n';
export function InboxView(){
  const {data,preferences,t}=useWorkspace();const [adding,setAdding]=useState(false);const [search,setSearch]=useState('');const [status,setStatus]=useState('inbox');const [area,setArea]=useState('');const [priority,setPriority]=useState('');
  const tasks=data.tasks.filter(row=>(status==='all'?row.status!=='archived':row.status===status)&&(!area||row.areaId===area)&&(!priority||row.priority===priority)&&getText(row.title,preferences.locale).toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  return <div><PageHeading title={t('inbox')} hint={t('inboxHint')} action={<button className="button secondary" onClick={()=>setAdding(true)}><Plus size={18}/>{t('addTask')}</button>}/><div className="filter-bar"><label className="search-control"><Search size={18}/><input aria-label={t('search')} placeholder={t('search')} value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label={t('status')} value={status} onChange={e=>setStatus(e.target.value)}><option value="all">{t('all')}</option>{taskStatuses.map(value=><option key={value} value={value}>{t(statusKey(value))}</option>)}</select><select aria-label={t('area')} value={area} onChange={e=>setArea(e.target.value)}><option value="">{t('area')}: {t('all')}</option>{data.areas.map(row=><option key={row.id} value={row.id}>{getText(row.name,preferences.locale)}</option>)}</select><select aria-label={t('priority')} value={priority} onChange={e=>setPriority(e.target.value)}><option value="">{t('priority')}: {t('all')}</option>{(['low','medium','high','critical'] as const).map(value=><option key={value} value={value}>{t(value)}</option>)}</select></div><div className="list-caption"><span>{t('allTasks')}</span><span>{new Intl.NumberFormat(preferences.locale).format(tasks.length)} {t('taskCount')}</span></div>{tasks.length?<TaskList tasks={tasks} showIndex/>:<EmptyState title={data.tasks.length?t('noResults'):t('emptyTasks')} hint={data.tasks.length?undefined:t('emptyTasksHint')} action={data.tasks.length?t('resetFilters'):t('addTask')} onAction={()=>{if(data.tasks.length){setSearch('');setStatus('all');setArea('');setPriority('');}else setAdding(true);}}/>}{adding?<TaskEditor onClose={()=>setAdding(false)}/>:null}</div>;
}
