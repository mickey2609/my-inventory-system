// frontend/src/utils/floors/floor6F.js
import { SHELL_6F } from '../architecturalShells.js';

// 依「偶數排 ↔ 奇數排+1 共用走道，背靠背貼近」動態計算 X 座標
function buildPairedVerticalRows(startNum, endNum, startX, endX, y, h, suffix, disabledNums = [], rackW = 0.62) {
  const nums = [];
  const step = startNum >= endNum ? -1 : 1;
  for (let n = startNum; step > 0 ? n <= endNum : n >= endNum; n += step) {
    nums.push(n);
  }
  if (nums.length === 0) return [];

  // 權重：面對面共用走道(偶數 <-> 奇數+1) = 2.0；背靠背貼緊 = 0.25
  const gaps = [];
  let totalWeight = 0;
  for (let i = 0; i < nums.length - 1; i++) {
    const a = nums[i];
    const b = nums[i + 1];
    const minN = Math.min(a, b);
    const isSharedAisle = (minN % 2 === 0);
    const weight = isSharedAisle ? 2.2 : 0.2;
    gaps.push(weight);
    totalWeight += weight;
  }

  const totalSpan = Math.max(0.5, endX - startX);
  const availGapSpan = Math.max(0.2, totalSpan - nums.length * rackW);
  const unitGap = totalWeight > 0 ? availGapSpan / totalWeight : 0;

  const rows = [];
  let curX = startX;
  for (let i = 0; i < nums.length; i++) {
    const n = nums[i];
    const code = `L${String(n).padStart(2, '0')}`;
    const isOff = disabledNums.includes(n);
    rows.push({
      x: Number(curX.toFixed(2)),
      y,
      w: Number(rackW.toFixed(2)),
      h,
      label: `${isOff ? '不使用 ' : ''}80${code}${suffix}`,
      xCode: code
    });
    if (i < gaps.length) {
      curX += rackW + gaps[i] * unitGap;
    }
  }
  return rows;
}

// 6F B區重型層架（K01~K05：K04 左右兩端 14.8m ~ 45.0m 精準切齊 K05 兩端）
const RACKS_6F_B_K = [
  { x: 13.0, y: 1.2, w: 38.0, h: 1.3, label: '80K01061A~092C', xCode: 'K01' },
  { x: 14.8, y: 4.7, w: 36.2, h: 1.3, label: '80K02061A~090C', xCode: 'K02' },
  { x: 14.8, y: 6.1, w: 36.2, h: 1.3, label: '80K03061A~090C', xCode: 'K03' },
  { x: 14.8, y: 9.6, w: 30.2, h: 1.3, label: '80K04057A~090C', xCode: 'K04' },
  { x: 14.8, y: 11.0, w: 8.6, h: 1.3, label: '80K05085A~090C', xCode: 'K05' },
  { x: 24.6, y: 11.0, w: 10.8, h: 1.3, label: '80K05075A~082C', xCode: 'K05' },
  { x: 36.6, y: 11.0, w: 8.4, h: 1.3, label: '80K05067A~072C', xCode: 'K05' }
];

// 6F C區重型層架（K01~K05：K04 左右兩端 15.0m ~ 45.2m 精準切齊 K05 兩端）
const RACKS_6F_C_K = [
  { x: 9.0, y: 1.2, w: 38.0, h: 1.3, label: '80K01027A~058C', xCode: 'K01' },
  { x: 9.0, y: 4.7, w: 36.2, h: 1.3, label: '80K02029A~058C', xCode: 'K02' },
  { x: 9.0, y: 6.1, w: 36.2, h: 1.3, label: '80K03029A~058C', xCode: 'K03' },
  { x: 15.0, y: 9.6, w: 30.2, h: 1.3, label: '80K04029A~052C', xCode: 'K04' },
  { x: 15.0, y: 11.0, w: 8.4, h: 1.3, label: '80K05047A~052C', xCode: 'K05' },
  { x: 24.6, y: 11.0, w: 10.8, h: 1.3, label: '80K05037A~044C', xCode: 'K05' },
  { x: 36.6, y: 11.0, w: 8.6, h: 1.3, label: '80K05029A~034C', xCode: 'K05' }
];

export const FLOOR_6F = {
  floor: '6F',
  title: '6F 東側夾層（B～D區｜柱距12m）',
  orientation: 'east-up',
  zones: [
    { id: '6F-B', label: 'B區 (撿貨區)', ruleFloor: '6F', defaultRole: 'PICK', meterMode: true, pxPerM: 20, shell: SHELL_6F['6F-B'] },
    { id: '6F-B-STORAGE', label: 'B區 (庫區｜K01~05 C層)', ruleFloor: '6F', defaultRole: 'STORAGE', meterMode: true, pxPerM: 20, shell: SHELL_6F['6F-B'] },
    { id: '6F-C', label: 'C區 (撿貨區)', ruleFloor: '6F', defaultRole: 'PICK', meterMode: true, pxPerM: 20, shell: SHELL_6F['6F-C'] },
    { id: '6F-C-STORAGE', label: 'C區 (庫區｜K01~05 C層)', ruleFloor: '6F', defaultRole: 'STORAGE', meterMode: true, pxPerM: 20, shell: SHELL_6F['6F-C'] },
    { id: '6F-D', label: 'D區 (撿貨區)', ruleFloor: '6F', defaultRole: 'PICK', meterMode: true, pxPerM: 20, shell: SHELL_6F['6F-D'] }
  ],
  zoneRacks: {
    '6F-B': [
      ...RACKS_6F_B_K,
      ...buildPairedVerticalRows(84, 75, 13.8, 23.2, 15.6, 8.0, '001A~005F', [84]),
      ...buildPairedVerticalRows(74, 71, 24.4, 28.1, 15.6, 6.2, '002A~005F'),
      ...buildPairedVerticalRows(70, 61, 28.6, 37.3, 15.6, 8.0, '001A~005F', [61])
    ],
    '6F-B-STORAGE': RACKS_6F_B_K,
    '6F-C': [
      ...RACKS_6F_C_K,
      ...buildPairedVerticalRows(60, 53, 24.4, 31.9, 15.6, 8.0, '001A~050E'),
      ...buildPairedVerticalRows(52, 49, 32.3, 35.9, 15.6, 6.2, '002A~050E'),
      ...buildPairedVerticalRows(48, 39, 36.6, 46.1, 15.6, 8.0, '001A~050E'),
      ...buildPairedVerticalRows(38, 31, 47.2, 54.8, 15.6, 8.0, '001A~050E')
    ],
    '6F-C-STORAGE': RACKS_6F_C_K,
    '6F-D': [
      ...buildPairedVerticalRows(30, 21, 13.4, 23.1, 0.8, 12.2, '021A~060F'),
      ...buildPairedVerticalRows(20, 9, 24.4, 35.6, 0.8, 12.2, '021A~060C'),
      ...buildPairedVerticalRows(8, 7, 36.6, 38.4, 0.8, 10.2, '021A~060C'),
      ...buildPairedVerticalRows(6, 1, 38.8, 44.3, 0.8, 12.2, '021A~060C'),
      ...buildPairedVerticalRows(30, 21, 13.4, 23.1, 15.6, 8.0, '001A~020C'),
      ...buildPairedVerticalRows(20, 9, 24.4, 35.6, 15.6, 8.0, '001A~020C'),
      ...buildPairedVerticalRows(8, 3, 36.6, 42.1, 15.6, 4.5, '001A~020C')
    ]
  },
  i: []
};