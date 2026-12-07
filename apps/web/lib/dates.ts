import { CalendarDate, PersianCalendar, GregorianCalendar, fromDate, toCalendar, toCalendarDate, parseDate, parseAbsolute, parseDateTime } from '@internationalized/date';
import type { UserPreferences } from '@personal-os/shared';
export type { CalendarDate };
export const calendarFor = (preferences: UserPreferences) => preferences.calendar === 'persian' ? new PersianCalendar() : new GregorianCalendar();
export const dateFor = (date: Date, preferences: UserPreferences): CalendarDate => toCalendar(toCalendarDate(fromDate(date, preferences.timeZone)), calendarFor(preferences));
export const todayFor = (preferences: UserPreferences): CalendarDate => dateFor(new Date(), preferences);
export const localDayKey = (date: string | Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(date));
  const get = (type: string) => parts.find(part => part.type === type)?.value;
  return get('year') + '-' + get('month') + '-' + get('day');
};
export const dayKey = (date: CalendarDate, preferences: UserPreferences): string => localDayKey(date.toDate(preferences.timeZone), preferences.timeZone);
export const formatDate = (date: Date | string, preferences: UserPreferences, options: Intl.DateTimeFormatOptions = {day:'numeric',month:'long'}): string =>
  new Intl.DateTimeFormat(preferences.locale, {...options,calendar:preferences.calendar === 'persian'?'persian':'gregory',timeZone:preferences.timeZone}).format(new Date(date));
export const formatTime = (date: string, preferences: UserPreferences): string => formatDate(date, preferences, {hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const toInputTime = (iso: string | null | undefined, preferences: UserPreferences): string => {
  if (!iso) return '';
  const zoned = parseAbsolute(iso, preferences.timeZone);
  return zoned.year.toString().padStart(4,'0') + '-' + String(zoned.month).padStart(2,'0') + '-' + String(zoned.day).padStart(2,'0') + 'T' + String(zoned.hour).padStart(2,'0') + ':' + String(zoned.minute).padStart(2,'0');
};
export const fromInputTime = (value: string, preferences: UserPreferences): string | null => value ? parseDateTime(value).toDate(preferences.timeZone, 'reject').toISOString() : null;
export const monthDays = (anchor: CalendarDate, preferences: UserPreferences): {date:CalendarDate;inMonth:boolean}[] => {
  const first = anchor.set({day:1});
  const weekdayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const weekday = weekdayNames.indexOf(new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:preferences.timeZone}).format(first.toDate(preferences.timeZone)));
  const offset=(weekday-preferences.weekStartsOn+7)%7;
  const count=first.calendar.getDaysInMonth(first);
  const length=Math.ceil((offset+count)/7)*7;
  return Array.from({length},(_,index)=>({date:first.add({days:index-offset}),inMonth:index>=offset&&index<offset+count}));
};
export const overlapsDay = (start: string | null | undefined, end: string | null | undefined, date: CalendarDate, preferences: UserPreferences): boolean => {
  if (!start) return false;
  const min=date.toDate(preferences.timeZone).getTime(),max=date.add({days:1}).toDate(preferences.timeZone).getTime();
  return Date.parse(start)<max && Date.parse(end || start)>min;
};
export const dateFromKey = (key:string, preferences:UserPreferences): CalendarDate => toCalendar(parseDate(key),calendarFor(preferences));
