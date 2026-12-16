import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (command, args) => execFileSync(command, args, { cwd: root, stdio: 'inherit' });

for (const file of ['vite.config.js', 'src/GameCard.jsx', 'src/leaderboard.js']) {
  if (!fs.existsSync(path.join(root, file))) throw new Error(`Required project file missing: ${file}`);
}
run(process.execPath, ['--test', 'tests/*.test.mjs']);
console.log('M92 Player unit smoke tests passed. Run npm run build separately for the production bundle.');
