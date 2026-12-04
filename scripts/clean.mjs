import { rm } from 'node:fs/promises';
for (const target of ['dist', 'coverage']) {
  await rm(new URL(`../${target}`, import.meta.url), { recursive: true, force: true });
}
console.log('Removed generated build and coverage folders.');
