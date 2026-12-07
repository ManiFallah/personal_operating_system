import type { User, Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { User as PublicUser, AdminUser } from '@personal-os/shared';
import { db } from '../config/database.js';
import { HttpError } from '../middleware/error-handler.js';

export const actorId = (request: Request): string => request.session.originalUserId ?? request.session.userId!;
export const publicUser = (user: User, impersonating = false): PublicUser => ({
  id: user.id, email: user.email, name: user.name, role: user.role as PublicUser['role'],
  status: user.status as PublicUser['status'], mustChangePassword: user.mustChangePassword,
  lastLoginAt: user.lastLoginAt?.toISOString() ?? null, impersonating,
});
export const adminUser = (user: User): AdminUser => ({ ...publicUser(user), createdAt: user.createdAt.toISOString() });
export const audit = async (tx: Prisma.TransactionClient, actorUserId: string, action: string, targetUserId?: string): Promise<void> => {
  await tx.auditLog.create({ data: { actorUserId, action, targetUserId } });
};
export const revokeSessions = async (tx: Prisma.TransactionClient, userId: string, exceptSid?: string): Promise<void> => {
  await tx.$executeRaw`DELETE FROM "session" WHERE (sess->>'userId' = ${userId} OR sess->>'originalUserId' = ${userId}) AND sid <> ${exceptSid ?? ''}`;
};
export const lockOwners = async (tx: Prisma.TransactionClient): Promise<void> => {
  // Serialize account lifecycle operations so concurrent demotions cannot remove all owners.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(173621, 1)`;
};
export const assertOwnerRemains = async (tx: Prisma.TransactionClient, existing: User, role: string, status: string): Promise<void> => {
  if (existing.role === 'owner' && existing.status === 'active' && (role !== 'owner' || status !== 'active')) {
    if (await tx.user.count({ where: { role: 'owner', status: 'active' } }) <= 1)
      throw new HttpError(400, 'LAST_OWNER', 'At least one active owner is required.');
  }
};
export const validateSession = async (request: Request): Promise<User | null> => {
  const session = request.session;
  if (!session.userId) return null;
  const user = await db.user.findUnique({ where: { id: session.userId } });
  if (!user || user.status !== 'active' || (session.authVersion ?? 0) !== user.authVersion) return null;
  if (session.originalUserId) {
    const original = await db.user.findUnique({ where: { id: session.originalUserId } });
    if (!original || original.role !== 'owner' || original.status !== 'active' || original.mustChangePassword ||
      (session.originalAuthVersion ?? 0) !== original.authVersion) return null;
  }
  return user;
};
