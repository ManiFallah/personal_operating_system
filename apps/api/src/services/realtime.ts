import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
export interface RealtimeEvent { id: string; type: string; entityId?: string; actorUserId: string; targetUserId?: string; occurredAt: string }
const streams = new Set<{ userId: string; actorId: string; sid: string; response: Response }>();
export const subscribe = (userId: string, actorId: string, sid: string, response: Response): void => {
  const stream = { userId, actorId, sid, response }; streams.add(stream);
  response.on('close', () => streams.delete(stream));
};
export const publishToUser = (userId: string, event: Omit<RealtimeEvent, 'id' | 'occurredAt' | 'targetUserId'>): void => {
  const full: RealtimeEvent = { ...event, id: randomUUID(), occurredAt: new Date().toISOString(), targetUserId: userId };
  for (const stream of streams) if (stream.userId === userId && !stream.response.destroyed) {
    stream.response.write('id: '+full.id+'\nevent: update\ndata: '+JSON.stringify(full)+'\n\n');
  }
};
export const closeUserStreams = (userId: string): void => {
  for (const stream of streams) if (stream.userId === userId || stream.actorId === userId) stream.response.end();
};
export const closeSessionStreams = (sid: string): void => { for (const stream of streams) if (stream.sid === sid) stream.response.end(); };
export const closeAllStreams = (): void => { for (const stream of streams) stream.response.end(); };
