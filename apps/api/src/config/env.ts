import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { webOriginSettingsSchema } from './web-origins.js';
config({ path: fileURLToPath(new URL('../../../../.env', import.meta.url)) });
const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(32),
  TRUST_PROXY: z.enum(['0', '1']).default('0'),
}).merge(webOriginSettingsSchema);
export const env = schema.parse(process.env);

export const allowedWebOrigins = new Set([env.WEB_ORIGIN, ...env.WEB_ALLOWED_ORIGINS]);
