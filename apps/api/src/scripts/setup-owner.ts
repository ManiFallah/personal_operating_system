import '../config/env.js';
import { input, password } from '@inquirer/prompts';
import { defaultPreferences } from '@personal-os/shared';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { db } from '../config/database.js';
import { hashPassword } from '../services/password.js';
try {
  if (await db.user.count()) throw new Error('An owner already exists. Setup never overwrites accounts.');
  const email = z.string().email().parse((await input({ message: 'Owner email:' })).toLowerCase());
  const name = (await input({ message: 'Display name:', default: 'مانی' })).trim() || 'مانی';
  const secret = await password({ message: 'Password (at least 12 characters):', mask: '*' });
  if (secret.length < 12 || secret.length > 256) throw new Error('Use a password between 12 and 256 characters.');
  if (secret !== await password({ message: 'Confirm password:', mask: '*' })) throw new Error('Passwords do not match.');
  const owner = await db.$transaction(async tx => {
    if (await tx.user.count()) throw new Error('An owner already exists.');
    const created = await tx.user.create({ data: { email, name, role: 'owner', passwordHash: await hashPassword(secret), preferences: defaultPreferences } });
    // Adopt only legacy unowned rows; do not remove or replace existing content.
    await tx.area.updateMany({ where: { ownerId: null }, data: { ownerId: created.id } });
    await tx.goal.updateMany({ where: { ownerId: null }, data: { ownerId: created.id } });
    await tx.task.updateMany({ where: { ownerId: null }, data: { ownerId: created.id } });
    return created;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  console.log('Owner created: ' + owner.email + '. You can now sign in.');
} catch (error) { console.error(error instanceof Error ? error.message : 'Owner setup failed.'); process.exitCode = 1; }
finally { await db.$disconnect(); }
