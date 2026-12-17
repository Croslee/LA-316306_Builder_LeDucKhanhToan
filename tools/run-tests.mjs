import assert from 'node:assert/strict';
import { parseLevel } from '../src/core/levelParser.js';
import { getAvailableTiles } from '../src/core/pathfinder.js';
import { GameEngine, STATUS_PLAYING, STATUS_WON, STATUS_LOST } from '../src/core/gameEngine.js';
import { solveLevel } from '../src/core/solver.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('=== RUNNING CORE ENGINE UNIT TESTS (BOTTOM-EXIT BFS) ===\n');

test('levelParser detects color count not divisible by 3 with Vietnamese color name', () => {
  const parsed = parseLevel({
    levelId: 99,
    grid: ['G G', 'B B']
  });
  assert.ok(parsed.validationErrors.length >= 2);
  assert.ok(parsed.validationErrors[0].includes('Xanh lá'), 'Error message must use Vietnamese color name');
});

test('pathfinder Bottom-Exit BFS blocks top/side rows and ignores enclosed empty pocket', () => {
  const parsed = parseLevel({
    levelId: 98,
    grid: [
      'R R R',
      'R . B',
      'B B R'
    ]
  });
  const { availableMask } = getAvailableTiles(parsed.grid);
  // Top row (0, 0) must be BLOCKED (top edge is closed)
  assert.equal(availableMask[0 * 3 + 0], 0, 'Top row tile must be blocked');
  // Middle row (1, 2) next to enclosed empty must be BLOCKED
  assert.equal(availableMask[1 * 3 + 2], 0, 'Interior tile next to enclosed empty must be blocked');
  // Bottom row (2, 0) must be AVAILABLE
  assert.equal(availableMask[2 * 3 + 0], 1, 'Bottom row tile must be available');
});

test('pathfinder unlocks upper tile once bottom path opens upward', () => {
  const parsed = parseLevel({
    levelId: 97,
    grid: [
      'R G R',
      'B . B',
      'G . G'
    ]
  });
  const { availableMask } = getAvailableTiles(parsed.grid);
  // Empty path (2,1) -> (1,1) reaches bottom row -> unlocks (0,1) G!
  assert.equal(availableMask[0 * 3 + 1], 1, 'Tile connected to bottom via empty column must unlock');
  // (0,0) R is not adjacent to any reachable empty cell -> still BLOCKED
  assert.equal(availableMask[0 * 3 + 0], 0, 'Top corner without empty path must stay blocked');
});

test('GameEngine rejects tapping a blocked upper tile without mutating state', () => {
  const parsed = parseLevel({
    levelId: 96,
    grid: [
      'B B B',
      'R R R'
    ]
  });
  const engine = new GameEngine(parsed);
  const res = engine.tapTile(0, 1);
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'BLOCKED');
  assert.equal(engine.moves, 0);
  assert.equal(engine.remainingTiles, 6);
});

test('GameEngine resolves Match-3 BEFORE checking Lose on 7th tray tile', () => {
  // 2 rows x 7 cols, bottom row has 7 immediately available tiles
  const parsed = parseLevel({
    levelId: 95,
    trayCapacity: 7,
    grid: [
      'G G G Y B . .',
      'R R B B Y Y R'
    ]
  });
  const engine = new GameEngine(parsed);
  // Pick 6 non-matching tiles from bottom row: 2R, 2B, 2Y
  engine.tapTile(1, 0); // R (1)
  engine.tapTile(1, 1); // R (2)
  engine.tapTile(1, 2); // B (3)
  engine.tapTile(1, 3); // B (4)
  engine.tapTile(1, 4); // Y (5)
  engine.tapTile(1, 5); // Y (6)
  assert.equal(engine.tray.length, 6);
  assert.equal(engine.status, STATUS_PLAYING);

  // Pick 7th tile: R at (1,6) -> immediately matches 3x R -> tray drops to 4!
  const seventh = engine.tapTile(1, 6);
  assert.equal(seventh.ok, true);
  assert.equal(seventh.matched, true);
  assert.equal(engine.tray.length, 4);
  assert.equal(engine.status, STATUS_PLAYING, 'Must NOT lose when 7th tile completes a Match-3');
});

test('GameEngine detects LOST when tray fills to 7 without Match-3', () => {
  const validParsed = parseLevel({
    levelId: 94,
    trayCapacity: 7,
    grid: [
      'R B Y G P C .',
      'R B Y G P C .',
      'R B Y G P C .'
    ]
  });
  const engine = new GameEngine(validParsed);
  engine.tapTile(2, 0); // R (1) -> opens (1,0) R
  engine.tapTile(2, 1); // B (2)
  engine.tapTile(2, 2); // Y (3)
  engine.tapTile(2, 3); // G (4)
  engine.tapTile(2, 4); // P (5)
  engine.tapTile(2, 5); // C (6)
  const res = engine.tapTile(1, 0); // R (2nd R, total 7, no match)
  assert.equal(res.status, STATUS_LOST);
  assert.equal(engine.status, STATUS_LOST);
});

test('GameEngine detects WON when all tiles cleared and reset restores state', () => {
  const parsed = parseLevel({
    levelId: 93,
    grid: ['R R R']
  });
  const engine = new GameEngine(parsed);
  engine.tapTile(0, 0);
  engine.tapTile(0, 1);
  const winRes = engine.tapTile(0, 2);
  assert.equal(winRes.status, STATUS_WON);
  assert.equal(engine.remainingTiles, 0);
  assert.equal(engine.tray.length, 0);

  engine.reset();
  assert.equal(engine.status, STATUS_PLAYING);
  assert.equal(engine.remainingTiles, 3);
  assert.equal(engine.moves, 0);
});

test('Solver finds solution for valid bottom-exit level and detects unsolvable level', () => {
  const solvableLvl = parseLevel({
    levelId: 92,
    trayCapacity: 7,
    grid: [
      'R B R',
      'B R B'
    ]
  });
  const r1 = solveLevel(solvableLvl);
  assert.equal(r1.solvable, true);
  assert.equal(r1.minMovesToWin, 6);

  // Provably unsolvable with trayCapacity = 3: vertical 1-wide shaft forces R -> B -> Y from bottom up -> LOST
  const unsolvableLvl = parseLevel({
    levelId: 91,
    trayCapacity: 3,
    grid: [
      '# R #',
      '# B #',
      '# Y #',
      '# R #',
      '# B #',
      '# Y #',
      '# R #',
      '# B #',
      '# Y #'
    ]
  });
  const r2 = solveLevel(unsolvableLvl);
  assert.equal(r2.solvable, false);
});

test('Hidden block (?): 1st tap reveals color without using tray, 2nd tap collects', () => {
  const parsed = parseLevel({
    levelId: 90,
    trayCapacity: 7,
    grid: ['?R R R']
  });
  assert.equal(parsed.validationErrors.length, 0);
  assert.equal(parsed.hiddenCount, 1);

  const engine = new GameEngine(parsed);
  // 1st tap on (0,0) -> REVEAL only, tray still 0
  const r1 = engine.tapTile(0, 0);
  assert.equal(r1.ok, true);
  assert.equal(r1.action, 'REVEAL');
  assert.equal(r1.color, 'R');
  assert.equal(engine.tray.length, 0);
  assert.equal(engine.remainingTiles, 3);
  assert.equal(engine.moves, 1);

  // 2nd tap on (0,0) -> COLLECT into tray
  const r2 = engine.tapTile(0, 0);
  assert.equal(r2.ok, true);
  assert.equal(r2.action, 'COLLECT');
  assert.equal(engine.tray.length, 1);
  assert.equal(engine.remainingTiles, 2);

  // Collect remaining two R -> WON
  engine.tapTile(0, 1);
  const rWin = engine.tapTile(0, 2);
  assert.equal(rWin.status, STATUS_WON);

  const solved = solveLevel(parsed);
  assert.equal(solved.solvable, true);
  assert.equal(solved.minMovesToWin, 4);
});

test('Lock & Key: locked tile cannot be tapped until key tile is collected', () => {
  const parsed = parseLevel({
    levelId: 89,
    trayCapacity: 7,
    grid: [
      'LR R R',
      'kB B B'
    ]
  });
  assert.equal(parsed.validationErrors.length, 0);
  assert.equal(parsed.keyCount, 1);
  assert.equal(parsed.lockCount, 1);

  const engine = new GameEngine(parsed);
  // Trying to tap locked tile (0,0) -> LOCKED
  const lockedAttempt = engine.tapTile(0, 0);
  assert.equal(lockedAttempt.ok, false);
  assert.equal(lockedAttempt.reason, 'LOCKED');

  // Collect key tile (1,0) kB -> unlocks (0,0) LR -> becomes R!
  const keyRes = engine.tapTile(1, 0);
  assert.equal(keyRes.ok, true);
  assert.equal(keyRes.wasKey, true);
  assert.equal(keyRes.unlockedCoords.length, 1);
  assert.equal(engine.grid[0][0], 'R');

  // Now (0,0) R is unlocked and available (since (1,0) is empty!)
  const unlockedTap = engine.tapTile(0, 0);
  assert.equal(unlockedTap.ok, true);
});

test('Lock & Key validation and deadlock detection in Solver', () => {
  // Missing key -> parser error
  const noKey = parseLevel({
    levelId: 88,
    grid: ['LR R R']
  });
  assert.ok(noKey.validationErrors.some((e) => e.includes('thiếu khối Chìa')));

  // Deadlock: Key kR is trapped directly above Lock LR in a 1-wide shaft
  const deadlock = parseLevel({
    levelId: 87,
    trayCapacity: 7,
    grid: [
      '# R #',
      '# kR #',
      '# LR #'
    ]
  });
  assert.equal(deadlock.validationErrors.length, 0);
  const solved = solveLevel(deadlock);
  assert.equal(solved.solvable, false, 'Deadlock where Lock blocks Key must be unsolvable');
});

console.log(`\nTotal passed: ${passed}`);
