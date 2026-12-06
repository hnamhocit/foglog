import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const [task, ...args] = process.argv.slice(2);
if (!['local', 'report', 'discover', 'import', 'sources', 'template'].includes(task)) throw new Error('Choose an asset task: local, report, discover, import, sources, or template.');
const run = (command, commandArgs) => {
  const result = spawnSync(command, commandArgs, { cwd: root, stdio: 'inherit', env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run('bun', ['run', 'data:generate']);
if (task === 'local') {
  run('node', ['scripts/index-local-dbd-assets.mjs']);
} else if (task === 'report') {
  run('node', ['scripts/asset-pipeline.mjs', 'report']);
  run('node', ['scripts/report-local-dbd-assets.mjs']);
} else {
  run('node', ['scripts/asset-pipeline.mjs', task, ...args]);
}
run('bun', ['run', 'db:sync-generated']);
run('bun', ['run', 'db:validate']);
run('bun', ['run', 'data:generate']);
