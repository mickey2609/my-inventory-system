// frontend/src/utils/floors/floor3F.js
import { SHELL_3F_BC } from '../architecturalShells.js';

// B/C區重型層架（整體右移 +12m，上下兩側 y=0~2m 與 y=22~24m 留出走道不貼牆）
const RACKS_3F_BC = [
  // ==================== B區（北半跨 y = 2.0m ~ 12.0m｜80E05 ~ 80E08） ====================
  { x: 24.6, y: 2.2, w: 46.8, h: 1.5, label: '80E08001A~039E', xCode: 'E08' },
  { x: 24.6, y: 5.0, w: 27.6, h: 1.5, label: '80E07017A~039E', xCode: 'E07' },
  { x: 54.6, y: 5.0, w: 16.8, h: 1.5, label: '80E07001A~013E', xCode: 'E07' },
  { x: 24.6, y: 6.7, w: 27.6, h: 1.5, label: '80E06017A~039E', xCode: 'E06' },
  { x: 54.6, y: 6.7, w: 16.8, h: 1.5, label: '80E06001A~013E', xCode: 'E06' },
  { x: 24.6, y: 9.6, w: 27.6, h: 1.5, label: '80E05017A~039E', xCode: 'E05' },
  { x: 54.6, y: 9.6, w: 16.8, h: 1.5, label: '80E05001A~013E', xCode: 'E05' },

  // ==================== C區（南半跨 y = 12.0m ~ 22.0m｜80E01 ~ 80E04） ====================
  { x: 24.6, y: 12.9, w: 27.6, h: 1.5, label: '80E04017A~039E', xCode: 'E04' },
  { x: 54.6, y: 12.9, w: 16.8, h: 1.5, label: '80E04001A~013E', xCode: 'E04' },
  { x: 24.6, y: 15.8, w: 27.6, h: 1.5, label: '80E03017A~039E', xCode: 'E03' },
  { x: 54.6, y: 15.8, w: 16.8, h: 1.5, label: '80E03001A~013E', xCode: 'E03' },
  { x: 24.6, y: 17.5, w: 27.6, h: 1.5, label: '80E02017A~039E', xCode: 'E02' },
  { x: 54.6, y: 17.5, w: 16.8, h: 1.5, label: '80E02001A~013E', xCode: 'E02' },
  { x: 24.8, y: 20.3, w: 10.4, h: 1.5, label: '80E01031A~038E', xCode: 'E01' },
  { x: 36.8, y: 20.3, w: 10.4, h: 1.5, label: '80E01021A~028E', xCode: 'E01' },
  { x: 48.8, y: 20.3, w: 10.4, h: 1.5, label: '80E01012A~018E', xCode: 'E01' },
  { x: 60.8, y: 20.3, w: 10.4, h: 1.5, label: '80E01002A~009E', xCode: 'E01' }
];

export const FLOOR_3F = {
  floor: '3F',
  title: '3F B/C區重型層架（東側朝右橫向｜柱距12m）',
  orientation: 'east-right',
  zones: [
    { id: '3F-BC-PICK', label: 'B/C區 (撿貨區)', ruleFloor: '3F', defaultRole: 'PICK', meterMode: true, pxPerM: 16, shell: SHELL_3F_BC },
    { id: '3F-BC-STORAGE', label: 'B/C區 (庫區)', ruleFloor: '3F', defaultRole: 'STORAGE', meterMode: true, pxPerM: 16, shell: SHELL_3F_BC }
  ],
  zoneRacks: {
    '3F-BC-PICK': RACKS_3F_BC,
    '3F-BC-STORAGE': RACKS_3F_BC
  },
  i: []
};