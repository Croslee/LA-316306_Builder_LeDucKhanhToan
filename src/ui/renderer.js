import {
  CELL_EMPTY,
  CELL_WALL,
  isHiddenTile,
  isKeyTile,
  isLockedTile,
  getTileColor
} from '../core/levelParser.js';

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

export class GameRenderer {
  constructor(elements) {
    this.el = elements;
    this.toastTimer = null;
  }

  showScreen(screenName) {
    this.el.screenHome.classList.toggle('active', screenName === 'home');
    this.el.screenLevels.classList.toggle('active', screenName === 'levels');
    this.el.screenPlay.classList.toggle('active', screenName === 'play');
    this.el.screenEditorHub.classList.toggle('active', screenName === 'editor-hub');
    this.el.screenEditor.classList.toggle('active', screenName === 'editor');
  }

  renderLevelGrid(levels, completedSet, onSelectLevel) {
    const grid = this.el.levelGrid;
    grid.innerHTML = '';

    levels.forEach((lvl, idx) => {
      const done = completedSet.has(lvl.levelId);
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `level-tile${done ? ' completed' : ''}`;
      tile.setAttribute('aria-label', `Màn ${idx + 1}`);

      const numEl = document.createElement('span');
      numEl.className = 'level-tile-num';
      numEl.textContent = String(idx + 1);

      tile.appendChild(numEl);
      tile.addEventListener('click', () => onSelectLevel(idx));
      grid.appendChild(tile);
    });
  }

  renderEditorHubGrid(levels, onEditLevel, onCreateNew) {
    const grid = this.el.editorHubGrid;
    grid.innerHTML = '';

    levels.forEach((lvl, idx) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'level-tile';
      tile.setAttribute('aria-label', `Chỉnh sửa Màn ${idx + 1}`);

      const numEl = document.createElement('span');
      numEl.className = 'level-tile-num';
      numEl.textContent = String(idx + 1);

      tile.appendChild(numEl);
      tile.addEventListener('click', () => onEditLevel(lvl));
      grid.appendChild(tile);
    });

    const addTile = document.createElement('button');
    addTile.type = 'button';
    addTile.id = 'hub-tile-add';
    addTile.className = 'level-tile level-tile-add';
    addTile.dataset.tooltip = 'Tạo màn mới';
    addTile.title = 'Tạo màn mới';
    addTile.setAttribute('aria-label', 'Tạo màn mới');

    const plusEl = document.createElement('span');
    plusEl.className = 'level-tile-num';
    plusEl.textContent = '+';

    addTile.appendChild(plusEl);
    addTile.addEventListener('click', () => onCreateNew());
    grid.appendChild(addTile);
  }

  renderPlayHeader(levelIndex) {
    this.el.playLevelTitle.textContent = `Màn ${levelIndex + 1}`;
  }

  renderTutorialBanner(activeStep) {
    if (activeStep && activeStep.text) {
      this.el.tutorialText.textContent = activeStep.text;
      this.el.tutorialBanner.classList.remove('hidden');
    } else {
      this.el.tutorialBanner.classList.add('hidden');
    }
  }

  renderBoard(state, activeTutorialStep, onTileClick, fxCoords = {}) {
    const { level, grid, availableMask } = state;
    const { revealCoord = null, unlockedCoords = [] } = fxCoords;
    const unlockedSet = new Set(unlockedCoords.map((u) => `${u.r},${u.c}`));

    const board = this.el.boardGrid;
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${level.cols}, var(--tile-size))`;

    const tutorialTargetKeys = new Set();
    if (activeTutorialStep && Array.isArray(activeTutorialStep.targets)) {
      for (const [tr, tc] of activeTutorialStep.targets) {
        if (
          tr >= 0 &&
          tr < level.rows &&
          tc >= 0 &&
          tc < level.cols &&
          availableMask[tr * level.cols + tc] === 1
        ) {
          tutorialTargetKeys.add(`${tr},${tc}`);
        }
      }
    }

    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        const cellVal = grid[r][c];
        const cellEl = document.createElement('div');
        cellEl.className = 'cell';
        cellEl.dataset.r = String(r);
        cellEl.dataset.c = String(c);

        if (cellVal === CELL_EMPTY) {
          cellEl.classList.add('cell-empty');
        } else if (cellVal === CELL_WALL) {
          cellEl.classList.add('cell-wall');
          cellEl.setAttribute('aria-label', 'Tường gạch');

          const hasTop = r > 0 && grid[r - 1][c] === CELL_WALL;
          const hasBottom = r < level.rows - 1 && grid[r + 1][c] === CELL_WALL;
          const hasLeft = c > 0 && grid[r][c - 1] === CELL_WALL;
          const hasRight = c < level.cols - 1 && grid[r][c + 1] === CELL_WALL;
          const hasBR =
            r < level.rows - 1 &&
            c < level.cols - 1 &&
            grid[r + 1][c + 1] === CELL_WALL;

          if (hasTop) cellEl.classList.add('wall-top');
          if (hasBottom) cellEl.classList.add('wall-bottom');
          if (hasLeft) cellEl.classList.add('wall-left');
          if (hasRight) cellEl.classList.add('wall-right');
          if (hasBR) cellEl.classList.add('wall-br');
        } else {
          const isAvail = availableMask[r * level.cols + c] === 1;
          const hidden = isHiddenTile(cellVal);
          const key = isKeyTile(cellVal);
          const locked = isLockedTile(cellVal);
          const color = getTileColor(cellVal);
          const colorMeta = level.palette[color] || {
            hex: '#64748b',
            light: '#94a3b8',
            dark: '#334155',
            label: color
          };

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `tile ${isAvail && !locked ? 'available' : 'blocked'}`;

          if (hidden) {
            btn.classList.add('hidden-cover');
            btn.textContent = '?';
            btn.setAttribute(
              'aria-label',
              `Khối ẩn, hàng ${r + 1} cột ${c + 1}, ${isAvail ? 'chạm để mở màu' : 'đang bị kẹt'}`
            );
          } else {
            btn.style.setProperty('--tile-color', colorMeta.hex);
            btn.style.setProperty('--tile-light', colorMeta.light || colorMeta.hex);
            btn.style.setProperty('--tile-dark', colorMeta.dark);

            if (key) {
              btn.classList.add('key-tile');
              btn.innerHTML = SVG_KEY;
              btn.setAttribute(
                'aria-label',
                `Ô Chìa màu ${colorMeta.label}, hàng ${r + 1} cột ${c + 1}, ${isAvail ? 'chạm được' : 'đang bị kẹt'}`
              );
            } else if (locked) {
              btn.classList.add('locked-tile');
              btn.innerHTML = SVG_LOCK;
              btn.setAttribute(
                'aria-label',
                `Ô Khóa màu ${colorMeta.label}, hàng ${r + 1} cột ${c + 1}, cần Chìa để mở`
              );
            } else {
              btn.setAttribute(
                'aria-label',
                `Ô màu ${colorMeta.label}, hàng ${r + 1} cột ${c + 1}, ${isAvail ? 'chạm được' : 'đang bị kẹt'}`
              );
            }

            if (revealCoord && revealCoord.r === r && revealCoord.c === c) {
              btn.classList.add('just-revealed');
            }
            if (unlockedSet.has(`${r},${c}`)) {
              btn.classList.add('just-unlocked');
            }
          }

          if (tutorialTargetKeys.has(`${r},${c}`)) {
            btn.classList.add('tutorial-target');
          }

          btn.addEventListener('click', () => onTileClick(r, c, btn));
          cellEl.appendChild(btn);
        }

        board.appendChild(cellEl);
      }
    }
  }

  renderTray(tray, capacity, palette, matchingIndices = [], incomingIndex = -1) {
    const container = this.el.traySlots;
    container.innerHTML = '';
    container.style.gridTemplateColumns = `repeat(${capacity}, var(--tile-size))`;

    const matchSet = new Set(matchingIndices);

    for (let i = 0; i < capacity; i++) {
      const slot = document.createElement('div');
      slot.className = 'tray-slot';
      slot.dataset.slotIndex = String(i);

      if (i === incomingIndex) {
        slot.classList.add('incoming');
      } else if (i < tray.length) {
        const item = tray[i];
        const colorMeta = palette[item.color] || {
          hex: '#64748b',
          light: '#94a3b8',
          dark: '#334155'
        };

        const tileEl = document.createElement('div');
        tileEl.className = 'tile';
        if (matchSet.has(i)) {
          tileEl.classList.add('matching');
        }
        tileEl.style.setProperty('--tile-color', colorMeta.hex);
        tileEl.style.setProperty('--tile-light', colorMeta.light || colorMeta.hex);
        tileEl.style.setProperty('--tile-dark', colorMeta.dark);
        slot.appendChild(tileEl);
      }

      container.appendChild(slot);
    }

    const dock = this.el.trayDock;
    if (dock) {
      const effectiveCount = incomingIndex >= 0 ? Math.max(0, tray.length - 1) : tray.length;
      dock.classList.remove('warn', 'danger');
      if (effectiveCount >= capacity - 1) {
        dock.classList.add('danger');
      } else if (effectiveCount >= capacity - 2) {
        dock.classList.add('warn');
      }
    }
  }

  getTraySlotRect(index) {
    const slot = this.el.traySlots.querySelector(`[data-slot-index="${index}"]`);
    return slot ? slot.getBoundingClientRect() : null;
  }

  showToast(message) {
    const toast = this.el.toastHint;
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.classList.remove('visible');
    }, 1150);
  }

  showModal({ won, hasNext }) {
    this.el.modalCard.classList.toggle('modal-win', won);
    this.el.modalCard.classList.toggle('modal-lose', !won);
    this.el.modalEmblemWin.classList.toggle('hidden', !won);
    this.el.modalEmblemLose.classList.toggle('hidden', won);
    this.el.modalTitle.textContent = won ? 'Thành công' : 'Thất bại';
    this.el.modalBtnNext.classList.toggle('hidden', !(won && hasNext));

    // Pulse the primary contextual CTA: Next on win, Replay on fail
    this.el.modalBtnNext.classList.toggle('btn-pulse', won && hasNext);
    this.el.modalBtnRestart.classList.toggle('btn-pulse', !won);

    this.el.modalBtnRestart.title = won ? 'Chơi lại' : 'Thử lại';
    this.el.modalBtnRestart.setAttribute('aria-label', won ? 'Chơi lại' : 'Thử lại');
    this.el.modalOverlay.classList.remove('hidden');
  }

  hideModal() {
    this.el.modalBtnNext.classList.remove('btn-pulse');
    this.el.modalBtnRestart.classList.remove('btn-pulse');
    this.el.modalOverlay.classList.add('hidden');
  }
}
