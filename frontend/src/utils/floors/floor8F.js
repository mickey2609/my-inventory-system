// frontend/src/utils/floors/floor8F.js
import { SHELL_8F } from '../architecturalShells.js';

// 依「偶數排 ↔ 奇數排+1 共用走道，背靠背貼近」動態計算 X 座標
function buildPairedVerticalQRows(startNum, endNum, startX, endX, y, h, suffix, disabledNums = [], rackW = 0.62) {
  const nums = [];
  const step = startNum >= endNum ? -1 : 1;
  for (let n = startNum; step > 0 ? n <= endNum : n >= endNum; n += step) {
    nums.push(n);
  }
  if (nums.length === 0) return [];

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
    const code = `Q${String(n).padStart(2, '0')}`;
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

function build8FARacks() {
  const rows = [
    { x: 6.2, y: 12.6, w: 5.6, h: 4.0, label: '80R43001A~008A(落地儲位*8)', xCode: 'R43' }
  ];

  const cols = [
    { n: 42, x: 15.6 }, { n: 41, x: 16.5 },
    { n: 40, x: 17.6 }, { n: 39, x: 18.5 },
    { n: 38, x: 19.6 }, { n: 37, x: 20.5 },
    { n: 36, x: 21.6 }, { n: 35, x: 22.5 },
    { n: 34, x: 24.4, topH: 9.2 }, { n: 33, x: 25.3, topH: 9.2 },
    { n: 32, x: 26.4 }, { n: 31, x: 27.3 },
    { n: 30, x: 28.4 }, { n: 29, x: 29.3 },
    { n: 28, x: 30.4 }, { n: 27, x: 31.3 },
    { n: 26, x: 32.4 }, { n: 25, x: 33.3 },
    { n: 24, x: 34.4 }, { n: 23, x: 35.3 },
    { n: 22, x: 36.4, topY: 2.6, topH: 8.4, topRange: '021~052A~B', botH: 7.4, botRange: '001~015A~B' },
    { n: 21, x: 37.3, topY: 2.6, topH: 8.4, topRange: '021~052A~B', botH: 7.4, botRange: '001~015A~B' },
    { n: 20, x: 38.4, topY: 2.6, topH: 9.8, topRange: '021~052A~B' },
    { n: 19, x: 39.3, topY: 2.6, topH: 9.8, topRange: '021~052A~B' },
    { n: 18, x: 40.3, topY: 2.6, topH: 9.8, topRange: '021~052A~B' },
    { n: 17, x: 41.2, topY: 2.6, topH: 9.8, topRange: '021~052A~B' },
    { n: 16, x: 42.2, topY: 2.6, topH: 9.8, topRange: '021~052A~B' },
    { n: 15, x: 43.1, topY: 2.6, topH: 9.8, topRange: '021~052A~B' },
    { n: 14, x: 44.1, topY: 2.6, topH: 9.8, topRange: '021~052A~B' },
    { n: 13, x: 45.0, topY: 2.6, topH: 9.8, topRange: '021~052A~B' },
    { n: 12, x: 46.0, topY: 2.6, topH: 9.8, topRange: '021~062A~L(小藍格)' },
    { n: 11, x: 46.9, topY: 2.6, topH: 9.8, topRange: '021~062A~L(小藍格)' }
  ];

  cols.forEach((c) => {
    const code = `R${String(c.n).padStart(2, '0')}`;
    const topY = c.topY ?? 1.2;
    const topH = c.topH ?? 11.2;
    const topRange = c.topRange ?? '021~056A~B';
    const botH = c.botH ?? 9.2;
    const botRange = c.botRange ?? '001~020A~B';

    rows.push({
      x: c.x,
      y: topY,
      w: 0.85,
      h: topH,
      label: `80${code}${topRange}`,
      xCode: code
    });

    rows.push({
      x: c.x,
      y: 14.2,
      w: 0.85,
      h: botH,
      label: `80${code}${botRange}`,
      xCode: code
    });
  });

  return rows;
}

const RACKS_8F_B_R = [
  { x: 13.0, y: 1.2, w: 44.5, h: 1.3, label: '80R01063A~098C', xCode: 'R01' },
  { x: 15.4, y: 4.7, w: 29.2, h: 1.3, label: '80R02075A~096C', xCode: 'R02' },
  { x: 15.4, y: 6.1, w: 29.2, h: 1.3, label: '80R03075A~096C', xCode: 'R03' },
  { x: 15.4, y: 9.6, w: 29.2, h: 1.3, label: '80R04075A~096C', xCode: 'R04' },
  { x: 15.4, y: 11.0, w: 8.0, h: 1.3, label: '80R05091A~096C', xCode: 'R05' },
  { x: 24.6, y: 11.0, w: 10.8, h: 1.3, label: '80R05081A~088C', xCode: 'R05' },
  { x: 36.6, y: 11.0, w: 8.0, h: 1.3, label: '80R05075A~078C', xCode: 'R05' }
];

const RACKS_8F_C_R = [
  { x: 1.5, y: 1.2, w: 45.5, h: 1.3, label: '80R01027A~062C', xCode: 'R01' },
  { x: 15.4, y: 4.7, w: 29.2, h: 1.3, label: '80R02029A~050C', xCode: 'R02' },
  { x: 15.4, y: 6.1, w: 29.2, h: 1.3, label: '80R03029A~050C', xCode: 'R03' },
  { x: 15.4, y: 9.6, w: 29.2, h: 1.3, label: '80R04029A~050C', xCode: 'R04' },
  { x: 15.4, y: 11.0, w: 8.0, h: 1.3, label: '80R05047A~050C', xCode: 'R05' },
  { x: 24.6, y: 11.0, w: 10.8, h: 1.3, label: '80R05037A~044C', xCode: 'R05' },
  { x: 36.6, y: 11.0, w: 8.0, h: 1.3, label: '80R05029A~034C', xCode: 'R05' }
];

const RACKS_8F_D_R = [
  { x: 13.0, y: 1.2, w: 31.6, h: 1.3, label: '80R01001A~026C', xCode: 'R01' },
  { x: 15.4, y: 4.7, w: 26.8, h: 1.3, label: '80R02003A~024C', xCode: 'R02' },
  { x: 15.4, y: 6.1, w: 26.8, h: 1.3, label: '80R03003A~024C', xCode: 'R03' },
  { x: 15.4, y: 9.6, w: 26.8, h: 1.3, label: '80R04003A~024C', xCode: 'R04' },
  { x: 15.4, y: 11.0, w: 8.0, h: 1.3, label: '80R05019A~024C', xCode: 'R05' },
  { x: 24.6, y: 11.0, w: 10.8, h: 1.3, label: '80R05009A~016C', xCode: 'R05' },
  { x: 36.6, y: 11.0, w: 5.6, h: 1.3, label: '80R05003A~006C', xCode: 'R05' }
];

// 8F-D Q01~Q30 整區目前不使用
const Q_ALL_DISABLED_D = Array.from({ length: 30 }, (_, i) => i + 1);

export const FLOOR_8F = {
  floor: '8F',
  title: '8F 東側夾層（A～D區｜柱距12m）',
  orientation: 'east-up',
  zones: [
    { id: '8F-A', label: 'A區 (撿貨區｜R11~43)', ruleFloor: '8F', defaultRole: 'PICK', meterMode: true, pxPerM: 20, shell: SHELL_8F['8F-A'] },
    { id: '8F-B', label: 'B區 (撿貨區｜R01~05 A~B + Q61~84)', ruleFloor: '8F', defaultRole: 'PICK', meterMode: true, pxPerM: 20, shell: SHELL_8F['8F-B'] },
    { id: '8F-B-STORAGE', label: 'B區 (庫區｜R01~05 C層)', ruleFloor: '8F', defaultRole: 'STORAGE', meterMode: true, pxPerM: 20, shell: SHELL_8F['8F-B'] },
    { id: '8F-C', label: 'C區 (撿貨區｜R01~05 A~B + Q31~60)', ruleFloor: '8F', defaultRole: 'PICK', meterMode: true, pxPerM: 20, shell: SHELL_8F['8F-C'] },
    { id: '8F-C-STORAGE', label: 'C區 (庫區｜R01~05 C層)', ruleFloor: '8F', defaultRole: 'STORAGE', meterMode: true, pxPerM: 20, shell: SHELL_8F['8F-C'] },
    { id: '8F-D', label: 'D區 (撿貨區｜R01~05 A~B + Q01~30不使用)', ruleFloor: '8F', defaultRole: 'PICK', meterMode: true, pxPerM: 20, shell: SHELL_8F['8F-D'] },
    { id: '8F-D-STORAGE', label: 'D區 (庫區｜R01~05 C層)', ruleFloor: '8F', defaultRole: 'STORAGE', meterMode: true, pxPerM: 20, shell: SHELL_8F['8F-D'] }
  ],
  zoneRacks: {
    '8F-A': build8FARacks(),
    '8F-B': [
      ...RACKS_8F_B_R,
      ...buildPairedVerticalQRows(84, 73, 13.6, 24.1, 15.6, 8.0, '001A~005F'),
      ...buildPairedVerticalQRows(72, 71, 24.5, 26.0, 15.6, 6.2, '002A~005F'),
      ...buildPairedVerticalQRows(70, 61, 26.5, 35.8, 15.6, 8.0, '001A~005F', [61])
    ],
    '8F-B-STORAGE': RACKS_8F_B_R,
    '8F-C': [
      ...RACKS_8F_C_R,
      ...buildPairedVerticalQRows(60, 51, 24.4, 33.8, 15.6, 8.0, '001A~005E'),
      ...buildPairedVerticalQRows(50, 49, 34.2, 36.0, 15.6, 6.2, '002A~005E'),
      ...buildPairedVerticalQRows(48, 37, 36.6, 47.9, 15.6, 8.0, '001A~005E'),
      ...buildPairedVerticalQRows(36, 31, 48.6, 54.4, 15.6, 8.0, '001A~005E')
    ],
    '8F-C-STORAGE': RACKS_8F_C_R,
    '8F-D': [
      ...RACKS_8F_D_R,
      ...buildPairedVerticalQRows(30, 19, 13.6, 24.2, 15.6, 8.0, '001A~005E', Q_ALL_DISABLED_D),
      ...buildPairedVerticalQRows(18, 7, 24.6, 35.8, 15.6, 8.0, '001A~005E', Q_ALL_DISABLED_D),
      ...buildPairedVerticalQRows(6, 1, 36.4, 41.8, 15.6, 4.5, '001A~005E', Q_ALL_DISABLED_D)
    ],
    '8F-D-STORAGE': RACKS_8F_D_R
  },
  i: []
};