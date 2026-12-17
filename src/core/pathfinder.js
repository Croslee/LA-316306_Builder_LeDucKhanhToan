import { CELL_EMPTY, isTileCell } from './levelParser.js';

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1]
];

/**
 * Bottom-Exit BFS (Car Match rule):
 * Only the bottom edge (row === rows - 1) is open toward the 7-slot tray.
 * Top, left, and right edges are closed walls.
 * Returns a Uint8Array (size rows * cols) where 1 means that EMPTY cell
 * has an unobstructed 4-way path down to the bottom row.
 */
export function computeReachableEmpty(grid) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const reachable = new Uint8Array(rows * cols);
  if (rows === 0 || cols === 0) return reachable;

  const queue = [];
  const bottomRow = rows - 1;

  for (let c = 0; c < cols; c++) {
    if (grid[bottomRow][c] === CELL_EMPTY) {
      const idx = bottomRow * cols + c;
      if (!reachable[idx]) {
        reachable[idx] = 1;
        queue.push(bottomRow, c);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const r = queue[head++];
    const c = queue[head++];

    for (let d = 0; d < 4; d++) {
      const nr = r + DIRS[d][0];
      const nc = c + DIRS[d][1];
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (grid[nr][nc] !== CELL_EMPTY) continue;
      const nIdx = nr * cols + nc;
      if (!reachable[nIdx]) {
        reachable[nIdx] = 1;
        queue.push(nr, nc);
      }
    }
  }

  return reachable;
}

/**
 * Determine which TILE cells can currently be tapped (Bottom-Exit rule):
 * A tile is available if it is on the bottom row (r === rows - 1) OR
 * adjacent (4-way) to at least one EMPTY cell that reaches the bottom row.
 */
export function getAvailableTiles(grid) {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const reachableEmpty = computeReachableEmpty(grid);
  const availableMask = new Uint8Array(rows * cols);
  const availableList = [];
  const bottomRow = rows - 1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (!isTileCell(cell)) continue;

      let canExit = r === bottomRow;

      if (!canExit) {
        for (let d = 0; d < 4; d++) {
          const nr = r + DIRS[d][0];
          const nc = c + DIRS[d][1];
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          if (reachableEmpty[nr * cols + nc] === 1) {
            canExit = true;
            break;
          }
        }
      }

      if (canExit) {
        availableMask[r * cols + c] = 1;
        availableList.push({ r, c, color: cell });
      }
    }
  }

  return { availableMask, availableList, reachableEmpty };
}
