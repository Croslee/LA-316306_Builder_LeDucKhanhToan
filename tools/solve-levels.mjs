import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLevel } from '../src/core/levelParser.js';
import { solveLevel, estimateDifficulty } from '../src/core/solver.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const levelsDir = path.join(rootDir, 'levels');
const manifestPath = path.join(levelsDir, 'index.json');

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

console.log('=== LEVEL SOLVER & DIFFICULTY REPORT ===\n');

let allPassed = true;
const rows = [];

for (const fileName of manifest.levels) {
  const fullPath = path.join(levelsDir, fileName);
  const raw = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
  const parsed = parseLevel(raw);

  if (parsed.validationErrors.length > 0) {
    allPassed = false;
    console.error(`[FAIL] ${fileName}: ${parsed.validationErrors.join(' | ')}`);
    continue;
  }

  const result = solveLevel(parsed);
  const diff = estimateDifficulty(parsed, 400);

  if (!result.solvable) {
    allPassed = false;
  }

  rows.push({
    File: fileName,
    Name: parsed.name,
    Grid: `${parsed.rows}x${parsed.cols}`,
    Tiles: parsed.tileCount,
    Colors: Object.keys(parsed.colorCounts).length,
    Solvable: result.solvable ? 'YES' : `NO (${result.reason})`,
    'Moves': result.minMovesToWin ?? '-',
    'PeakTray': result.peakTrayInSolution ?? '-',
    'RandWin%': `${diff.randomWinRate}%`,
    Nodes: result.nodesVisited
  });
}

console.table(rows);

if (!allPassed) {
  console.error('\n[ERROR] Có màn chơi không hợp lệ hoặc không giải được!');
  process.exit(1);
}

console.log('\n[OK] Tất cả các màn chơi đều hợp lệ và giải được 100%.');
