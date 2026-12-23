// frontend/src/utils/architecturalShells.js
// 全棟建築結構基準：柱心間距 12 公尺（1 單位 = 1 公尺）

export function buildStructuralColumns(widthM, depthM) {
  const cols = [];
  for (let x = 0; x <= widthM; x += 12) {
    for (let y = 0; y <= depthM; y += 12) {
      cols.push({ x, y });
    }
  }
  return cols;
}

// 2F 西側夾層柱位（18m + 6m = 24m）
export function buildWestWingColumns(widthM = 60) {
  const yAxes = [0, 18, 24];
  const cols = [];
  for (let x = 0; x <= widthM; x += 12) {
    for (const y of yAxes) {
      cols.push({ x, y });
    }
  }
  return cols;
}

// B區南側（西側牆面）核心筒標準配置（排煙管道左緣貼齊 x=36m 柱子，機房往左加寬至 w=6.5m）
const STANDARD_B_SOUTH_CORE = [
  { x: 36.0, y: 18, w: 3.0, h: 6, label: '排煙管道' },
  { x: 39.0, y: 18, w: 6.5, h: 6, label: '機房' },
  { x: 45.5, y: 18, w: 2.5, h: 6, label: '樓梯' },
  { x: 48, y: 20, w: 3.5, h: 4, label: '客梯' },
  { x: 51.5, y: 20, w: 3.5, h: 4, label: '棧板機' },
  { x: 55, y: 18, w: 5, h: 6, label: '電梯' }
];

// C區南側（西側牆面）核心筒標準配置（排煙管道右緣貼齊 x=24m 柱子，機房往右加寬至 w=5.5m）
const STANDARD_C_SOUTH_CORE = [
  { x: 0, y: 18, w: 5, h: 6, label: '電梯' },
  { x: 5, y: 20, w: 3.5, h: 4, label: '棧板機' },
  { x: 8.5, y: 18, w: 3.5, h: 6, label: '樓梯' },
  { x: 12, y: 18, w: 3.5, h: 6, label: '樓梯' },
  { x: 15.5, y: 18, w: 5.5, h: 6, label: '機房' },
  { x: 21.0, y: 18, w: 3.0, h: 6, label: '排煙管道' }
];

// 2F 東側夾層標準固定隔間（B/C區茶水間、廁所位於中線柱子 y=12m 的上方：y: 8.4, h: 3.6）
export const SHELL_2F_EAST = {
  '2F-E-A': {
    widthM: 60,
    depthM: 24,
    columns: buildStructuralColumns(60, 24),
    rooms: [
      { x: 0, y: 0, w: 6, h: 17, label: '廁所、茶水間' },
      { x: 6, y: 0, w: 6, h: 12, label: '電梯' },
      { x: 0, y: 17, w: 12, h: 7, label: '梯間' },
      { x: 12, y: 17, w: 2.5, h: 7, label: '排煙管道' },
      { x: 25, y: 0, w: 10, h: 4, label: '空壓系統' },
      { x: 48, y: 0, w: 12, h: 12, label: '空調機房' },
      { x: 56.5, y: 20.5, w: 3.5, h: 3.5, label: '排煙管道' }
    ]
  },
  '2F-E-B': {
    widthM: 60,
    depthM: 24,
    columns: buildStructuralColumns(60, 24),
    rooms: [
      { x: 0, y: 0, w: 12, h: 12, label: '空調機房' },
      { x: 48, y: 8.4, w: 12, h: 3.6, label: '茶水間、廁所' },
      { x: 0, y: 20.5, w: 4, h: 3.5, label: '排煙管道' },
      { x: 5.5, y: 18.5, w: 5.5, h: 5.5, label: '輸送帶預留垂直開口' },
      ...STANDARD_B_SOUTH_CORE
    ]
  },
  '2F-E-C': {
    widthM: 60,
    depthM: 24,
    columns: buildStructuralColumns(60, 24),
    rooms: [
      { x: 0, y: 8.4, w: 12, h: 3.6, label: '茶水間、廁所' },
      { x: 48, y: 0, w: 12, h: 12, label: '空調機房' },
      ...STANDARD_C_SOUTH_CORE,
      { x: 56, y: 20.5, w: 4, h: 3.5, label: '排煙管道' }
    ]
  }
};

// 2F 西側夾層標準固定隔間
export const SHELL_2F_WEST = {
  '2F-W-A': {
    widthM: 60,
    depthM: 24,
    columns: buildWestWingColumns(60),
    rooms: [
      { x: 0, y: 0, w: 12, h: 13, label: '電梯' },
      { x: 0, y: 13, w: 3.5, h: 6, label: '樓梯' },
      { x: 3.5, y: 13, w: 8.5, h: 11, label: '機房' },
      { x: 56, y: 18, w: 4, h: 6, label: '排煙管道' }
    ]
  },
  '2F-W-B': {
    widthM: 60,
    depthM: 24,
    columns: buildWestWingColumns(60),
    rooms: [
      { x: 2.5, y: 18, w: 3.5, h: 6, label: '排煙管道' },
      { x: 48, y: 0, w: 12, h: 6, label: '樓梯' },
      { x: 54, y: 6, w: 6, h: 6, label: '電梯' },
      { x: 48, y: 12, w: 12, h: 6, label: '空調機房' },
      { x: 48, y: 18, w: 12, h: 4, label: '廁所、茶水間' }
    ]
  },
  '2F-W-C': {
    widthM: 60,
    depthM: 24,
    columns: buildWestWingColumns(60),
    rooms: [
      { x: 0, y: 0, w: 12, h: 6, label: '樓梯' },
      { x: 0, y: 6, w: 6, h: 6, label: '電梯' },
      { x: 0, y: 12, w: 12, h: 6, label: '空調機房' },
      { x: 0, y: 18, w: 12, h: 4, label: '廁所、茶水間' },
      { x: 55, y: 18, w: 3.5, h: 6, label: '排煙管道' }
    ]
  }
};

// 3F B/C區重型層架作業區（2m 走道在柱子外側：y=0~2m 與 y=22~24m；柱子位於 y=2 / 12 / 22）
export const SHELL_3F_BC = {
  widthM: 84,
  depthM: 24,
  columns: (() => {
    const cols = [];
    for (let x = 0; x <= 84; x += 12) {
      for (const y of [2, 12, 22]) {
        cols.push({ x, y });
      }
    }
    return cols;
  })(),
  rooms: [
    // 兩部電梯 6m × 6m 背靠背（緊貼中線 y=12）
    { x: 0, y: 6.0, w: 6.0, h: 6.0, label: '電梯 (B區)', roomType: 'ELEVATOR' },
    { x: 0, y: 12.0, w: 6.0, h: 6.0, label: '電梯 (C區)', roomType: 'ELEVATOR' },
    // 兩座樓梯並排在電梯旁（x=6~12），與待上架區相接
    { x: 6.0, y: 2.0, w: 6.0, h: 10.0, label: '樓梯 (B區)', roomType: 'STAIR' },
    { x: 6.0, y: 12.0, w: 6.0, h: 10.0, label: '樓梯 (C區)', roomType: 'STAIR' },
    // 待上架區與出貨區（緊貼 y=2 與 y=22 柱子內側）
    { x: 12, y: 2.0, w: 12, h: 20.0, label: '待上架區 (12m)' },
    { x: 72, y: 2.0, w: 12, h: 20.0, label: '出貨區 (12m)' }
  ]
};

// 4F 獨立庫房（維持 8.2m × 7.2m 貴重區灰框，並補上上方與左側綠色區域）
export const SHELL_4F = {
  widthM: 24,
  depthM: 24,
  columns: buildStructuralColumns(24, 24),
  rooms: [
    { x: 18.5, y: 0, w: 5.5, h: 12, label: '茶水間、廁所' },
    // 下方 B區南側核心筒（原 x=36~60 平移為 0~24）
    { x: 0.0, y: 18, w: 3.0, h: 6, label: '排煙管道' },
    { x: 3.0, y: 18, w: 6.5, h: 6, label: '機房' },
    { x: 9.5, y: 18, w: 2.5, h: 6, label: '樓梯' },
    { x: 12.0, y: 20, w: 3.5, h: 4, label: '客梯' },
    { x: 15.5, y: 20, w: 3.5, h: 4, label: '棧板機' },
    { x: 19.0, y: 18, w: 5.0, h: 6, label: '電梯' },
    // 補齊：貴重區上方與左側綠底空間
    { x: 0.0, y: 0.0, w: 16.5, h: 1.5, label: '' },
    { x: 0.0, y: 1.5, w: 3.8, h: 7.2, label: '' },
    // 貴重區灰框（維持 8.2m × 7.2m，右緣切齊 x=12m 柱心）與入口
    { x: 3.8, y: 1.5, w: 8.2, h: 7.2, label: '4F 貴重專區 (80H01~18)' },
    { x: 10.6, y: 8.7, w: 1.4, h: 1.0, label: '入口' }
  ]
};

// 6F 東側夾層標準固定隔間
export const SHELL_6F = {
  '6F-B': {
    widthM: 60,
    depthM: 24,
    columns: buildStructuralColumns(60, 24),
    rooms: [
      { x: 0, y: 0, w: 12, h: 12, label: '空調機房' },
      { x: 54.5, y: 0, w: 5.5, h: 12, label: '茶水間、廁所' },
      { x: 1.5, y: 20.5, w: 3.5, h: 3.5, label: '排煙管道' },
      { x: 8.5, y: 18, w: 4.5, h: 6, label: '輸送帶預留垂直開口' },
      ...STANDARD_B_SOUTH_CORE
    ]
  },
  '6F-C': {
    widthM: 60,
    depthM: 24,
    columns: buildStructuralColumns(60, 24),
    rooms: [
      { x: 0, y: 0, w: 5.5, h: 12, label: '茶水間、廁所' },
      { x: 48, y: 0, w: 12, h: 12, label: '空調機房' },
      ...STANDARD_C_SOUTH_CORE,
      { x: 56, y: 20.5, w: 4, h: 3.5, label: '排煙管道' }
    ]
  },
  '6F-D': {
    widthM: 60,
    depthM: 24,
    columns: buildStructuralColumns(60, 24),
    rooms: [
      { x: 0, y: 0, w: 12, h: 12, label: '空調機房' },
      { x: 48, y: 0, w: 6, h: 14, label: '電梯' },
      { x: 54, y: 0, w: 6, h: 17, label: '廁所、茶水間' },
      { x: 1.5, y: 18, w: 3.5, h: 6, label: '排煙管道' },
      { x: 8.5, y: 18, w: 3.5, h: 6, label: '輸送帶預留開口' },
      { x: 36.5, y: 20.5, w: 5.5, h: 3.5, label: '排煙管道' },
      { x: 42, y: 17, w: 3.5, h: 7, label: '樓梯' },
      { x: 45.5, y: 17, w: 14.5, h: 7, label: '梯間' }
    ]
  }
};

// 7F 全層柱位
export function build7FColumns() {
  const xAxes = [0, 6, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120, 132];
  const cols = [];
  for (const x of xAxes) {
    for (let y = 0; y <= 60; y += 12) {
      cols.push({ x, y });
    }
  }
  return cols;
}

export const SHELL_7F = {
  '7F-A': {
    widthM: 132,
    depthM: 60,
    columns: build7FColumns().filter((c) => !(c.x < 12 && c.y < 12)),
    cutouts: [{ x: 0, y: 0, w: 12, h: 12 }],
    dividers: [{ x1: 108, y1: 0, x2: 108, y2: 60, label: '挑高區 ◀｜▶ 東側夾層' }],
    rooms: [
      { x: 12, y: 0, w: 12, h: 3.5, label: '機房' },
      { x: 12, y: 3.5, w: 12, h: 3.5, label: '樓梯' },
      { x: 12, y: 7, w: 12, h: 5, label: '電梯' },
      { x: 24, y: 0, w: 4.5, h: 4.8, label: '排煙管道' },
      { x: 0.5, y: 54, w: 4.5, h: 5, label: '排煙管道' },
      { x: 108, y: 0, w: 9, h: 12, label: '梯間' },
      { x: 108, y: 12, w: 6, h: 2.5, label: '排煙管道' },
      { x: 117, y: 0, w: 15, h: 6, label: '廁所、茶水間' },
      { x: 117, y: 6, w: 15, h: 6, label: '電梯' },
      { x: 108, y: 56, w: 5, h: 4, label: '排煙管道' }
    ]
  },
  '7F-B': {
    widthM: 132,
    depthM: 60,
    columns: build7FColumns(),
    dividers: [{ x1: 108, y1: 0, x2: 108, y2: 60, label: '挑高區 ◀｜▶ 東側夾層' }],
    rooms: [
      { x: 1, y: 0.5, w: 4.5, h: 4.0, label: '排煙管道' },
      { x: 12, y: 52, w: 6, h: 8, label: '電梯' },
      { x: 18, y: 48, w: 6, h: 12, label: '樓梯' },
      { x: 108, y: 0, w: 5, h: 4, label: '排煙管道' },
      { x: 110, y: 8, w: 5, h: 5, label: '輸送帶預留垂直開口' },
      { x: 108, y: 36, w: 6, h: 3, label: '排煙管道' },
      { x: 108, y: 39, w: 6, h: 6.5, label: '機房' },
      { x: 108, y: 45.5, w: 6, h: 2.5, label: '樓梯' },
      { x: 108, y: 48, w: 4, h: 3.5, label: '客梯' },
      { x: 108, y: 51.5, w: 4, h: 3.5, label: '棧板機' },
      { x: 108, y: 55, w: 6, h: 5, label: '電梯' }
    ]
  },
  '7F-C': {
    widthM: 132,
    depthM: 60,
    columns: build7FColumns(),
    dividers: [{ x1: 108, y1: 0, x2: 108, y2: 60, label: '挑高區 ◀｜▶ 東側夾層' }],
    rooms: [
      { x: 12, y: 0, w: 6, h: 8, label: '電梯' },
      { x: 18, y: 0, w: 6, h: 12, label: '樓梯' },
      { x: 0.5, y: 54, w: 4.5, h: 5, label: '排煙管道' },
      { x: 108, y: 0, w: 6, h: 5, label: '電梯' },
      { x: 108, y: 5, w: 4, h: 3.5, label: '棧板機' },
      { x: 108, y: 8.5, w: 4, h: 3.5, label: '樓梯' },
      { x: 108, y: 12, w: 6, h: 3.5, label: '樓梯' },
      { x: 108, y: 15.5, w: 6, h: 5.5, label: '機房' },
      { x: 108, y: 21, w: 6, h: 3, label: '排煙管道' },
      { x: 108, y: 56, w: 5, h: 4, label: '排煙管道' }
    ]
  },
  '7F-D': {
    widthM: 132,
    depthM: 60,
    columns: build7FColumns().filter((c) => !(c.x < 12 && c.y > 48)),
    cutouts: [{ x: 0, y: 48, w: 12, h: 12 }],
    dividers: [{ x1: 108, y1: 0, x2: 108, y2: 60, label: '挑高區 ◀｜▶ 東側夾層' }],
    rooms: [
      { x: 1, y: 0.5, w: 4.5, h: 4.0, label: '排煙管道' },
      { x: 12, y: 48, w: 12, h: 5, label: '電梯' },
      { x: 12, y: 53, w: 12, h: 3.5, label: '樓梯' },
      { x: 12, y: 56.5, w: 12, h: 3.5, label: '機房' },
      { x: 24, y: 55.2, w: 4.5, h: 4.8, label: '排煙管道' },
      { x: 108, y: 0, w: 5, h: 4, label: '排煙管道' },
      { x: 110, y: 8, w: 5, h: 5, label: '輸送帶預留垂直開口' },
      { x: 108, y: 36, w: 5.5, h: 8.5, label: '排煙管道' },
      { x: 108, y: 44.5, w: 5.5, h: 3.5, label: '樓梯' },
      { x: 108, y: 48, w: 9, h: 12, label: '梯間' },
      { x: 117, y: 48, w: 15, h: 6, label: '電梯' },
      { x: 117, y: 54, w: 15, h: 6, label: '廁所、茶水間' }
    ]
  }
};

// 8F 東側夾層標準固定隔間
export const SHELL_8F = {
  '8F-A': {
    widthM: 60,
    depthM: 24,
    columns: buildStructuralColumns(60, 24),
    rooms: [
      ...SHELL_2F_EAST['2F-E-A'].rooms.filter((rm) => rm.label !== '空壓系統' && rm.label !== '空調機房'),
      { x: 48.2, y: 0, w: 11.8, h: 11.8, label: '空調機房' },
      { x: 36.2, y: 0, w: 11.6, h: 1.5, label: '室外機' }
    ]
  },
  '8F-B': SHELL_2F_EAST['2F-E-B'],
  '8F-C': SHELL_2F_EAST['2F-E-C'],
  '8F-D': SHELL_6F['6F-D']
};