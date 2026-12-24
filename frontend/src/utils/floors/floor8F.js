// frontend/src/utils/floors/floor8F.js
import { SHELL_8F } from '../architecturalShells.js';

function buildPairedVerticalQRows(startNum, endNum, startX, endX, y, h, suffix, disabledNums = [], rackW = 0.62) {
  const nums = [];
  const step = startNum >= endNum ? -1 : 1;
  for (let n = startNum; step > 0 ? n <= endNum : n >= endNum; n += step) {
    nums.push(n);
  }
  if (nums.length === 0) return [];

  const totalSpan = Math.max(0.5, endX - startX);

  // 若僅有 2 排且為背靠背組合（例如 Q72/Q71、Q50/Q49），固定貼緊置中，不被總寬度拉開
  if (nums.length === 2 && Math.min(nums[0], nums[1]) % 2 !== 0) {
    const tightGap = 0.12;
    const pairW = rackW * 2 + tightGap;
    const offsetX = startX + Math.max(0, (totalSpan - pairW) / 2);
    return nums.map((n, i) => {
      const code = `Q${String(n).padStart(2, '0')}`;
      const isOff = disabledNums.includes(n);
      return {
        x: Number((offsetX + i * (rackW + tightGap)).toFixed(2)),
        y,
        w: Number(rackW.toFixed(2)),
        h,
        label: `${isOff ? '不使用 ' : ''}80${code}${suffix}`,
        xCode: code
      };
    });
  }

  const gaps = [];
  let totalWeight = 0;
  for (let i = 0; i < nums.length - 1; i++) {
    const a = nums[i];
    const b = nums[i + 1];
    const minN = Math.min(a, b);
    const isSharedAisle = (minN % 2 === 0);
    const weight = isSharedAisle ? 2.4 : 0.18;
    gaps.push(weight);
    totalWeight += weight;
  }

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

// 8F-A R11~R42 同樣套用背靠背貼緊、偶數↔奇數+1 共用走道拉寬
function build8FARacks() {
  const rows = [
    { x: 6.2, y: 12.6, w: 5.6, h: 4.0, label: '80R43001A~008A(落地儲位*8)', xCode: 'R43' }
  ];

  const metaByNum = {};
  for (let n = 11; n <= 42; n++) {
    metaByNum[n] = { topY: 1.2, topH: 11.2, topRange: '021~056A~B', botH: 9.2, botRange: '001~020A~B' };
  }
  metaByNum[34].topH = 9.2;
  metaByNum[33].topH = 9.2;
  [22, 21].forEach(n => {
    metaByNum[n].topY = 2.6;
    metaByNum[n].topH = 8.4;
    metaByNum[n].topRange = '021~052A~B';
    metaByNum[n].botH = 7.4;
    metaByNum[n].botRange = '001~015A~B';
  });
  for (let n = 13; n <= 20; n++) {
    metaByNum[n].topY = 2.6;
    metaByNum[n].topH = 9.8;
    metaByNum[n].topRange = '021~052A~B';
  }
  [12, 11].forEach(n => {
    metaByNum[n].topY = 2.6;
    metaByNum[n].topH = 9.8;
    metaByNum[n].topRange = '021~062A~L(小藍格)';
  });

  const placeRGroup = (startN, endN, startX, endX, rackW = 0.62) => {
    const nums = [];
    for (let n = startN; n >= endN; n--) nums.push(n);
    const gaps = [];
    let totalWeight = 0;
    for (let i = 0; i < nums.length - 1; i++) {
      const minN = Math.min(nums[i], nums[i + 1]);
      const weight = (minN % 2 === 0) ? 2.4 : 0.18;
      gaps.push(weight);
      totalWeight += weight;
    }
    const availGapSpan = Math.max(0.2, (endX - startX) - nums.length * rackW);
    const unitGap = totalWeight > 0 ? availGapSpan / totalWeight : 0;

    let curX = startX;
    for (let i = 0; i < nums.length; i++) {
      const n = nums[i];
      const code = `R${String(n).padStart(2, '0')}`;
      const m = metaByNum[n];
      rows.push({ x: Number(curX.toFixed(2)), y: m.topY, w: rackW, h: m.topH, label: `80${code}${m.topRange}`, xCode: code });
      rows.push({ x: Number(curX.toFixed(2)), y: 14.2, w: rackW, h: m.botH, label: `80${code}${m.botRange}`, xCode: code });
      if (i < gaps.length) curX += rackW + gaps[i] * unitGap;
    }
  };

  placeRGroup(42, 35, 15.6, 23.4, 0.62);
  placeRGroup(34, 23, 24.4, 36.2, 0.62);
  placeRGroup(22, 11, 36.5, 47.8, 0.60);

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