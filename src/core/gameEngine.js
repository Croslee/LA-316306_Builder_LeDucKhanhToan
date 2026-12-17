import {
  CELL_EMPTY,
  isTileCell,
  isHiddenTile,
  isKeyTile,
  isLockedTile,
  getTileColor
} from './levelParser.js';
import { getAvailableTiles } from './pathfinder.js';

export const STATUS_PLAYING = 'PLAYING';
export const STATUS_WON = 'WON';
export const STATUS_LOST = 'LOST';

/**
 * Pure, DOM-free Game Engine for Color Match – Grid Escape.
 * Supports Bottom-Exit BFS, Hidden (?) cover reveal on 1st tap,
 * Lock & Key (k unlocks all L), grouped tray insertion, and Match-3 before Lose check.
 */
export class GameEngine {
  constructor(parsedLevel) {
    if (!parsedLevel || parsedLevel.validationErrors?.length > 0) {
      const msg = parsedLevel?.validationErrors?.join('; ') || 'Invalid level';
      throw new Error(`Không thể khởi tạo màn chơi: ${msg}`);
    }
    this.level = parsedLevel;
    this.nextUid = 1;
    this.reset();
  }

  reset() {
    this.grid = this.level.grid.map((row) => [...row]);
    this.tray = [];
    this.status = STATUS_PLAYING;
    this.moves = 0;
    this.remainingTiles = this.level.tileCount;
    this.maxTrayUsed = 0;
    this._refreshAvailability();
  }

  _refreshAvailability() {
    const { availableMask, availableList } = getAvailableTiles(this.grid);
    this.availableMask = availableMask;
    this.availableList = availableList;
  }

  isAvailable(r, c) {
    if (r < 0 || r >= this.level.rows || c < 0 || c >= this.level.cols) {
      return false;
    }
    return this.availableMask[r * this.level.cols + c] === 1;
  }

  getState() {
    return {
      level: this.level,
      grid: this.grid,
      tray: this.tray,
      status: this.status,
      moves: this.moves,
      remainingTiles: this.remainingTiles,
      maxTrayUsed: this.maxTrayUsed,
      availableMask: this.availableMask,
      availableList: this.availableList
    };
  }

  tapTile(r, c) {
    if (this.status !== STATUS_PLAYING) {
      return { ok: false, reason: 'GAME_OVER', status: this.status };
    }

    if (r < 0 || r >= this.level.rows || c < 0 || c >= this.level.cols) {
      return { ok: false, reason: 'OUT_OF_BOUNDS', status: this.status };
    }

    const token = this.grid[r][c];
    if (!isTileCell(token)) {
      return { ok: false, reason: 'NOT_TILE', r, c, status: this.status };
    }

    // Locked block (L*): cannot be collected until a Key block (k*) is collected
    if (isLockedTile(token)) {
      return { ok: false, reason: 'LOCKED', r, c, status: this.status };
    }

    if (!this.isAvailable(r, c)) {
      return { ok: false, reason: 'BLOCKED', r, c, status: this.status };
    }

    // Hidden block (?*): 1st tap reveals the underlying color without moving into tray
    if (isHiddenTile(token)) {
      const revealedColor = getTileColor(token);
      this.grid[r][c] = revealedColor;
      this.moves++;
      return {
        ok: true,
        action: 'REVEAL',
        r,
        c,
        color: revealedColor,
        status: this.status,
        moves: this.moves,
        remainingTiles: this.remainingTiles
      };
    }

    const wasKey = isKeyTile(token);
    const color = getTileColor(token);

    // 1. Remove from grid
    this.grid[r][c] = CELL_EMPTY;
    this.remainingTiles--;
    this.moves++;

    // 1b. If this tile had a Key, unlock all Locked (L*) tiles on the board
    const unlockedCoords = [];
    if (wasKey) {
      for (let rr = 0; rr < this.level.rows; rr++) {
        for (let cc = 0; cc < this.level.cols; cc++) {
          if (isLockedTile(this.grid[rr][cc])) {
            this.grid[rr][cc] = getTileColor(this.grid[rr][cc]);
            unlockedCoords.push({ r: rr, c: cc });
          }
        }
      }
    }

    // 2. Insert into tray grouped next to existing same-color tiles
    const tileObj = { uid: this.nextUid++, color };
    let insertIndex = this.tray.length;
    for (let i = this.tray.length - 1; i >= 0; i--) {
      if (this.tray[i].color === color) {
        insertIndex = i + 1;
        break;
      }
    }
    this.tray.splice(insertIndex, 0, tileObj);
    if (this.tray.length > this.maxTrayUsed) {
      this.maxTrayUsed = this.tray.length;
    }

    const trayAfterInsert = this.tray.map((t) => ({ ...t }));

    // 3. Check Match-3 BEFORE checking Lose condition!
    const matchedIndices = [];
    for (let i = 0; i < this.tray.length; i++) {
      if (this.tray[i].color === color) {
        matchedIndices.push(i);
      }
    }

    let matched = false;
    let matchedItems = [];
    if (matchedIndices.length >= 3) {
      matched = true;
      const toRemove = matchedIndices.slice(0, 3);
      matchedItems = toRemove.map((idx) => ({ ...this.tray[idx] }));
      for (let i = toRemove.length - 1; i >= 0; i--) {
        this.tray.splice(toRemove[i], 1);
      }
    }

    // 4. Refresh path clearance for remaining tiles
    this._refreshAvailability();

    // 5. Evaluate Win / Lose (after Match-3 resolution)
    if (this.remainingTiles === 0 && this.tray.length === 0) {
      this.status = STATUS_WON;
    } else if (this.tray.length >= this.level.trayCapacity) {
      this.status = STATUS_LOST;
    }

    return {
      ok: true,
      action: 'COLLECT',
      r,
      c,
      tile: tileObj,
      wasKey,
      unlockedCoords,
      insertIndex,
      matched,
      matchedIndices: matched ? matchedIndices.slice(0, 3) : [],
      matchedItems,
      trayAfterInsert,
      trayAfterMatch: this.tray.map((t) => ({ ...t })),
      status: this.status,
      moves: this.moves,
      remainingTiles: this.remainingTiles
    };
  }
}
