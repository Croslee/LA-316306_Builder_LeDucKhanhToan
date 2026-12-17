import { parseLevel, isTileCell } from './core/levelParser.js';
import { GameEngine, STATUS_WON, STATUS_LOST } from './core/gameEngine.js';
import {
  loadCompletedLevels,
  saveCompletedLevels,
  loadCustomLevels,
  saveCustomLevels,
  loadLevelOverrides,
  saveLevelOverrides,
  loadDeletedLevelIds,
  saveDeletedLevelIds,
  resetAllLevelEdits,
  hasSeenEditorNotice,
  markEditorNoticeSeen
} from './core/progress.js';
import { GameRenderer } from './ui/renderer.js';
import { LevelEditor } from './ui/editor.js';
import {
  soundFX,
  animateFlyToTray,
  spawnMatchBurst,
  spawnVictoryConfetti,
  triggerShake,
  sleep
} from './ui/animator.js';

const elements = {
  screenHome: document.getElementById('screen-home'),
  screenLevels: document.getElementById('screen-levels'),
  screenPlay: document.getElementById('screen-play'),
  screenEditorHub: document.getElementById('screen-editor-hub'),
  screenEditor: document.getElementById('screen-editor'),
  btnStart: document.getElementById('btn-start'),
  btnCreateLevel: document.getElementById('btn-create-level'),
  levelsBtnHome: document.getElementById('levels-btn-home'),
  levelGrid: document.getElementById('level-grid'),
  hubBtnSize: document.getElementById('hub-btn-size'),
  hubBtnResetDefaults: document.getElementById('hub-btn-reset-defaults'),
  hubBtnHome: document.getElementById('hub-btn-home'),
  editorHubGrid: document.getElementById('editor-hub-grid'),
  playLevelTitle: document.getElementById('play-level-title'),
  tutorialBanner: document.getElementById('tutorial-banner'),
  tutorialText: document.getElementById('tutorial-text'),
  boardGrid: document.getElementById('board-grid'),
  toastHint: document.getElementById('toast-hint'),
  trayDock: document.getElementById('tray-dock'),
  traySlots: document.getElementById('tray-slots'),
  playBtnMenu: document.getElementById('play-btn-menu'),
  btnRestart: document.getElementById('btn-restart'),
  btnSound: document.getElementById('btn-sound'),
  iconSoundOn: document.getElementById('icon-sound-on'),
  iconSoundOff: document.getElementById('icon-sound-off'),
  modalOverlay: document.getElementById('modal-overlay'),
  modalCard: document.getElementById('modal-card'),
  modalEmblemWin: document.getElementById('modal-emblem-win'),
  modalEmblemLose: document.getElementById('modal-emblem-lose'),
  modalTitle: document.getElementById('modal-title'),
  modalBtnNext: document.getElementById('modal-btn-next'),
  modalBtnRestart: document.getElementById('modal-btn-restart'),
  modalBtnLevels: document.getElementById('modal-btn-levels'),
  editorNoticeOverlay: document.getElementById('editor-notice-overlay'),
  editorNoticeOk: document.getElementById('editor-notice-ok')
};

const editorElements = {
  modeLabel: document.getElementById('editor-mode-label'),
  btnRowsMinus: document.getElementById('editor-rows-minus'),
  btnRowsPlus: document.getElementById('editor-rows-plus'),
  rowsLabel: document.getElementById('editor-rows-label'),
  paletteColors: document.getElementById('editor-palette-colors'),
  paletteTools: document.getElementById('editor-palette-tools'),
  editorGrid: document.getElementById('editor-grid'),
  countsBar: document.getElementById('editor-counts'),
  statusText: document.getElementById('editor-status'),
  btnSave: document.getElementById('editor-btn-save'),
  btnCheck: document.getElementById('editor-btn-check'),
  btnImportJson: document.getElementById('editor-btn-import'),
  fileInput: document.getElementById('editor-file-input'),
  btnExportJson: document.getElementById('editor-btn-export'),
  btnDeleteLevel: document.getElementById('editor-btn-delete'),
  btnBack: document.getElementById('editor-btn-back')
};

const renderer = new GameRenderer(elements);

let builtInRawLevels = [];
let customRawLevels = loadCustomLevels();
let levelOverrides = loadLevelOverrides();
let deletedLevelIds = loadDeletedLevelIds();
let levels = [];
let currentLevelIndex = 0;
let engine = null;
let isAnimating = false;
const completedLevels = loadCompletedLevels();

// Hub Grid tile size QoL cycle: md (3 cols) -> lg (2 cols) -> sm (4 cols)
const HUB_SIZES = [
  { cls: 'grid-size-md', label: 'Cỡ: Vừa' },
  { cls: 'grid-size-lg', label: 'Cỡ: Lớn' },
  { cls: 'grid-size-sm', label: 'Cỡ: Nhỏ' }
];
let hubSizeIndex = 0;

function rebuildCombinedLevels() {
  const combined = [];

  for (const raw of builtInRawLevels) {
    if (deletedLevelIds.has(raw.levelId)) continue;
    const effectiveRaw = levelOverrides[raw.levelId] || raw;
    try {
      const parsed = parseLevel(effectiveRaw);
      if (parsed.validationErrors.length === 0) {
        combined.push(parsed);
      }
    } catch {
      // Ignore malformed override
    }
  }

  for (const raw of customRawLevels) {
    try {
      const parsed = parseLevel(raw);
      if (parsed.validationErrors.length === 0) {
        combined.push(parsed);
      }
    } catch {
      // Ignore malformed custom level
    }
  }

  levels = combined;
}

function getNextLevelId() {
  let maxId = 0;
  for (const r of builtInRawLevels) {
    if (r.levelId > maxId) maxId = r.levelId;
  }
  for (const r of customRawLevels) {
    if (r.levelId > maxId) maxId = r.levelId;
  }
  return maxId + 1;
}

function hasAnyLevelEdits() {
  return (
    customRawLevels.length > 0 ||
    Object.keys(levelOverrides).length > 0 ||
    deletedLevelIds.size > 0
  );
}

const editor = new LevelEditor(editorElements, {
  onClickSound: () => soundFX.uiClick(),
  getNextLevelId: () => getNextLevelId(),
  getDisplayNumber: (levelId) => {
    const idx = levels.findIndex((l) => l.levelId === levelId);
    return idx >= 0 ? idx + 1 : levels.length + 1;
  },
  onBackToHub: () => goEditorHub(),
  onSaveLevel: (rawLevel, isEditingExisting) => {
    if (isEditingExisting) {
      const isBuiltIn = builtInRawLevels.some((b) => b.levelId === rawLevel.levelId);
      if (isBuiltIn) {
        levelOverrides[rawLevel.levelId] = rawLevel;
        saveLevelOverrides(levelOverrides);
      } else {
        const idx = customRawLevels.findIndex((c) => c.levelId === rawLevel.levelId);
        if (idx >= 0) {
          customRawLevels[idx] = rawLevel;
        } else {
          customRawLevels.push(rawLevel);
        }
        saveCustomLevels(customRawLevels);
      }
    } else {
      customRawLevels.push(rawLevel);
      saveCustomLevels(customRawLevels);
    }
    rebuildCombinedLevels();
    return rawLevel.levelId;
  },
  onDeleteLevel: (levelId) => {
    const isBuiltIn = builtInRawLevels.some((b) => b.levelId === levelId);
    if (isBuiltIn) {
      deletedLevelIds.add(levelId);
      delete levelOverrides[levelId];
      saveDeletedLevelIds(deletedLevelIds);
      saveLevelOverrides(levelOverrides);
    } else {
      customRawLevels = customRawLevels.filter((c) => c.levelId !== levelId);
      saveCustomLevels(customRawLevels);
    }
    rebuildCombinedLevels();
  }
});

async function loadBuiltInRawLevels() {
  const manifestRes = await fetch('./levels/index.json', { cache: 'no-store' });
  if (!manifestRes.ok) {
    throw new Error('Không thể tải levels/index.json');
  }
  const manifest = await manifestRes.json();

  const loaded = [];
  for (const fileName of manifest.levels) {
    const res = await fetch(`./levels/${fileName}`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Không thể tải màn chơi: ${fileName}`);
    }
    const raw = await res.json();
    loaded.push(raw);
  }
  return loaded;
}

function getActiveTutorialStep(state) {
  const steps = state.level.tutorial;
  if (!steps || steps.length === 0) return null;

  for (const step of steps) {
    if (!Array.isArray(step.targets)) continue;
    const hasRemainingTarget = step.targets.some(([r, c]) => {
      if (r < 0 || r >= state.level.rows || c < 0 || c >= state.level.cols) return false;
      return isTileCell(state.grid[r][c]);
    });
    if (hasRemainingTarget) {
      return step;
    }
  }
  return null;
}

function goHome() {
  renderer.hideModal();
  renderer.showScreen('home');
}

function goLevelGrid() {
  renderer.hideModal();
  renderer.renderLevelGrid(levels, completedLevels, (idx) => {
    soundFX.uiClick();
    startLevel(idx);
  });
  renderer.showScreen('levels');
}

function goEditorHub() {
  renderer.hideModal();
  elements.hubBtnResetDefaults.classList.toggle('hidden', !hasAnyLevelEdits());
  renderer.renderEditorHubGrid(
    levels,
    (lvl) => {
      soundFX.uiClick();
      editor.loadExistingLevel(lvl);
      renderer.showScreen('editor');
    },
    () => {
      soundFX.uiClick();
      editor.startNewLevel();
      renderer.showScreen('editor');
    }
  );
  renderer.showScreen('editor-hub');
}

function startLevel(index) {
  if (levels.length === 0) {
    goEditorHub();
    return;
  }
  currentLevelIndex = Math.max(0, Math.min(index, levels.length - 1));
  engine = new GameEngine(levels[currentLevelIndex]);
  isAnimating = false;
  renderer.hideModal();
  renderer.showScreen('play');
  renderPlayState();
}

function renderPlayState(fxCoords = {}) {
  const state = engine.getState();
  const activeTut = getActiveTutorialStep(state);
  renderer.renderPlayHeader(currentLevelIndex);
  renderer.renderTutorialBanner(activeTut);
  renderer.renderBoard(state, activeTut, handleTileClick, fxCoords);
  renderer.renderTray(state.tray, state.level.trayCapacity, state.level.palette);
}

async function handleTileClick(r, c, tileEl) {
  if (isAnimating || !engine) return;

  const sourceRect = tileEl.getBoundingClientRect();
  const result = engine.tapTile(r, c);

  if (!result.ok) {
    if (result.reason === 'LOCKED') {
      soundFX.blocked();
      triggerShake(tileEl);
      renderer.showToast('Ô này đang bị khóa — hãy lấy ô có Chìa trước!');
    } else if (result.reason === 'BLOCKED') {
      soundFX.blocked();
      triggerShake(tileEl);
      renderer.showToast('Ô này đang bị chặn — hãy chọn các ô từ dưới lên.');
    }
    return;
  }

  if (result.action === 'REVEAL') {
    isAnimating = true;
    soundFX.reveal();
    renderPlayState({ revealCoord: { r: result.r, c: result.c } });
    await sleep(220);
    isAnimating = false;
    return;
  }

  isAnimating = true;
  if (result.unlockedCoords && result.unlockedCoords.length > 0) {
    soundFX.unlock();
  } else {
    soundFX.tap();
  }

  const state = engine.getState();
  const activeTut = getActiveTutorialStep(state);
  const colorMeta = state.level.palette[result.tile.color] || {
    hex: '#64748b',
    light: '#94a3b8',
    dark: '#334155'
  };

  renderer.renderTutorialBanner(activeTut);
  renderer.renderBoard(state, activeTut, handleTileClick, {
    unlockedCoords: result.unlockedCoords || []
  });
  renderer.renderTray(
    result.trayAfterInsert,
    state.level.trayCapacity,
    state.level.palette,
    [],
    result.insertIndex
  );

  const targetSlotRect = renderer.getTraySlotRect(result.insertIndex);
  if (targetSlotRect) {
    await animateFlyToTray(sourceRect, targetSlotRect, colorMeta);
  }

  if (result.matched) {
    renderer.renderTray(
      result.trayAfterInsert,
      state.level.trayCapacity,
      state.level.palette,
      result.matchedIndices
    );
    soundFX.match();
    const midIdx = result.matchedIndices[1] ?? result.matchedIndices[0];
    const burstRect = renderer.getTraySlotRect(midIdx);
    spawnMatchBurst(burstRect, colorMeta.hex);
    await sleep(240);
    renderer.renderTray(result.trayAfterMatch, state.level.trayCapacity, state.level.palette);
  } else {
    renderer.renderTray(result.trayAfterMatch, state.level.trayCapacity, state.level.palette);
  }

  isAnimating = false;

  if (result.status === STATUS_WON) {
    completedLevels.add(state.level.levelId);
    saveCompletedLevels(completedLevels);
    soundFX.win();
    spawnVictoryConfetti();
    const hasNext = currentLevelIndex < levels.length - 1;
    renderer.showModal({ won: true, hasNext });
  } else if (result.status === STATUS_LOST) {
    soundFX.lose();
    triggerShake(elements.trayDock);
    await sleep(200);
    renderer.showModal({ won: false, hasNext: false });
  }
}

function toggleSound() {
  soundFX.enabled = !soundFX.enabled;
  elements.iconSoundOn.classList.toggle('hidden', !soundFX.enabled);
  elements.iconSoundOff.classList.toggle('hidden', soundFX.enabled);
  elements.btnSound.setAttribute(
    'aria-label',
    soundFX.enabled ? 'Tắt âm thanh' : 'Bật âm thanh'
  );
  if (soundFX.enabled) soundFX.uiClick();
}

// Navigation & Controls
elements.btnStart.addEventListener('click', () => {
  soundFX.uiClick();
  goLevelGrid();
});

elements.btnCreateLevel.addEventListener('click', () => {
  soundFX.uiClick();
  if (!hasSeenEditorNotice()) {
    elements.editorNoticeOverlay.classList.remove('hidden');
    return;
  }
  goEditorHub();
});

elements.editorNoticeOk.addEventListener('click', () => {
  soundFX.uiClick();
  markEditorNoticeSeen();
  elements.editorNoticeOverlay.classList.add('hidden');
  goEditorHub();
});

elements.levelsBtnHome.addEventListener('click', () => {
  soundFX.uiClick();
  goHome();
});

elements.hubBtnHome.addEventListener('click', () => {
  soundFX.uiClick();
  goHome();
});

elements.hubBtnSize.addEventListener('click', () => {
  soundFX.uiClick();
  hubSizeIndex = (hubSizeIndex + 1) % HUB_SIZES.length;
  const cfg = HUB_SIZES[hubSizeIndex];
  elements.editorHubGrid.classList.remove('grid-size-sm', 'grid-size-md', 'grid-size-lg');
  elements.editorHubGrid.classList.add(cfg.cls);
  elements.hubBtnSize.textContent = cfg.label;
});

elements.hubBtnResetDefaults.addEventListener('click', () => {
  soundFX.uiClick();
  resetAllLevelEdits();
  customRawLevels = [];
  levelOverrides = {};
  deletedLevelIds = new Set();
  rebuildCombinedLevels();
  goEditorHub();
});

elements.playBtnMenu.addEventListener('click', () => {
  if (isAnimating) return;
  soundFX.uiClick();
  goLevelGrid();
});

elements.btnRestart.addEventListener('click', () => {
  if (isAnimating || !engine) return;
  soundFX.uiClick();
  startLevel(currentLevelIndex);
});

elements.btnSound.addEventListener('click', toggleSound);

elements.modalBtnRestart.addEventListener('click', () => {
  soundFX.uiClick();
  startLevel(currentLevelIndex);
});

elements.modalBtnNext.addEventListener('click', () => {
  if (currentLevelIndex < levels.length - 1) {
    soundFX.uiClick();
    startLevel(currentLevelIndex + 1);
  }
});

elements.modalBtnLevels.addEventListener('click', () => {
  soundFX.uiClick();
  goLevelGrid();
});

window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

  if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
    if (elements.screenEditor.classList.contains('active')) {
      e.preventDefault();
      editor.undo();
    }
    return;
  }

  if (e.key === 'r' || e.key === 'R') {
    if (elements.screenPlay.classList.contains('active') && !isAnimating && engine) {
      soundFX.uiClick();
      startLevel(currentLevelIndex);
    }
  } else if (e.key === 'Escape') {
    if (elements.screenPlay.classList.contains('active') && !isAnimating) {
      soundFX.uiClick();
      goLevelGrid();
    } else if (elements.screenEditor.classList.contains('active')) {
      soundFX.uiClick();
      goEditorHub();
    } else if (
      elements.screenLevels.classList.contains('active') ||
      elements.screenEditorHub.classList.contains('active')
    ) {
      soundFX.uiClick();
      goHome();
    }
  }
});

async function bootstrap() {
  try {
    builtInRawLevels = await loadBuiltInRawLevels();
    rebuildCombinedLevels();
    if (levels.length === 0) {
      throw new Error('Không có màn chơi nào trong levels/index.json');
    }
    goHome();
  } catch (err) {
    console.error(err);
  }
}

bootstrap();
