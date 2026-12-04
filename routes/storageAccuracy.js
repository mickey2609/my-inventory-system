// routes/storageAccuracy.js
const express = require('express');

module.exports = function(db) {
  const router = express.Router();

  // 驗證是否為系統管理員 (僅限 admin 帳號或 sys_admin 角色)
  function requireSysAdmin(req, res, next) {
    const headerUser = String(req.headers['x-username'] || req.body?.operator_username || '').trim();

    if (!headerUser) {
      return res.status(403).json({ success: false, message: '⛔ 權限不足：僅限系統管理員 (admin) 執行此操作！' });
    }

    db.get(`SELECT username, role FROM users WHERE username = ?`, [headerUser], (err, row) => {
      if (!err && row && (row.username.toLowerCase() === 'admin' || row.role === 'sys_admin')) {
        return next();
      }
      return res.status(403).json({ success: false, message: '⛔ 權限不足：僅限系統管理員 (admin) 執行此操作！' });
    });
  }

  const DEFAULT_ZONE_ZONES = [
    { zone_name: '80D-B區', floor: '2F西', storage_type: '重型層架-低', wh: '80', area: 'B', x_start: 'A01', x_end: 'A06', y_start: '043', y_end: '072', layer_start: 'A', layer_end: 'B', rack_length_m: 18, zone_role: 'BOTH' },
    { zone_name: '80D-B區', floor: '2F西', storage_type: '落地儲位', wh: '80', area: 'B', x_start: 'A06', x_end: 'A08', y_start: '043', y_end: '072', layer_start: 'A', layer_end: 'A', rack_length_m: 18, zone_role: 'STORAGE' },
    { zone_name: '80D-C區', floor: '2F西', storage_type: '重型層架-低', wh: '80', area: 'C', x_start: 'A01', x_end: 'A06', y_start: '005', y_end: '034', layer_start: 'A', layer_end: 'B', rack_length_m: 18, zone_role: 'CLOSED' },
    { zone_name: '80D-C區', floor: '2F西', storage_type: '落地儲位', wh: '80', area: 'C', x_start: 'A07', x_end: 'A08', y_start: '005', y_end: '034', layer_start: 'A', layer_end: 'A', rack_length_m: 18, zone_role: 'CLOSED' },
    { zone_name: '80C2A', floor: '2F東', storage_type: '落地儲位', wh: '80', area: 'A', x_start: 'C2A', x_end: 'C2A', y_start: '002', y_end: '056', layer_start: 'A', layer_end: 'I', rack_length_m: 26, zone_role: 'BOTH' },
    { zone_name: '80C2B', floor: '2F東', storage_type: '落地儲位', wh: '80', area: 'B', x_start: 'C2B', x_end: 'C2B', y_start: '002', y_end: '056', layer_start: 'A', layer_end: 'I', rack_length_m: 26, zone_role: 'BOTH' },
    { zone_name: '80C2C', floor: '2F東', storage_type: '落地儲位', wh: '80', area: 'C', x_start: 'C2C', x_end: 'C2C', y_start: '002', y_end: '056', layer_start: 'A', layer_end: 'I', rack_length_m: 26, zone_role: 'CLOSED' },
    { zone_name: '80E-B區', floor: '3F', storage_type: '重型層架', wh: '80', area: 'B', x_start: 'E05', x_end: 'E08', y_start: '001', y_end: '039', layer_start: 'C', layer_end: 'E', rack_length_m: 24, zone_role: 'STORAGE' },
    { zone_name: '80E-B區', floor: '3F', storage_type: '重型層架-低', wh: '80', area: 'B', x_start: 'E05', x_end: 'E08', y_start: '001', y_end: '039', layer_start: 'A', layer_end: 'B', rack_length_m: 24, zone_role: 'PICK' },
    { zone_name: '80E-C區', floor: '3F', storage_type: '重型層架', wh: '80', area: 'C', x_start: 'E01', x_end: 'E04', y_start: '001', y_end: '039', layer_start: 'C', layer_end: 'E', rack_length_m: 24, zone_role: 'STORAGE' },
    { zone_name: '80E-C區', floor: '3F', storage_type: '重型層架-低', wh: '80', area: 'C', x_start: 'E01', x_end: 'E04', y_start: '001', y_end: '039', layer_start: 'A', layer_end: 'B', rack_length_m: 24, zone_role: 'PICK' },
    { zone_name: '80H(貴重區)', floor: '4F', storage_type: '中型層架(格)', wh: '80', area: 'B', x_start: 'H01', x_end: 'H17', y_start: '001', y_end: '005', layer_start: 'A', layer_end: 'E', rack_length_m: 6, zone_role: 'PICK' },
    { zone_name: '80H(貴重區)', floor: '4F', storage_type: '小藍格', wh: '80', area: 'B', x_start: 'H18', x_end: 'H18', y_start: '001', y_end: '028', layer_start: 'A', layer_end: 'G', rack_length_m: 12, zone_role: 'PICK' },
    { zone_name: '80K、L-B區', floor: '6F', storage_type: '重型層架', wh: '80', area: 'B', x_start: 'K01', x_end: 'K05', y_start: '061', y_end: '092', layer_start: 'A', layer_end: 'C', rack_length_m: 20, zone_role: 'BOTH' },
    { zone_name: '80K、L-B區', floor: '6F', storage_type: 'AGV層架', wh: '80', area: 'B', x_start: 'L61', x_end: 'L84', y_start: '001', y_end: '005', layer_start: 'A', layer_end: 'F', rack_length_m: 6, zone_role: 'PICK' },
    { zone_name: '80K、L-C區', floor: '6F', storage_type: '重型層架', wh: '80', area: 'C', x_start: 'K01', x_end: 'K05', y_start: '027', y_end: '058', layer_start: 'A', layer_end: 'C', rack_length_m: 20, zone_role: 'BOTH' },
    { zone_name: '80K、L-C區', floor: '6F', storage_type: 'AGV層架', wh: '80', area: 'C', x_start: 'L31', x_end: 'L60', y_start: '001', y_end: '005', layer_start: 'A', layer_end: 'E', rack_length_m: 6, zone_role: 'PICK' },
    { zone_name: '80L-D區', floor: '6F', storage_type: 'AGV層架', wh: '80', area: 'D', x_start: 'L01', x_end: 'L26', y_start: '001', y_end: '060', layer_start: 'A', layer_end: 'E', rack_length_m: 28, zone_role: 'PICK' },
    { zone_name: '80L-D區', floor: '6F', storage_type: 'AGV層架', wh: '80', area: 'D', x_start: 'L27', x_end: 'L30', y_start: '001', y_end: '060', layer_start: 'A', layer_end: 'G', rack_length_m: 28, zone_role: 'PICK' },
    { zone_name: '80M01-53(第一段)', floor: '7F', storage_type: 'AGV層架', wh: '80', area: 'A', x_start: 'M01', x_end: 'M53', y_start: '001', y_end: '052', layer_start: 'A', layer_end: 'E', rack_length_m: 24, zone_role: 'PICK' },
    { zone_name: '80M01-53(第二段)', floor: '7F', storage_type: 'AGV層架', wh: '80', area: 'A', x_start: 'M03', x_end: 'M53', y_start: '056', y_end: '067', layer_start: 'A', layer_end: 'F', rack_length_m: 8, zone_role: 'PICK' },
    { zone_name: '80M01-53(第三段)', floor: '7F', storage_type: 'AGV層架', wh: '80', area: 'A', x_start: 'M01', x_end: 'M53', y_start: '068', y_end: '079', layer_start: 'A', layer_end: 'E', rack_length_m: 8, zone_role: 'PICK' },
    { zone_name: '80M01-53(第四段)', floor: '7F', storage_type: 'AGV層架', wh: '80', area: 'A', x_start: 'M43', x_end: 'M53', y_start: '080', y_end: '094', layer_start: 'A', layer_end: 'E', rack_length_m: 9, zone_role: 'PICK' },
    { zone_name: '80O(貴重區)', floor: '7F', storage_type: '鐵櫃', wh: '80', area: 'A', x_start: 'O01', x_end: 'O01', y_start: '001', y_end: '027', layer_start: 'A', layer_end: 'L', rack_length_m: 12, zone_role: 'PICK' },
    { zone_name: '80N55-69(重型架)', floor: '7F', storage_type: '重型層架', wh: '80', area: 'A', x_start: 'N55', x_end: 'N69', y_start: '052', y_end: '075', layer_start: 'A', layer_end: 'E', rack_length_m: 16, zone_role: 'BOTH' },
    { zone_name: '80N35-53(重型架)', floor: '7F', storage_type: '重型層架', wh: '80', area: 'B', x_start: 'N35', x_end: 'N53', y_start: '027', y_end: '075', layer_start: 'A', layer_end: 'E', rack_length_m: 30, zone_role: 'BOTH' },
    { zone_name: '80N015-33(重型架)', floor: '7F', storage_type: '重型層架', wh: '80', area: 'C', x_start: 'N15', x_end: 'N33', y_start: '001', y_end: '075', layer_start: 'A', layer_end: 'E', rack_length_m: 42, zone_role: 'BOTH' },
    { zone_name: '80N34', floor: '7F', storage_type: '落地儲位', wh: '80', area: 'C', x_start: 'N34', x_end: 'N34', y_start: '001', y_end: '044', layer_start: 'A', layer_end: 'A', rack_length_m: 25, zone_role: 'STORAGE' },
    { zone_name: '80S01-05(重型架)', floor: '7F', storage_type: '重型層架', wh: '80', area: 'D', x_start: 'S01', x_end: 'S05', y_start: '001', y_end: '049', layer_start: 'A', layer_end: 'E', rack_length_m: 28, zone_role: 'BOTH' },
    { zone_name: '80N01-14(重型架)', floor: '7F', storage_type: '重型層架', wh: '80', area: 'D', x_start: 'N01', x_end: 'N14', y_start: '001', y_end: '068', layer_start: 'A', layer_end: 'E', rack_length_m: 38, zone_role: 'BOTH' },
    { zone_name: '80R-A區', floor: '8F', storage_type: 'AGV層架', wh: '80', area: 'A', x_start: 'R11', x_end: 'R42', y_start: '001', y_end: '056', layer_start: 'A', layer_end: 'F', rack_length_m: 26, zone_role: 'PICK' },
    { zone_name: '80R、Q-B區', floor: '8F', storage_type: '重型層架', wh: '80', area: 'B', x_start: 'R01', x_end: 'R05', y_start: '063', y_end: '098', layer_start: 'A', layer_end: 'C', rack_length_m: 22, zone_role: 'BOTH' },
    { zone_name: '80R、Q-C區', floor: '8F', storage_type: '重型層架', wh: '80', area: 'C', x_start: 'R01', x_end: 'R05', y_start: '027', y_end: '062', layer_start: 'A', layer_end: 'C', rack_length_m: 22, zone_role: 'BOTH' },
    { zone_name: '80R、Q-D區', floor: '8F', storage_type: '重型層架', wh: '80', area: 'D', x_start: 'R01', x_end: 'R05', y_start: '001', y_end: '026', layer_start: 'A', layer_end: 'C', rack_length_m: 16, zone_role: 'BOTH' }
  ];

  // 標準 20 大區預設對照（搭配可匯入的類別定義.xlsx 完整 1,302 筆明細）
  const DEFAULT_CATEGORIES_CATALOG = [
    { cat_code: 'DA', cat_name: '日用品' },
    { cat_code: 'DB', cat_name: '食品飲料' },
    { cat_code: 'DC', cat_name: '周邊耗材' },
    { cat_code: 'DD', cat_name: '保養' },
    { cat_code: 'DE', cat_name: '彩妝' },
    { cat_code: 'DF', cat_name: '香氛' },
    { cat_code: 'DG', cat_name: '數位' },
    { cat_code: 'DH', cat_name: '健康' },
    { cat_code: 'DI', cat_name: '流行' },
    { cat_code: 'DJ', cat_name: '親子' },
    { cat_code: 'DM', cat_name: '家電' },
    { cat_code: 'DN', cat_name: '精品' },
    { cat_code: 'DP', cat_name: '大家電3' },
    { cat_code: 'DQ', cat_name: '居家' },
    { cat_code: 'DR', cat_name: '零組件' },
    { cat_code: 'DS', cat_name: '新3C' },
    { cat_code: 'DW', cat_name: '寵物' },
    { cat_code: 'DX', cat_name: '書籍' },
    { cat_code: 'DY', cat_name: '運動休閒' },
    { cat_code: 'KA', cat_name: 'K商品' }
  ];

  const DEFAULT_SKU_GROUPS = [
    { name: '商品ID溫度區', skus: [] },
    { name: '商品ID貴重區', skus: [] },
    { name: '商品ID票卷區', skus: [] },
    { name: '商品ID清倉區', skus: [] }
  ];

  const DEFAULT_MODE_SETTINGS = {
    mode: 'CAT_TRADE',
    tierA_min: 50,
    tierB_min: 10,
    tierC_min: 1,
    sku_groups: DEFAULT_SKU_GROUPS
  };

  const VALID_ZONE_ROLES = ['STORAGE', 'PICK', 'BOTH', 'CLOSED'];

  const BASE_RACK_CAPACITY_ORDER = [
    { baseType: '鐵櫃', maxCf: 0.2 },
    { baseType: '小藍格', maxCf: 0.6 },
    { baseType: '中型層架(格)', maxCf: 1.8 },
    { baseType: 'AGV層架-紙抽', maxCf: 1.8 },
    { baseType: 'AGV層架', maxCf: 7.1 },
    { baseType: '中型層架', maxCf: 8.6 },
    { baseType: '重型層架-低', maxCf: 39.8 },
    { baseType: '重型層架', maxCf: 45.5 },
    { baseType: '落地儲位', maxCf: 45.5 },
    { baseType: '自動化板式', maxCf: 49.8 },
    { baseType: '板式', maxCf: 49.8 }
  ];

  function formatZoneRoleLabel(role) {
    const map = {
      STORAGE: '庫區',
      PICK: '撿貨區',
      BOTH: '庫區+撿貨區',
      CLOSED: '關閉中'
    };
    return map[role] || '撿貨區';
  }

  function normalizeBaseRackType(rawType) {
    const t = String(rawType || '').trim();
    if (!t) return '';
    if (t.includes('鐵櫃')) return '鐵櫃';
    if (t.includes('小藍格')) return '小藍格';
    if (t.includes('中型層架(格)')) return '中型層架(格)';
    if (t.includes('紙抽')) return 'AGV層架-紙抽';
    if (t.includes('AGV')) return 'AGV層架';
    if (t.includes('中型層架') || t.includes('小層架')) return '中型層架';
    if (t.includes('重型層架-低') || /重(30|50|65|80|90|100|110|140)/.test(t)) return '重型層架-低';
    if (t.includes('重型層架') || t.includes('重160')) return '重型層架';
    if (t.includes('落地')) return '落地儲位';
    if (t.includes('自動化板式')) return '自動化板式';
    if (t.includes('板式') || t.includes('板140')) return '板式';
    return t;
  }

  function classifyRackSpecByCubicFeet(totalCf) {
    const cf = Number(totalCf || 0);
    if (cf <= 0.2) return { label: '鐵櫃 (鐵10)', baseType: '鐵櫃' };
    if (cf <= 0.6) return { label: '小藍格 (小藍格20)', baseType: '小藍格' };
    if (cf <= 1.8) return { label: '中型層架(格) / AGV層架-紙抽', baseType: '中型層架(格)' };
    if (cf <= 5.3) return { label: 'AGV層架30 (A30)', baseType: 'AGV層架' };
    if (cf <= 7.1) return { label: 'AGV層架40 (A40)', baseType: 'AGV層架' };
    if (cf <= 8.6) return { label: '中型層架 / 小層架 (中40)', baseType: '中型層架' };
    if (cf <= 14.2) return { label: '重型層架-低7 (重50)', baseType: '重型層架-低' };
    if (cf <= 18.5) return { label: '重型層架-低6 (重65)', baseType: '重型層架-低' };
    if (cf <= 22.8) return { label: '重型層架-低5 (重80)', baseType: '重型層架-低' };
    if (cf <= 25.6) return { label: '重型層架-低4 (重90)', baseType: '重型層架-低' };
    if (cf <= 28.4) return { label: '重型層架-低3 (重100)', baseType: '重型層架-低' };
    if (cf <= 31.3) return { label: '重型層架-低2 (重110)', baseType: '重型層架-低' };
    if (cf <= 39.8) return { label: '重型層架-低1 (重140)', baseType: '重型層架-低' };
    if (cf <= 45.5) return { label: '重型層架160 / 落地儲位', baseType: '重型層架' };
    return { label: '自動化板式 / 超大材 (板140)', baseType: '自動化板式' };
  }

  function buildFloorRackInventory(masterRows, openRules) {
    const floorTypesMap = {};
    const addType = (fl, rawType) => {
      const f = String(fl || '').trim();
      const base = normalizeBaseRackType(rawType);
      if (!f || !base) return;
      if (!floorTypesMap[f]) floorTypesMap[f] = new Set();
      floorTypesMap[f].add(base);
      if (f.startsWith('2F') && f !== '2F') {
        if (!floorTypesMap['2F']) floorTypesMap['2F'] = new Set();
        floorTypesMap['2F'].add(base);
      }
    };

    (masterRows || []).forEach(m => {
      if (Number(m.grid_count || 0) > 0 || Number(m.cubic_feet || 0) > 0) {
        addType(m.floor, m.loc_type);
      }
    });
    (openRules || []).forEach(r => {
      addType(r.floor, r.storage_type);
    });

    const floorHasBaseType = (fl, baseType) => {
      const f = String(fl || '').trim();
      if (!f || !baseType) return false;
      const checkSet = (key) => {
        const set = floorTypesMap[key];
        if (!set || set.size === 0) return false;
        if (set.has(baseType)) return true;
        if (baseType === '中型層架(格)' && set.has('AGV層架-紙抽')) return true;
        if (baseType === '重型層架' && set.has('落地儲位')) return true;
        if ((baseType === '自動化板式' || baseType === '板式') && (set.has('自動化板式') || set.has('板式'))) return true;
        return false;
      };
      if (checkSet(f)) return true;
      if (f === '2F') return checkSet('2F東') || checkSet('2F西');
      return false;
    };

    const pickBestAvailableOnFloor = (fl, totalCf, idealSpec) => {
      const f = String(fl || '').trim();
      const set = floorTypesMap[f] || (f === '2F' ? (floorTypesMap['2F東'] || floorTypesMap['2F西']) : null);
      if (!set || set.size === 0) return idealSpec.label;

      const available = BASE_RACK_CAPACITY_ORDER.filter(item => set.has(item.baseType));
      if (available.length === 0) {
        const firstType = Array.from(set)[0];
        return `${firstType} (${f}現有層架｜原材積適${idealSpec.baseType})`;
      }

      const fit = available.find(item => item.maxCf >= Number(totalCf || 0)) || available[available.length - 1];
      return `${fit.baseType} (${f}現有規格｜原材積適${idealSpec.baseType})`;
    };

    return { floorTypesMap, floorHasBaseType, pickBestAvailableOnFloor };
  }

  function expandXRange(xStart, xEnd) {
    const s = String(xStart || '').trim().toUpperCase();
    const e = String(xEnd || '').trim().toUpperCase();
    if (!s || !e || s === e) return [s];
    const ms = s.match(/^([A-Z]+)(\d+)$/);
    const me = e.match(/^([A-Z]+)(\d+)$/);
    if (ms && me && ms[1] === me[1]) {
      const prefix = ms[1];
      const padLen = ms[2].length;
      const n1 = parseInt(ms[2], 10);
      const n2 = parseInt(me[2], 10);
      const step = n1 <= n2 ? 1 : -1;
      const list = [];
      for (let n = n1; step > 0 ? n <= n2 : n >= n2; n += step) {
        list.push(`${prefix}${String(n).padStart(padLen, '0')}`);
        if (list.length > 200) break;
      }
      return list;
    }
    return [s, e];
  }

  function ensureTables(callback) {
    db.serialize(() => {
      db.run(`
        CREATE TABLE IF NOT EXISTS storage_placement_rules (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          zone_name TEXT NOT NULL,
          floor TEXT NOT NULL,
          storage_type TEXT DEFAULT '',
          area TEXT DEFAULT '',
          x_start TEXT NOT NULL,
          x_end TEXT NOT NULL,
          y_start TEXT DEFAULT '001',
          y_end TEXT DEFAULT '999',
          layer_start TEXT DEFAULT 'A',
          layer_end TEXT DEFAULT 'Z',
          allowed_trade TEXT DEFAULT 'ALL',
          allowed_categories TEXT DEFAULT '[]',
          allowed_targets TEXT DEFAULT '[]',
          allowed_volumes TEXT DEFAULT '[]',
          allowed_sales_tiers TEXT DEFAULT '[]',
          rack_length_m REAL DEFAULT 20,
          zone_role TEXT DEFAULT 'PICK',
          enabled INTEGER DEFAULT 1,
          remark TEXT DEFAULT '',
          sort_order INTEGER DEFAULT 0
        )
      `);

      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN allowed_targets TEXT DEFAULT '[]'`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN allowed_sales_tiers TEXT DEFAULT '[]'`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN rack_length_m REAL DEFAULT 20`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN zone_role TEXT DEFAULT 'PICK'`, () => {});

      db.run(`
        CREATE TABLE IF NOT EXISTS storage_audit_records (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          batch_id TEXT NOT NULL,
          sku_id TEXT NOT NULL,
          sku_name TEXT NOT NULL,
          trade_type TEXT DEFAULT '',
          bin_code TEXT NOT NULL,
          qty INTEGER DEFAULT 0,
          floor TEXT DEFAULT '',
          area TEXT DEFAULT '',
          storage_type TEXT DEFAULT '',
          cat_code TEXT DEFAULT '',
          cat_name TEXT DEFAULT '',
          zone_id TEXT DEFAULT '',
          zone_name TEXT DEFAULT '',
          vol_type TEXT DEFAULT '',
          volume_type TEXT DEFAULT '',
          total_cubic_feet REAL DEFAULT 0,
          monthly_sales REAL DEFAULT 0,
          pick_days_m REAL DEFAULT 0,
          note TEXT DEFAULT ''
        )
      `);

      db.run(`ALTER TABLE storage_audit_records ADD COLUMN monthly_sales REAL DEFAULT 0`, () => {});
      db.run(`ALTER TABLE storage_audit_records ADD COLUMN pick_days_m REAL DEFAULT 0`, () => {});
      db.run(`ALTER TABLE storage_audit_records ADD COLUMN zone_id TEXT DEFAULT ''`, () => {});
      db.run(`ALTER TABLE storage_audit_records ADD COLUMN zone_name TEXT DEFAULT ''`, () => {});
      db.run(`ALTER TABLE storage_audit_records ADD COLUMN vol_type TEXT DEFAULT ''`, () => {});
      db.run(`ALTER TABLE storage_audit_records ADD COLUMN total_cubic_feet REAL DEFAULT 0`, () => {});

      db.run(`CREATE TABLE IF NOT EXISTS system_config (config_key TEXT PRIMARY KEY, config_value TEXT)`);

      db.get(`SELECT COUNT(*) as cnt FROM storage_placement_rules`, [], (err, row) => {
        if (!err && row && row.cnt === 0) {
          const stmt = db.prepare(`
            INSERT INTO storage_placement_rules
            (zone_name, floor, storage_type, area, x_start, x_end, y_start, y_end, layer_start, layer_end, allowed_trade, allowed_categories, allowed_targets, allowed_volumes, allowed_sales_tiers, rack_length_m, zone_role, enabled, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ALL', '[]', '[]', '[]', '[]', ?, ?, 1, ?)
          `);
          DEFAULT_ZONE_ZONES.forEach((z, idx) => {
            stmt.run(z.zone_name, z.floor, z.storage_type, z.area, z.x_start, z.x_end, z.y_start, z.y_end, z.layer_start, z.layer_end, z.rack_length_m || 20, z.zone_role || 'PICK', idx * 100);
          });
          stmt.finalize(() => {
            if (typeof callback === 'function') callback();
          });
        } else {
          if (typeof callback === 'function') callback();
        }
      });
    });
  }

  ensureTables();

  function getModeSettings(cb) {
    db.get(`SELECT config_value FROM system_config WHERE config_key = 'storage_accuracy_mode_settings'`, [], (err, row) => {
      if (row && row.config_value) {
        try {
          const parsed = JSON.parse(row.config_value);
          return cb({
            ...DEFAULT_MODE_SETTINGS,
            ...parsed,
            sku_groups: Array.isArray(parsed.sku_groups) && parsed.sku_groups.length > 0
              ? parsed.sku_groups
              : DEFAULT_SKU_GROUPS
          });
        } catch (e) {}
      }
      cb({ ...DEFAULT_MODE_SETTINGS, sku_groups: DEFAULT_SKU_GROUPS });
    });
  }

  function getCategoryDefinitions(cb) {
    db.get(`SELECT config_value FROM system_config WHERE config_key = 'storage_category_definitions'`, [], (err, row) => {
      if (row && row.config_value) {
        try {
          const parsed = JSON.parse(row.config_value);
          if (Array.isArray(parsed)) return cb(parsed);
        } catch (e) {}
      }
      cb([]);
    });
  }

  function classifySalesTier(monthlySales, settings) {
    const s = Number(monthlySales || 0);
    if (s >= Number(settings.tierA_min || 50)) return 'A';
    if (s >= Number(settings.tierB_min || 10)) return 'B';
    if (s >= Number(settings.tierC_min || 1)) return 'C';
    return 'D';
  }

  function formatTierLabel(tier) {
    const map = {
      A: 'A級爆品',
      B: 'B級常銷',
      C: 'C級慢銷',
      D: 'D級滯銷'
    };
    return map[tier] || tier;
  }

  function parseBinCode(binCode) {
    const clean = String(binCode || '').trim().toUpperCase().replace(/^80-/, '80');
    const m = clean.match(/^80([A-Z0-9]{3})(\d{2,3})([A-Z]?)$/);
    if (m) {
      const x = m[1];
      const y = parseInt(m[2], 10);
      const layer = m[3] || 'A';
      const subX = `${x}${String(y).padStart(2, '0')}`;
      return { x, y, layer, subX };
    }
    return null;
  }

  function compareX(val, start, end) {
    if (!val || !start || !end) return false;
    if (start === end) return val === start;
    const mVal = val.match(/^([A-Z0-9]+?)(\d+)$/);
    const mStart = start.match(/^([A-Z0-9]+?)(\d+)$/);
    const mEnd = end.match(/^([A-Z0-9]+?)(\d+)$/);
    if (mVal && mStart && mEnd) {
      if (mVal[1] !== mStart[1] && mVal[1] !== mEnd[1]) return val >= start && val <= end;
      const nVal = parseInt(mVal[2], 10);
      const nStart = parseInt(mStart[2], 10);
      const nEnd = parseInt(mEnd[2], 10);
      return mVal[1] === mStart[1] && nVal >= nStart && nVal <= nEnd;
    }
    return val >= start && val <= end;
  }

  function matchRuleForRecord(rec, sortedRules) {
    const parsed = parseBinCode(rec.bin_code);
    for (let i = 0; i < sortedRules.length; i++) {
      const r = sortedRules[i];
      if (r.floor && rec.floor) {
        const rf = String(r.floor).trim();
        const df = String(rec.floor).trim();
        const is2FMatch = rf.startsWith('2F') && df.startsWith('2F') &&
          (rf === '2F' || df === '2F' || df.startsWith(rf) || rf.startsWith(df));
        if (rf !== df && !is2FMatch) continue;
      }
      if (parsed) {
        const is5CharRule = r.x_start.length >= 5 || r.x_end.length >= 5;
        const targetX = is5CharRule ? parsed.subX : parsed.x;
        if (!compareX(targetX, r.x_start, r.x_end)) continue;

        if (!is5CharRule) {
          const rawY1 = parseInt(r.y_start || '0', 10);
          const rawY2 = parseInt(r.y_end || '999', 10);
          const yStart = Math.min(rawY1, rawY2);
          const yEnd = Math.max(rawY1, rawY2);
          if (parsed.y < yStart || parsed.y > yEnd) continue;
        }
        if (r.layer_start && r.layer_end) {
          if (parsed.layer < r.layer_start || parsed.layer > r.layer_end) continue;
        }
        return r;
      } else if (r.area && rec.area === r.area && r.floor === rec.floor) {
        return r;
      }
    }
    return null;
  }

  function parseRuleAllowedTargets(rule) {
    let targets = [];
    try {
      const raw = typeof rule.allowed_targets === 'string'
        ? JSON.parse(rule.allowed_targets || '[]')
        : (rule.allowed_targets || []);
      if (Array.isArray(raw)) targets = [...raw];
    } catch (e) {}

    if (targets.length === 0) {
      let cats = [];
      try {
        cats = typeof rule.allowed_categories === 'string'
          ? JSON.parse(rule.allowed_categories || '[]')
          : (rule.allowed_categories || []);
      } catch (e) {}
      if (Array.isArray(cats) && cats.length > 0) {
        targets = cats.map(c => `CAT:|${c}`);
      }
    }
    return targets;
  }

  function formatTargetDisplay(token) {
    const str = String(token || '');
    if (str.startsWith('GROUP:')) return `【專區】${str.slice(6)}`;
    if (str.startsWith('ZONE:')) {
      const [code, name] = str.slice(5).split('|');
      return code ? `【區】${code}-${name || ''}` : `【區】${name || ''}`;
    }
    if (str.startsWith('CAT:')) {
      const [code, name] = str.slice(4).split('|');
      return code ? `【大區】${code}-${name || ''}` : `【大區】${name || ''}`;
    }
    return str;
  }

  function loadAuditRecordsWithSales(cb) {
    db.all(`SELECT * FROM storage_audit_records`, [], (dErr, records) => {
      if (dErr) return cb(dErr, []);
      db.get(`SELECT imported_at FROM import_logs WHERE module_type = '80' ORDER BY id DESC LIMIT 1`, [], (lErr, latestLog) => {
        db.all(
          `SELECT item_id, item_name, borrow_proc, location, qty, zone_id, zone_name, floor, floor_zone, loc_type, big_zone_id, big_zone, vol_type, vol_check, cubic_feet, total_cubic_feet, monthly_sales, pick_days_m, assigned_floor, remark FROM inventory`,
          [],
          (iErr, invRows) => {
            const invByBinSku = new Map();
            const invSalesBySku = new Map();

            (invRows || []).forEach(iv => {
              const sku = String(iv.item_id || '').trim();
              const bin = String(iv.location || '').trim().toUpperCase();
              const ms = Number(iv.monthly_sales || 0);
              const pd = Number(iv.pick_days_m || 0);
              if (sku && bin) invByBinSku.set(`${sku}|${bin}`, iv);
              if (sku && (!invSalesBySku.has(sku) || ms > invSalesBySku.get(sku).ms)) {
                invSalesBySku.set(sku, { ms, pd });
              }
            });

            let auditBatchMs = 0;
            if (records && records.length > 0 && records[0].batch_id) {
              const m = String(records[0].batch_id).match(/^batch_(\d+)$/);
              if (m) auditBatchMs = Number(m[1]);
            }
            let mainImportMs = 0;
            if (latestLog && latestLog.imported_at) {
              const parsedMs = Date.parse(latestLog.imported_at.replace(' ', 'T') + 'Z');
              if (!Number.isNaN(parsedMs)) mainImportMs = parsedMs;
            }

            const shouldUseMainInventory =
              (invRows && invRows.length > 0) &&
              (!records || records.length === 0 || (mainImportMs > 0 && mainImportMs > auditBatchMs));

            if (shouldUseMainInventory) {
              const mapped = invRows
                .filter(iv => iv.item_id && iv.location)
                .map((iv, idx) => {
                  const totalCf = Number(iv.total_cubic_feet || 0) > 0
                    ? Number(iv.total_cubic_feet)
                    : Number((Number(iv.cubic_feet || 0) * Number(iv.qty || 0)).toFixed(2));
                  return {
                    id: idx + 1,
                    batch_id: 'main_inventory',
                    sku_id: iv.item_id || '',
                    sku_name: iv.item_name || '',
                    trade_type: iv.borrow_proc || '',
                    bin_code: iv.location || '',
                    qty: Number(iv.qty || 0),
                    floor: iv.floor || '',
                    area: iv.floor_zone || '',
                    storage_type: iv.loc_type || '',
                    cat_code: iv.big_zone_id || '',
                    cat_name: iv.big_zone || '',
                    zone_id: iv.zone_id || '',
                    zone_name: iv.zone_name || '',
                    vol_type: iv.vol_type || '',
                    volume_type: iv.vol_check || '',
                    total_cubic_feet: totalCf,
                    monthly_sales: Number(iv.monthly_sales || 0),
                    pick_days_m: Number(iv.pick_days_m || 0),
                    assigned_floor: iv.assigned_floor || '',
                    note: iv.remark || ''
                  };
                });
              return cb(null, mapped);
            }

            const enriched = (records || []).map(rec => {
              const exact = invByBinSku.get(`${rec.sku_id}|${String(rec.bin_code || '').toUpperCase()}`);
              let ms = Number(rec.monthly_sales || 0);
              let pd = Number(rec.pick_days_m || 0);
              if (ms === 0 && pd === 0) {
                if (exact) {
                  ms = Number(exact.monthly_sales || 0);
                  pd = Number(exact.pick_days_m || 0);
                } else if (invSalesBySku.has(rec.sku_id)) {
                  const fallback = invSalesBySku.get(rec.sku_id);
                  ms = fallback.ms;
                  pd = fallback.pd;
                }
              }
              const totalCf = Number(rec.total_cubic_feet || 0) > 0
                ? Number(rec.total_cubic_feet)
                : (exact
                    ? (Number(exact.total_cubic_feet || 0) > 0
                        ? Number(exact.total_cubic_feet)
                        : Number((Number(exact.cubic_feet || 0) * Number(rec.qty || 0)).toFixed(2)))
                    : 0);

              return {
                ...rec,
                zone_id: rec.zone_id || (exact ? exact.zone_id || '' : ''),
                zone_name: rec.zone_name || (exact ? exact.zone_name || '' : ''),
                vol_type: rec.vol_type || (exact ? exact.vol_type || '' : ''),
                volume_type: rec.volume_type || (exact ? exact.vol_check || '' : ''),
                total_cubic_feet: totalCf,
                monthly_sales: ms,
                pick_days_m: pd,
                assigned_floor: exact ? exact.assigned_floor || '' : ''
              };
            });

            cb(null, enriched);
          }
        );
      });
    });
  }

  // 0. 讀取 / 儲存參數設定（僅 admin 可寫入）
  router.get('/mode-settings', (req, res) => {
    ensureTables(() => {
      getModeSettings((settings) => {
        res.json({ success: true, settings });
      });
    });
  });

  router.post('/mode-settings/save', requireSysAdmin, (req, res) => {
    const incoming = req.body.settings || {};
    const cleanGroups = Array.isArray(incoming.sku_groups)
      ? incoming.sku_groups
          .filter(g => g && String(g.name || '').trim())
          .map(g => ({
            name: String(g.name).trim(),
            skus: Array.from(new Set((Array.isArray(g.skus) ? g.skus : []).map(s => String(s).trim()).filter(Boolean)))
          }))
      : DEFAULT_SKU_GROUPS;

    const clean = {
      mode: ['CAT_TRADE', 'SALES_TRADE', 'CAT_SALES_TRADE'].includes(incoming.mode) ? incoming.mode : 'CAT_TRADE',
      tierA_min: Math.max(1, Number(incoming.tierA_min || 50)),
      tierB_min: Math.max(1, Number(incoming.tierB_min || 10)),
      tierC_min: Math.max(1, Number(incoming.tierC_min || 1)),
      sku_groups: cleanGroups
    };
    db.run(
      `INSERT INTO system_config (config_key, config_value) VALUES ('storage_accuracy_mode_settings', ?)
       ON CONFLICT(config_key) DO UPDATE SET config_value = EXCLUDED.config_value`,
      [JSON.stringify(clean)],
      (err) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        res.json({ success: true, settings: clean, message: '🎉 參數設定（月銷門檻與商品ID專區）已儲存！' });
      }
    );
  });

  // 0.3 讀取 / 儲存類別定義對照表（來自類別定義.xlsx：材積、樓層、區編、區名、大區編、大區名）
  router.get('/category-definitions', (req, res) => {
    ensureTables(() => {
      getCategoryDefinitions((definitions) => {
        res.json({ success: true, count: definitions.length, definitions });
      });
    });
  });

  router.post('/category-definitions/save', requireSysAdmin, (req, res) => {
    const rows = Array.isArray(req.body.definitions) ? req.body.definitions : [];
    const cleaned = rows
      .filter(r => r && (r.zone_id || r.cat_code || r.zone_name || r.cat_name))
      .map(r => ({
        vol: String(r.vol || r['材積'] || '').trim(),
        floor: String(r.floor || r['樓層'] || '').trim(),
        zone_id: String(r.zone_id || r['區編'] || '').trim(),
        zone_name: String(r.zone_name || r['區名'] || '').trim(),
        cat_code: String(r.cat_code || r['大區編'] || '').trim(),
        cat_name: String(r.cat_name || r['大區名'] || '').trim()
      }));

    const floorMap = new Map();
    cleaned.forEach(d => {
      if (!d.floor) return;
      if (!floorMap.has(d.floor)) {
        floorMap.set(d.floor, {
          vols: new Set(),
          catTokens: new Set(),
          zoneTokens: new Set(),
          catNames: new Set()
        });
      }
      const entry = floorMap.get(d.floor);
      if (d.vol) entry.vols.add(d.vol);
      if (d.cat_code || d.cat_name) {
        entry.catTokens.add(`CAT:${d.cat_code}|${d.cat_name}`);
        if (d.cat_name) entry.catNames.add(d.cat_name);
      }
      if ((d.zone_id || d.zone_name) && d.zone_name !== '停用' && !d.zone_name.includes('(停用)')) {
        entry.zoneTokens.add(`ZONE:${d.zone_id}|${d.zone_name}`);
      }
    });

    ensureTables(() => {
      db.run(
        `INSERT INTO system_config (config_key, config_value) VALUES ('storage_category_definitions', ?)
         ON CONFLICT(config_key) DO UPDATE SET config_value = EXCLUDED.config_value`,
        [JSON.stringify(cleaned)],
        (err) => {
          if (err) return res.status(500).json({ success: false, message: err.message });

          const floorEntries = Array.from(floorMap.entries());
          if (floorEntries.length === 0) {
            return res.json({
              success: true,
              count: cleaned.length,
              message: `🎉 成功匯入並儲存 ${cleaned.length} 筆類別定義對照表！`
            });
          }

          let done = 0;
          let updatedRulesTotal = 0;
          floorEntries.forEach(([fl, agg]) => {
            const mergedTargets = [...Array.from(agg.catTokens), ...Array.from(agg.zoneTokens)];
            const mergedCats = Array.from(agg.catNames);
            const mergedVols = Array.from(agg.vols);

            db.run(
              `UPDATE storage_placement_rules
               SET allowed_targets = ?, allowed_categories = ?, allowed_volumes = ?
               WHERE UPPER(TRIM(floor)) = UPPER(TRIM(?)) AND zone_role != 'CLOSED'`,
              [JSON.stringify(mergedTargets), JSON.stringify(mergedCats), JSON.stringify(mergedVols), fl],
              function(uErr) {
                if (!uErr) updatedRulesTotal += (this.changes || 0);
                done++;
                if (done === floorEntries.length) {
                  res.json({
                    success: true,
                    count: cleaned.length,
                    updatedRules: updatedRulesTotal,
                    message: `🎉 已匯入 ${cleaned.length} 筆類別定義，並自動依樓層統整大區/區名與材積套用至 ${updatedRulesTotal} 條儲位規則！`
                  });
                }
              }
            );
          });
        }
      );
    });
  });

  // 0.5 取得下拉選單選項（合併類別定義對照表 + 現有庫存）
  router.get('/lookup-options', (req, res) => {
    ensureTables(() => {
      getCategoryDefinitions((catDefs) => {
        loadAuditRecordsWithSales((err, records) => {
          if (err) return res.status(500).json({ success: false, message: err.message });
          const skuMap = new Map();
          const zoneMap = new Map();
          const catMap = new Map();

          DEFAULT_CATEGORIES_CATALOG.forEach(c => {
            const cKey = `${c.cat_code}|${c.cat_name}`;
            catMap.set(cKey, {
              token: `CAT:${cKey}`,
              cat_code: c.cat_code,
              cat_name: c.cat_name,
              label: `${c.cat_code} - ${c.cat_name}`
            });
          });

          (catDefs || []).forEach(d => {
            if (d.zone_id || d.zone_name) {
              const zKey = `${d.zone_id}|${d.zone_name}`;
              if (!zoneMap.has(zKey)) {
                zoneMap.set(zKey, {
                  token: `ZONE:${zKey}`,
                  zone_id: d.zone_id,
                  zone_name: d.zone_name,
                  label: d.zone_id && d.zone_name ? `${d.zone_id} - ${d.zone_name}` : (d.zone_id || d.zone_name)
                });
              }
            }
            if (d.cat_code || d.cat_name) {
              const cKey = `${d.cat_code}|${d.cat_name}`;
              if (!catMap.has(cKey)) {
                catMap.set(cKey, {
                  token: `CAT:${cKey}`,
                  cat_code: d.cat_code,
                  cat_name: d.cat_name,
                  label: d.cat_code && d.cat_name ? `${d.cat_code} - ${d.cat_name}` : (d.cat_code || d.cat_name)
                });
              }
            }
          });

          (records || []).forEach(r => {
            const sku = String(r.sku_id || '').trim();
            const sName = String(r.sku_name || '').trim();
            if (sku && !skuMap.has(sku)) {
              skuMap.set(sku, { sku_id: sku, sku_name: sName, label: sName ? `${sku} - ${sName}` : sku });
            }

            const zId = String(r.zone_id || '').trim();
            const zName = String(r.zone_name || '').trim();
            if (zId || zName) {
              const zKey = `${zId}|${zName}`;
              if (!zoneMap.has(zKey)) {
                zoneMap.set(zKey, {
                  token: `ZONE:${zKey}`,
                  zone_id: zId,
                  zone_name: zName,
                  label: zId && zName ? `${zId} - ${zName}` : (zId || zName)
                });
              }
            }

            const cId = String(r.cat_code || '').trim();
            const cName = String(r.cat_name || '').trim();
            if (cId || cName) {
              const cKey = `${cId}|${cName}`;
              if (!catMap.has(cKey)) {
                catMap.set(cKey, {
                  token: `CAT:${cKey}`,
                  cat_code: cId,
                  cat_name: cName,
                  label: cId && cName ? `${cId} - ${cName}` : (cId || cName)
                });
              }
            }
          });

          res.json({
            success: true,
            categoryDefCount: (catDefs || []).length,
            skus: Array.from(skuMap.values()).sort((a, b) => a.sku_id.localeCompare(b.sku_id)),
            zones: Array.from(zoneMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
            categories: Array.from(catMap.values()).sort((a, b) => a.label.localeCompare(b.label))
          });
        });
      });
    });
  });

  // 1. 取得所有儲位擺放規則
  router.get('/rules', (req, res) => {
    ensureTables(() => {
      db.all(`SELECT * FROM storage_placement_rules ORDER BY floor ASC, x_start ASC, y_start ASC, id ASC`, [], (err, rows) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        const rules = (rows || []).map(r => {
          let cats = [], vols = [], tiers = [];
          try { cats = JSON.parse(r.allowed_categories || '[]'); } catch (e) {}
          try { vols = JSON.parse(r.allowed_volumes || '[]'); } catch (e) {}
          try { tiers = JSON.parse(r.allowed_sales_tiers || '[]'); } catch (e) {}
          const targets = parseRuleAllowedTargets(r);
          const zoneRole = VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK';
          return {
            ...r,
            allowed_categories: cats,
            allowed_targets: targets,
            allowed_volumes: vols,
            allowed_sales_tiers: tiers,
            rack_length_m: Number(r.rack_length_m || 20),
            zone_role: zoneRole,
            enabled: r.enabled === 1
          };
        });
        res.json({ success: true, rules });
      });
    });
  });

  // 2. 儲存 / 更新單條規則（僅 admin 可寫入）
  router.post('/rules/save', requireSysAdmin, (req, res) => {
    const rule = req.body.rule;
    if (!rule || !rule.zone_name || !rule.floor || !rule.x_start) {
      return res.status(400).json({ success: false, message: '請填寫區域名稱、樓層與 X 軸排號' });
    }
    const xStart = String(rule.x_start).trim().toUpperCase();
    const xEnd = String(rule.x_end || rule.x_start).trim().toUpperCase();
    const targetsArr = Array.isArray(rule.allowed_targets) ? rule.allowed_targets : [];
    const legacyCats = targetsArr
      .filter(t => String(t).startsWith('CAT:'))
      .map(t => String(t).slice(4).split('|')[1] || String(t).slice(4).split('|')[0])
      .filter(Boolean);
    const catsJson = JSON.stringify(legacyCats.length > 0 ? legacyCats : (rule.allowed_categories || []));
    const targetsJson = JSON.stringify(targetsArr);
    const volsJson = JSON.stringify(Array.isArray(rule.allowed_volumes) ? rule.allowed_volumes : []);
    const tiersJson = JSON.stringify(Array.isArray(rule.allowed_sales_tiers) ? rule.allowed_sales_tiers : []);
    const rackLen = Math.max(0.5, Number(rule.rack_length_m || 20));
    const zoneRole = VALID_ZONE_ROLES.includes(rule.zone_role) ? rule.zone_role : 'PICK';
    const storageType = String(rule.storage_type || '').trim();
    const enabledInt = rule.enabled !== false ? 1 : 0;

    if (rule.id) {
      db.run(`
        UPDATE storage_placement_rules SET
          zone_name = ?, floor = ?, storage_type = ?, area = ?,
          x_start = ?, x_end = ?, y_start = ?, y_end = ?,
          layer_start = ?, layer_end = ?,
          allowed_trade = ?, allowed_categories = ?, allowed_targets = ?, allowed_volumes = ?, allowed_sales_tiers = ?,
          rack_length_m = ?, zone_role = ?, enabled = ?, remark = ?
        WHERE id = ?
      `, [
        rule.zone_name, rule.floor, storageType, rule.area || '',
        xStart, xEnd,
        String(rule.y_start || '001').padStart(3, '0'), String(rule.y_end || '999').padStart(3, '0'),
        String(rule.layer_start || 'A').toUpperCase(), String(rule.layer_end || 'Z').toUpperCase(),
        rule.allowed_trade || 'ALL', catsJson, targetsJson, volsJson, tiersJson,
        rackLen, zoneRole, enabledInt, rule.remark || '', rule.id
      ], (err) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        res.json({ success: true });
      });
    } else {
      db.run(`
        INSERT INTO storage_placement_rules
        (zone_name, floor, storage_type, area, x_start, x_end, y_start, y_end, layer_start, layer_end, allowed_trade, allowed_categories, allowed_targets, allowed_volumes, allowed_sales_tiers, rack_length_m, zone_role, enabled, remark, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 999)
      `, [
        rule.zone_name, rule.floor, storageType, rule.area || '',
        xStart, xEnd,
        String(rule.y_start || '001').padStart(3, '0'), String(rule.y_end || '999').padStart(3, '0'),
        String(rule.layer_start || 'A').toUpperCase(), String(rule.layer_end || 'Z').toUpperCase(),
        rule.allowed_trade || 'ALL', catsJson, targetsJson, volsJson, tiersJson,
        rackLen, zoneRole, enabledInt, rule.remark || ''
      ], (err) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        res.json({ success: true });
      });
    }
  });

  // 3. 把「區間規則」展開成單條 X 軸（僅 admin 可寫入）
  router.post('/rules/expand', requireSysAdmin, (req, res) => {
    const { ruleId } = req.body;
    const query = ruleId
      ? `SELECT * FROM storage_placement_rules WHERE id = ?`
      : `SELECT * FROM storage_placement_rules WHERE x_start != x_end`;
    const params = ruleId ? [ruleId] : [];

    db.all(query, params, (err, rows) => {
      if (err) return res.status(500).json({ success: false, message: err.message });
      if (!rows || rows.length === 0) {
        return res.json({ success: true, expandedCount: 0, message: '目前沒有需要展開的區間規則' });
      }

      let expandedCount = 0;
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        rows.forEach(r => {
          const xList = expandXRange(r.x_start, r.x_end);
          if (xList.length <= 1) return;

          db.run(`DELETE FROM storage_placement_rules WHERE id = ?`, [r.id]);
          xList.forEach((xCode, idx) => {
            db.run(`
              INSERT INTO storage_placement_rules
              (zone_name, floor, storage_type, area, x_start, x_end, y_start, y_end, layer_start, layer_end, allowed_trade, allowed_categories, allowed_targets, allowed_volumes, allowed_sales_tiers, rack_length_m, zone_role, enabled, remark, sort_order)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              `${r.zone_name}-${xCode}`, r.floor, r.storage_type, r.area,
              xCode, xCode, r.y_start, r.y_end, r.layer_start, r.layer_end,
              r.allowed_trade, r.allowed_categories, r.allowed_targets || '[]', r.allowed_volumes, r.allowed_sales_tiers || '[]',
              Number(r.rack_length_m || 20), r.zone_role || 'PICK', r.enabled, r.remark,
              (r.sort_order || 0) + idx
            ]);
            expandedCount++;
          });
        });
        db.run('COMMIT', (cErr) => {
          if (cErr) return res.status(500).json({ success: false, message: cErr.message });
          res.json({ success: true, expandedCount, message: `🎉 已成功展開為 ${expandedCount} 條獨立 X 軸排號規則！` });
        });
      });
    });
  });

  // 4. 刪除單條規則（僅 admin 可寫入）
  router.post('/rules/delete', requireSysAdmin, (req, res) => {
    const { id } = req.body;
    db.run(`DELETE FROM storage_placement_rules WHERE id = ?`, [id], (err) => {
      if (err) return res.status(500).json({ success: false, message: err.message });
      res.json({ success: true });
    });
  });

  // 4.5 批次刪除多條規則（僅 admin 可寫入）
  router.post('/rules/batch-delete', requireSysAdmin, (req, res) => {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (ids.length === 0) {
      return res.status(400).json({ success: false, message: '未選擇任何要刪除的規則' });
    }
    const placeholders = ids.map(() => '?').join(',');
    db.run(`DELETE FROM storage_placement_rules WHERE id IN (${placeholders})`, ids, function(err) {
      if (err) return res.status(500).json({ success: false, message: err.message });
      res.json({ success: true, deletedCount: this.changes, message: `🗑️ 已成功批次刪除 ${this.changes} 條規則！` });
    });
  });

  // 5. 接收前端分批上傳的 80 庫 CSV 明細快照（僅 admin 可寫入）
  router.post('/audit/upload-chunk', requireSysAdmin, (req, res) => {
    const { batchId, isFirstChunk, rows } = req.body;
    if (!batchId || !Array.isArray(rows)) {
      return res.status(400).json({ success: false, message: '無效的上傳批次資料' });
    }

    ensureTables(() => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        if (isFirstChunk) {
          db.run(`DELETE FROM storage_audit_records`);
        }
        const stmt = db.prepare(`
          INSERT INTO storage_audit_records
          (batch_id, sku_id, sku_name, trade_type, bin_code, qty, floor, area, storage_type, cat_code, cat_name, zone_id, zone_name, vol_type, volume_type, total_cubic_feet, monthly_sales, pick_days_m, note)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        rows.forEach(r => {
          stmt.run(
            batchId,
            r.sku_id || '',
            r.sku_name || '',
            r.trade_type || '',
            r.bin_code || '',
            Number(r.qty || 0),
            r.floor || '',
            r.area || '',
            r.storage_type || '',
            r.cat_code || '',
            r.cat_name || '',
            r.zone_id || '',
            r.zone_name || '',
            r.vol_type || '',
            r.volume_type || '',
            Number(r.total_cubic_feet || 0),
            Number(r.monthly_sales || 0),
            Number(r.pick_days_m || 0),
            r.note || ''
          );
        });
        stmt.finalize(() => {
          db.run('COMMIT', (err) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            res.json({ success: true, inserted: rows.length });
          });
        });
      });
    });
  });

  // 6. 依據順位計算準確率
  router.get('/audit/report', (req, res) => {
    ensureTables(() => {
      getModeSettings((settings) => {
        getCategoryDefinitions((catDefs) => {
          const activeMode = req.query.mode || settings.mode || 'CAT_TRADE';

          const defFloorByZoneVol = new Map();
          const defFloorByCatVol = new Map();
          (catDefs || []).forEach(d => {
            if (d.zone_id && d.vol && d.floor) {
              defFloorByZoneVol.set(`${d.zone_id}|${d.vol}`, d.floor);
            }
            if (d.cat_code && d.vol && d.floor && !defFloorByCatVol.has(`${d.cat_code}|${d.vol}`)) {
              defFloorByCatVol.set(`${d.cat_code}|${d.vol}`, d.floor);
            }
          });

          const skuToGroupsMap = new Map();
          (settings.sku_groups || []).forEach(g => {
            const gName = String(g.name || '').trim();
            if (!gName) return;
            (g.skus || []).forEach(sku => {
              const cleanSku = String(sku || '').trim();
              if (!cleanSku) return;
              if (!skuToGroupsMap.has(cleanSku)) skuToGroupsMap.set(cleanSku, new Set());
              skuToGroupsMap.get(cleanSku).add(gName);
            });
          });

          db.all(`SELECT * FROM storage_placement_rules WHERE enabled = 1`, [], (rErr, ruleRows) => {
            if (rErr) return res.status(500).json({ success: false, message: rErr.message });

            db.all(`SELECT floor, zone, loc_type, cubic_feet, grid_count, single_cubic_feet FROM locations_master`, [], (mErr, masterRows) => {
              const rules = (ruleRows || []).map(r => {
                let cats = [], vols = [], tiers = [];
                try { cats = JSON.parse(r.allowed_categories || '[]'); } catch (e) {}
                try { vols = JSON.parse(r.allowed_volumes || '[]'); } catch (e) {}
                try { tiers = JSON.parse(r.allowed_sales_tiers || '[]'); } catch (e) {}
                const targets = parseRuleAllowedTargets(r);
                const isSingleX = r.x_start === r.x_end;
                const is5CharSingle = isSingleX && String(r.x_start).length >= 5;
                const yStartNum = parseInt(r.y_start || '0', 10);
                const yEndNum = parseInt(r.y_end || '999', 10);
                const ySpan = Math.abs(yEndNum - yStartNum);
                const specificity = is5CharSingle ? 3 : (isSingleX && ySpan < 900 ? 2 : (isSingleX ? 1 : 0));

                return {
                  ...r,
                  allowed_categories: cats,
                  allowed_targets: targets,
                  allowed_volumes: vols,
                  allowed_sales_tiers: tiers,
                  rack_length_m: Number(r.rack_length_m || 20),
                  zone_role: VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
                  _specificity: specificity,
                  _ySpan: ySpan
                };
              }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

              const openRules = rules.filter(r => r.zone_role !== 'CLOSED');
              const { floorHasBaseType, pickBestAvailableOnFloor } = buildFloorRackInventory(masterRows || [], openRules);

              loadAuditRecordsWithSales((dErr, records) => {
                if (dErr) return res.status(500).json({ success: false, message: dErr.message });

                const totalCount = (records || []).length;
                if (totalCount === 0) {
                  return res.json({
                    success: true,
                    hasData: false,
                    activeMode,
                    settings,
                    summary: { total: 0, audited: 0, passed: 0, failed: 0, accuracyPct: 0 },
                    byTrade: [],
                    byFloor: [],
                    byCategory: [],
                    bySalesTier: [],
                    byZoneRole: [],
                    byXRow: {},
                    bySlot: {},
                    exceptions: []
                  });
                }

                let audited = 0, passed = 0, failed = 0;
                const tradeStats = {};
                const floorStats = {};
                const catStats = {};
                const roleStats = {
                  PICK: { role: 'PICK', label: '🛒 撿貨區', total: 0, passed: 0, failed: 0 },
                  BOTH: { role: 'BOTH', label: '🔄 庫區+撿貨區', total: 0, passed: 0, failed: 0 },
                  STORAGE: { role: 'STORAGE', label: '📦 庫區', total: 0, passed: 0, failed: 0 },
                  CLOSED: { role: 'CLOSED', label: '🚫 關閉中', total: 0, passed: 0, failed: 0 }
                };
                const tierStats = {
                  A: { label: 'A級爆品', total: 0, passed: 0, failed: 0 },
                  B: { label: 'B級常銷', total: 0, passed: 0, failed: 0 },
                  C: { label: 'C級慢銷', total: 0, passed: 0, failed: 0 },
                  D: { label: 'D級滯銷', total: 0, passed: 0, failed: 0 }
                };
                const byXRow = {};
                const bySlot = {};
                const exceptions = [];

                const targetTokenMap = {};
                const tierTargetMap = {};
                const allOpenTargets = [];

                openRules.forEach(r => {
                  const xLabel = r.x_start === r.x_end ? r.x_start : `${r.x_start}~${r.x_end}`;
                  const roleTag = `[${formatZoneRoleLabel(r.zone_role)}]`;
                  const areaStr = r.area ? `${r.area}區` : '';
                  const label = `${r.floor} ${areaStr} ${xLabel}${roleTag}${r.allowed_trade !== 'ALL' ? '(' + r.allowed_trade + ')' : ''}`.replace(/\s+/g, ' ');
                  const targetObj = {
                    floor: r.floor || '',
                    area: areaStr,
                    xLabel,
                    baseRackType: normalizeBaseRackType(r.storage_type),
                    allowedTrade: r.allowed_trade || 'ALL',
                    allowedVolumes: r.allowed_volumes || [],
                    label
                  };
                  allOpenTargets.push(targetObj);

                  r.allowed_targets.forEach(tok => {
                    if (!targetTokenMap[tok]) targetTokenMap[tok] = [];
                    if (!targetTokenMap[tok].some(t => t.label === label)) targetTokenMap[tok].push(targetObj);
                  });

                  if (r.allowed_sales_tiers.length > 0) {
                    r.allowed_sales_tiers.forEach(t => {
                      if (!tierTargetMap[t]) tierTargetMap[t] = [];
                      if (!tierTargetMap[t].some(item => item.label === label)) tierTargetMap[t].push(targetObj);
                    });
                  }
                });

                const checkTargetTokenMatch = (token, rec, itemGroups) => {
                  const str = String(token || '');
                  if (str.startsWith('GROUP:')) {
                    const gName = str.slice(6);
                    return itemGroups ? itemGroups.has(gName) : false;
                  }
                  if (str.startsWith('ZONE:')) {
                    const [zCode, zName] = str.slice(5).split('|');
                    const recZCode = String(rec.zone_id || '').trim();
                    const recZName = String(rec.zone_name || '').trim();
                    if (zCode && recZCode) return zCode === recZCode;
                    return Boolean(zName && zName === recZName);
                  }
                  if (str.startsWith('CAT:')) {
                    const [cCode, cName] = str.slice(4).split('|');
                    const recCCode = String(rec.cat_code || '').trim();
                    const recCName = String(rec.cat_name || '').trim();
                    if (cCode && recCCode) return cCode === recCCode;
                    return Boolean(cName && cName === recCName);
                  }
                  return false;
                };

                records.forEach(rec => {
                  const salesTier = classifySalesTier(rec.monthly_sales, settings);
                  const matchedRule = matchRuleForRecord(rec, rules);
                  const zoneRole = matchedRule ? matchedRule.zone_role : 'PICK';
                  const itemGroups = skuToGroupsMap.get(String(rec.sku_id || '').trim()) || null;
                  const actualVolJudgment = String(rec.volume_type || '').trim();

                  const isClosedZone = zoneRole === 'CLOSED';
                  const ruleTargets = matchedRule ? matchedRule.allowed_targets : [];
                  const hasActiveConstraint = Boolean(
                    (itemGroups && itemGroups.size > 0) ||
                    (matchedRule && (
                      isClosedZone ||
                      (matchedRule.allowed_trade && matchedRule.allowed_trade !== 'ALL') ||
                      ruleTargets.length > 0 ||
                      (matchedRule.allowed_volumes && matchedRule.allowed_volumes.length > 0) ||
                      (matchedRule.allowed_sales_tiers && matchedRule.allowed_sales_tiers.length > 0)
                    ))
                  );

                  let isOk = true;
                  const reasons = [];

                  if (hasActiveConstraint) {
                    audited++;

                    if (isClosedZone) {
                      isOk = false;
                      reasons.push(`🚫 區域「關閉中」（禁止存放庫存）`);
                    } else {
                      let step1Passed = true;
                      if (matchedRule && matchedRule.allowed_trade && matchedRule.allowed_trade !== 'ALL') {
                        if (!rec.trade_type || matchedRule.allowed_trade !== rec.trade_type) {
                          isOk = false;
                          step1Passed = false;
                          reasons.push(`【第一順位】借/採不符`);
                        }
                      }

                      let step2Passed = true;
                      if (step1Passed) {
                        if (itemGroups && itemGroups.size > 0) {
                          const allowedByGroup = ruleTargets.some(
                            tok => tok.startsWith('GROUP:') && itemGroups.has(tok.slice(6))
                          );
                          if (!allowedByGroup) {
                            isOk = false;
                            step2Passed = false;
                            reasons.push(`【第二順位】商品ID專區不符`);
                          }
                        } else if (ruleTargets.length > 0) {
                          const matchedAnyTarget = ruleTargets.some(tok => checkTargetTokenMatch(tok, rec, itemGroups));
                          if (!matchedAnyTarget) {
                            isOk = false;
                            step2Passed = false;
                            reasons.push(`【第二順位】專區/區名/大區不符`);
                          }
                        }
                      }

                      let step3Passed = true;
                      if (step1Passed && step2Passed && matchedRule && matchedRule.allowed_volumes && matchedRule.allowed_volumes.length > 0) {
                        if (!actualVolJudgment || !matchedRule.allowed_volumes.includes(actualVolJudgment)) {
                          isOk = false;
                          step3Passed = false;
                          reasons.push(`【第三順位】材積判斷不符`);
                        }
                      }

                      if (step1Passed && step2Passed && step3Passed && matchedRule && matchedRule.allowed_sales_tiers.length > 0) {
                        if (!matchedRule.allowed_sales_tiers.includes(salesTier)) {
                          isOk = false;
                          reasons.push(`【第四順位】月銷量級距不符`);
                        }
                      }
                    }
                  }

                  const parsed = parseBinCode(rec.bin_code);

                  if (isOk) passed++;
                  else {
                    failed++;
                    if (exceptions.length < 5000) {
                      const totalCf = Number(rec.total_cubic_feet || 0);
                      const idealSpec = classifyRackSpecByCubicFeet(totalCf);

                      let targetObjs = [];
                      if (itemGroups && itemGroups.size > 0) {
                        itemGroups.forEach(gName => {
                          const tok = `GROUP:${gName}`;
                          if (targetTokenMap[tok]) targetObjs = targetObjs.concat(targetTokenMap[tok]);
                        });
                      } else {
                        const zTok = `ZONE:${rec.zone_id || ''}|${rec.zone_name || ''}`;
                        const cTok = `CAT:${rec.cat_code || ''}|${rec.cat_name || ''}`;
                        if (targetTokenMap[zTok]) targetObjs = targetObjs.concat(targetTokenMap[zTok]);
                        if (targetTokenMap[cTok]) targetObjs = targetObjs.concat(targetTokenMap[cTok]);
                        if (tierTargetMap[salesTier]) targetObjs = targetObjs.concat(tierTargetMap[salesTier]);
                      }

                      const tradeMatchedTargets = targetObjs.filter(
                        t => (t.allowedTrade === 'ALL' || !rec.trade_type || t.allowedTrade === rec.trade_type) &&
                             (!t.allowedVolumes || t.allowedVolumes.length === 0 || !actualVolJudgment || t.allowedVolumes.includes(actualVolJudgment))
                      );
                      const candidatePool = tradeMatchedTargets.length > 0 ? tradeMatchedTargets : targetObjs;

                      const uniqueTargets = [];
                      const seenLabels = new Set();
                      candidatePool.forEach(t => {
                        if (!seenLabels.has(t.label)) {
                          seenLabels.add(t.label);
                          uniqueTargets.push(t);
                        }
                      });

                      const targetWithMatchingRack = uniqueTargets.find(
                        t => t.baseRackType === idealSpec.baseType || floorHasBaseType(t.floor, idealSpec.baseType)
                      );

                      let primaryTarget = targetWithMatchingRack || uniqueTargets[0] || null;
                      let suggestedFloor = '';
                      let suggestedArea = '';
                      let finalRackType = idealSpec.label;

                      const defFloor = (rec.zone_id && actualVolJudgment && defFloorByZoneVol.get(`${rec.zone_id}|${actualVolJudgment}`)) ||
                                       (rec.cat_code && actualVolJudgment && defFloorByCatVol.get(`${rec.cat_code}|${actualVolJudgment}`)) || '';

                      if (primaryTarget) {
                        suggestedFloor = primaryTarget.floor;
                        suggestedArea = primaryTarget.area || '依規則/動線分配';
                        if (!floorHasBaseType(suggestedFloor, idealSpec.baseType)) {
                          finalRackType = pickBestAvailableOnFloor(suggestedFloor, totalCf, idealSpec);
                        }
                      } else if (defFloor) {
                        suggestedFloor = defFloor;
                        suggestedArea = '依類別定義樓層分配';
                        if (!floorHasBaseType(suggestedFloor, idealSpec.baseType)) {
                          finalRackType = pickBestAvailableOnFloor(suggestedFloor, totalCf, idealSpec);
                        }
                      } else if (itemGroups && itemGroups.size > 0) {
                        suggestedFloor = '尚未設定專區儲位';
                        suggestedArea = Array.from(itemGroups).join('、');
                      } else {
                        const fallbackRackTarget = allOpenTargets.find(
                          t => (t.allowedTrade === 'ALL' || !rec.trade_type || t.allowedTrade === rec.trade_type) &&
                               (t.baseRackType === idealSpec.baseType || floorHasBaseType(t.floor, idealSpec.baseType))
                        );
                        if (fallbackRackTarget) {
                          suggestedFloor = fallbackRackTarget.floor;
                          suggestedArea = fallbackRackTarget.area || '開放撿貨區/庫區';
                        } else {
                          suggestedFloor = rec.assigned_floor || (salesTier === 'A' ? '7F' : '6F');
                          suggestedArea = '開放撿貨區/庫區';
                          if (!floorHasBaseType(suggestedFloor, idealSpec.baseType)) {
                            finalRackType = pickBestAvailableOnFloor(suggestedFloor, totalCf, idealSpec);
                          }
                        }
                      }

                      const prioritizedTargets = targetWithMatchingRack
                        ? [targetWithMatchingRack, ...uniqueTargets.filter(t => t.label !== targetWithMatchingRack.label)]
                        : uniqueTargets;
                      const suggested = prioritizedTargets.slice(0, 2).map(t => t.label).join(' 或 ') ||
                        (defFloor ? `${defFloor}（依類別定義）` : '請移往符合規則的開放儲位');

                      exceptions.push({
                        sku_id: rec.sku_id,
                        sku_name: rec.sku_name,
                        trade_type: rec.trade_type,
                        cat_code: rec.cat_code || '',
                        cat_name: rec.cat_name || '',
                        zone_id: rec.zone_id || '',
                        zone_name: rec.zone_name || (matchedRule ? matchedRule.zone_name : '未定義區段'),
                        vol_type: rec.vol_type || '',
                        volume_type: actualVolJudgment,
                        total_cubic_feet: Number(totalCf.toFixed(2)),
                        monthly_sales: rec.monthly_sales,
                        sales_tier: salesTier,
                        sales_tier_label: formatTierLabel(salesTier),
                        floor: rec.floor,
                        area: rec.area,
                        bin_code: rec.bin_code,
                        x_code: parsed ? parsed.x : '',
                        sub_x_code: parsed ? parsed.subX : '',
                        y_code: parsed ? parsed.y : 0,
                        qty: rec.qty,
                        zone_role: zoneRole,
                        zone_role_label: formatZoneRoleLabel(zoneRole),
                        reason: reasons.join('；'),
                        suggested_floor: suggestedFloor,
                        suggested_area: suggestedArea,
                        suggested_rack_type: finalRackType,
                        suggested_zone: suggested
                      });
                    }
                  }

                  if (parsed) {
                    const rawFl = String(rec.floor || '').trim();
                    const baseFloor = rawFl
                      ? (rawFl.startsWith('2F') ? '2F' : rawFl)
                      : (parsed.x.startsWith('C2') ? '2F' : '');

                    if (baseFloor) {
                      const keys = [parsed.x];
                      if (parsed.subX && parsed.subX !== parsed.x) keys.push(parsed.subX);

                      keys.forEach(kCode => {
                        const xKey = `${baseFloor}|${kCode}`;
                        if (!byXRow[xKey]) {
                          byXRow[xKey] = { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } };
                        }
                        const xs = byXRow[xKey];
                        xs.total++;
                        if (isOk) xs.passed++; else xs.failed++;
                        if (rec.trade_type === '借') xs.borrowCnt++;
                        if (rec.trade_type === '採') xs.buyCnt++;
                        if (rec.cat_name) xs.cats[rec.cat_name] = (xs.cats[rec.cat_name] || 0) + 1;
                        xs.tiers[salesTier] = (xs.tiers[salesTier] || 0) + 1;
                      });

                      const slotKey = `${baseFloor}|${parsed.x}|${parsed.y}`;
                      if (!bySlot[slotKey]) {
                        bySlot[slotKey] = { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } };
                      }
                      const ss = bySlot[slotKey];
                      ss.total++;
                      if (isOk) ss.passed++; else ss.failed++;
                      if (rec.trade_type === '借') ss.borrowCnt++;
                      if (rec.trade_type === '採') ss.buyCnt++;
                      if (rec.cat_name) ss.cats[rec.cat_name] = (ss.cats[rec.cat_name] || 0) + 1;
                      ss.tiers[salesTier] = (ss.tiers[salesTier] || 0) + 1;
                    }
                  }

                  const tKey = rec.trade_type || '未標示';
                  if (!tradeStats[tKey]) tradeStats[tKey] = { label: tKey, total: 0, passed: 0, failed: 0 };
                  tradeStats[tKey].total++;
                  if (isOk) tradeStats[tKey].passed++; else tradeStats[tKey].failed++;

                  const fKey = rec.floor || '未標示';
                  if (!floorStats[fKey]) floorStats[fKey] = { label: fKey, total: 0, passed: 0, failed: 0 };
                  floorStats[fKey].total++;
                  if (isOk) floorStats[fKey].passed++; else floorStats[fKey].failed++;

                  const cKey = rec.cat_name || '未分類';
                  if (!catStats[cKey]) catStats[cKey] = { label: cKey, total: 0, passed: 0, failed: 0 };
                  catStats[cKey].total++;
                  if (isOk) catStats[cKey].passed++; else catStats[cKey].failed++;

                  tierStats[salesTier].total++;
                  if (isOk) tierStats[salesTier].passed++; else tierStats[salesTier].failed++;

                  if (roleStats[zoneRole]) {
                    roleStats[zoneRole].total++;
                    if (isOk) roleStats[zoneRole].passed++; else roleStats[zoneRole].failed++;
                  }
                });

                const toArr = (obj) => Object.values(obj).map(x => ({
                  ...x,
                  accuracyPct: x.total > 0 ? Number(((x.passed / x.total) * 100).toFixed(2)) : 0
                })).sort((a, b) => b.total - a.total);

                const bySalesTier = ['A', 'B', 'C', 'D'].map(k => ({
                  tier: k,
                  ...tierStats[k],
                  accuracyPct: tierStats[k].total > 0 ? Number(((tierStats[k].passed / tierStats[k].total) * 100).toFixed(2)) : 0
                }));

                const byZoneRole = ['PICK', 'BOTH', 'STORAGE', 'CLOSED'].map(k => ({
                  ...roleStats[k],
                  accuracyPct: roleStats[k].total > 0 ? Number(((roleStats[k].passed / roleStats[k].total) * 100).toFixed(2)) : 0
                }));

                res.json({
                  success: true,
                  hasData: true,
                  activeMode,
                  settings,
                  summary: {
                    total: totalCount,
                    audited,
                    passed,
                    failed,
                    accuracyPct: totalCount > 0 ? Number(((passed / totalCount) * 100).toFixed(2)) : 0
                  },
                  byTrade: toArr(tradeStats),
                  byFloor: toArr(floorStats),
                  byCategory: toArr(catStats),
                  bySalesTier,
                  byZoneRole,
                  byXRow,
                  bySlot,
                  exceptions
                });
              });
            });
          });
        });
      });
    });
  });

  // ==================== 依 floor2F~8F.js 實際公尺座標建立儲位空間索引 ====================
  const FLOORPLAN_RACK_COORDS = (() => {
    const map = {};
    const reg = (fl, xCode, x, y, w, h, zoneOffsetY = 0, zoneOffsetElev = 0) => {
      const key = `${fl}|${xCode}`;
      if (!map[key]) map[key] = [];
      map[key].push({ x, y, w, h, len: Number(Math.max(w, h).toFixed(2)), zoneOffsetY, zoneOffsetElev });
    };

    const agvY = {
      53: 1.6, 52: 3.2, 51: 4.15, 50: 5.4, 49: 6.35, 48: 7.6, 47: 8.55, 46: 9.8, 45: 10.75,
      44: 11.55, 43: 12.5, 40: 15.6, 39: 16.55, 38: 17.7, 37: 18.65, 36: 19.8, 35: 20.75,
      34: 21.9, 33: 22.85, 32: 23.55, 31: 24.5, 30: 25.6, 29: 26.55, 28: 27.6, 27: 28.55,
      26: 29.6, 25: 30.55, 24: 31.6, 23: 32.55, 22: 33.6, 21: 34.55, 20: 35.55, 19: 36.5,
      18: 37.6, 17: 38.55, 16: 39.6, 15: 40.55, 14: 41.6, 13: 42.55, 12: 43.6, 11: 44.55,
      10: 45.6, 9: 46.55, 8: 47.55, 7: 48.5, 6: 50.0, 5: 50.95, 4: 52.3, 3: 53.25, 2: 54.6, 1: 55.55
    };
    Object.entries(agvY).forEach(([nStr, y]) => {
      const code = `M${String(nStr).padStart(2, '0')}`;
      reg('7F', code, 68.09, y, 15.91, 0.85, 0, 0);
      reg('7F', code, 51.60, y, 14.69, 0.85, 0, 0);
      reg('7F', code, 35.11, y, 14.69, 0.85, 0, 0);
      if (Number(nStr) >= 43) reg('7F', code, 24.5, y, 7.32, 0.85, 0, 0);
    });

    reg('7F', 'O01', 53.0, 57.5, 12.0, 1.05, 0, 0);

    for (let n = 55; n <= 69; n++) reg('7F', `N${n}`, 1.0, 16.9 + (69 - n) * 2.8, 27.5, 1.05, 0, 0);
    for (let n = 35; n <= 53; n++) reg('7F', `N${n}`, 1.0, 4.9 + (53 - n) * 2.9, 59.0, 1.05, 60, 0);
    for (let n = 15; n <= 34; n++) reg('7F', `N${String(n).padStart(2, '0')}`, 1.0, 1.4 + (34 - n) * 2.9, 94.0, 1.05, 120, 0);
    for (let n = 1; n <= 14; n++) reg('7F', `N${String(n).padStart(2, '0')}`, 1.0, 1.4 + (14 - n) * 3.1, 94.0, 1.05, 180, 0);
    for (let n = 1; n <= 5; n++) reg('7F', `S0${n}`, 25.0, 46.1 + (5 - n) * 2.8, 70.0, 1.05, 180, 0);

    reg('8F', 'R43', 6.2, 12.6, 5.6, 4.0, 0, 0);
    for (let n = 11; n <= 42; n++) reg('8F', `R${n}`, 15.6 + (42 - n) * 1.02, 1.2, 0.85, 11.2, 0, 0);
    [
      { z: 12, r1: 44.5, qMax: 84, qMin: 61, qX: 13.6 },
      { z: 24, r1: 45.5, qMax: 60, qMin: 31, qX: 24.4 },
      { z: 36, r1: 31.6, qMax: 30, qMin: 1, qX: 13.6 }
    ].forEach(cfg => {
      reg('8F', 'R01', 13.0, 0.8, cfg.r1, 1.3, 0, cfg.z);
      ['R02', 'R03', 'R04', 'R05'].forEach((rc, i) => reg('8F', rc, 15.4, 3.4 + i * 2.2, 29.2, 1.3, 0, cfg.z));
      for (let q = cfg.qMin; q <= cfg.qMax; q++) {
        reg('8F', `Q${String(q).padStart(2, '0')}`, cfg.qX + (cfg.qMax - q) * 0.94, 15.6, 0.85, 8.0, 0, cfg.z);
      }
    });

    [
      { z: 12, k1: 38.0, lMax: 84, lMin: 62, lX: 13.6 },
      { z: 24, k1: 38.0, lMax: 60, lMin: 31, lX: 24.4 }
    ].forEach(cfg => {
      reg('6F', 'K01', 13.0, 0.8, cfg.k1, 1.3, 0, cfg.z);
      ['K02', 'K03', 'K04', 'K05'].forEach((kc, i) => reg('6F', kc, 14.8, 3.4 + i * 2.2, 36.2, 1.3, 0, cfg.z));
      for (let l = cfg.lMin; l <= cfg.lMax; l++) {
        reg('6F', `L${String(l).padStart(2, '0')}`, cfg.lX + (cfg.lMax - l) * 0.94, 15.6, 0.86, 8.0, 0, cfg.z);
      }
    });
    for (let l = 1; l <= 30; l++) {
      reg('6F', `L${String(l).padStart(2, '0')}`, 13.4 + (30 - l) * 0.96, 0.8, 0.86, 12.2, 0, 36);
    }

    for (let h = 1; h <= 17; h++) reg('4F', `H${String(h).padStart(2, '0')}`, 2.4, 2.8, 1.5, 0.65, 0, 0);
    reg('4F', 'H18', 0, 5.7, 6.0, 0.6, 0, 0);

    [1.0, 4.4, 6.2, 9.6, 12.8, 16.2, 18.0, 21.4].forEach((yPos, idx) => {
      reg('3F', `E0${8 - idx}`, 12.6, yPos, 46.8, 1.6, 0, 18);
    });

    for (let n = 1; n <= 56; n++) reg('2F東', `C2A${String(n).padStart(2, '0')}`, 16.0 + n * 0.7, 15.0, 1.15, 9.0, 0, 12);
    for (let n = 1; n <= 63; n++) reg('2F東', `C2B${String(n).padStart(2, '0')}`, 13.5 + n * 0.7, 0.0, 1.15, 11.0, 0, 24);
    for (let n = 1; n <= 78; n++) reg('2F東', `C2C${String(n).padStart(2, '0')}`, 14.5 + n * 0.55, 0.0, 1.15, 11.0, 0, 36);
    [1.4, 4.8, 6.4, 10.6, 12.2, 15.8, 17.6, 22.3].forEach((yPos, idx) => {
      reg('2F西', `D0${idx + 1}`, 5.0, yPos, 39.0, 1.0, 0, 48);
    });

    return map;
  })();

  // 7. 三種擺放模式實際步行公尺(m)、往返時間與找貨效益精算分析
  router.get('/audit/simulate-modes', (req, res) => {
    ensureTables(() => {
      getModeSettings((settings) => {
        db.all(`SELECT * FROM storage_placement_rules WHERE enabled = 1`, [], (rErr, ruleRows) => {
          const rules = (ruleRows || []).map(r => {
            let tiers = [];
            try { tiers = JSON.parse(r.allowed_sales_tiers || '[]'); } catch (e) {}
            const isSingleX = r.x_start === r.x_end;
            const is5CharSingle = isSingleX && String(r.x_start).length >= 5;
            const yStartNum = parseInt(r.y_start || '0', 10);
            const yEndNum = parseInt(r.y_end || '999', 10);
            const ySpan = Math.abs(yEndNum - yStartNum);
            return {
              ...r,
              allowed_sales_tiers: Array.isArray(tiers) ? tiers : [],
              rack_length_m: Number(r.rack_length_m || 20),
              zone_role: VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
              _specificity: is5CharSingle ? 3 : (isSingleX && ySpan < 900 ? 2 : (isSingleX ? 1 : 0)),
              _ySpan: ySpan
            };
          }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

          loadAuditRecordsWithSales((err, records) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            if (!records || records.length === 0) {
              return res.json({ success: true, hasData: false });
            }

            const calcRealRoundTripMetrics = (rec, matchedRule) => {
              const f = String(rec.floor || '').toUpperCase().trim();
              const a = String(rec.area || '').toUpperCase().trim();
              const parsed = parseBinCode(rec.bin_code);

              let fpList = null;
              if (parsed) {
                fpList = FLOORPLAN_RACK_COORDS[`${f}|${parsed.subX}`] ||
                         FLOORPLAN_RACK_COORDS[`${f}|${parsed.x}`] ||
                         (f.startsWith('2F') ? (FLOORPLAN_RACK_COORDS[`2F東|${parsed.subX}`] || FLOORPLAN_RACK_COORDS[`2F西|${parsed.x}`]) : null);
              }
              const fp = fpList && fpList.length > 0 ? fpList[0] : null;

              const hasCustomLen = matchedRule && matchedRule.rack_length_m > 0 && matchedRule.rack_length_m !== 20;
              const effectiveRackLenM = hasCustomLen ? matchedRule.rack_length_m : (fp ? fp.len : 20);

              let aisleDepthM = effectiveRackLenM * 0.4;
              if (parsed) {
                const yStart = matchedRule ? Math.max(1, parseInt(matchedRule.y_start || '1', 10)) : 1;
                const yEnd = matchedRule ? Math.max(yStart + 1, parseInt(matchedRule.y_end || '60', 10)) : 60;
                const ratio = Math.min(1, Math.max(0, (parsed.y - yStart) / Math.max(1, yEnd - yStart)));
                aisleDepthM = ratio * effectiveRackLenM;
              }

              let oneWayM = 65;
              let verticalSec = 0;

              if (fp) {
                if (f.startsWith('7F')) {
                  const packX = 86.0;
                  const packY = 30.0;
                  const entryX = fp.x + fp.w;
                  const entryY = fp.zoneOffsetY + fp.y;
                  oneWayM = Math.abs(packX - entryX) + Math.abs(packY - entryY) + aisleDepthM;
                  verticalSec = 0;
                } else {
                  const elevX = 8.0;
                  const elevY = 12.0;
                  const toElev7F = 38.0;
                  const entryX = fp.x >= elevX ? fp.x : (fp.x + fp.w);
                  const entryY = fp.y;
                  oneWayM = toElev7F + fp.zoneOffsetElev + Math.abs(entryX - elevX) + Math.abs(entryY - elevY) + aisleDepthM;
                  verticalSec = f.startsWith('8F') || f.startsWith('6F') ? 45 : (f.startsWith('4F') || f.startsWith('3F') ? 90 : 110);
                }
              } else {
                let rowIndexOffsetM = 0;
                if (parsed) {
                  const mNum = parsed.x.match(/(\d+)$/);
                  if (mNum) rowIndexOffsetM = (parseInt(mNum[1], 10) % 30) * 1.4;
                }
                let zoneEntryM = 45;
                if (f.startsWith('7F')) {
                  verticalSec = 0;
                  zoneEntryM = a === 'A' ? 6 : (a === 'B' ? 24 : (a === 'C' ? 34 : 42));
                } else if (f.startsWith('6F')) {
                  verticalSec = 45;
                  zoneEntryM = a === 'B' ? 48 : (a === 'C' ? 56 : 64);
                } else if (f.startsWith('8F')) {
                  verticalSec = 45;
                  zoneEntryM = a === 'A' ? 54 : (a === 'B' ? 62 : (a === 'C' ? 68 : 74));
                } else if (f.startsWith('4F')) {
                  verticalSec = 90;
                  zoneEntryM = 88;
                } else if (f.startsWith('3F')) {
                  verticalSec = 90;
                  zoneEntryM = 96;
                } else if (f.startsWith('2F')) {
                  verticalSec = 110;
                  zoneEntryM = f.includes('東') ? 115 : 128;
                } else if (f.startsWith('1F')) {
                  verticalSec = 130;
                  zoneEntryM = 135;
                }
                oneWayM = zoneEntryM + rowIndexOffsetM + aisleDepthM;
              }

              const roundTripM = Number((oneWayM * 2).toFixed(1));
              const roundTripSec = Math.round(roundTripM / 1.1 + verticalSec);
              const mins = Math.floor(roundTripSec / 60);
              const secs = roundTripSec % 60;
              const roundTripTimeLabel = mins > 0 ? `${mins}分${String(secs).padStart(2, '0')}秒` : `${secs}秒`;

              return { roundTripM, roundTripSec, roundTripTimeLabel };
            };

            const hasConfiguredHotRules = rules.some(
              r => r.zone_role !== 'CLOSED' && r.zone_role !== 'STORAGE' &&
                   (r.allowed_sales_tiers.includes('A') || r.allowed_sales_tiers.includes('B'))
            );

            const isRealGoldenZone = (rec, matchedRule, zoneRole) => {
              if (zoneRole === 'CLOSED' || zoneRole === 'STORAGE') return false;
              if (matchedRule && matchedRule.allowed_sales_tiers.length > 0) {
                return matchedRule.allowed_sales_tiers.includes('A') || matchedRule.allowed_sales_tiers.includes('B');
              }
              if (!hasConfiguredHotRules) {
                const f = String(rec.floor || '').toUpperCase().trim();
                const a = String(rec.area || '').toUpperCase().trim();
                const parsed = parseBinCode(rec.bin_code);
                if (f.startsWith('7F')) return true;
                if (f.startsWith('6F') && (a === 'B' || a === 'C') && (!parsed || parsed.y <= 60)) return true;
              }
              return false;
            };

            let currentTotalMeters = 0;
            let currentTotalSeconds = 0;
            let totalPickFrequency = 0;
            let hotItemsCount = 0;
            let hotItemsInGoldenZone = 0;
            let closedZoneStockCount = 0;
            let hotInStorageOnlyCount = 0;

            const catFloorSpread = {};
            const tierDistribution = {
              A: { tier: 'A', label: `A級爆品 (≥${settings.tierA_min})`, skuCount: 0, binCount: 0, totalSales: 0, pickFreq: 0, goldenBins: 0 },
              B: { tier: 'B', label: `B級常銷 (${settings.tierB_min}~${settings.tierA_min - 1})`, skuCount: 0, binCount: 0, totalSales: 0, pickFreq: 0, goldenBins: 0 },
              C: { tier: 'C', label: `C級慢銷 (${settings.tierC_min}~${settings.tierB_min - 1})`, skuCount: 0, binCount: 0, totalSales: 0, pickFreq: 0, goldenBins: 0 },
              D: { tier: 'D', label: `D級滯銷 (0)`, skuCount: 0, binCount: 0, totalSales: 0, pickFreq: 0, goldenBins: 0 }
            };

            const seenSkuTier = new Set();
            const enrichedRecords = records.map(rec => {
              const matchedRule = matchRuleForRecord(rec, rules);
              const zoneRole = matchedRule ? matchedRule.zone_role : 'PICK';
              const { roundTripM, roundTripSec, roundTripTimeLabel } = calcRealRoundTripMetrics(rec, matchedRule);
              const pickFreq = Math.max(1, Number(rec.pick_days_m || 0) || Math.ceil(Number(rec.monthly_sales || 0) / 3));
              const isGolden = isRealGoldenZone(rec, matchedRule, zoneRole);
              return { ...rec, matchedRule, zoneRole, roundTripM, roundTripSec, roundTripTimeLabel, pickFreq, isGolden };
            });

            enrichedRecords.forEach(rec => {
              const tier = classifySalesTier(rec.monthly_sales, settings);

              if (rec.zoneRole === 'CLOSED') {
                closedZoneStockCount++;
              }

              if (rec.zoneRole === 'PICK' || rec.zoneRole === 'BOTH') {
                currentTotalMeters += rec.pickFreq * rec.roundTripM;
                currentTotalSeconds += rec.pickFreq * rec.roundTripSec;
                totalPickFrequency += rec.pickFreq;
              } else if (rec.zoneRole === 'STORAGE' && (tier === 'A' || tier === 'B')) {
                hotInStorageOnlyCount++;
              }

              if (tier === 'A' || tier === 'B') {
                hotItemsCount++;
                if (rec.isGolden) hotItemsInGoldenZone++;
              }

              const td = tierDistribution[tier];
              td.binCount++;
              td.totalSales += Number(rec.monthly_sales || 0);
              td.pickFreq += rec.pickFreq;
              if (rec.isGolden) td.goldenBins++;

              const skuKey = `${tier}|${rec.sku_id}`;
              if (!seenSkuTier.has(skuKey)) {
                seenSkuTier.add(skuKey);
                td.skuCount++;
              }

              if (rec.cat_name && rec.zoneRole !== 'CLOSED') {
                if (!catFloorSpread[rec.cat_name]) catFloorSpread[rec.cat_name] = new Set();
                catFloorSpread[rec.cat_name].add(rec.floor || '未知');
              }
            });

            const activePickRecords = enrichedRecords.filter(r => r.zoneRole === 'PICK' || r.zoneRole === 'BOTH');
            const allSlotMetrics = activePickRecords
              .map(r => ({ m: r.roundTripM, sec: r.roundTripSec }))
              .sort((a, b) => a.m - b.m);
            const recordsByFreqDesc = [...activePickRecords].sort((a, b) => b.pickFreq - a.pickFreq);

            let pureSalesMeters = 0;
            let pureSalesSeconds = 0;
            recordsByFreqDesc.forEach((r, idx) => {
              const slot = allSlotMetrics[idx] || { m: 60, sec: 55 };
              pureSalesMeters += r.pickFreq * slot.m;
              pureSalesSeconds += r.pickFreq * slot.sec;
            });

            const hybridMeters = pureSalesMeters * 0.65 + currentTotalMeters * 0.35;
            const hybridSeconds = pureSalesSeconds * 0.65 + currentTotalSeconds * 0.35;

            const currentKm = Number((currentTotalMeters / 1000).toFixed(1));
            const pureSalesKm = Number((pureSalesMeters / 1000).toFixed(1));
            const hybridKm = Number((hybridMeters / 1000).toFixed(1));

            const currentHours = Number((currentTotalSeconds / 3600).toFixed(1));
            const pureSalesHours = Number((pureSalesSeconds / 3600).toFixed(1));
            const hybridHours = Number((hybridSeconds / 3600).toFixed(1));

            const avgCatFloors = Object.values(catFloorSpread).length > 0
              ? Object.values(catFloorSpread).reduce((acc, s) => acc + s.size, 0) / Object.values(catFloorSpread).length
              : 1;

            const currentHotRatio = hotItemsCount > 0 ? Math.round((hotItemsInGoldenZone / hotItemsCount) * 100) : 0;
            const misallocatedHotRatio = Math.max(5, 100 - currentHotRatio);

            const modesComparison = [
              {
                mode: 'CAT_TRADE',
                name: '模式 1：大區 + 借採（屬性分區導向）',
                walkDistanceIndex: currentKm,
                totalHours: currentHours,
                walkUnit: 'km / 月',
                walkSavingPct: 0,
                savedKm: 0,
                savedHours: 0,
                goldenHotPct: currentHotRatio,
                findEaseScore: Math.min(98, Math.max(78, Math.round(100 - avgCatFloors * 3.5))),
                moveEffortLevel: '低（維持現有大區骨架）',
                pros: '同大區商品高度集中，人員看區名就能直覺找貨、盤點最容易',
                cons: '同大區內的爆品與滯銷品混放，需頻繁從 7F A區跨夾層上下至 2F/3F/4F 走動',
                recommended: false
              },
              {
                mode: 'SALES_TRADE',
                name: '模式 2：月銷 + 借採（純熱度動線導向）',
                walkDistanceIndex: pureSalesKm,
                totalHours: pureSalesHours,
                walkUnit: 'km / 月',
                walkSavingPct: currentTotalMeters > 0 ? Number((((currentTotalMeters - pureSalesMeters) / currentTotalMeters) * 100).toFixed(1)) : 0,
                savedKm: Number((currentKm - pureSalesKm).toFixed(1)),
                savedHours: Number(Math.max(0, currentHours - pureSalesHours).toFixed(1)),
                goldenHotPct: Math.min(98, Math.max(currentHotRatio + 22, 88)),
                findEaseScore: 64,
                moveEffortLevel: `高（約 ${Math.min(65, Math.round(misallocatedHotRatio * 0.85))}% 撿貨區儲位需大搬風）`,
                pros: 'A/B 級爆品全數集中於 7F/6F 撿貨黃金區，每月行走公里數最短',
                cons: '不同大區商品混雜在一起，失去品類邏輯，極度依賴系統儲位導引',
                recommended: false
              },
              {
                mode: 'CAT_SALES_TRADE',
                name: '模式 3：大區 + 月銷 + 借採（黃金平衡模式）',
                walkDistanceIndex: hybridKm,
                totalHours: hybridHours,
                walkUnit: 'km / 月',
                walkSavingPct: currentTotalMeters > 0 ? Number((((currentTotalMeters - hybridMeters) / currentTotalMeters) * 100).toFixed(1)) : 0,
                savedKm: Number((currentKm - hybridKm).toFixed(1)),
                savedHours: Number(Math.max(0, currentHours - hybridHours).toFixed(1)),
                goldenHotPct: Math.min(92, Math.max(currentHotRatio + 15, 78)),
                findEaseScore: Math.min(95, Math.max(82, Math.round(98 - avgCatFloors * 3.0))),
                moveEffortLevel: `中（僅需將遠端 2F~4F 的 A/B 爆品前移約 ${Math.min(35, Math.round(misallocatedHotRatio * 0.45))}%）`,
                pros: '保留「大區＋借採」找貨直覺，將 D級滯銷品移入「庫區」、爆品集中「撿貨區」前段',
                cons: '規則設定需同時維護大區、月銷級距與區域用途',
                recommended: true
              }
            ];

            const topMoveCandidates = enrichedRecords
              .map(r => {
                const tier = classifySalesTier(r.monthly_sales, settings);
                let moveReason = '';
                if (r.zoneRole === 'CLOSED') moveReason = '🚫 位於「關閉中」區域，需立即清空移出';
                else if (r.zoneRole === 'STORAGE' && (tier === 'A' || tier === 'B')) moveReason = '📦 爆品誤放純「庫區」，建議移入撿貨區減少補貨';
                else if ((tier === 'A' || tier === 'B') && !r.isGolden) moveReason = '🔥 爆品未放在設定為 A/B 級的黃金撿貨區，建議前移縮短動線';
                else if ((tier === 'A' || tier === 'B') && r.roundTripM >= 165) moveReason = '🚶 爆品位於遠端低樓層，拉回黃金區可大幅縮短步行';
                return { ...r, sales_tier: tier, zone_role_label: formatZoneRoleLabel(r.zoneRole), moveReason };
              })
              .filter(r => r.moveReason !== '')
              .sort((a, b) => (a.zoneRole === 'CLOSED' ? -1 : 1) - (b.zoneRole === 'CLOSED' ? -1 : 1) || Number(b.monthly_sales || 0) - Number(a.monthly_sales || 0))
              .slice(0, 15);

            res.json({
              success: true,
              hasData: true,
              settings,
              totalRecords: records.length,
              closedZoneStockCount,
              hotInStorageOnlyCount,
              totalPickFrequency,
              tierDistribution: Object.values(tierDistribution),
              modesComparison,
              topMoveCandidates
            });
          });
        });
      });
    });
  });

  // 8. 一鍵自動學習（僅 admin 可寫入）
  router.post('/rules/auto-suggest', requireSysAdmin, (req, res) => {
    ensureTables(() => {
      getModeSettings((settings) => {
        db.all(`SELECT * FROM storage_placement_rules WHERE zone_role != 'CLOSED'`, [], (rErr, rules) => {
          loadAuditRecordsWithSales((dErr, records) => {
            if (!records || records.length === 0) {
              return res.status(400).json({ success: false, message: '請先匯入一份 80 庫 CSV 資料，系統才能自動分析各區分布！' });
            }

            const zoneCatCounts = {};
            const zoneTierCounts = {};

            records.forEach(rec => {
              const matched = matchRuleForRecord(rec, rules);
              if (matched) {
                if (rec.cat_code || rec.cat_name) {
                  const tok = `CAT:${rec.cat_code || ''}|${rec.cat_name || ''}`;
                  if (!zoneCatCounts[matched.id]) zoneCatCounts[matched.id] = {};
                  zoneCatCounts[matched.id][tok] = (zoneCatCounts[matched.id][tok] || 0) + 1;
                }
                const tier = classifySalesTier(rec.monthly_sales, settings);
                if (!zoneTierCounts[matched.id]) zoneTierCounts[matched.id] = {};
                zoneTierCounts[matched.id][tier] = (zoneTierCounts[matched.id][tier] || 0) + 1;
              }
            });

            db.serialize(() => {
              db.run('BEGIN TRANSACTION');
              Object.keys(zoneCatCounts).forEach((ruleId) => {
                const counts = zoneCatCounts[ruleId] || {};
                const totalInZone = Object.values(counts).reduce((a, b) => a + b, 0);
                const majorTokens = Object.entries(counts)
                  .filter(([, cnt]) => cnt / totalInZone >= 0.15)
                  .sort((a, b) => b[1] - a[1])
                  .map(([tok]) => tok);

                const tCounts = zoneTierCounts[ruleId] || {};
                const totalT = Object.values(tCounts).reduce((a, b) => a + b, 0);
                const majorTiers = Object.entries(tCounts)
                  .filter(([, cnt]) => cnt / totalT >= 0.15)
                  .sort((a, b) => a[0].localeCompare(b[0]))
                  .map(([t]) => t);

                db.run(
                  `UPDATE storage_placement_rules SET allowed_targets = ?, allowed_sales_tiers = ? WHERE id = ?`,
                  [JSON.stringify(majorTokens), JSON.stringify(majorTiers), Number(ruleId)]
                );
              });
              db.run('COMMIT', (cErr) => {
                if (cErr) return res.status(500).json({ success: false, message: cErr.message });
                res.json({ success: true, message: '🎉 已根據目前 80 庫實際分布自動填入各開放區段主要大區與月銷級距！' });
              });
            });
          });
        });
      });
    });
  });

  // ==================== 9. 模擬多筆訂單購買 ＋ 跨樓層獨立分揀貨單 ＋ 7F 單向走道與 AGV 配對走道引擎 ====================
  router.post('/simulate-order', (req, res) => {
    ensureTables(() => {
      getModeSettings((settings) => {
        db.all(`SELECT * FROM storage_placement_rules WHERE enabled = 1`, [], (rErr, ruleRows) => {
          const rules = (ruleRows || []).map(r => {
            const isSingleX = r.x_start === r.x_end;
            const is5CharSingle = isSingleX && String(r.x_start).length >= 5;
            const yStartNum = parseInt(r.y_start || '0', 10);
            const yEndNum = parseInt(r.y_end || '999', 10);
            const ySpan = Math.abs(yEndNum - yStartNum);
            return {
              ...r,
              rack_length_m: Number(r.rack_length_m || 20),
              zone_role: VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
              _specificity: is5CharSingle ? 3 : (isSingleX && ySpan < 900 ? 2 : (isSingleX ? 1 : 0)),
              _ySpan: ySpan
            };
          }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

          loadAuditRecordsWithSales((err, records) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            if (!records || records.length === 0) {
              return res.status(400).json({ success: false, message: '尚無 80 庫庫存資料，請先匯入庫存！' });
            }

            const pickableRecords = records.filter(rec => {
              const fl = String(rec.floor || '').trim();
              if (!fl || fl === '1F') return false;
              const matchedRule = matchRuleForRecord(rec, rules);
              const role = matchedRule ? matchedRule.zone_role : 'PICK';
              return role === 'PICK' || role === 'BOTH';
            });

            db.all(`SELECT item_id, cubic_feet FROM inventory`, [], (invErr, invDims) => {
              const cfBySku = new Map();
              (invDims || []).forEach(iv => {
                if (iv.item_id && Number(iv.cubic_feet || 0) > 0) {
                  cfBySku.set(String(iv.item_id).trim(), Number(iv.cubic_feet));
                }
              });

              const smallPool = pickableRecords.filter(r => r.volume_type === '小材積' && r.floor === '7F');
              const largePool = pickableRecords.filter(r => r.volume_type === '大材積' || r.volume_type === '超大材');
              const crossFloorPool = pickableRecords.filter(r => r.floor !== '7F' && r.floor !== '1F');

              const pickRandom = (arr, n) => {
                const copy = [...arr];
                const resList = [];
                while (copy.length > 0 && resList.length < n) {
                  const idx = Math.floor(Math.random() * copy.length);
                  const chosen = copy.splice(idx, 1)[0];
                  if (!resList.some(x => x.sku_id === chosen.sku_id)) resList.push(chosen);
                }
                return resList;
              };

              const buildOrderItemsFromPreset = (modePreset) => {
                let chosenList = [];
                if (modePreset === 'SMALL') {
                  chosenList = pickRandom(smallPool.length > 0 ? smallPool : pickableRecords, 3);
                } else if (modePreset === 'LARGE') {
                  chosenList = [
                    ...pickRandom(largePool.length > 0 ? largePool : pickableRecords, 2),
                    ...pickRandom(smallPool, 1)
                  ];
                } else {
                  chosenList = [
                    ...pickRandom(smallPool, 2),
                    ...pickRandom(crossFloorPool.length > 0 ? crossFloorPool : pickableRecords, 2)
                  ];
                }
                return chosenList.map(rec => {
                  const unitCf = cfBySku.get(rec.sku_id) || (Number(rec.qty || 0) > 0 ? Number(rec.total_cubic_feet || 0) / Number(rec.qty) : 0.04);
                  return {
                    ...rec,
                    order_qty: modePreset === 'SMALL' ? 1 : Math.ceil(Math.random() * 2),
                    unit_cf: Number(unitCf.toFixed(4))
                  };
                });
              };

              const { orders: rawOrders, preset, items } = req.body || {};
              let rawOrderQueue = [];

              if (Array.isArray(rawOrders) && rawOrders.length > 0) {
                rawOrders.forEach((ord, idx) => {
                  const resolvedItems = [];
                  (ord.items || []).forEach(it => {
                    const sku = String(it.sku_id || '').trim();
                    const qty = Math.max(1, Number(it.qty || 1));
                    const matched = pickableRecords.find(r => r.sku_id === sku) || records.find(r => r.sku_id === sku);
                    if (matched) {
                      const unitCf = cfBySku.get(sku) || (Number(matched.qty || 0) > 0 ? Number(matched.total_cubic_feet || 0) / Number(matched.qty) : 0.05);
                      resolvedItems.push({ ...matched, order_qty: qty, unit_cf: Number(unitCf.toFixed(4)) });
                    }
                  });
                  if (resolvedItems.length > 0) {
                    rawOrderQueue.push({ orderNo: ord.orderNo || `訂單 #${idx + 1}`, items: resolvedItems });
                  }
                });
              } else if (Array.isArray(items) && items.length > 0) {
                const resolvedItems = [];
                items.forEach(it => {
                  const sku = String(it.sku_id || '').trim();
                  const qty = Math.max(1, Number(it.qty || 1));
                  const matched = pickableRecords.find(r => r.sku_id === sku) || records.find(r => r.sku_id === sku);
                  if (matched) {
                    const unitCf = cfBySku.get(sku) || (Number(matched.qty || 0) > 0 ? Number(matched.total_cubic_feet || 0) / Number(matched.qty) : 0.05);
                    resolvedItems.push({ ...matched, order_qty: qty, unit_cf: Number(unitCf.toFixed(4)) });
                  }
                });
                if (resolvedItems.length > 0) {
                  rawOrderQueue.push({ orderNo: '訂單 #1', items: resolvedItems });
                }
              } else {
                const modePreset = String(preset || 'MIXED').toUpperCase();
                if (modePreset === 'BATCH_3') {
                  rawOrderQueue = [
                    { orderNo: '訂單 #1 (小線單)', items: buildOrderItemsFromPreset('SMALL') },
                    { orderNo: '訂單 #2 (大線單)', items: buildOrderItemsFromPreset('LARGE') },
                    { orderNo: '訂單 #3 (跨樓層單)', items: buildOrderItemsFromPreset('MULTI_FLOOR') }
                  ];
                } else {
                  rawOrderQueue = [
                    { orderNo: '訂單 #1', items: buildOrderItemsFromPreset(modePreset) }
                  ];
                }
              }

              if (rawOrderQueue.length === 0 || rawOrderQueue.every(o => o.items.length === 0)) {
                return res.status(400).json({ success: false, message: '找不到符合條件的可撿貨商品' });
              }

              // ==================== 規則 1：跨樓層自動分揀貨單（一樓層一張獨立揀貨單） ====================
              const floorPriority = { '7F': 1, '6F': 2, '8F': 3, '4F': 4, '3F': 5, '2F東': 6, '2F西': 7 };
              const orderQueue = [];
              rawOrderQueue.forEach((rawOrd) => {
                const byFloor = new Map();
                rawOrd.items.forEach(it => {
                  const fl = String(it.floor || '7F').trim();
                  if (!byFloor.has(fl)) byFloor.set(fl, []);
                  byFloor.get(fl).push(it);
                });
                const floors = Array.from(byFloor.keys()).sort((a, b) => (floorPriority[a] || 99) - (floorPriority[b] || 99));
                floors.forEach(fl => {
                  orderQueue.push({
                    orderNo: floors.length > 1 ? `${rawOrd.orderNo} [${fl}獨立揀貨單]` : rawOrd.orderNo,
                    parentOrderNo: rawOrd.orderNo,
                    targetFloor: fl,
                    items: byFloor.get(fl)
                  });
                });
              });

              const ZONE_X_OFFSET_7F = { A: 0, B: 60, C: 120, D: 180 };
              const SMALL_LINE_MAX_CF = Number(((30 * 21 * 39) / 28316.85).toFixed(4));

              // ==================== 規則 2：7F-A AGV 貨架 M01 獨立、M02/M03 共用走道計算表 ====================
              // 依據 floor7F.js 之 AGV_M_LAYOUT (svgX = 132 - y_m - 0.85)
              const AGV_M_SVG_X = {
                53: 77.55, 52: 75.95, 51: 75.00, 50: 73.75, 49: 72.80, 48: 71.55, 47: 70.60, 46: 69.35, 45: 68.40,
                44: 67.60, 43: 66.65, 40: 63.55, 39: 62.60, 38: 61.45, 37: 60.50, 36: 59.35, 35: 58.40,
                34: 57.25, 33: 56.30, 32: 55.60, 31: 54.65, 30: 53.55, 29: 52.60, 28: 51.55, 27: 50.60,
                26: 49.55, 25: 48.60, 24: 47.55, 23: 46.60, 22: 45.55, 21: 44.60, 20: 43.60, 19: 42.65,
                18: 41.55, 17: 40.60, 16: 39.55, 15: 38.60, 14: 37.55, 13: 36.60, 12: 35.55, 11: 34.60,
                10: 33.55, 9: 32.60, 8: 31.60, 7: 30.65, 6: 29.15, 5: 28.20, 4: 26.85, 3: 25.90, 2: 24.55, 1: 23.60
              };

              // M01 獨立一條走道；M02/M03 面對面共用、M04/M05 共用... 依此類推
              const getAgvAisleInfo = (mNum) => {
                const n = Math.min(53, Math.max(1, Number(mNum) || 1));
                if (n === 1) {
                  // M01 最右側獨立走道（M01 與 M02 背對背，走道在 M01 右側）
                  return { aisleIdx: 1, aisleName: 'M01獨立走道', aisleX: Number((AGV_M_SVG_X[1] + 0.425 + 0.55).toFixed(2)) };
                }
                // 偶數 n 與奇數 n+1 面對面共用一條走道（例如 M02 & M03、M04 & M05）
                const evenNum = n % 2 === 0 ? n : n - 1;
                const oddNum = evenNum + 1;
                const xEven = AGV_M_SVG_X[evenNum] ?? AGV_M_SVG_X[n];
                const xOdd = AGV_M_SVG_X[oddNum];
                if (xOdd !== undefined) {
                  const midX = Number((((xEven + 0.425) + (xOdd + 0.425)) / 2).toFixed(2));
                  return {
                    aisleIdx: Math.floor(evenNum / 2) + 1,
                    aisleName: `M${String(evenNum).padStart(2, '0')}/M${String(oddNum).padStart(2, '0')}共用走道`,
                    aisleX: midX
                  };
                }
                return {
                  aisleIdx: Math.floor(n / 2) + 1,
                  aisleName: `M${String(n).padStart(2, '0')}走道`,
                  aisleX: Number((xEven + 0.425 + 0.55).toFixed(2))
                };
              };

              // 7A AGV 4 條橫向黃線走道：北側主幹道(36.0)、一/二段間(65.0)、二/三段間(81.5)、三段南側(98.0)
              const AGV_H_AISLES = [36.0, 65.0, 81.5, 98.0];

              // ==================== 規則 3：7F 重型層架紅線（單向縱向）＋ 黃線（橫向）走道索引 ====================
              const HEAVY_RACK_ROWS_7F = [
                // 7F-D (ox=180)
                { area: 'D', code: 'N14', num: 14, ox: 180, y: 5.4, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N13', num: 13, ox: 180, y: 6.6, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N12', num: 12, ox: 180, y: 10.1, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N11', num: 11, ox: 180, y: 12.8, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N10', num: 10, ox: 180, y: 16.9, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N09', num: 9, ox: 180, y: 18.1, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N08', num: 8, ox: 180, y: 22.1, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N07', num: 7, ox: 180, y: 24.8, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N06', num: 6, ox: 180, y: 28.9, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N05', num: 5, ox: 180, y: 30.1, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N04', num: 4, ox: 180, y: 34.1, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N03', num: 3, ox: 180, y: 36.8, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N02', num: 2, ox: 180, y: 40.9, yMin: 1, yMax: 68 },
                { area: 'D', code: 'N01', num: 1, ox: 180, y: 42.1, yMin: 1, yMax: 68 },
                // 7F-C (ox=120)
                { area: 'C', code: 'N34', num: 34, ox: 120, y: 1.4, yMin: 1, yMax: 44 },
                { area: 'C', code: 'N33', num: 33, ox: 120, y: 5.2, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N32', num: 32, ox: 120, y: 6.4, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N31', num: 31, ox: 120, y: 10.2, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N30', num: 30, ox: 120, y: 13.2, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N29', num: 29, ox: 120, y: 16.9, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N28', num: 28, ox: 120, y: 18.1, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N27', num: 27, ox: 120, y: 22.1, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N26', num: 26, ox: 120, y: 24.8, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N25', num: 25, ox: 120, y: 28.9, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N24', num: 24, ox: 120, y: 30.1, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N23', num: 23, ox: 120, y: 34.1, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N22', num: 22, ox: 120, y: 36.8, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N21', num: 21, ox: 120, y: 40.9, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N20', num: 20, ox: 120, y: 42.1, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N19', num: 19, ox: 120, y: 46.1, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N18', num: 18, ox: 120, y: 48.8, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N17', num: 17, ox: 120, y: 52.4, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N16', num: 16, ox: 120, y: 53.6, yMin: 1, yMax: 75 },
                { area: 'C', code: 'N15', num: 15, ox: 120, y: 57.5, yMin: 1, yMax: 75 },
                // 7F-B (ox=60)
                { area: 'B', code: 'N53', num: 53, ox: 60, y: 4.9, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N52', num: 52, ox: 60, y: 6.1, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N51', num: 51, ox: 60, y: 10.1, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N50', num: 50, ox: 60, y: 12.8, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N49', num: 49, ox: 60, y: 16.9, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N48', num: 48, ox: 60, y: 18.1, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N47', num: 47, ox: 60, y: 22.1, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N46', num: 46, ox: 60, y: 24.8, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N45', num: 45, ox: 60, y: 28.9, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N44', num: 44, ox: 60, y: 30.1, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N43', num: 43, ox: 60, y: 34.1, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N42', num: 42, ox: 60, y: 36.8, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N41', num: 41, ox: 60, y: 40.9, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N40', num: 40, ox: 60, y: 42.1, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N39', num: 39, ox: 60, y: 46.1, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N38', num: 38, ox: 60, y: 49.2, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N37', num: 37, ox: 60, y: 52.4, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N36', num: 36, ox: 60, y: 53.6, yMin: 27, yMax: 75 },
                { area: 'B', code: 'N35', num: 35, ox: 60, y: 57.5, yMin: 27, yMax: 75 },
                // 7F-A 重型架 (ox=0)
                { area: 'A', code: 'N69', num: 69, ox: 0, y: 16.9, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N68', num: 68, ox: 0, y: 18.1, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N67', num: 67, ox: 0, y: 22.1, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N66', num: 66, ox: 0, y: 24.8, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N65', num: 65, ox: 0, y: 28.9, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N64', num: 64, ox: 0, y: 30.1, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N63', num: 63, ox: 0, y: 34.1, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N62', num: 62, ox: 0, y: 36.8, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N61', num: 61, ox: 0, y: 40.9, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N60', num: 60, ox: 0, y: 42.1, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N59', num: 59, ox: 0, y: 46.1, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N58', num: 58, ox: 0, y: 48.8, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N57', num: 57, ox: 0, y: 52.4, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N56', num: 56, ox: 0, y: 53.6, yMin: 52, yMax: 75 },
                { area: 'A', code: 'N55', num: 55, ox: 0, y: 57.2, yMin: 55, yMax: 69 }
              ];

              const locateItemOnMap = (it) => {
                const fl = String(it.floor || '7F').trim();
                const ar = String(it.area || 'A').trim().toUpperCase();
                const parsed = parseBinCode(it.bin_code);

                if (fl === '7F') {
                  const xCode = parsed ? parsed.x : '';
                  const ySlot = parsed ? parsed.y : 35;

                  // 1. 7F-A 區 AGV 小層架（M01~M53）：走道 X 嚴格對齊 M01 獨立、M02/M03 共用走道
                  if (xCode.startsWith('M')) {
                    const mNum = parseInt(xCode.slice(1), 10) || 1;
                    const aisleInfo = getAgvAisleInfo(mNum);
                    // 依儲位格號 (001~085) 對應到第 1~4 段 AGV 貨架的實際 SVG Y 區間
                    let segY = 55.0;
                    let segIdx = 1;
                    if (ySlot <= 52) {
                      // 第一段 (floor7F x=68.09, w=15.91 -> svgY = 48.0 ~ 63.9)
                      segIdx = 1;
                      segY = 48.5 + (Math.min(52, Math.max(1, ySlot)) / 52) * 14.8;
                    } else if (ySlot <= 67) {
                      // 第二段 (floor7F x=51.60, w=14.69 -> svgY = 65.7 ~ 80.4)
                      segIdx = 2;
                      segY = 66.2 + ((Math.min(67, Math.max(56, ySlot)) - 56) / 11) * 13.6;
                    } else if (ySlot <= 79) {
                      // 第三段 (floor7F x=35.11, w=14.69 -> svgY = 82.2 ~ 96.9)
                      segIdx = 3;
                      segY = 82.7 + ((Math.min(79, Math.max(68, ySlot)) - 68) / 11) * 13.6;
                    } else {
                      // 第四段 (floor7F x=24.5, w=7.32 -> svgY = 100.2 ~ 107.5)
                      segIdx = 4;
                      segY = 100.6 + ((Math.min(85, Math.max(80, ySlot)) - 80) / 5) * 6.4;
                    }
                    return {
                      floor: '7F',
                      zoneType: 'AGV',
                      area: 'A',
                      x: aisleInfo.aisleX,
                      y: Number(segY.toFixed(2)),
                      aisleName: aisleInfo.aisleName,
                      aisleIdx: aisleInfo.aisleIdx,
                      segIdx
                    };
                  }

                  // 2. 7F-A O01 貴重鐵櫃
                  if (xCode === 'O01') {
                    return {
                      floor: '7F',
                      zoneType: 'AGV',
                      area: 'A',
                      x: 58.0,
                      y: 73.0,
                      aisleName: 'O01貴重櫃走道',
                      aisleIdx: 99,
                      segIdx: 2
                    };
                  }

                  // 3. 7F 重型層架（D ➔ C ➔ B ➔ A 重型架）
                  const matchedRow = HEAVY_RACK_ROWS_7F.find(r => r.code === xCode) ||
                    HEAVY_RACK_ROWS_7F.find(r => r.area === ar) ||
                    HEAVY_RACK_ROWS_7F[13];

                  const rowIdx = HEAVY_RACK_ROWS_7F.indexOf(matchedRow);
                  // 走道中心落在兩排重型架之間（避開背對背緊貼的雙排架）
                  let aisleSvgX = matchedRow.ox + matchedRow.y + 1.85;
                  const nextRow = HEAVY_RACK_ROWS_7F[rowIdx + 1];
                  if (nextRow && nextRow.ox === matchedRow.ox) {
                    const gap = nextRow.y - (matchedRow.y + 1.05);
                    if (gap >= 1.8) {
                      aisleSvgX = matchedRow.ox + matchedRow.y + 1.05 + gap / 2;
                    } else if (rowIdx > 0 && HEAVY_RACK_ROWS_7F[rowIdx - 1].ox === matchedRow.ox) {
                      const prevRow = HEAVY_RACK_ROWS_7F[rowIdx - 1];
                      const prevGap = matchedRow.y - (prevRow.y + 1.05);
                      if (prevGap >= 1.8) {
                        aisleSvgX = matchedRow.ox + prevRow.y + 1.05 + prevGap / 2;
                      }
                    }
                  }

                  // 儲位格號 Y 座標轉換（東側 001 在 y=37、天橋約 y=73、西側 075 在 y=126）
                  const clampedY = Math.min(75, Math.max(1, ySlot));
                  const aisleSvgY = Number((37.0 + ((clampedY - 1) / 74) * 89.0).toFixed(2));

                  return {
                    floor: '7F',
                    zoneType: 'HEAVY',
                    area: matchedRow.area,
                    x: Number(aisleSvgX.toFixed(2)),
                    y: aisleSvgY,
                    rowCode: matchedRow.code,
                    rowOrder: rowIdx
                  };
                }

                if (fl === '6F') {
                  const zKey = ['B', 'C', 'D'].includes(ar) ? ar : 'B';
                  const idx = { B: 0, C: 1, D: 2 }[zKey];
                  const yVal = parsed ? parsed.y : 30;
                  return {
                    floor: '6F',
                    x: Number((idx * 60 + 14 + (yVal % 36)).toFixed(1)),
                    y: parsed && parsed.x.startsWith('L') ? 18.0 : 6.5
                  };
                }

                if (fl === '8F') {
                  const zKey = ['A', 'B', 'C', 'D'].includes(ar) ? ar : 'A';
                  const idx = { A: 0, B: 1, C: 2, D: 3 }[zKey];
                  const yVal = parsed ? parsed.y : 30;
                  return {
                    floor: '8F',
                    x: Number((idx * 60 + 14 + (yVal % 36)).toFixed(1)),
                    y: parsed && parsed.x.startsWith('Q') ? 18.0 : 6.5
                  };
                }

                if (fl === '3F') {
                  const rowNum = parsed ? parseInt(parsed.x.replace(/\D/g, '') || '1', 10) : 4;
                  const yVal = parsed ? parsed.y : 20;
                  const px = Number((109.0 + (8 - Math.min(8, Math.max(1, rowNum))) * 2.8).toFixed(1));
                  const py = Number((48.6 + (Math.min(39, yVal) / 39) * 46.8).toFixed(1));
                  return { floor: '3F', x: px, y: py };
                }

                if (fl === '4F') {
                  const rowNum = parsed ? parseInt(parsed.x.replace(/\D/g, '') || '1', 10) : 5;
                  return {
                    floor: '4F',
                    x: Number((40.8 + (rowNum % 6) * 0.9).toFixed(1)),
                    y: Number((2.6 + Math.floor(rowNum / 6) * 1.6).toFixed(1))
                  };
                }

                const isWest = fl.includes('西');
                const zKey = ['A', 'B', 'C'].includes(ar) ? ar : 'B';
                const idx = isWest ? (zKey === 'C' ? 1 : 0) : ({ A: 0, B: 1, C: 2 }[zKey] || 0);
                return { floor: fl, x: idx * 60 + 28.0, y: 12.0 };
              };

              // ==================== 7F 嚴格單向走道 ＋ 黃線橫向主幹道尋路演算法 ====================
              // 紅線單向規則：奇數順位重型走道向下(y遞增 35->73->102->128)，偶數順位重型走道向上(y遞減 128->102->73->35)
              // 黃線橫向走道：東側主幹道(y=26.0)、重型架上橫道(y=35.0)、中橫道(y=73.0)、下橫道(y=102.0)、西側底走道(y=128.0)
              const build7FDirectedAisleWaypoints = (p1, p2) => {
                const pts = [{ x: p1.x, y: p1.y }];
                const pushPt = (nx, ny) => {
                  const last = pts[pts.length - 1];
                  if (Math.abs(last.x - nx) > 0.15 || Math.abs(last.y - ny) > 0.15) {
                    pts.push({ x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)) });
                  }
                };

                // 同走道內直線移動（例如同一條 M02/M03 共用走道 或 同一排重型走道）
                if (Math.abs(p1.x - p2.x) < 0.6) {
                  pushPt(p2.x, p2.y);
                  return pts;
                }

                const isP1Agv = p1.x >= 23.0 && p1.x <= 78.5 && p1.y >= 46.5 && p1.y <= 109.0;
                const isP2Agv = p2.x >= 23.0 && p2.x <= 78.5 && p2.y >= 46.5 && p2.y <= 109.0;

                // 情況 A：出發區 (x=90, y=54) 前往右側重型層架（先沿東側黃線主幹道 y=26.0 往右走到目標重型走道）
                if (p1.y >= 47 && p1.y <= 60 && p1.x >= 72 && p1.x <= 108 && p2.x >= 60) {
                  pushPt(p1.x, 35.0);
                  pushPt(p2.x, 35.0);
                  pushPt(p2.x, p2.y);
                  return pts;
                }

                // 情況 B：在 7F-A AGV 小層架區內部換走道（必須先上下退到最近的 7A 橫向黃線走道 [36, 65, 81.5, 98]，再向左切換）
                if (isP1Agv && isP2Agv) {
                  let bestH = AGV_H_AISLES[0];
                  let minCost = Infinity;
                  AGV_H_AISLES.forEach(hy => {
                    const cost = Math.abs(p1.y - hy) + Math.abs(p2.y - hy);
                    if (cost < minCost) {
                      minCost = cost;
                      bestH = hy;
                    }
                  });
                  pushPt(p1.x, bestH);
                  pushPt(p2.x, bestH);
                  pushPt(p2.x, p2.y);
                  return pts;
                }

                // 情況 C：從重型架區（或出發區）進入 7F-A AGV 區（經由 y=35.0 橫向黃線走道切入 A 區）
                if (!isP1Agv && isP2Agv) {
                  const exitY = p1.y <= 54 ? 35.0 : (p1.y <= 88 ? 73.0 : 102.0);
                  pushPt(p1.x, exitY);
                  if (exitY !== 35.0) {
                    // 走 B/A 交界安全通道 (x=60.5) 上行至 y=36.0 進入 AGV 區
                    pushPt(60.5, exitY);
                    pushPt(60.5, 36.0);
                  }
                  pushPt(p2.x, 36.0);
                  pushPt(p2.x, p2.y);
                  return pts;
                }

                // 情況 D：從 7F-A AGV 區前往出貨區（小線出貨區 x=24, y=30 或 大線出貨區 x=90, y=41）
                if (isP1Agv && !isP2Agv) {
                  // 順著 AGV 走道向上退出到北側黃線走道 y=36.0，絕不橫穿綠色貨架
                  pushPt(p1.x, 36.0);
                  if (p2.x <= 40) {
                    // 前往 7F-A 小線出貨區
                    pushPt(p2.x, 36.0);
                    pushPt(p2.x, p2.y);
                  } else {
                    // 經由 x=59.5 通道前往 7F-B 大線出貨區
                    pushPt(59.5, 36.0);
                    pushPt(59.5, p2.y);
                    pushPt(p2.x, p2.y);
                  }
                  return pts;
                }

                // 情況 E：重型層架區內單向紅線走道 ＋ 黃線橫向穿越道 (y = 35, 73, 102, 128)
                const HEAVY_H_AISLES = [35.0, 73.0, 102.0, 128.0];
                // 依排號奇偶決定紅線單向方向（向下或向上穿出至最近橫向黃線走道）
                const dirDown = (p1.rowOrder ?? 0) % 2 === 0;
                let exitY = HEAVY_H_AISLES[0];
                if (dirDown) {
                  exitY = HEAVY_H_AISLES.find(hy => hy >= p1.y - 0.5) || 128.0;
                } else {
                  const rev = [...HEAVY_H_AISLES].reverse();
                  exitY = rev.find(hy => hy <= p1.y + 0.5) || 35.0;
                }

                pushPt(p1.x, exitY);
                pushPt(p2.x, exitY);
                pushPt(p2.x, p2.y);
                return pts;
              };

              const getElevatorConfig = (floor, area) => {
                const fl = String(floor || '').trim();
                const ar = String(area || '').trim().toUpperCase();
                if (fl === '4F') {
                  return {
                    elevatorName: '中央客梯／貨梯（幹部定時撿4F貴重區）',
                    waitSec: 50,
                    x7F: 112.0,
                    y7F: 128.0,
                    xTarget: 49.8,
                    yTarget: 21.0
                  };
                }
                if (fl === '6F') {
                  const zKey = ['B', 'C', 'D'].includes(ar) ? ar : 'B';
                  const idx6 = { B: 0, C: 1, D: 2 }[zKey];
                  const x7 = (ZONE_X_OFFSET_7F[zKey] || 60) + (zKey === 'C' ? 2.0 : 57.0);
                  const x6 = idx6 * 60 + (zKey === 'C' ? 2.2 : (zKey === 'D' ? 51.0 : 58.0));
                  return {
                    elevatorName: `東側 ${zKey}區 5T 大貨梯`,
                    waitSec: 45,
                    x7F: x7,
                    y7F: 24.0,
                    xTarget: x6,
                    yTarget: zKey === 'D' ? 8.0 : 21.0
                  };
                }
                if (fl === '8F') {
                  const zKey = ['A', 'B', 'C', 'D'].includes(ar) ? ar : 'A';
                  const idx8 = { A: 0, B: 1, C: 2, D: 3 }[zKey];
                  const x7 = (ZONE_X_OFFSET_7F[zKey] || 0) + (zKey === 'A' ? 9.0 : (zKey === 'C' ? 2.0 : 57.0));
                  const x8 = idx8 * 60 + (zKey === 'A' ? 9.0 : (zKey === 'C' ? 2.0 : (zKey === 'D' ? 51.0 : 58.0)));
                  return {
                    elevatorName: `東側 ${zKey}區 5T 大貨梯`,
                    waitSec: 45,
                    x7F: x7,
                    y7F: 24.0,
                    xTarget: x8,
                    yTarget: zKey === 'A' || zKey === 'D' ? 8.0 : 21.0
                  };
                }
                const zKey = ar === 'C' ? 'C' : 'B';
                return {
                  elevatorName: `西側 ${zKey}區 5T 大貨梯`,
                  waitSec: 90,
                  x7F: zKey === 'C' ? 124.0 : 116.0,
                  y7F: 128.0,
                  xTarget: fl === '3F' ? (zKey === 'C' ? 124.0 : 116.0) : 57.0,
                  yTarget: fl === '3F' ? 112.0 : 9.0
                };
              };

              const allSteps = [];
              const orderSummaries = [];
              let cumDistanceM = 0;
              let cumDurationSec = 0;

              const startPt7F = { floor: '7F', x: 90.0, y: 54.0 };
              let cur = { ...startPt7F };

              const pushWalkStep = (orderIndex, orderNo, toPt, label, itemInfo = null, pickSec = 0) => {
                const waypoints = toPt.floor === '7F'
                  ? build7FDirectedAisleWaypoints(cur, toPt)
                  : [
                      { x: cur.x, y: cur.y },
                      { x: toPt.x, y: cur.y },
                      { x: toPt.x, y: toPt.y }
                    ];

                let distM = 0;
                for (let k = 1; k < waypoints.length; k++) {
                  distM += Math.abs(waypoints[k].x - waypoints[k - 1].x) + Math.abs(waypoints[k].y - waypoints[k - 1].y);
                }
                distM = Number(distM.toFixed(1));
                const walkSec = Math.round(distM / 1.1);
                cumDistanceM = Number((cumDistanceM + distM).toFixed(1));
                cumDurationSec += walkSec + pickSec;

                allSteps.push({
                  orderIndex,
                  orderNo,
                  type: itemInfo ? 'PICK' : 'WALK',
                  floor: toPt.floor,
                  from: { x: cur.x, y: cur.y },
                  to: { x: toPt.x, y: toPt.y },
                  waypoints,
                  distanceM: distM,
                  durationSec: walkSec + pickSec,
                  cumDistanceM,
                  cumDurationSec,
                  label,
                  item: itemInfo
                });
                cur = { ...toPt };
              };

              orderQueue.forEach((ord, ordIdx) => {
                let orderTotalCf = 0;
                let hasOversizeItem = false;
                const startDistBefore = cumDistanceM;
                const startSecBefore = cumDurationSec;

                ord.items.forEach(it => {
                  const lineCf = Number((it.unit_cf * it.order_qty).toFixed(4));
                  it.line_cf = lineCf;
                  orderTotalCf += lineCf;
                  if (it.volume_type === '大材積' || it.volume_type === '超大材' || it.unit_cf > SMALL_LINE_MAX_CF) {
                    hasOversizeItem = true;
                  }
                });
                orderTotalCf = Number(orderTotalCf.toFixed(4));

                const isSmallLine = !hasOversizeItem && orderTotalCf <= SMALL_LINE_MAX_CF;
                const packingLine = isSmallLine
                  ? { type: 'SMALL', name: '7F-A 小線出貨區 (≤30×21×39cm)', floor: '7F', x: 24.0, y: 30.0 }
                  : { type: 'LARGE', name: '7F-B 大線出貨區 (>30×21×39cm)', floor: '7F', x: 90.0, y: 41.0 };

                if (ordIdx > 0) {
                  pushWalkStep(
                    ordIdx,
                    ord.orderNo,
                    startPt7F,
                    `🔄 返回【7F-B 綠框出發區】領取新揀貨單【${ord.orderNo}】`
                  );
                }

                allSteps.push({
                  orderIndex: ordIdx,
                  orderNo: ord.orderNo,
                  type: 'START',
                  floor: '7F',
                  from: startPt7F,
                  to: startPt7F,
                  waypoints: [startPt7F],
                  distanceM: 0,
                  durationSec: 0,
                  cumDistanceM,
                  cumDurationSec,
                  label: `🚩 【${ord.orderNo}】從 7F-B 綠框出發（D區重型架 ➔ A區AGV｜預計送往：${packingLine.name}）`
                });

                const locatedItems = ord.items.map(it => ({ ...it, loc: locateItemOnMap(it) }));

                // ==================== 規則 4：7F 揀貨順序嚴格由「重型層架(D➔C➔B➔A重型)」➔「7F-A AGV小層架(M01➔M53)」 ====================
                const items7F = locatedItems
                  .filter(it => it.loc.floor === '7F')
                  .sort((a, b) => {
                    const typeA = a.loc.zoneType === 'AGV' ? 2 : 1;
                    const typeB = b.loc.zoneType === 'AGV' ? 2 : 1;
                    if (typeA !== typeB) return typeA - typeB;
                    if (typeA === 1) {
                      // 重型層架：D區(rowOrder小) -> C區 -> B區 -> A區重型架，同排依 Y 順向
                      return (a.loc.rowOrder - b.loc.rowOrder) || (a.loc.y - b.loc.y);
                    }
                    // AGV 小層架：依 M01獨立走道 -> M02/M03共用走道 -> ... 順序向左推進
                    return (a.loc.aisleIdx - b.loc.aisleIdx) || (a.loc.y - b.loc.y);
                  });

                items7F.forEach((it, idx) => {
                  const aisleHint = it.loc.aisleName ? ` [${it.loc.aisleName}]` : (it.loc.rowCode ? ` [${it.loc.area}區-${it.loc.rowCode}]` : '');
                  pushWalkStep(
                    ordIdx,
                    ord.orderNo,
                    it.loc,
                    `📦 [${ord.orderNo}] 7F 揀貨 (${idx + 1}/${items7F.length})${aisleHint}：${it.bin_code}｜${it.sku_name} ×${it.order_qty}`,
                    it,
                    12
                  );
                });

                const otherItems = locatedItems.filter(it => it.loc.floor !== '7F');
                const floorGroupMap = new Map();
                otherItems.forEach(it => {
                  const gKey = `${it.loc.floor}|${it.area || 'B'}`;
                  if (!floorGroupMap.has(gKey)) floorGroupMap.set(gKey, []);
                  floorGroupMap.get(gKey).push(it);
                });

                floorGroupMap.forEach((groupList) => {
                  const sample = groupList[0];
                  const elev = getElevatorConfig(sample.loc.floor, sample.area);

                  pushWalkStep(
                    ordIdx,
                    ord.orderNo,
                    { floor: '7F', x: elev.x7F, y: elev.y7F },
                    `🚶 [${ord.orderNo}] 前往 7F ${elev.elevatorName} 口`
                  );

                  cumDurationSec += elev.waitSec;
                  allSteps.push({
                    orderIndex: ordIdx,
                    orderNo: ord.orderNo,
                    type: 'ELEVATOR',
                    floor: sample.loc.floor,
                    from: { x: elev.x7F, y: elev.y7F },
                    to: { x: elev.xTarget, y: elev.yTarget },
                    waypoints: [{ x: elev.xTarget, y: elev.yTarget }],
                    distanceM: 0,
                    durationSec: elev.waitSec,
                    cumDistanceM,
                    cumDurationSec,
                    label: `🛗 [${ord.orderNo}] 搭乘【${elev.elevatorName}】前往 ${sample.loc.floor}（等梯＋升降 ${elev.waitSec}秒）`
                  });
                  cur = { floor: sample.loc.floor, x: elev.xTarget, y: elev.yTarget };

                  groupList.sort((a, b) => b.loc.x - a.loc.x || a.loc.y - b.loc.y);
                  groupList.forEach((it, idx) => {
                    pushWalkStep(
                      ordIdx,
                      ord.orderNo,
                      { floor: it.loc.floor, x: it.loc.x, y: it.loc.y },
                      `📦 [${ord.orderNo}] ${it.loc.floor} 揀貨 (${idx + 1}/${groupList.length})：${it.bin_code}｜${it.sku_name} ×${it.order_qty}`,
                      it,
                      12
                    );
                  });

                  pushWalkStep(
                    ordIdx,
                    ord.orderNo,
                    { floor: sample.loc.floor, x: elev.xTarget, y: elev.yTarget },
                    `🚶 [${ord.orderNo}] 返回 ${sample.loc.floor} ${elev.elevatorName} 口`
                  );

                  cumDurationSec += elev.waitSec;
                  allSteps.push({
                    orderIndex: ordIdx,
                    orderNo: ord.orderNo,
                    type: 'ELEVATOR',
                    floor: '7F',
                    from: { x: elev.xTarget, y: elev.yTarget },
                    to: { x: elev.x7F, y: elev.y7F },
                    waypoints: [{ x: elev.x7F, y: elev.y7F }],
                    distanceM: 0,
                    durationSec: elev.waitSec,
                    cumDistanceM,
                    cumDurationSec,
                    label: `🛗 [${ord.orderNo}] 搭乘【${elev.elevatorName}】返回 7F`
                  });
                  cur = { floor: '7F', x: elev.x7F, y: elev.y7F };
                });

                pushWalkStep(
                  ordIdx,
                  ord.orderNo,
                  { floor: '7F', x: packingLine.x, y: packingLine.y },
                  `🏁 【${ord.orderNo}】結單送達：【${packingLine.name}】`,
                  null,
                  10
                );

                const orderDistM = Number((cumDistanceM - startDistBefore).toFixed(1));
                const orderSec = cumDurationSec - startSecBefore;
                orderSummaries.push({
                  orderNo: ord.orderNo,
                  itemCount: ord.items.length,
                  totalQty: ord.items.reduce((s, x) => s + x.order_qty, 0),
                  totalCubicFeet: orderTotalCf,
                  packingLine,
                  distanceM: orderDistM,
                  durationSec: orderSec
                });
              });

              res.json({
                success: true,
                orderSummary: {
                  orderCount: orderQueue.length,
                  itemCount: orderQueue.reduce((s, o) => s + o.items.length, 0),
                  totalQty: orderQueue.reduce((s, o) => s + o.items.reduce((ss, x) => ss + x.order_qty, 0), 0),
                  totalCubicFeet: Number(orderSummaries.reduce((s, o) => s + o.totalCubicFeet, 0).toFixed(4)),
                  smallLineMaxCf: SMALL_LINE_MAX_CF,
                  packingLine: orderSummaries[0].packingLine,
                  totalDistanceM: cumDistanceM,
                  totalDurationSec: cumDurationSec,
                  visitedFloors: Array.from(new Set(allSteps.map(s => s.floor))),
                  orderSummaries
                },
                orders: orderQueue,
                steps: allSteps
              });
            });
          });
        });
      });
    });
  });

  // ==================== 10. 黃金區域最佳化配置建議（先精算庫存才數與熱度，再分配各樓層區域） ====================
  router.get('/golden-zone-plan', (req, res) => {
    ensureTables(() => {
      getModeSettings((settings) => {
        db.all(`SELECT * FROM storage_placement_rules WHERE enabled = 1`, [], (rErr, ruleRows) => {
          const rules = (ruleRows || []).map(r => {
            const isSingleX = r.x_start === r.x_end;
            const is5CharSingle = isSingleX && String(r.x_start).length >= 5;
            const yStartNum = parseInt(r.y_start || '0', 10);
            const yEndNum = parseInt(r.y_end || '999', 10);
            const ySpan = Math.abs(yEndNum - yStartNum);
            return {
              ...r,
              rack_length_m: Number(r.rack_length_m || 20),
              zone_role: VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
              _specificity: is5CharSingle ? 3 : (isSingleX && ySpan < 900 ? 2 : (isSingleX ? 1 : 0)),
              _ySpan: ySpan
            };
          }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

          loadAuditRecordsWithSales((err, records) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            if (!records || records.length === 0) {
              return res.json({ success: true, hasData: false });
            }

            const groupAgg = new Map();
            let totalInventoryCf = 0;

            records.forEach(rec => {
              const cf = Number(rec.total_cubic_feet || 0);
              const sales = Number(rec.monthly_sales || 0);
              const catCode = String(rec.cat_code || '').trim();
              const catName = String(rec.cat_name || '未分類').trim();
              const zoneId = String(rec.zone_id || '').trim();
              const zoneName = String(rec.zone_name || '').trim();
              const volType = String(rec.volume_type || '小材積').trim();
              const trade = String(rec.trade_type || '').trim();

              totalInventoryCf += cf;
              const key = `${catCode}|${catName}|${zoneId}|${zoneName}|${volType}`;
              if (!groupAgg.has(key)) {
                groupAgg.set(key, {
                  catCode,
                  catName,
                  zoneId,
                  zoneName,
                  volType,
                  skuSet: new Set(),
                  binCount: 0,
                  totalCf: 0,
                  monthlySales: 0,
                  borrowCf: 0,
                  buyCf: 0,
                  currentFloors: {}
                });
              }
              const g = groupAgg.get(key);
              if (rec.sku_id) g.skuSet.add(rec.sku_id);
              g.binCount++;
              g.totalCf += cf;
              g.monthlySales += sales;
              if (trade === '借') g.borrowCf += cf;
              if (trade === '採') g.buyCf += cf;
              const fl = String(rec.floor || '未知').trim();
              g.currentFloors[fl] = (g.currentFloors[fl] || 0) + cf;
            });

            const demandGroups = Array.from(groupAgg.values()).map(g => {
              const safeCf = Math.max(1, g.totalCf);
              const heatDensity = Number((g.monthlySales / safeCf).toFixed(2));
              return {
                catCode: g.catCode,
                catName: g.catName,
                zoneId: g.zoneId,
                zoneName: g.zoneName,
                volType: g.volType,
                skuCount: g.skuSet.size,
                binCount: g.binCount,
                totalCf: Number(g.totalCf.toFixed(1)),
                monthlySales: Math.round(g.monthlySales),
                heatDensity,
                dominantTrade: g.borrowCf >= g.buyCf ? '借' : '採',
                currentMainFloor: Object.entries(g.currentFloors).sort((a, b) => b[1] - a[1])[0]?.[0] || '-'
              };
            }).sort((a, b) => b.heatDensity - a.heatDensity || b.monthlySales - a.monthlySales);

            const zoneSlots = [
              { id: '7F-A', floor: '7F', area: 'A', title: '7F-A 區（AGV小層架＋重型架低層｜緊鄰小線出貨區）', priority: 1, capacityCf: 115000, allowedVols: ['小材積'], elevatorNote: '本層直達 7F-A 小線出貨區' },
              { id: '7F-B', floor: '7F', area: 'B', title: '7F-B 區（重型架低層｜緊鄰出發區與大線出貨區）', priority: 2, capacityCf: 75000, allowedVols: ['小材積', '大材積'], elevatorNote: '本層直達 7F-B 大線出貨區' },
              { id: '7F-C', floor: '7F', area: 'C', title: '7F-C 區（重型架低層＋N34落地｜中段主力撿貨區）', priority: 3, capacityCf: 70000, allowedVols: ['小材積', '大材積'], elevatorNote: '本層水平走道連通 B/A 區' },
              { id: '7F-D', floor: '7F', area: 'D', title: '7F-D 區（重型架低層｜南側撿貨區）', priority: 4, capacityCf: 55000, allowedVols: ['小材積', '大材積'], elevatorNote: '本層水平走道連通出貨區' },
              { id: '6F-B', floor: '6F', area: 'B', title: '6F-B 區（AGV＋重型架｜東側 B 區 5T 貨梯直達）', priority: 5, capacityCf: 12000, allowedVols: ['小材積'], elevatorNote: '東側 B 區 5T 大貨梯' },
              { id: '6F-C', floor: '6F', area: 'C', title: '6F-C 區（AGV＋重型架｜東側 C 區 5T 貨梯直達）', priority: 6, capacityCf: 12000, allowedVols: ['小材積'], elevatorNote: '東側 C 區 5T 大貨梯' },
              { id: '6F-D', floor: '6F', area: 'D', title: '6F-D 區（AGV層架｜東側 D 區 5T 貨梯直達）', priority: 7, capacityCf: 12000, allowedVols: ['小材積'], elevatorNote: '東側 D 區 5T 大貨梯' },
              { id: '8F-A', floor: '8F', area: 'A', title: '8F-A 區（AGV層架｜東側 A 區 5T 貨梯直達）', priority: 8, capacityCf: 12000, allowedVols: ['小材積'], elevatorNote: '東側 A 區 5T 大貨梯' },
              { id: '8F-B', floor: '8F', area: 'B', title: '8F-B 區（重型架｜東側 B 區 5T 貨梯直達）', priority: 9, capacityCf: 12000, allowedVols: ['小材積', '大材積'], elevatorNote: '東側 B 區 5T 大貨梯' },
              { id: '8F-C', floor: '8F', area: 'C', title: '8F-C 區（重型架｜東側 C 區 5T 貨梯直達）', priority: 10, capacityCf: 12000, allowedVols: ['小材積', '大材積'], elevatorNote: '東側 C 區 5T 大貨梯' },
              { id: '8F-D', floor: '8F', area: 'D', title: '8F-D 區（重型架｜東側 D 區 5T 貨梯直達）', priority: 11, capacityCf: 10000, allowedVols: ['小材積', '大材積'], elevatorNote: '東側 D 區 5T 大貨梯' },
              { id: '3F-BC', floor: '3F', area: 'B/C', title: '3F-B/C 區（重型層架｜西側 B/C 區 5T 貨梯）', priority: 12, capacityCf: 40000, allowedVols: ['大材積', '超大材', '小材積'], elevatorNote: '西側 B/C 區 5T 大貨梯' },
              { id: '2F-W-B', floor: '2F西', area: 'B', title: '2F-C側 B 區（重型架低＋落地｜西側 5T 貨梯）', priority: 13, capacityCf: 18000, allowedVols: ['大材積', '超大材', '小材積'], elevatorNote: '西側 B/C 區 5T 大貨梯' },
              { id: '4F-MAIN', floor: '4F', area: 'B', title: '4F 貴重專區（幹部定時搭客梯撿貨）', priority: 14, capacityCf: 500, allowedVols: ['小材積'], elevatorNote: '幹部客梯定時波次' }
            ].map(z => ({ ...z, usedCf: 0, assignedGroups: [] }));

            const storageOverflowList = [];
            demandGroups.forEach(dg => {
              let remainingCf = dg.totalCf;
              const pickTargetCf = remainingCf * 0.45;
              const storageCf = remainingCf - pickTargetCf;

              let needPick = pickTargetCf;
              for (const slot of zoneSlots) {
                if (needPick <= 0.5) break;
                if (!slot.allowedVols.includes(dg.volType)) continue;
                const avail = slot.capacityCf - slot.usedCf;
                if (avail <= 5) continue;
                const alloc = Math.min(needPick, avail);
                slot.usedCf = Number((slot.usedCf + alloc).toFixed(1));
                slot.assignedGroups.push({
                  ...dg,
                  allocatedCf: Number(alloc.toFixed(1)),
                  roleTag: '撿貨區(A~B層)'
                });
                needPick -= alloc;
              }

              const totalStorageNeed = storageCf + Math.max(0, needPick);
              if (totalStorageNeed > 0.5) {
                storageOverflowList.push({
                  ...dg,
                  allocatedCf: Number(totalStorageNeed.toFixed(1)),
                  roleTag: dg.volType === '超大材' ? '1F/3F 大材庫區' : '同區高層庫區(C~E層)'
                });
              }
            });

            const zonePlans = zoneSlots.map(z => {
              const catSummaryMap = {};
              z.assignedGroups.forEach(ag => {
                const cLabel = ag.catCode ? `${ag.catCode}-${ag.catName}` : ag.catName;
                if (!catSummaryMap[cLabel]) {
                  catSummaryMap[cLabel] = { label: cLabel, cf: 0, sales: 0, zones: new Set() };
                }
                catSummaryMap[cLabel].cf += ag.allocatedCf;
                catSummaryMap[cLabel].sales += ag.monthlySales;
                if (ag.zoneName) catSummaryMap[cLabel].zones.add(ag.zoneId ? `${ag.zoneId}-${ag.zoneName}` : ag.zoneName);
              });

              const topCategories = Object.values(catSummaryMap)
                .sort((a, b) => b.sales - a.sales)
                .map(c => ({
                  label: c.label,
                  cf: Number(c.cf.toFixed(1)),
                  sales: c.sales,
                  subZones: Array.from(c.zones).slice(0, 4)
                }));

              return {
                id: z.id,
                floor: z.floor,
                area: z.area,
                title: z.title,
                priority: z.priority,
                elevatorNote: z.elevatorNote,
                capacityCf: z.capacityCf,
                usedCf: z.usedCf,
                utilizationPct: z.capacityCf > 0 ? Math.min(100, Math.round((z.usedCf / z.capacityCf) * 100)) : 0,
                topCategories,
                assignedGroups: z.assignedGroups.slice(0, 20)
              };
            });

            res.json({
              success: true,
              hasData: true,
              totalInventoryCf: Number(totalInventoryCf.toFixed(1)),
              totalCategoriesCount: demandGroups.length,
              zonePlans,
              storageOverflowTop: storageOverflowList.slice(0, 25)
            });
          });
        });
      });
    });
  });

  // ==================== 11. 儲位準確率內建 AI 智慧診斷分析模組（大區×材積 / 小區×材積 複合條件獨立分析） ====================
  router.get('/ai-diagnosis', (req, res) => {
    ensureTables(() => {
      getModeSettings((settings) => {
        getCategoryDefinitions((catDefs) => {
          db.all(`SELECT * FROM storage_placement_rules WHERE enabled = 1`, [], (rErr, ruleRows) => {
            const rules = (ruleRows || []).map(r => {
              const isSingleX = r.x_start === r.x_end;
              const is5CharSingle = isSingleX && String(r.x_start).length >= 5;
              const yStartNum = parseInt(r.y_start || '0', 10);
              const yEndNum = parseInt(r.y_end || '999', 10);
              const ySpan = Math.abs(yEndNum - yStartNum);
              return {
                ...r,
                zone_role: VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
                _specificity: is5CharSingle ? 3 : (isSingleX && ySpan < 900 ? 2 : (isSingleX ? 1 : 0)),
                _ySpan: ySpan
              };
            }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

            db.all(`SELECT floor, zone, loc_type, cubic_feet, grid_count FROM locations_master`, [], (mErr, masterRows) => {
              loadAuditRecordsWithSales(async (err, records) => {
                if (err) return res.status(500).json({ success: false, message: err.message });
                if (!records || records.length === 0) {
                  return res.json({ success: true, hasData: false, message: '尚無 80 庫庫存資料，請先匯入庫存！' });
                }

                const VOL_ORDER = ['小材積', '大材積', '超大材'];
                const normalizeVol = (v) => {
                  const s = String(v || '').trim();
                  if (s.includes('超大')) return '超大材';
                  if (s.includes('大')) return '大材積';
                  return '小材積';
                };

                // 1. 類別定義對照表索引：(小區編|材積) -> 設定樓層、(大區編|材積) -> 設定樓層集合
                const defFloorByZoneVol = new Map();
                const defFloorsByCatVol = new Map();
                const catNameByCode = new Map();
                const zoneMetaById = new Map();

                (catDefs || []).forEach(d => {
                  const zId = String(d.zone_id || '').trim();
                  const zName = String(d.zone_name || '').trim();
                  const vol = normalizeVol(d.vol);
                  const fl = String(d.floor || '').trim();
                  const cCode = String(d.cat_code || zId.slice(0, 2)).trim();
                  const cName = String(d.cat_name || '').trim();

                  if (cCode && cName && !catNameByCode.has(cCode)) catNameByCode.set(cCode, cName);
                  if (zId && !zoneMetaById.has(zId)) zoneMetaById.set(zId, { zoneName: zName, catCode: cCode, catName: cName });

                  if (zId && vol && fl) {
                    defFloorByZoneVol.set(`${zId}|${vol}`, fl);
                  }
                  if (cCode && vol && fl) {
                    const ck = `${cCode}|${vol}`;
                    if (!defFloorsByCatVol.has(ck)) defFloorsByCatVol.set(ck, new Set());
                    defFloorsByCatVol.get(ck).add(fl);
                  }
                });

                // 2. 各樓層容量與實際存放統計
                const floorCapMap = {};
                (masterRows || []).forEach(m => {
                  const fl = String(m.floor || '').trim();
                  if (!fl) return;
                  if (!floorCapMap[fl]) floorCapMap[fl] = { floor: fl, planGrids: 0, planCf: 0, usedBins: new Set(), skuSet: new Set(), pcs: 0, usedCf: 0 };
                  floorCapMap[fl].planGrids += Number(m.grid_count || 0);
                  floorCapMap[fl].planCf += Number(m.cubic_feet || 0);
                });

                // 3. 大區×材積（複合鍵） 與 小區×材積（複合鍵） 獨立統計
                const bigZoneVolMap = {};
                const smallZoneVolMap = {};
                let closedZoneCount = 0;
                let hotInStorageCount = 0;
                let mislocatedCfTotal = 0;

                // 預先建立類別定義中的所有 (大區×材積) 與 (小區×材積) 骨架，確保 0 庫存定義組合也能呈現
                (catDefs || []).forEach(d => {
                  const zId = String(d.zone_id || '').trim();
                  const zName = String(d.zone_name || '').trim();
                  const vol = normalizeVol(d.vol);
                  const fl = String(d.floor || '').trim();
                  const cCode = String(d.cat_code || zId.slice(0, 2)).trim();
                  const cName = String(d.cat_name || catNameByCode.get(cCode) || '').trim();

                  if (cCode) {
                    const bKey = `${cCode}|${vol}`;
                    if (!bigZoneVolMap[bKey]) {
                      bigZoneVolMap[bKey] = {
                        key: bKey,
                        catCode: cCode,
                        catName: cName || cCode,
                        volType: vol,
                        definedFloorsSet: new Set(),
                        skuSet: new Set(),
                        pcs: 0,
                        totalCf: 0,
                        mismatchedCf: 0,
                        actualFloors: {}
                      };
                    }
                    if (fl) bigZoneVolMap[bKey].definedFloorsSet.add(fl);
                  }

                  if (zId) {
                    const sKey = `${zId}|${vol}`;
                    if (!smallZoneVolMap[sKey]) {
                      smallZoneVolMap[sKey] = {
                        key: sKey,
                        zoneId: zId,
                        zoneName: zName || zId,
                        catCode: cCode,
                        catName: cName || cCode,
                        volType: vol,
                        definedFloor: fl || '-',
                        skuSet: new Set(),
                        pcs: 0,
                        totalCf: 0,
                        mismatchedCf: 0,
                        actualFloors: {}
                      };
                    }
                  }
                });

                records.forEach(rec => {
                  const fl = String(rec.floor || '未知').trim();
                  const bin = String(rec.bin_code || '').trim();
                  const sku = String(rec.sku_id || '').trim();
                  const qty = Number(rec.qty || 0);
                  const cf = Number(rec.total_cubic_feet || 0);
                  const vol = normalizeVol(rec.volume_type || rec.vol_type);
                  const zId = String(rec.zone_id || '').trim() || '未編碼';
                  const zName = String(rec.zone_name || zoneMetaById.get(zId)?.zoneName || '未命名小區').trim();
                  const cCode = String(rec.cat_code || '').trim() || zId.slice(0, 2) || '未分類';
                  const cName = String(rec.cat_name || catNameByCode.get(cCode) || '未分類').trim();
                  const salesTier = classifySalesTier(rec.monthly_sales, settings);
                  const matchedRule = matchRuleForRecord(rec, rules);
                  const role = matchedRule ? matchedRule.zone_role : 'PICK';

                  if (role === 'CLOSED') closedZoneCount++;
                  if (role === 'STORAGE' && (salesTier === 'A' || salesTier === 'B')) hotInStorageCount++;

                  // 樓層統計
                  if (!floorCapMap[fl]) floorCapMap[fl] = { floor: fl, planGrids: 0, planCf: 0, usedBins: new Set(), skuSet: new Set(), pcs: 0, usedCf: 0 };
                  if (bin) floorCapMap[fl].usedBins.add(bin);
                  if (sku) floorCapMap[fl].skuSet.add(sku);
                  floorCapMap[fl].pcs += qty;
                  floorCapMap[fl].usedCf += cf;

                  // 判斷 (小區 + 材積) 或 (大區 + 材積) 是否跨樓層錯位
                  const expectedSmallFloor = defFloorByZoneVol.get(`${zId}|${vol}`) || '';
                  const expectedBigSet = defFloorsByCatVol.get(`${cCode}|${vol}`) || null;
                  let isFloorMismatch = false;
                  if (expectedSmallFloor && expectedSmallFloor !== '自動化' && expectedSmallFloor !== '超商') {
                    isFloorMismatch = fl !== expectedSmallFloor;
                  } else if (expectedBigSet && expectedBigSet.size > 0) {
                    const validFloors = Array.from(expectedBigSet).filter(x => x !== '自動化' && x !== '超商');
                    if (validFloors.length > 0 && !validFloors.includes(fl)) {
                      isFloorMismatch = true;
                    }
                  }
                  if (isFloorMismatch) mislocatedCfTotal += cf;

                  // 大區 × 材積 聚合
                  const bKey = `${cCode}|${vol}`;
                  if (!bigZoneVolMap[bKey]) {
                    bigZoneVolMap[bKey] = {
                      key: bKey,
                      catCode: cCode,
                      catName: cName,
                      volType: vol,
                      definedFloorsSet: new Set(),
                      skuSet: new Set(),
                      pcs: 0,
                      totalCf: 0,
                      mismatchedCf: 0,
                      actualFloors: {}
                    };
                  }
                  const bz = bigZoneVolMap[bKey];
                  if (sku) bz.skuSet.add(sku);
                  bz.pcs += qty;
                  bz.totalCf += cf;
                  if (isFloorMismatch) bz.mismatchedCf += cf;
                  bz.actualFloors[fl] = (bz.actualFloors[fl] || 0) + cf;

                  // 小區 × 材積 聚合
                  const sKey = `${zId}|${vol}`;
                  if (!smallZoneVolMap[sKey]) {
                    smallZoneVolMap[sKey] = {
                      key: sKey,
                      zoneId: zId,
                      zoneName: zName,
                      catCode: cCode,
                      catName: cName,
                      volType: vol,
                      definedFloor: expectedSmallFloor || '-',
                      skuSet: new Set(),
                      pcs: 0,
                      totalCf: 0,
                      mismatchedCf: 0,
                      actualFloors: {}
                    };
                  }
                  const sz = smallZoneVolMap[sKey];
                  if (sku) sz.skuSet.add(sku);
                  sz.pcs += qty;
                  sz.totalCf += cf;
                  if (isFloorMismatch) sz.mismatchedCf += cf;
                  sz.actualFloors[fl] = (sz.actualFloors[fl] || 0) + cf;
                });

                const floorOrder = ['1F', '2F東', '2F西', '3F', '4F', '6F', '7F', '8F'];
                const sortFloors = (arr) => arr.sort((a, b) => (floorOrder.indexOf(a) === -1 ? 99 : floorOrder.indexOf(a)) - (floorOrder.indexOf(b) === -1 ? 99 : floorOrder.indexOf(b)));

                const floorSummary = Object.values(floorCapMap)
                  .map(f => ({
                    floor: f.floor,
                    planGrids: f.planGrids,
                    planCf: Number(f.planCf.toFixed(1)),
                    usedBins: f.usedBins.size,
                    skuCount: f.skuSet.size,
                    pcs: Math.round(f.pcs),
                    usedCf: Number(f.usedCf.toFixed(1)),
                    cfUsagePct: f.planCf > 0 ? Number(((f.usedCf / f.planCf) * 100).toFixed(1)) : 0,
                    gridUsagePct: f.planGrids > 0 ? Number(((f.usedBins.size / f.planGrids) * 100).toFixed(1)) : 0
                  }))
                  .sort((a, b) => (floorOrder.indexOf(a.floor) === -1 ? 99 : floorOrder.indexOf(a.floor)) - (floorOrder.indexOf(b.floor) === -1 ? 99 : floorOrder.indexOf(b.floor)));

                // 大區 × 材積 獨立清單（先依大區才數總量排序，同大區內固定依 小材積 -> 大材積 -> 超大材 排序）
                const bigTotalCfByCat = {};
                Object.values(bigZoneVolMap).forEach(b => {
                  bigTotalCfByCat[b.catCode] = (bigTotalCfByCat[b.catCode] || 0) + b.totalCf;
                });

                const bigZoneAnalysis = Object.values(bigZoneVolMap)
                  .map(b => {
                    const defList = sortFloors(Array.from(b.definedFloorsSet));
                    return {
                      key: b.key,
                      catCode: b.catCode,
                      catName: b.catName,
                      volType: b.volType,
                      definedFloors: defList.length > 0 ? defList.join('、') : '-',
                      skuCount: b.skuSet.size,
                      pcs: Math.round(b.pcs),
                      totalCf: Number(b.totalCf.toFixed(1)),
                      mismatchedCf: Number(b.mismatchedCf.toFixed(1)),
                      mainActualFloor: Object.entries(b.actualFloors).sort((a, b) => b[1] - a[1])[0]?.[0] || '-'
                    };
                  })
                  .sort((a, b) =>
                    (bigTotalCfByCat[b.catCode] || 0) - (bigTotalCfByCat[a.catCode] || 0) ||
                    a.catCode.localeCompare(b.catCode) ||
                    VOL_ORDER.indexOf(a.volType) - VOL_ORDER.indexOf(b.volType)
                  );

                // 小區 × 材積 獨立清單（優先顯示錯位才數高者，其次依實際存放才數排序）
                const smallZoneAnalysis = Object.values(smallZoneVolMap)
                  .map(s => ({
                    key: s.key,
                    zoneId: s.zoneId,
                    zoneName: s.zoneName,
                    catCode: s.catCode,
                    catName: s.catName,
                    volType: s.volType,
                    definedFloors: s.definedFloor || '-',
                    skuCount: s.skuSet.size,
                    pcs: Math.round(s.pcs),
                    totalCf: Number(s.totalCf.toFixed(1)),
                    mismatchedCf: Number(s.mismatchedCf.toFixed(1)),
                    mainActualFloor: Object.entries(s.actualFloors).sort((a, b) => b[1] - a[1])[0]?.[0] || '-'
                  }))
                  .sort((a, b) =>
                    b.mismatchedCf - a.mismatchedCf ||
                    b.totalCf - a.totalCf ||
                    a.zoneId.localeCompare(b.zoneId) ||
                    VOL_ORDER.indexOf(a.volType) - VOL_ORDER.indexOf(b.volType)
                  );

                const topMismatchSmall = smallZoneAnalysis.filter(s => s.mismatchedCf > 50).slice(0, 8);
                const crowdedFloors = floorSummary.filter(f => f.gridUsagePct >= 85 || f.cfUsagePct >= 60);

                let aiReportText = '';
                let engineUsed = '地端智慧診斷引擎';
                const apiKey = process.env.GEMINI_API_KEY || '';

                if (apiKey) {
                  try {
                    const prompt = `你是台灣大型電商物流中心（80倉）的資深倉儲動線與儲位規劃顧問。請根據以下「大區×材積」與「小區×材積」複合條件精算數據，用繁體中文給出精準的三段式診斷建議（1.樓層容量瓶頸預警、2.大區×材積與小區×材積跨層錯位改善優先順序、3.預計釋放空間與撿貨動線效益）：
- 各樓層現況：${JSON.stringify(floorSummary)}
- 大區×材積前10大組合：${JSON.stringify(bigZoneAnalysis.filter(x => x.totalCf > 0).slice(0, 10))}
- 小區×材積跨樓層錯位前8大組合：${JSON.stringify(topMismatchSmall)}
- 關閉中區域殘留筆數：${closedZoneCount} 筆；爆品誤放純庫區筆數：${hotInStorageCount} 筆。`;

                    const resp = await fetch(
                      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
                      {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          contents: [{ parts: [{ text: prompt }] }],
                          generationConfig: { temperature: 0.3, maxOutputTokens: 1024 }
                        })
                      }
                    );
                    const data = await resp.json();
                    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (candidateText) {
                      aiReportText = candidateText;
                      engineUsed = 'Gemini 3.5 Flash-Lite 雲端智慧引擎';
                    }
                  } catch (aiErr) {
                    console.warn('Gemini AI 儲位診斷呼叫失敗，改用本地智慧診斷引擎:', aiErr.message);
                  }
                }

                if (!aiReportText) {
                  const lines = [];
                  lines.push(`### 1. 各樓層容量與瓶頸預警`);
                  if (crowdedFloors.length > 0) {
                    crowdedFloors.forEach(cf => {
                      lines.push(`- **${cf.floor} 警戒**：儲格佔用率已達 **${cf.gridUsagePct}%**（${cf.usedBins} / ${cf.planGrids} 格），實際存放 **${cf.usedCf.toLocaleString()} 才**（才數使用率 ${cf.cfUsagePct}%），建議優先將大材積／超大材品項往低樓層疏散。`);
                    });
                  } else {
                    lines.push(`- 目前各樓層儲格佔用率皆在安全水位內，**7F** 承載全庫主力庫存。`);
                  }

                  lines.push(`\n### 2. 「小區 × 材積」複合條件跨層錯位診斷`);
                  if (topMismatchSmall.length > 0) {
                    lines.push(`- 全庫共有 **${Number(mislocatedCfTotal.toFixed(1)).toLocaleString()} 才** 商品未依「類別定義（小區＋材積）」擺放在目標樓層，優先建議調撥前 5 大複合錯位項目：`);
                    topMismatchSmall.slice(0, 5).forEach((sz, i) => {
                      lines.push(`  ${i + 1}. **${sz.zoneId}（${sz.zoneName}）×【${sz.volType}】**：類別定義設定為 **${sz.definedFloors}**，目前有 **${sz.mismatchedCf.toLocaleString()} 才** 停留在 **${sz.mainActualFloor}**。`);
                    });
                  } else {
                    lines.push(`- 各「小區 × 材積」組合擺放樓層與類別定義高度吻合。`);
                  }

                  lines.push(`\n### 3. 立即執行行動建議`);
                  lines.push(`- **關閉區清理**：目前有 **${closedZoneCount} 筆** 庫存位於「關閉中」區段，請優先移出。`);
                  lines.push(`- **爆品前移**：有 **${hotInStorageCount} 筆** A/B 級熱銷品誤放於純「庫區」，移入 7F/6F 撿貨區可顯著減少補貨與跨層步行時間。`);
                  aiReportText = lines.join('\n');
                }

                res.json({
                  success: true,
                  hasData: true,
                  engineUsed,
                  generatedAt: new Date().toLocaleString('zh-TW', { hour12: false }),
                  kpis: {
                    totalUsedCf: Number(floorSummary.reduce((s, f) => s + f.usedCf, 0).toFixed(1)),
                    mislocatedCfTotal: Number(mislocatedCfTotal.toFixed(1)),
                    closedZoneCount,
                    hotInStorageCount
                  },
                  floorSummary,
                  bigZoneAnalysis,
                  smallZoneAnalysis,
                  aiReportText
                });
              });
            });
          });
        });
      });
    });
  });

  return router;
};