import type { Task as DbTask, Goal as DbGoal, Area as DbArea } from '@prisma/client';
import type { Task, Goal, Area } from '@personal-os/shared';
import { taskInputSchema, goalInputSchema } from '@personal-os/shared';
export const serializeTask = (row: DbTask): Task => ({
  ...taskInputSchema.parse({ title: { 'fa-IR': row.titleFa, 'en-US': row.titleEn }, description: row.description, reason: row.reason, status: row.status, priority: row.priority,
    areaId: row.areaId, goalId: row.goalId, deadline: row.deadline?.toISOString() ?? null,
    scheduledStartAt: row.scheduledStartAt?.toISOString() ?? null, scheduledEndAt: row.scheduledEndAt?.toISOString() ?? null, estimatedMinutes: row.estimatedMinutes }),
  id: row.id, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), completedAt: row.completedAt?.toISOString() ?? null,
});
export const serializeArea = (row: DbArea): Area => ({ id: row.id, name: { 'fa-IR': row.nameFa, 'en-US': row.nameEn }, color: row.color, archived: row.archived });
export const serializeGoal = (row: DbGoal, tasks: DbTask[]): Goal => {
  const related = tasks.filter(task => task.goalId === row.id && task.status !== 'archived');
  const completed = related.filter(task => task.status === 'done').length;
  return { ...goalInputSchema.parse({ title: { 'fa-IR': row.titleFa, 'en-US': row.titleEn }, description: row.description, status: row.status, horizon: row.horizon,
    parentId: row.parentId, areaId: row.areaId, targetDate: row.targetDate?.toISOString() ?? null, nextActionId: row.nextActionId }),
    id: row.id, progress: related.length ? Math.round(completed / related.length * 100) : 0, totalTasks: related.length, completedTasks: completed,
    needsPlanning: !related.some(task => task.id === row.nextActionId && !['done', 'archived'].includes(task.status)),
  };
};
