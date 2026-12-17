const COMPLETED_KEY = 'color_match_grid_escape_progress_v6';
const CUSTOM_LEVELS_KEY = 'color_match_grid_escape_custom_levels_v6';
const OVERRIDES_KEY = 'color_match_grid_escape_level_overrides_v6';
const DELETED_KEY = 'color_match_grid_escape_deleted_levels_v6';
const EDITOR_NOTICE_KEY = 'color_match_grid_escape_editor_notice_seen_v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
}

export function loadCompletedLevels() {
  const arr = readJson(COMPLETED_KEY, []);
  return Array.isArray(arr) ? new Set(arr) : new Set();
}

export function saveCompletedLevels(completedSet) {
  writeJson(COMPLETED_KEY, [...completedSet]);
}

export function loadCustomLevels() {
  const arr = readJson(CUSTOM_LEVELS_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

export function saveCustomLevels(rawLevels) {
  writeJson(CUSTOM_LEVELS_KEY, rawLevels);
}

export function loadLevelOverrides() {
  const obj = readJson(OVERRIDES_KEY, {});
  return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
}

export function saveLevelOverrides(overridesMap) {
  writeJson(OVERRIDES_KEY, overridesMap);
}

export function loadDeletedLevelIds() {
  const arr = readJson(DELETED_KEY, []);
  return Array.isArray(arr) ? new Set(arr) : new Set();
}

export function saveDeletedLevelIds(deletedSet) {
  writeJson(DELETED_KEY, [...deletedSet]);
}

export function resetAllLevelEdits() {
  saveCustomLevels([]);
  saveLevelOverrides({});
  saveDeletedLevelIds(new Set());
}

export function hasSeenEditorNotice() {
  return readJson(EDITOR_NOTICE_KEY, false) === true;
}

export function markEditorNoticeSeen() {
  writeJson(EDITOR_NOTICE_KEY, true);
}
