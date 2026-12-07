import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { availableParallelism } from 'node:os';

const root = fileURLToPath(new URL('../', import.meta.url));
const run = promisify(execFile);
async function* sources(directory) {
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* sources(file);
    else if (/\.m?js$/.test(entry.name)) yield file;
  }
}
const pending = [];
for (const folder of ['assets', 'scripts'])
  for await (const file of sources(path.join(root, folder))) pending.push(file);
let cursor = 0;
await Promise.all(Array.from({ length: Math.min(availableParallelism(), pending.length) }, async () => {
  while (cursor < pending.length)
    await run(process.execPath, ['--check', pending[cursor++]], { cwd: root });
}));
const result = await run(process.execPath, ['scripts/validate-site.mjs'], { cwd: root });
process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
