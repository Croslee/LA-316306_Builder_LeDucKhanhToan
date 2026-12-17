export const CELL_EMPTY = '.';
export const CELL_WALL = '#';

export const DEFAULT_PALETTE = {
  R: { hex: '#EF4444', light: '#F87171', dark: '#B91C1C', label: 'Đỏ', symbol: '●' },
  B: { hex: '#3B82F6', light: '#60A5FA', dark: '#1D4ED8', label: 'Xanh dương', symbol: '▲' },
  Y: { hex: '#EAB308', light: '#FACC15', dark: '#A16207', label: 'Vàng', symbol: '★' },
  G: { hex: '#22C55E', light: '#4ADE80', dark: '#15803D', label: 'Xanh lá', symbol: '◆' },
  P: { hex: '#A855F7', light: '#C084FC', dark: '#7E22CE', label: 'Tím', symbol: '■' },
  C: { hex: '#06B6D4', light: '#22D3EE', dark: '#0E7490', label: 'Xanh ngọc', symbol: '✦' },
  O: { hex: '#F97316', light: '#FB923C', dark: '#C2410C', label: 'Cam', symbol: '✚' },
  K: { hex: '#EC4899', light: '#F472B6', dark: '#BE185D', label: 'Hồng', symbol: '♥' }
};

export function isTileCell(value) {
  return value !== CELL_EMPTY && value !== CELL_WALL;
}

export function isHiddenTile(value) {
  return typeof value === 'string' && value.startsWith('?') && value.length >= 2;
}

export function isKeyTile(value) {
  return typeof value === 'string' && value.startsWith('k') && value.length >= 2;
}

export function isLockedTile(value) {
  return typeof value === 'string' && value.startsWith('L') && value.length >= 2;
}

export function getTileColor(value) {
  if (!isTileCell(value)) return null;
  if (isHiddenTile(value) || isKeyTile(value) || isLockedTile(value)) {
    return value.slice(1);
  }
  return value;
}

/**
 * Parse and validate a raw level JSON object.
 * Supports normal tiles ("R"), hidden tiles ("?R"), key tiles ("kR"), and locked tiles ("LR").
 */
export function parseLevel(raw) {
  const errors = [];

  if (!raw || typeof raw !== 'object') {
    throw new Error('Dữ liệu màn chơi không hợp lệ (không phải object).');
  }

  const levelId = raw.levelId ?? 0;
  const name = raw.name || `Màn ${levelId}`;
  const subtitle = raw.subtitle || '';
  const difficulty = raw.difficulty || '';
  const tutorial = Array.isArray(raw.tutorial) ? raw.tutorial : [];
  const trayCapacity = Number.isInteger(raw.trayCapacity) ? raw.trayCapacity : 7;

  if (trayCapacity < 3) {
    errors.push(`trayCapacity phải >= 3 (hiện tại: ${trayCapacity}).`);
  }

  if (!Array.isArray(raw.grid) || raw.grid.length === 0) {
    errors.push('Trường grid phải là mảng không rỗng.');
    return {
      levelId,
      name,
      subtitle,
      difficulty,
      tutorial,
      trayCapacity,
      rows: 0,
      cols: 0,
      palette: { ...DEFAULT_PALETTE },
      grid: [],
      tileCount: 0,
      hiddenCount: 0,
      keyCount: 0,
      lockCount: 0,
      colorCounts: {},
      validationErrors: errors
    };
  }

  const grid = raw.grid.map((rowStr) =>
    String(rowStr).trim().split(/\s+/).filter(Boolean)
  );

  const rows = grid.length;
  const cols = grid[0].length;

  if (cols === 0) {
    errors.push('Hàng đầu tiên của grid không có ô nào.');
  }

  const colorCounts = {};
  let tileCount = 0;
  let hiddenCount = 0;
  let keyCount = 0;
  let lockCount = 0;

  for (let r = 0; r < rows; r++) {
    if (grid[r].length !== cols) {
      errors.push(`Hàng ${r} có ${grid[r].length} cột, không khớp với ${cols} cột.`);
      continue;
    }
    for (let c = 0; c < cols; c++) {
      const cell = grid[r][c];
      if (isTileCell(cell)) {
        const color = getTileColor(cell);
        if (!color) {
          errors.push(`Ô tại (${r}, ${c}) có ký hiệu không hợp lệ: "${cell}".`);
          continue;
        }
        tileCount++;
        if (isHiddenTile(cell)) hiddenCount++;
        if (isKeyTile(cell)) keyCount++;
        if (isLockedTile(cell)) lockCount++;
        colorCounts[color] = (colorCounts[color] || 0) + 1;
      }
    }
  }

  if (tileCount === 0) {
    errors.push('Màn chơi không có ô màu nào.');
  }

  if (lockCount > 0 && keyCount === 0) {
    errors.push('Màn chơi có khối Khóa nhưng thiếu khối Chìa để mở.');
  }

  for (const [color, count] of Object.entries(colorCounts)) {
    if (count % 3 !== 0) {
      const colorName = DEFAULT_PALETTE[color]?.label || color;
      const need = 3 - (count % 3);
      errors.push(`Màu ${colorName} có ${count} ô (chưa chia hết cho 3, cần thêm ${need} ô).`);
    }
  }

  const palette = { ...DEFAULT_PALETTE };
  if (raw.palette && typeof raw.palette === 'object') {
    for (const [key, val] of Object.entries(raw.palette)) {
      if (typeof val === 'string') {
        palette[key] = {
          ...(DEFAULT_PALETTE[key] || { light: val, dark: val, label: key, symbol: key }),
          hex: val
        };
      } else if (val && typeof val === 'object') {
        palette[key] = {
          ...(DEFAULT_PALETTE[key] || { label: key, symbol: key }),
          ...val
        };
      }
    }
  }

  return {
    levelId,
    name,
    subtitle,
    difficulty,
    tutorial,
    trayCapacity,
    rows,
    cols,
    palette,
    grid,
    tileCount,
    hiddenCount,
    keyCount,
    lockCount,
    colorCounts,
    validationErrors: errors
  };
}
