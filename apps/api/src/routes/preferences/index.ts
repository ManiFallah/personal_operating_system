import { Router, type Router as ExpressRouter } from 'express';
import { preferencesSchema } from '@personal-os/shared';
import { publishToUser } from '../../services/realtime.js';
import { db } from '../../config/database.js';
import { actorId, audit } from '../../services/accounts.js';
export const preferencesRouter: ExpressRouter = Router();
preferencesRouter.get('/', async (request, response) => {
  const user = await db.user.findUniqueOrThrow({ where: { id: request.session.userId! } });
  response.json(preferencesSchema.parse(user.preferences));
});
preferencesRouter.patch('/', async (request, response) => {
  const preferences = preferencesSchema.parse(request.body), ownerId = request.session.userId!;
  await db.$transaction(async tx => {
    await tx.user.update({ where: { id: ownerId }, data: { preferences } });
    await audit(tx, actorId(request), 'preferences.updated', ownerId);
  });
  publishToUser(ownerId, { type: 'preferences.updated', actorUserId: actorId(request), entityId: ownerId });
  response.json(preferences);
});
