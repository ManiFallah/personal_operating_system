import { Router, type Router as ExpressRouter } from 'express';
import { areaInputSchema } from '@personal-os/shared';
import { db } from '../../config/database.js';
import { HttpError } from '../../middleware/error-handler.js';
import { serializeArea } from '../../services/serializers.js';
import { publishToUser } from '../../services/realtime.js';
import { actorId, audit } from '../../services/accounts.js';
export const areasRouter: ExpressRouter = Router();
areasRouter.get('/', async (request, response) => response.json((await db.area.findMany({ where: { ownerId: request.session.userId! } })).map(serializeArea)));
areasRouter.get('/:id', async (request, response) => {
  const row = await db.area.findFirst({ where: { id: String(request.params.id), ownerId: request.session.userId! } });
  if (!row) throw new HttpError(404, 'NOT_FOUND', 'Area not found.');
  response.json(serializeArea(row));
});
areasRouter.post('/', async (request, response) => {
  const input = areaInputSchema.parse(request.body), ownerId = request.session.userId!;
  const row = await db.$transaction(async tx => {
    const area = await tx.area.create({ data: { ownerId, nameFa: input.name['fa-IR'], nameEn: input.name['en-US'], color: input.color, archived: input.archived } });
    await audit(tx, actorId(request), 'area.created', ownerId); return area;
  });
  publishToUser(ownerId, { type: 'area.created', actorUserId: actorId(request), entityId: row.id });
  response.status(201).json(serializeArea(row));
});
areasRouter.patch('/:id', async (request, response) => {
  const ownerId = request.session.userId!;
  const row = await db.$transaction(async tx => {
    const existing = await tx.area.findFirst({ where: { id: String(request.params.id), ownerId } });
    if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Area not found.');
    const input = areaInputSchema.parse({ ...serializeArea(existing), ...request.body });
    const area = await tx.area.update({ where: { id: existing.id }, data: { nameFa: input.name['fa-IR'], nameEn: input.name['en-US'], color: input.color, archived: input.archived } });
    await audit(tx, actorId(request), 'area.updated', ownerId); return area;
  });
  publishToUser(ownerId, { type: 'area.updated', actorUserId: actorId(request), entityId: row.id }); response.json(serializeArea(row));
});
areasRouter.delete('/:id', async (request, response) => {
  const ownerId = request.session.userId!, id = String(request.params.id);
  await db.$transaction(async tx => {
    if (!await tx.area.findFirst({ where: { id, ownerId } })) throw new HttpError(404, 'NOT_FOUND', 'Area not found.');
    await tx.task.updateMany({ where: { ownerId, areaId: id }, data: { areaId: null } });
    await tx.goal.updateMany({ where: { ownerId, areaId: id }, data: { areaId: null } });
    await tx.area.delete({ where: { id } }); await audit(tx, actorId(request), 'area.deleted', ownerId);
  });
  publishToUser(ownerId, { type: 'area.deleted', actorUserId: actorId(request), entityId: id }); response.status(204).end();
});
