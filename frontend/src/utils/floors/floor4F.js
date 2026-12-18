// frontend/src/utils/floors/floor4F.js
import { SHELL_4F } from '../architecturalShells.js';

// 貴重區灰框基準：{ x: 3.8, y: 1.5, w: 8.2, h: 7.2 }
const OX = 3.8;
const OY = 1.5;

export const FLOOR_4F = {
  floor: '4F',
  title: '4F 貴重區（24m × 24m｜比照 6F-B 右半區與核心筒）',
  orientation: 'east-up',
  zones: [
    { id: '4F-MAIN', label: '貴重區 (80H01~18)', ruleFloor: '4F', defaultRole: 'PICK', meterMode: true, pxPerM: 32, shell: SHELL_4F }
  ],
  zoneRacks: {
    '4F-MAIN': [
      // 上方橫排（貼齊上框 OY，每座維持 1.5m 長、0.6m 深，分散對齊 8.2m 寬度）
      { x: OX + 0.6, y: OY + 0, w: 1.5, h: 0.6, label: '80H06', xCode: 'H06' },
      { x: OX + 2.43, y: OY + 0, w: 1.5, h: 0.6, label: '80H05', xCode: 'H05' },
      { x: OX + 4.26, y: OY + 0, w: 1.5, h: 0.6, label: '80H04', xCode: 'H04' },
      { x: OX + 6.1, y: OY + 0, w: 1.5, h: 0.6, label: '80H03', xCode: 'H03' },

      // 左牆直排（貼齊左框 OX，每座維持 1.5m 長、0.6m 深）
      { x: OX + 0, y: OY + 0.8, w: 0.6, h: 1.5, label: '80H07', xCode: 'H07' },
      { x: OX + 0, y: OY + 2.5, w: 0.6, h: 1.5, label: '80H08', xCode: 'H08' },
      { x: OX + 0, y: OY + 4.2, w: 0.6, h: 1.5, label: '80H09', xCode: 'H09' },

      // 右牆直排（貼齊右框 OX + 8.2 - 0.6 = OX + 7.6，每座維持 1.5m 長）
      { x: OX + 7.6, y: OY + 1.6, w: 0.6, h: 1.5, label: '80H02', xCode: 'H02' },
      { x: OX + 7.6, y: OY + 3.4, w: 0.6, h: 1.5, label: '80H01', xCode: 'H01' },

      // 中左雙排島（背靠背：80H10~11 / 80H12~13，每座 1.5m）
      { x: OX + 2.0, y: OY + 1.6, w: 0.65, h: 1.5, label: '80H10', xCode: 'H10' },
      { x: OX + 2.0, y: OY + 3.4, w: 0.65, h: 1.5, label: '80H11', xCode: 'H11' },
      { x: OX + 2.65, y: OY + 1.6, w: 0.65, h: 1.5, label: '80H12', xCode: 'H12' },
      { x: OX + 2.65, y: OY + 3.4, w: 0.65, h: 1.5, label: '80H13', xCode: 'H13' },

      // 中右雙排島（背靠背：80H14~15 / 80H16~17，每座 1.5m）
      { x: OX + 4.9, y: OY + 1.6, w: 0.65, h: 1.5, label: '80H14', xCode: 'H14' },
      { x: OX + 4.9, y: OY + 3.4, w: 0.65, h: 1.5, label: '80H15', xCode: 'H15' },
      { x: OX + 5.55, y: OY + 1.6, w: 0.65, h: 1.5, label: '80H16', xCode: 'H16' },
      { x: OX + 5.55, y: OY + 3.4, w: 0.65, h: 1.5, label: '80H17', xCode: 'H17' },

      // 下方長排（貼齊下框 OY + 7.2 - 0.6 = OY + 6.6，緊鄰入口左側：80H18 小藍格）
      { x: OX + 0, y: OY + 6.6, w: 6.8, h: 0.6, label: '80H18(小藍格)', xCode: 'H18' }
    ]
  },
  i: []
};