import { z } from 'zod';

// Configuration accepts origins only: no credentials, paths, queries or wildcards.
const originSchema = z.string().trim().url().superRefine((value, context) => {
  let url: URL;
  try { url = new URL(value); } catch { return; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash || url.hostname.includes('*')) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Use an HTTP(S) origin such as http://localhost:3000, without credentials, a path, query or wildcard.' });
  }
}).transform(value => new URL(value).origin);

export const webOriginSettingsSchema = z.object({
  WEB_ORIGIN: originSchema.default('http://localhost:3000'),
  WEB_ALLOWED_ORIGINS: z.string().default('').transform(value => value.split(',').map(entry => entry.trim()).filter(Boolean)).pipe(z.array(originSchema)),
});
