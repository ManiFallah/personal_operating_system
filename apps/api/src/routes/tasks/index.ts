import { Router, type Router as ExpressRouter } from 'express';
import type { Prisma } from '@prisma/client';
import { taskInputSchema, type TaskInput } from '@personal-os/shared';
import { db } from '../../config/database.js';
import { HttpError } from '../../middleware/error-handler.js';
import { serializeTask } from '../../services/serializers.js';
import { publishToUser } from '../../services/realtime.js';
import { actorId, audit } from '../../services/accounts.js';
export const tasksRouter: ExpressRouter = Router();
const validateLinks = async (tx: Prisma.TransactionClient, input: TaskInput, ownerId: string): Promise<void> => {
  if (input.areaId && !await tx.area.findFirst({ where: { id: input.areaId, ownerId } })) throw new HttpError(404, 'NOT_FOUND', 'Area not found.');
  if (input.goalId && !await tx.goal.findFirst({ where: { id: input.goalId, ownerId } })) throw new HttpError(404, 'NOT_FOUND', 'Goal not found.');
};
const mapInput = (input: TaskInput) => ({
  titleFa: input.title['fa-IR'], titleEn: input.title['en-US'], description: input.description, reason: input.reason,
  status: input.status, priority: input.priority, areaId: input.areaId ?? null, goalId: input.goalId ?? null, estimatedMinutes: input.estimatedMinutes ?? null,
  deadline: input.deadline ? new Date(input.deadline) : null, scheduledStartAt: input.scheduledStartAt ? new Date(input.scheduledStartAt) : null, scheduledEndAt: input.scheduledEndAt ? new Date(input.scheduledEndAt) : null,
});
tasksRouter.get('/', async (request, response) => { response.json((await db.task.findMany({ where: { ownerId: request.session.userId! }, orderBy: { createdAt: 'desc' } })).map(serializeTask)); });
tasksRouter.get('/:id', async (request, response) => {
  const task = await db.task.findFirst({ where: { id: String(request.params.id), ownerId: request.session.userId! } });
  if (!task) throw new HttpError(404, 'NOT_FOUND', 'Task not found.');
  response.json(serializeTask(task));
});
tasksRouter.post('/', async (request, response) => {
  const input = taskInputSchema.parse(request.body); const ownerId = request.session.userId!;
  const row = await db.$transaction(async tx => {
    await validateLinks(tx, input, ownerId);
    const task = await tx.task.create({ data: { ...mapInput(input), ownerId, completedAt: input.status === 'done' ? new Date() : null } });
    await audit(tx, actorId(request), 'task.created', ownerId); return task;
  });
  publishToUser(ownerId, { type: 'task.created', actorUserId: actorId(request), entityId: row.id });
  response.status(201).json(serializeTask(row));
});
tasksRouter.patch('/:id', async (request, response) => {
  const ownerId = request.session.userId!;
  const row = await db.$transaction(async tx => {
    const existing = await tx.task.findFirst({ where: { id: String(request.params.id), ownerId } });
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Task not found.');
    const input = taskInputSchema.parse({ ...serializeTask(existing), ...request.body });
    await validateLinks(tx, input, ownerId);
    const task = await tx.task.update({ where: { id: existing.id }, data: { ...mapInput(input), completedAt: input.status === 'done' ? existing.completedAt ?? new Date() : null } });
    if (task.goalId !== existing.goalId) await tx.goal.updateMany({ where: { ownerId, nextActionId: task.id }, data: { nextActionId: null } });
    await audit(tx, actorId(request), 'task.updated', ownerId); return task;
  });
  publishToUser(ownerId, { type: 'task.updated', actorUserId: actorId(request), entityId: row.id });
  response.json(serializeTask(row));
});
tasksRouter.delete('/:id', async (request, response) => {
  const ownerId = request.session.userId!, id = String(request.params.id);
  await db.$transaction(async tx => {
    if (!await tx.task.findFirst({ where: { id, ownerId } })) throw new HttpError(404, 'NOT_FOUND', 'Task not found.');
    await tx.goal.updateMany({ where: { ownerId, nextActionId: id }, data: { nextActionId: null } });
    await tx.task.delete({ where: { id } }); await audit(tx, actorId(request), 'task.deleted', ownerId);
  });
  publishToUser(ownerId, { type: 'task.deleted', actorUserId: actorId(request), entityId: id }); response.status(204).end();
});
