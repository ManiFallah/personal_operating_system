import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
const destination = new URL('../.env', import.meta.url);
try {
  await readFile(destination);
  console.log('.env already exists; preserved existing configuration.');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  const template = await readFile(new URL('../.env.example', import.meta.url), 'utf8');
  await writeFile(destination, template.replace('replace-with-a-random-secret-at-least-32-characters', randomBytes(48).toString('hex')), {encoding:'utf8',flag:'wx'});
  console.log('Created .env with a random session secret.');
}
