import { spawnSync } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

async function findTests(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return findTests(path);
    return entry.isFile() && entry.name.endsWith('.test.ts') ? [path] : [];
  }));
  return nested.flat().sort();
}

const directory = resolve(process.argv[2] || '.');
const files = await findTests(directory);
if (files.length === 0) {
  console.error(`No TypeScript test files found under ${directory}`);
  process.exitCode = 1;
} else {
  for (const file of files) {
    const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', file], {
      stdio: 'inherit',
    });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      process.exitCode = result.status ?? 1;
      break;
    }
  }
}
