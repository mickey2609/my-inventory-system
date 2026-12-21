// frontend/src/utils/floors/floor3F.js
import { SHELL_3F_BC } from '../architecturalShells.js';

// B/C區重型層架（深度 1.0m；E08/E01 避開 y=2 與 y=22 柱子不重疊）
const RACKS_3F_BC = [
  // ==================== B區（北半跨 y = 2.6m ~ 11.4m｜80E05 ~ 80E08） ====================
  { x: 24.6, y: 2.6, w: 46.8, h: 1.0, label: '80E08001A~039E', xCode: 'E08' },
  { x: 24.6, y: 5.5, w: 27.6, h: 1.0, label: '80E07017A~039E', xCode: 'E07' },
  { x: 54.6, y: 5.5, w: 16.8, h: 1.0, label: '80E07001A~013E', xCode: 'E07' },
  { x: 24.6, y: 6.8, w: 27.6, h: 1.0, label: '80E06017A~039E', xCode: 'E06' },
  { x: 54.6, y: 6.8, w: 16.8, h: 1.0, label: '80E06001A~013E', xCode: 'E06' },
  { x: 24.6, y: 9.7, w: 27.6, h: 1.0, label: '80E05017A~039E', xCode: 'E05' },
  { x: 54.6, y: 9.7, w: 16.8, h: 1.0, label: '80E05001A~013E', xCode: 'E05' },

  // ==================== C區（南半跨 y = 12.6m ~ 21.4m｜80E01 ~ 80E04） ====================
  { x: 24.6, y: 13.3, w: 27.6, h: 1.0, label: '80E04017A~039E', xCode: 'E04' },
  { x: 54.6, y: 13.3, w: 16.8, h: 1.0, label: '80E04001A~013E', xCode: 'E04' },
  { x: 24.6, y: 16.2, w: 27.6, h: 1.0, label: '80E03017A~039E', xCode: 'E03' },
  { x: 54.6, y: 16.2, w: 16.8, h: 1.0, label: '80E03001A~013E', xCode: 'E03' },
  { x: 24.6, y: 17.5, w: 27.6, h: 1.0, label: '80E02017A~039E', xCode: 'E02' },
  { x: 54.6, y: 17.5, w: 16.8, h: 1.0, label: '80E02001A~013E', xCode: 'E02' },
  { x: 24.8, y: 20.4, w: 10.4, h: 1.0, label: '80E01031A~038E', xCode: 'E01' },
  { x: 36.8, y: 20.4, w: 10.4, h: 1.0, label: '80E01021A~028E', xCode: 'E01' },
  { x: 48.8, y: 20.4, w: 10.4, h: 1.0, label: '80E01012A~018E', xCode: 'E01' },
  { x: 60.8, y: 20.4, w: 10.4, h: 1.0, label: '80E01002A~009E', xCode: 'E01' }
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