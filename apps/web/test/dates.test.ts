import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultPreferences } from '@personal-os/shared';
import { todayFor, dateFor, dayKey, monthDays, localDayKey, toInputTime, fromInputTime, overlapsDay } from '../lib/dates';
const preferences=defaultPreferences;
test('Persian new year and leap Esfand create complete ordered calendar grids',()=>{
  const esfand=dateFor(new Date('2025-03-19T12:00:00Z'),preferences);
  assert.equal(esfand.year,1403);assert.equal(esfand.month,12);
  const farvardin=esfand.set({day:1}).add({months:1});
  assert.equal(farvardin.year,1404);assert.equal(farvardin.month,1);
  const cells=monthDays(esfand,preferences);assert.equal(cells.length%7,0);
  assert.equal(cells.filter(cell=>cell.inMonth).length,30);
  assert.equal(new Set(cells.map(cell=>dayKey(cell.date,preferences))).size,cells.length);
});
test('timezone roundtrip preserves Iran half-hour offset and local midnight',()=>{
  assert.equal(toInputTime('2026-10-23T06:30:00.000Z',preferences),'2026-10-23T10:00');
  assert.equal(fromInputTime('2026-10-23T10:00',preferences),'2026-10-23T06:30:00.000Z');
  assert.equal(localDayKey('2026-10-22T21:00:00Z',preferences.timeZone),'2026-10-23');
});
test('a scheduled end at midnight does not appear on the following day',()=>{
  const date=dateFor(new Date('2026-10-23T12:00:00Z'),preferences);
  const midnight=date.toDate(preferences.timeZone).toISOString();
  assert.equal(overlapsDay('2026-10-22T18:00:00Z',midnight,date,preferences),false);
});
test('reject nonexistent and ambiguous daylight saving wall times',()=>{
  const ny={...preferences,timeZone:'America/New_York'};
  assert.throws(()=>fromInputTime('2026-03-08T02:30',ny));
  assert.throws(()=>fromInputTime('2026-11-01T01:30',ny));
});
test('Gregorian month and week-start options are independent of language',()=>{
  const gregorian={...preferences,calendar:'gregorian' as const,locale:'fa-IR' as const,weekStartsOn:1 as const};
  const date=dateFor(new Date('2026-10-23T12:00:00Z'),gregorian);
  assert.equal(date.month,10);assert.equal(monthDays(date,gregorian).filter(cell=>cell.inMonth).length,31);
  assert.ok(todayFor(gregorian).year>=2026);
});
