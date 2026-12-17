import {
  CELL_EMPTY,
  CELL_WALL,
  DEFAULT_PALETTE,
  isTileCell,
  isHiddenTile,
  isKeyTile,
  isLockedTile,
  getTileColor,
  parseLevel
} from '../core/levelParser.js';
import { solveLevel, estimateDifficulty } from '../core/solver.js';

const FIXED_COLS = 7;
const MIN_ROWS = 3;
const MAX_ROWS = 8;
const MAX_UNDO = 50;
const EDITOR_COLORS = ['R', 'B', 'Y', 'G', 'P', 'C'];

const BRUSH_HIDDEN = '?';
const BRUSH_KEY = 'k';
const BRUSH_LOCK = 'L';

const SVG_UNDO = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M9 14L4 9l5-5"></path>
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"></path>
  </svg>
`;

const SVG_ERASER = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20 20H7L3 16a2.1 2.1 0 0 1 0-3l9.5-9.5a2.1 2.1 0 0 1 3 0l5 5a2.1 2.1 0 0 1 0 3L13 19"></path>
    <path d="M6 10l8 8"></path>
  </svg>
`;

const SVG_KEY = `
  <svg class="tile-badge-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="7.5" cy="15.5" r="4.5"></circle>
    <path d="M11 12l9-9"></path>
    <path d="M17 6l2.5 2.5"></path>
    <path d="M14.5 8.5l2 2"></path>
  </svg>
`;

const SVG_LOCK = `
  <svg class="tile-badge-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="4" y="11" width="16" height="10" rx="2"></rect>
    <path d="M8 11V7a4 4 0 0 1 8 0v4"></path>
  </svg>
`;

export class LevelEditor {
  constructor(elements, callbacks) {
    this.el = elements;
    this.cb = callbacks;
    this.rows = 4;
    this.cols = FIXED_COLS;
    this.selectedBrush = 'R';
    this.isPointerDown = false;
    this.strokeSaved = false;
    this.editingLevelId = null;
    this.grid = this._createEmptyGrid(this.rows, this.cols);
    this.undoStack = [];

    this._bindEvents();
    this._renderToolbars();
    this.render();
  }

  _createEmptyGrid(rows, cols) {
    return Array.from({ length: rows }, () => Array(cols).fill(CELL_EMPTY));
  }

  _snapshot() {
    return {
      rows: this.rows,
      grid: this.grid.map((r) => [...r])
    };
  }

  _pushUndo() {
    this.undoStack.push(this._snapshot());
    if (this.undoStack.length > MAX_UNDO) {
      this.undoStack.shift();
    }
    this._syncUndoButton();
  }

  undo() {
    if (this.undoStack.length === 0) return;
    this.cb.onClickSound?.();
    const prev = this.undoStack.pop();
    this.rows = prev.rows;
    this.grid = prev.grid;
    this.setStatus('');
    this.render();
  }

  _bindEvents() {
    this.el.btnRowsMinus.addEventListener('click', () => {
      if (this.rows <= MIN_ROWS) return;
      this.cb.onClickSound?.();
      this._pushUndo();
      this.rows--;
      this.grid = this.grid.slice(0, this.rows);
      this.setStatus('');
      this.render();
    });

    this.el.btnRowsPlus.addEventListener('click', () => {
      if (this.rows >= MAX_ROWS) return;
      this.cb.onClickSound?.();
      this._pushUndo();
      this.rows++;
      this.grid.push(Array(this.cols).fill(CELL_EMPTY));
      this.setStatus('');
      this.render();
    });

    window.addEventListener('pointerup', () => {
      this.isPointerDown = false;
      this.strokeSaved = false;
    });

    this.el.btnCheck.addEventListener('click', () => {
      this.cb.onClickSound?.();
      this.validateAndSolve();
    });

    this.el.btnSave.addEventListener('click', () => {
      this.cb.onClickSound?.();
      const check = this.validateAndSolve();
      if (!check.ok) return;
      const savedId = this.cb.onSaveLevel(check.rawLevel, this.editingLevelId !== null);
      this.editingLevelId = savedId;
      this.render();
      const num = this.cb.getDisplayNumber(savedId);
      this.setStatus(`Đã lưu Màn ${num}.`, 'ok');
    });

    this.el.btnDeleteLevel.addEventListener('click', () => {
      if (this.editingLevelId === null) return;
      this.cb.onClickSound?.();
      this.cb.onDeleteLevel(this.editingLevelId);
      this.cb.onBackToHub();
    });

    this.el.btnImportJson.addEventListener('click', () => {
      this.cb.onClickSound?.();
      this.el.fileInput.value = '';
      this.el.fileInput.click();
    });

    this.el.fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        this.importFromJsonText(text);
      } catch {
        this.setStatus('Không thể đọc file màn.', 'error');
      }
    });

    this.el.btnExportJson.addEventListener('click', () => {
      this.cb.onClickSound?.();
      const targetId = this.editingLevelId ?? this.cb.getNextLevelId();
      const raw = this.buildRawLevel(targetId);
      const blob = new Blob([JSON.stringify(raw, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const numStr = String(raw.levelId).padStart(2, '0');
      a.href = url;
      a.download = `level_${numStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      this.setStatus(`Đã xuất file level_${numStr}.json.`, 'ok');
    });

    this.el.btnBack.addEventListener('click', () => {
      this.cb.onClickSound?.();
      this.cb.onBackToHub();
    });
  }

  startNewLevel() {
    this.editingLevelId = null;
    this.rows = 4;
    this.grid = this._createEmptyGrid(this.rows, this.cols);
    this.undoStack = [];
    this.setStatus('');
    this.render();
  }

  loadExistingLevel(parsedLevel) {
    this.editingLevelId = parsedLevel.levelId;
    this.rows = parsedLevel.rows;
    this.grid = parsedLevel.grid.map((row) => [...row]);
    this.undoStack = [];
    this.setStatus('');
    this.render();
  }

  _renderToolbars() {
    // Row 1: 6 Color squares + standalone "?" Hidden square (no coupling with colors!)
    const colorBar = this.el.paletteColors;
    colorBar.innerHTML = '';

    for (const colorId of EDITOR_COLORS) {
      const meta = DEFAULT_PALETTE[colorId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'brush-color';
      btn.dataset.brush = colorId;
      btn.style.setProperty('--tile-color', meta.hex);
      btn.style.setProperty('--tile-light', meta.light);
      btn.style.setProperty('--tile-dark', meta.dark);
      btn.setAttribute('aria-label', `Màu ${meta.label}`);
      btn.title = meta.label;
      btn.addEventListener('click', () => this._selectBrush(colorId));
      colorBar.appendChild(btn);
    }

    const hiddenSquare = document.createElement('button');
    hiddenSquare.type = 'button';
    hiddenSquare.id = 'editor-brush-hidden';
    hiddenSquare.className = 'brush-hidden-square';
    hiddenSquare.dataset.brush = BRUSH_HIDDEN;
    hiddenSquare.textContent = '?';
    hiddenSquare.title = 'Khối ẩn — bấm lên ô màu để bật/tắt lớp ẩn';
    hiddenSquare.setAttribute('aria-label', 'Khối ẩn');
    hiddenSquare.addEventListener('click', () => this._selectBrush(BRUSH_HIDDEN));
    colorBar.appendChild(hiddenSquare);

    // Row 2: Mechanics (Tường, Chìa, Khóa) + 3-button combo (Undo, Eraser, Xóa tất cả)
    const toolBar = this.el.paletteTools;
    toolBar.innerHTML = '';

    const mechGroup = document.createElement('div');
    mechGroup.className = 'editor-tool-group';

    const wallBtn = document.createElement('button');
    wallBtn.type = 'button';
    wallBtn.className = 'btn btn-brush-text';
    wallBtn.dataset.brush = CELL_WALL;
    wallBtn.textContent = 'Tường';
    wallBtn.addEventListener('click', () => this._selectBrush(CELL_WALL));

    const keyBtn = document.createElement('button');
    keyBtn.type = 'button';
    keyBtn.id = 'editor-brush-key';
    keyBtn.className = 'btn btn-brush-text';
    keyBtn.dataset.brush = BRUSH_KEY;
    keyBtn.title = 'Chìa — bấm lên ô màu để gắn/gỡ Chìa';
    keyBtn.innerHTML = `${SVG_KEY}<span>Chìa</span>`;
    keyBtn.addEventListener('click', () => this._selectBrush(BRUSH_KEY));

    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.id = 'editor-brush-lock';
    lockBtn.className = 'btn btn-brush-text';
    lockBtn.dataset.brush = BRUSH_LOCK;
    lockBtn.title = 'Khóa — bấm lên ô màu để gắn/gỡ Khóa';
    lockBtn.innerHTML = `${SVG_LOCK}<span>Khóa</span>`;
    lockBtn.addEventListener('click', () => this._selectBrush(BRUSH_LOCK));

    mechGroup.append(wallBtn, keyBtn, lockBtn);

    const divider = document.createElement('span');
    divider.className = 'editor-divider';
    divider.setAttribute('aria-hidden', 'true');

    const utilityGroup = document.createElement('div');
    utilityGroup.className = 'editor-tool-group';

    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.id = 'editor-btn-undo';
    undoBtn.className = 'btn-brush-icon';
    undoBtn.title = 'Hoàn tác (Ctrl+Z)';
    undoBtn.setAttribute('aria-label', 'Hoàn tác bước trước');
    undoBtn.innerHTML = SVG_UNDO;
    undoBtn.addEventListener('click', () => this.undo());
    this.undoBtn = undoBtn;

    const eraserBtn = document.createElement('button');
    eraserBtn.type = 'button';
    eraserBtn.id = 'editor-brush-eraser';
    eraserBtn.className = 'btn-brush-icon';
    eraserBtn.dataset.brush = CELL_EMPTY;
    eraserBtn.title = 'Cục gôm (Xóa ô)';
    eraserBtn.setAttribute('aria-label', 'Cục gôm xóa ô');
    eraserBtn.innerHTML = SVG_ERASER;
    eraserBtn.addEventListener('click', () => this._selectBrush(CELL_EMPTY));

    const clearAllBtn = document.createElement('button');
    clearAllBtn.type = 'button';
    clearAllBtn.id = 'editor-btn-clear-all';
    clearAllBtn.className = 'btn btn-brush-text';
    clearAllBtn.textContent = 'Xóa tất cả';
    clearAllBtn.addEventListener('click', () => {
      this.cb.onClickSound?.();
      this._pushUndo();
      this.grid = this._createEmptyGrid(this.rows, this.cols);
      this.setStatus('Đã xóa tất cả các ô.', '');
      this.render();
    });

    utilityGroup.append(undoBtn, eraserBtn, clearAllBtn);
    toolBar.append(mechGroup, divider, utilityGroup);

    this._syncBrushActive();
    this._syncUndoButton();
  }

  _selectBrush(brush) {
    this.cb.onClickSound?.();
    this.selectedBrush = brush;
    this._syncBrushActive();
  }

  _syncBrushActive() {
    const allBrushes = document.querySelectorAll('#screen-editor [data-brush]');
    allBrushes.forEach((b) => {
      b.classList.toggle('active', b.dataset.brush === this.selectedBrush);
    });
  }

  _syncUndoButton() {
    if (this.undoBtn) {
      this.undoBtn.disabled = this.undoStack.length === 0;
    }
  }

  _isModifierBrush(brush) {
    return brush === BRUSH_HIDDEN || brush === BRUSH_KEY || brush === BRUSH_LOCK;
  }

  _paintCell(r, c, isInitialDown = false) {
    const current = this.grid[r][c];

    if (this._isModifierBrush(this.selectedBrush)) {
      // Modifier brushes (?, k, L) only toggle on existing colored tiles on click
      if (!isInitialDown) return;
      if (!isTileCell(current)) {
        this.setStatus('Hãy bấm trực tiếp lên một ô màu trên lưới để gắn hoặc gỡ.', '');
        return;
      }
      const baseColor = getTileColor(current);
      const targetToken = `${this.selectedBrush}${baseColor}`;
      const nextToken = current === targetToken ? baseColor : targetToken;
      this._pushUndo();
      this.grid[r][c] = nextToken;
      this.setStatus('');
      this.render();
      return;
    }

    const token = this.selectedBrush;
    if (current === token) return;
    if (!this.strokeSaved) {
      this._pushUndo();
      this.strokeSaved = true;
    }
    this.grid[r][c] = token;
    this.setStatus('');
    this.render();
  }

  importFromJsonText(text) {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch {
      this.setStatus('File không đúng định dạng JSON.', 'error');
      return false;
    }

    if (!raw || !Array.isArray(raw.grid) || raw.grid.length === 0) {
      this.setStatus('File thiếu mảng grid hợp lệ.', 'error');
      return false;
    }

    const parsedRows = raw.grid.map((r) => String(r).trim().split(/\s+/).filter(Boolean));
    const rCount = parsedRows.length;
    const cCount = parsedRows[0]?.length || 0;

    if (rCount < MIN_ROWS || rCount > MAX_ROWS || cCount !== FIXED_COLS) {
      this.setStatus(`Lưới phải có kích thước (${MIN_ROWS}–${MAX_ROWS}) × ${FIXED_COLS}.`, 'error');
      return false;
    }

    if (parsedRows.some((row) => row.length !== FIXED_COLS)) {
      this.setStatus('Các hàng trong lưới không đều số cột.', 'error');
      return false;
    }

    this._pushUndo();
    this.rows = rCount;
    this.grid = parsedRows;
    this.render();
    this.setStatus('Đã nhập file màn chơi.', 'ok');
    return true;
  }

  buildRawLevel(levelId) {
    return {
      levelId,
      trayCapacity: 7,
      grid: this.grid.map((row) => row.join(' '))
    };
  }

  validateAndSolve() {
    const targetId = this.editingLevelId ?? this.cb.getNextLevelId();
    const raw = this.buildRawLevel(targetId);
    const parsed = parseLevel(raw);

    if (parsed.validationErrors.length > 0) {
      this.setStatus(parsed.validationErrors[0], 'error');
      return { ok: false, rawLevel: raw };
    }

    const solved = solveLevel(parsed, { maxNodes: 250000 });
    if (!solved.solvable) {
      this.setStatus(
        solved.reason === 'NODE_LIMIT'
          ? 'Màn quá phức tạp, vượt giới hạn kiểm tra tự động.'
          : 'Màn chơi không giải được (kiểm tra đường thoát hoặc vị trí Khóa/Chìa).',
        'error'
      );
      return { ok: false, rawLevel: raw };
    }

    const diff = estimateDifficulty(parsed, 200);
    this.setStatus(
      `Hợp lệ và giải được (${solved.minMovesToWin} bước · Độ khó: ${diff.label}).`,
      'ok'
    );
    return { ok: true, rawLevel: raw, parsed };
  }

  setStatus(text, type = '') {
    this.el.statusText.textContent = text;
    this.el.statusText.className = `editor-status${type ? ` ${type}` : ''}`;
  }

  render() {
    this.el.rowsLabel.textContent = `${this.rows} × ${this.cols}`;
    const isEditing = this.editingLevelId !== null;
    this.el.modeLabel.textContent = isEditing
      ? `Màn ${this.cb.getDisplayNumber(this.editingLevelId)}`
      : 'Màn mới';
    this.el.btnDeleteLevel.classList.toggle('hidden', !isEditing);
    this._syncUndoButton();
    this._renderGrid();
    this._renderColorCounts();
  }

  _renderGrid() {
    const board = this.el.editorGrid;
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${this.cols}, var(--tile-size))`;

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const val = this.grid[r][c];
        const cellEl = document.createElement('div');
        cellEl.className = 'cell editor-cell';
        cellEl.dataset.r = String(r);
        cellEl.dataset.c = String(c);

        if (val === CELL_EMPTY) {
          cellEl.classList.add('editor-empty');
        } else if (val === CELL_WALL) {
          cellEl.classList.add('cell-wall');
          const hasTop = r > 0 && this.grid[r - 1][c] === CELL_WALL;
          const hasBottom = r < this.rows - 1 && this.grid[r + 1][c] === CELL_WALL;
          const hasLeft = c > 0 && this.grid[r][c - 1] === CELL_WALL;
          const hasRight = c < this.cols - 1 && this.grid[r][c + 1] === CELL_WALL;
          const hasBR =
            r < this.rows - 1 &&
            c < this.cols - 1 &&
            this.grid[r + 1][c + 1] === CELL_WALL;
          if (hasTop) cellEl.classList.add('wall-top');
          if (hasBottom) cellEl.classList.add('wall-bottom');
          if (hasLeft) cellEl.classList.add('wall-left');
          if (hasRight) cellEl.classList.add('wall-right');
          if (hasBR) cellEl.classList.add('wall-br');
        } else {
          const color = getTileColor(val);
          const hidden = isHiddenTile(val);
          const key = isKeyTile(val);
          const locked = isLockedTile(val);
          const meta = DEFAULT_PALETTE[color];
          const tileEl = document.createElement('div');
          tileEl.className = 'tile available';
          tileEl.style.setProperty('--tile-color', meta.hex);
          tileEl.style.setProperty('--tile-light', meta.light);
          tileEl.style.setProperty('--tile-dark', meta.dark);
          if (hidden) {
            tileEl.classList.add('editor-hidden-tile');
            tileEl.textContent = '?';
          } else if (key) {
            tileEl.classList.add('key-tile');
            tileEl.innerHTML = SVG_KEY;
          } else if (locked) {
            tileEl.classList.add('locked-tile');
            tileEl.innerHTML = SVG_LOCK;
          }
          cellEl.appendChild(tileEl);
        }

        cellEl.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.isPointerDown = true;
          this.strokeSaved = false;
          this._paintCell(r, c, true);
        });

        cellEl.addEventListener('pointerenter', () => {
          if (this.isPointerDown) {
            this._paintCell(r, c, false);
          }
        });

        board.appendChild(cellEl);
      }
    }
  }

  _renderColorCounts() {
    const counts = {};
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const val = this.grid[r][c];
        if (isTileCell(val)) {
          const color = getTileColor(val);
          counts[color] = (counts[color] || 0) + 1;
        }
      }
    }

    const bar = this.el.countsBar;
    bar.innerHTML = '';

    const entries = Object.entries(counts);
    if (entries.length === 0) {
      const hint = document.createElement('span');
      hint.className = 'count-hint';
      hint.textContent = 'Chạm hoặc kéo trên lưới để đặt khối màu (mỗi màu cần chia hết cho 3).';
      bar.appendChild(hint);
      return;
    }

    for (const [colorId, count] of entries) {
      const meta = DEFAULT_PALETTE[colorId];
      const rem = count % 3;
      const chip = document.createElement('span');
      chip.className = `count-chip${rem !== 0 ? ' invalid' : ' valid'}`;
      const swatch = document.createElement('span');
      swatch.className = 'count-swatch';
      swatch.style.background = meta.hex;
      const num = document.createElement('span');
      num.textContent = rem === 0 ? String(count) : `${count} (+${3 - rem})`;
      chip.append(swatch, num);
      bar.appendChild(chip);
    }
  }
}
