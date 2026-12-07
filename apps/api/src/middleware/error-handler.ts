import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof ZodError) { response.status(400).json({ error: 'VALIDATION_ERROR', message: error.issues[0]?.message || 'Invalid input.', details: error.flatten() }); return; }
  if (error instanceof HttpError) { response.status(error.status).json({ error: error.code, message: error.message }); return; }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') { response.status(404).json({ error: 'NOT_FOUND', message: 'Item not found.' }); return; }
    if (error.code === 'P2034') { response.status(409).json({ error: 'CONFLICT', message: 'The item changed. Please try again.' }); return; }
    if (error.code === 'P2002') { response.status(409).json({ error: 'CONFLICT', message: 'This item already exists.' }); return; }
  }
  if (error instanceof SyntaxError && 'status' in error && error.status === 400) { response.status(400).json({ error: 'INVALID_JSON', message: 'Invalid JSON.' }); return; }
  console.error(error instanceof Error ? error.message : 'Unexpected API failure');
  response.status(500).json({ error: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' });
};
