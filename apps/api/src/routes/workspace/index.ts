import { Router, type Router as ExpressRouter } from 'express';
import { db } from '../../config/database.js';
import { preferencesSchema } from '@personal-os/shared';
import { serializeTask, serializeGoal, serializeArea } from '../../services/serializers.js';
export const workspaceRouter: ExpressRouter = Router();
workspaceRouter.get('/', async (request, response) => {
  const ownerId = request.session.userId!;
  const [tasks, goals, areas, owner] = await Promise.all([
    db.task.findMany({ where: { ownerId }, orderBy: { createdAt: 'desc' } }),
    db.goal.findMany({ where: { ownerId }, orderBy: { createdAt: 'asc' } }),
    db.area.findMany({ where: { ownerId }, orderBy: { createdAt: 'asc' } }),
    db.user.findUniqueOrThrow({ where: { id: ownerId } }),
  ]);
  response.json({ tasks: tasks.map(serializeTask), goals: goals.map(goal => serializeGoal(goal, tasks)), areas: areas.map(serializeArea), preferences: preferencesSchema.parse(owner.preferences) });
});
