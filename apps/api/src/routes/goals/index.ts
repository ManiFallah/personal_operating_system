import { Router, type Router as ExpressRouter } from 'express';
import { Prisma } from '@prisma/client';
import { goalInputSchema, type GoalInput } from '@personal-os/shared';
import { db } from '../../config/database.js';
import { HttpError } from '../../middleware/error-handler.js';
import { serializeGoal } from '../../services/serializers.js';
import { publishToUser } from '../../services/realtime.js';
import { actorId, audit } from '../../services/accounts.js';
export const goalsRouter: ExpressRouter = Router();
const mapInput = (input: GoalInput) => ({ titleFa: input.title['fa-IR'], titleEn: input.title['en-US'], description: input.description, status: input.status, horizon: input.horizon, parentId: input.parentId ?? null, areaId: input.areaId ?? null, nextActionId: input.nextActionId ?? null, targetDate: input.targetDate ? new Date(input.targetDate) : null });
const validateLinks = async (tx: Prisma.TransactionClient, input: GoalInput, ownerId: string, id?: string): Promise<void> => {
  if (input.areaId && !await tx.area.findFirst({ where: { id: input.areaId, ownerId } })) throw new HttpError(404, 'NOT_FOUND', 'Area not found.');
  let parentId = input.parentId; const seen = new Set<string>();
  while (parentId) {
    if (parentId === id || seen.has(parentId)) throw new HttpError(400, 'GOAL_CYCLE', 'A goal cannot become its own ancestor.');
    seen.add(parentId);
    const parent = await tx.goal.findFirst({ where: { id: parentId, ownerId } });
    if (!parent) throw new HttpError(404, 'NOT_FOUND', 'Parent goal not found.');
    parentId = parent.parentId;
  }
  if (input.nextActionId && !await tx.task.findFirst({ where: { id: input.nextActionId, ownerId, goalId: id ?? '__new__', status: { notIn: ['done', 'archived'] } } })) throw new HttpError(400, 'INVALID_NEXT_ACTION', 'Choose an active task belonging to this goal.');
};
goalsRouter.get('/', async (request, response) => {
  const ownerId = request.session.userId!; const [goals, tasks] = await Promise.all([db.goal.findMany({ where: { ownerId } }), db.task.findMany({ where: { ownerId } })]);
  response.json(goals.map(goal => serializeGoal(goal, tasks)));
});
goalsRouter.get('/:id', async (request, response) => {
  const ownerId = request.session.userId!; const goal = await db.goal.findFirst({ where: { id: String(request.params.id), ownerId } });
  if (!goal) throw new HttpError(404, 'NOT_FOUND', 'Goal not found.');
  response.json(serializeGoal(goal, await db.task.findMany({ where: { ownerId, goalId: goal.id } })));
});
goalsRouter.post('/', async (request, response) => {
  const input = goalInputSchema.parse(request.body); const ownerId = request.session.userId!;
  const goal = await db.$transaction(async tx => { await validateLinks(tx, input, ownerId); const result = await tx.goal.create({ data: { ...mapInput(input), ownerId } }); await audit(tx, actorId(request), 'goal.created', ownerId); return result; }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  publishToUser(ownerId, { type: 'goal.created', actorUserId: actorId(request), entityId: goal.id });
  response.status(201).json(serializeGoal(goal, []));
});
goalsRouter.patch('/:id', async (request, response) => {
  const ownerId = request.session.userId!;
  const goal = await db.$transaction(async tx => {
    const existing = await tx.goal.findFirst({ where: { id: String(request.params.id), ownerId } });
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Goal not found.');
    const input = goalInputSchema.parse({ ...serializeGoal(existing, []), ...request.body });
    await validateLinks(tx, input, ownerId, existing.id);
    const result = await tx.goal.update({ where: { id: existing.id }, data: mapInput(input) });
    await audit(tx, actorId(request), 'goal.updated', ownerId); return result;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  publishToUser(ownerId, { type: 'goal.updated', actorUserId: actorId(request), entityId: goal.id });
  response.json(serializeGoal(goal, await db.task.findMany({ where: { ownerId, goalId: goal.id } })));
});

goalsRouter.delete('/:id', async (request, response) => {
  const ownerId = request.session.userId!, id = String(request.params.id);
  await db.$transaction(async tx => {
    if (!await tx.goal.findFirst({ where: { id, ownerId } })) throw new HttpError(404, 'NOT_FOUND', 'Goal not found.');
    await tx.task.updateMany({ where: { ownerId, goalId: id }, data: { goalId: null } });
    await tx.goal.updateMany({ where: { ownerId, parentId: id }, data: { parentId: null } });
    await tx.goal.delete({ where: { id } }); await audit(tx, actorId(request), 'goal.deleted', ownerId);
  });
  publishToUser(ownerId, { type: 'goal.deleted', actorUserId: actorId(request), entityId: id }); response.status(204).end();
});
