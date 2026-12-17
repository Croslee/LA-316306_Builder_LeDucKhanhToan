import {
  CELL_EMPTY,
  isTileCell,
  isHiddenTile,
  isKeyTile,
  isLockedTile,
  getTileColor
} from './levelParser.js';
import { getAvailableTiles } from './pathfinder.js';

/**
 * Strip hidden (?) cover for search (revealing is a free 1-tap action),
 * while preserving Key (k*) and Lock (L*) tokens so lock constraints are enforced exactly.
 */
function normalizeGridForSearch(grid) {
  return grid.map((row) =>
    row.map((cell) => (isHiddenTile(cell) ? getTileColor(cell) : cell))
  );
}

/**
 * Solve a parsed level using heuristic DFS with:
 * 1. Exact board-state memoization (deadStates, encoding lock/key tokens).
 * 2. Exact Lock & Key enforcement (L* cannot be taken until a k* is collected).
 * 3. Early lookahead pruning at trayTotal === capacity - 1.
 * 4. Smart move scoring: Match-3 (+100) > Key unlock (+50) > Pair (+35) > Unlocks upper tile (+8).
 */
export function solveLevel(parsedLevel, options = {}) {
  const maxNodes = options.maxNodes ?? 250000;

  if (parsedLevel.validationErrors.length > 0) {
    return {
      solvable: false,
      reason: 'INVALID_LEVEL',
      errors: parsedLevel.validationErrors,
      nodesVisited: 0,
      solution: null,
      peakTrayInSolution: 0
    };
  }

  const rows = parsedLevel.rows;
  const cols = parsedLevel.cols;
  const capacity = parsedLevel.trayCapacity;
  const grid = normalizeGridForSearch(parsedLevel.grid);
  const trayCounts = {};
  let trayTotal = 0;
  let remaining = parsedLevel.tileCount;

  const deadStates = new Set();
  const path = [];
  let nodesVisited = 0;
  let aborted = false;
  let peakTray = 0;

  function boardKey() {
    let s = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        s += grid[r][c] + ',';
      }
    }
    return s;
  }

  function scoreMove(m) {
    const token = grid[m.r][m.c];
    const color = getTileColor(token);
    const countInTray = trayCounts[color] || 0;
    let score = 0;
    if (countInTray === 2) score += 100;
    else if (countInTray === 1) score += 35;

    if (isKeyTile(token)) score += 50;

    if (m.r > 0 && isTileCell(grid[m.r - 1][m.c])) {
      score += 8;
    }
    return score;
  }

  function dfs(currentPeak) {
    if (remaining === 0 && trayTotal === 0) {
      peakTray = currentPeak;
      return true;
    }

    if (nodesVisited >= maxNodes) {
      aborted = true;
      return false;
    }
    nodesVisited++;

    const key = boardKey();
    if (deadStates.has(key)) {
      return false;
    }

    const { availableList } = getAvailableTiles(grid);
    // Filter out currently locked (L*) tiles
    let candidates = availableList.filter((m) => !isLockedTile(grid[m.r][m.c]));
    if (candidates.length === 0) {
      deadStates.add(key);
      return false;
    }

    // Early Lookahead Pruning at trayTotal === capacity - 1
    if (trayTotal === capacity - 1) {
      candidates = candidates.filter((m) => (trayCounts[getTileColor(grid[m.r][m.c])] || 0) === 2);
      if (candidates.length === 0) {
        deadStates.add(key);
        return false;
      }
    } else {
      candidates.sort((a, b) => scoreMove(b) - scoreMove(a));
    }

    for (let i = 0; i < candidates.length; i++) {
      const { r, c } = candidates[i];
      const origToken = grid[r][c];
      const color = getTileColor(origToken);
      const prevCount = trayCounts[color] || 0;
      const newCountAfterInsert = prevCount + 1;
      const trayAfterInsert = trayTotal + 1;

      let nextCount = newCountAfterInsert;
      let nextTotal = trayAfterInsert;
      if (newCountAfterInsert === 3) {
        nextCount = 0;
        nextTotal -= 3;
      }

      if (nextTotal >= capacity) {
        continue;
      }

      // Apply move
      grid[r][c] = CELL_EMPTY;
      const unlockedBackup = [];
      if (isKeyTile(origToken)) {
        for (let rr = 0; rr < rows; rr++) {
          for (let cc = 0; cc < cols; cc++) {
            if (isLockedTile(grid[rr][cc])) {
              unlockedBackup.push({ r: rr, c: cc, token: grid[rr][cc] });
              grid[rr][cc] = getTileColor(grid[rr][cc]);
            }
          }
        }
      }

      trayCounts[color] = nextCount;
      trayTotal = nextTotal;
      remaining--;
      path.push({ r, c, color });

      const nextPeak = Math.max(currentPeak, trayAfterInsert);
      if (dfs(nextPeak)) {
        return true;
      }

      // Backtrack
      path.pop();
      remaining++;
      trayTotal = trayTotal + (newCountAfterInsert === 3 ? 2 : -1);
      trayCounts[color] = prevCount;
      for (let u = 0; u < unlockedBackup.length; u++) {
        const b = unlockedBackup[u];
        grid[b.r][b.c] = b.token;
      }
      grid[r][c] = origToken;

      if (aborted) return false;
    }

    deadStates.add(key);
    return false;
  }

  const solved = dfs(0);
  const hiddenExtra = parsedLevel.hiddenCount || 0;
  return {
    solvable: solved,
    reason: solved ? 'SOLVED' : aborted ? 'NODE_LIMIT' : 'UNSOLVABLE',
    nodesVisited,
    solution: solved ? path : null,
    minMovesToWin: solved ? path.length + hiddenExtra : null,
    peakTrayInSolution: solved ? peakTray : null
  };
}

/**
 * Estimate difficulty via Monte Carlo random legal playouts (deterministic PRNG).
 */
export function estimateDifficulty(parsedLevel, trials = 300) {
  let seed = (parsedLevel.levelId || 1) * 2654435761;
  function rand() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  let wins = 0;
  let totalPeakTray = 0;

  for (let t = 0; t < trials; t++) {
    const grid = normalizeGridForSearch(parsedLevel.grid);
    const trayCounts = {};
    let trayTotal = 0;
    let remaining = parsedLevel.tileCount;
    let peak = 0;

    while (remaining > 0) {
      const { availableList } = getAvailableTiles(grid);
      const legal = availableList.filter((m) => !isLockedTile(grid[m.r][m.c]));
      if (legal.length === 0) break;

      const pick = legal[Math.floor(rand() * legal.length)];
      const origToken = grid[pick.r][pick.c];
      const color = getTileColor(origToken);
      grid[pick.r][pick.c] = CELL_EMPTY;
      remaining--;

      if (isKeyTile(origToken)) {
        for (let rr = 0; rr < grid.length; rr++) {
          for (let cc = 0; cc < grid[0].length; cc++) {
            if (isLockedTile(grid[rr][cc])) {
              grid[rr][cc] = getTileColor(grid[rr][cc]);
            }
          }
        }
      }

      const c = (trayCounts[color] || 0) + 1;
      trayTotal++;
      if (trayTotal > peak) peak = trayTotal;

      if (c === 3) {
        trayCounts[color] = 0;
        trayTotal -= 3;
      } else {
        trayCounts[color] = c;
      }

      if (trayTotal >= parsedLevel.trayCapacity) {
        break;
      }
    }

    totalPeakTray += peak;
    if (remaining === 0 && trayTotal === 0) {
      wins++;
    }
  }

  const randomWinRate = Math.round((wins / trials) * 1000) / 10;
  return {
    trials,
    randomWinRate,
    avgPeakTray: Math.round((totalPeakTray / trials) * 10) / 10,
    label: classifyDifficulty(randomWinRate)
  };
}

export function classifyDifficulty(randomWinRate) {
  if (randomWinRate >= 70) return 'Dễ';
  if (randomWinRate >= 30) return 'Trung bình';
  if (randomWinRate >= 5) return 'Khó';
  return 'Rất khó';
}
