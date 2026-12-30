// routes/storage/storageHelpers.js
module.exports = function createStorageHelpers(db) {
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

  // ==================== 記憶體快取層 ====================
  const cacheStore = {
    records: null,
    recordsTs: 0,
    reportsByMode: new Map(),
    lookup: null,
    unitCfCatalog: null
  };
  const RECORDS_TTL_MS = 5 * 60 * 1000;

  function invalidateCache(scope = 'ALL') {
    cacheStore.reportsByMode.clear();
    if (scope === 'ALL' || scope === 'RECORDS') {
      cacheStore.records = null;
      cacheStore.recordsTs = 0;
      cacheStore.lookup = null;
      cacheStore.unitCfCatalog = null;
    }
  }

  function getCachedReport(mode) {
    return cacheStore.reportsByMode.get(mode) || null;
  }

  function setCachedReport(mode, payload) {
    cacheStore.reportsByMode.set(mode, payload);
  }

  function getCachedLookup() {
    return cacheStore.lookup;
  }

  function setCachedLookup(payload) {
    cacheStore.lookup = payload;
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

  const DEFAULT_CATEGORIES_CATALOG = [
    { cat_code: 'DA', cat_name: '日用品' },
    { cat_code: 'DB', cat_name: '食品飲料' },
    { cat_code: 'DC', cat_name: '周邊耗材' },
    { cat_code: 'DD', cat_name: '保養' },
    { cat_code: 'DE', cat_name: '生活育樂' },
    { cat_code: 'DF', cat_name: '保健' },
    { cat_code: 'DG', cat_name: '數位' },
    { cat_code: 'DH', cat_name: '筆記電腦' },
    { cat_code: 'DI', cat_name: '流行' },
    { cat_code: 'DJ', cat_name: '書店24H' },
    { cat_code: 'DM', cat_name: '家電' },
    { cat_code: 'DN', cat_name: '書店DVD' },
    { cat_code: 'DP', cat_name: '大家電3' },
    { cat_code: 'DQ', cat_name: '居家' },
    { cat_code: 'DR', cat_name: '零組件' },
    { cat_code: 'DS', cat_name: '新3C' },
    { cat_code: 'DW', cat_name: '母嬰' },
    { cat_code: 'DX', cat_name: '休閒' },
    { cat_code: 'DY', cat_name: '通訊' },
    { cat_code: 'KA', cat_name: '超商' }
  ];

  const DEFAULT_SKU_GROUPS = [
    { name: '商品ID溫度區', skus: [] },
    { name: '商品ID貴重區', skus: [] },
    { name: '商品ID票卷區', skus: [] },
    { name: '商品ID清倉區', skus: [] }
  ];

  const DEFAULT_WAYPOINT_NODES = [
    { id: 'wp_start_7fb', type: 'START', name: '7F-B 撿貨出發地', floor: '7F', zoneId: '7F-B', x: 52.0, y: 30.0, dwellSec: 0 },
    { id: 'wp_small_7fa', type: 'PACK_SMALL', name: '7F-A 小線出貨區', floor: '7F', zoneId: '7F-A', x: 24.0, y: 12.0, dwellSec: 10 },
    { id: 'wp_large_7fb', type: 'PACK_LARGE', name: '7F-B 大線出貨區', floor: '7F', zoneId: '7F-B', x: 41.0, y: 30.0, dwellSec: 10 }
  ];

  const DEFAULT_MODE_SETTINGS = {
    mode: 'CAT_TRADE',
    tierA_min: 50,
    tierB_min: 10,
    tierC_min: 1,
    health_low_max: 40,
    health_tight_min: 85,
    health_overload_min: 100,
    // 黃金區分級 T1~T4 往返總秒數門檻
    tier_t1_max: 60,
    tier_t2_max: 120,
    tier_t3_max: 180,
    // 動線與電梯時間自由參數（50%等待機率期望值）
    walk_speed_mps: 1.1,
    pick_sec_per_item: 12,
    elev_sec_7F: 0,
    elev_sec_6F: 135,
    elev_sec_8F: 135,
    elev_sec_4F: 225,
    elev_sec_3F: 270,
    elev_sec_2F: 315,
    elev_sec_1F: 360,
    // 動線計算口徑：'TRIP' = 出發地 ➔ 儲位 ➔ 出貨地；'LOOP' = 含返回出發地完整一圈
    route_calc_mode: 'TRIP',
    // 📍 動線節點（出發地 / 小線出貨區 / 大線出貨區 / 集貨場地 / 電梯接駁點）
    waypoint_nodes: DEFAULT_WAYPOINT_NODES,
    // ✏️ 平面圖手繪撿貨路線折線清單
    picking_routes: [],
    // 儲位格數換算參數：僅純 AGV層架 禁前後並放（1格1品），紙抽/中型層架(格)/小藍格/重型架除外
    agv_single_sku_per_slot: true,
    agv_slot_cf: 7.1,
    drawer_slot_cf: 1.8,
    heavy_slot_cf: 39.8,
    slot_fill_rate_pct: 80,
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
    const map = { STORAGE: '庫區', PICK: '撿貨區', BOTH: '庫區+撿貨區', CLOSED: '關閉中' };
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
      if (r.sub_storage_type) addType(r.floor, r.sub_storage_type);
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

  function getUnitCfCatalog(cb) {
    if (cacheStore.unitCfCatalog) {
      return cb(cacheStore.unitCfCatalog);
    }
    db.all(`SELECT floor, zone, loc_type, cubic_feet, grid_count FROM locations_master`, [], (err, rows) => {
      const exactMap = {};
      const floorTypeAcc = {};
      const globalTypeAcc = {};

      (rows || []).forEach(r => {
        const fl = String(r.floor || '').trim();
        const zn = String(r.zone || '').trim().toUpperCase();
        const lt = String(r.loc_type || '').trim();
        const cf = Number(r.cubic_feet || 0);
        const grids = Number(r.grid_count || 0);
        if (!lt || grids <= 0 || cf <= 0) return;

        const unitCf = Number((cf / grids).toFixed(4));
        exactMap[`${fl}|${zn}|${lt}`] = unitCf;

        if (!floorTypeAcc[`${fl}|${lt}`]) floorTypeAcc[`${fl}|${lt}`] = { cf: 0, grids: 0 };
        floorTypeAcc[`${fl}|${lt}`].cf += cf;
        floorTypeAcc[`${fl}|${lt}`].grids += grids;

        if (!globalTypeAcc[lt]) globalTypeAcc[lt] = { cf: 0, grids: 0 };
        globalTypeAcc[lt].cf += cf;
        globalTypeAcc[lt].grids += grids;
      });

      const floorTypeMap = {};
      Object.entries(floorTypeAcc).forEach(([k, v]) => {
        if (v.grids > 0) floorTypeMap[k] = Number((v.cf / v.grids).toFixed(4));
      });

      const globalTypeMap = {};
      Object.entries(globalTypeAcc).forEach(([k, v]) => {
        if (v.grids > 0) globalTypeMap[k] = Number((v.cf / v.grids).toFixed(4));
      });

      const catalog = { exactMap, floorTypeMap, globalTypeMap };
      cacheStore.unitCfCatalog = catalog;
      cb(catalog);
    });
  }

  // 從 location_type_stats_history 撈取最新日期的各儲位類型健康度 (%)
  function getLatestLocTypeHealthMap(cb) {
    db.get(
      `SELECT record_date FROM location_type_stats_history ORDER BY record_date DESC LIMIT 1`,
      [],
      (err, row) => {
        if (err || !row || !row.record_date) return cb({});
        db.all(
          `SELECT loc_type, health_rate FROM location_type_stats_history WHERE record_date = ?`,
          [row.record_date],
          (err2, rows) => {
            if (err2 || !rows) return cb({});
            const map = {};
            rows.forEach(r => {
              const lt = String(r.loc_type || '').trim();
              const rate = Number(r.health_rate || 0);
              if (lt && rate > 0) map[lt] = rate;
            });
            cb(map);
          }
        );
      }
    );
  }

  function lookupSingleUnitCf(catalog, floor, area, storageType) {
    const st = String(storageType || '').trim();
    if (!st || !catalog) return 0;
    const fl = String(floor || '').trim();
    const ar = String(area || '').trim().toUpperCase();
    const baseFl = fl.startsWith('2F') ? '2F' : fl;

    return (
      catalog.exactMap?.[`${fl}|${ar}|${st}`] ||
      catalog.exactMap?.[`${baseFl}|${ar}|${st}`] ||
      catalog.floorTypeMap?.[`${fl}|${st}`] ||
      catalog.floorTypeMap?.[`${baseFl}|${st}`] ||
      catalog.globalTypeMap?.[st] ||
      0
    );
  }

  function computeRuleMaxCubicFeet(rule, catalog) {
    const mainGrids = Math.max(0, Number(rule.rack_grid_count || 0));
    const subGrids = Math.max(0, Number(rule.sub_rack_grid_count || 0));
    if (mainGrids <= 0 && subGrids <= 0) {
      return Math.max(0, Number(rule.max_cubic_feet || 0));
    }
    const mainUnit = lookupSingleUnitCf(catalog, rule.floor, rule.area, rule.storage_type);
    const subUnit = lookupSingleUnitCf(catalog, rule.floor, rule.area, rule.sub_storage_type);
    const calcTotal = Number((mainGrids * mainUnit + subGrids * subUnit).toFixed(1));
    return calcTotal > 0 ? calcTotal : Math.max(0, Number(rule.max_cubic_feet || 0));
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

  let hasMigrated2FEast = false;
  function migrateLegacy2FEastRules(done) {
    if (hasMigrated2FEast) {
      if (typeof done === 'function') done();
      return;
    }
    hasMigrated2FEast = true;
    db.all(
      `SELECT id, zone_name, x_start, x_end, y_start, y_end FROM storage_placement_rules WHERE floor = '2F東'`,
      [],
      (err, rows) => {
        if (err || !rows || rows.length === 0) {
          if (typeof done === 'function') done();
          return;
        }
        const updates = [];
        rows.forEach(r => {
          const xs = String(r.x_start || '').trim().toUpperCase();
          const xe = String(r.x_end || '').trim().toUpperCase();
          const mStart = xs.match(/^(C2[A-C])(\d{2,3})$/);
          const mEnd = xe.match(/^(C2[A-C])(\d{2,3})$/);

          if (mStart) {
            const newXStart = mStart[1];
            const newXEnd = mEnd ? mEnd[1] : newXStart;
            const y1 = mStart[2].padStart(3, '0');
            const y2 = mEnd ? mEnd[2].padStart(3, '0') : y1;
            const oldZone = String(r.zone_name || '').trim();
            const isAutoName = !oldZone || /^C2[A-C]\d{2,3}\s*排?$/.test(oldZone) || /^80C2[A-C]\d{2,3}/.test(oldZone);
            const newZoneName = isAutoName
              ? (y1 === y2 ? `${newXStart}${y1} 排` : `${newXStart}${y1}~${y2} 排`)
              : oldZone;
            updates.push({ id: r.id, zone_name: newZoneName, x_start: newXStart, x_end: newXEnd, y_start: y1, y_end: y2 });
          } else if (/^C2[A-C]$/.test(xs) && xs === xe) {
            const y1 = String(r.y_start || '002').trim().padStart(3, '0');
            const y2 = String(r.y_end || y1).trim().padStart(3, '0');
            const oldZone = String(r.zone_name || '').trim();
            const mOldShort = oldZone.match(/^(C2[A-C])(\d{2})(\s*排)?$/);
            if (mOldShort) {
              updates.push({
                id: r.id,
                zone_name: `${mOldShort[1]}${mOldShort[2].padStart(3, '0')} 排`,
                x_start: xs,
                x_end: xe,
                y_start: y1,
                y_end: y2
              });
            }
          }
        });

        if (updates.length === 0) {
          if (typeof done === 'function') done();
          return;
        }

        const stmt = db.prepare(
          `UPDATE storage_placement_rules SET zone_name = ?, x_start = ?, x_end = ?, y_start = ?, y_end = ? WHERE id = ?`
        );
        updates.forEach(u => {
          stmt.run(u.zone_name, u.x_start, u.x_end, u.y_start, u.y_end, u.id);
        });
        stmt.finalize(() => {
          if (typeof done === 'function') done();
        });
      }
    );
  }

  let tablesEnsured = false;
  function ensureTables(callback) {
    if (tablesEnsured) {
      if (typeof callback === 'function') callback();
      return;
    }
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
          walk_distance_m REAL DEFAULT 0,
          round_trip_sec INTEGER DEFAULT 0,
          max_cubic_feet REAL DEFAULT 0,
          rack_grid_count INTEGER DEFAULT 0,
          sub_storage_type TEXT DEFAULT '',
          sub_rack_grid_count INTEGER DEFAULT 0,
          zone_role TEXT DEFAULT 'PICK',
          enabled INTEGER DEFAULT 1,
          remark TEXT DEFAULT '',
          sort_order INTEGER DEFAULT 0
        )
      `);

      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN allowed_targets TEXT DEFAULT '[]'`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN allowed_sales_tiers TEXT DEFAULT '[]'`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN rack_length_m REAL DEFAULT 20`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN walk_distance_m REAL DEFAULT 0`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN round_trip_sec INTEGER DEFAULT 0`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN max_cubic_feet REAL DEFAULT 0`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN rack_grid_count INTEGER DEFAULT 0`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN sub_storage_type TEXT DEFAULT ''`, () => {});
      db.run(`ALTER TABLE storage_placement_rules ADD COLUMN sub_rack_grid_count INTEGER DEFAULT 0`, () => {});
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
          age INTEGER DEFAULT 0,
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

      db.run(`ALTER TABLE storage_audit_records ADD COLUMN age INTEGER DEFAULT 0`, () => {});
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
            (zone_name, floor, storage_type, area, x_start, x_end, y_start, y_end, layer_start, layer_end, allowed_trade, allowed_categories, allowed_targets, allowed_volumes, allowed_sales_tiers, rack_length_m, walk_distance_m, round_trip_sec, max_cubic_feet, rack_grid_count, sub_storage_type, sub_rack_grid_count, zone_role, enabled, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ALL', '[]', '[]', '[]', '[]', ?, 0, 0, 0, 0, '', 0, ?, 1, ?)
          `);
          DEFAULT_ZONE_ZONES.forEach((z, idx) => {
            stmt.run(z.zone_name, z.floor, z.storage_type, z.area, z.x_start, z.x_end, z.y_start, z.y_end, z.layer_start, z.layer_end, z.rack_length_m || 20, z.zone_role || 'PICK', idx * 100);
          });
          stmt.finalize(() => {
            tablesEnsured = true;
            migrateLegacy2FEastRules(callback);
          });
        } else {
          tablesEnsured = true;
          migrateLegacy2FEastRules(callback);
        }
      });
    });
  }

  function getModeSettings(cb) {
    db.get(`SELECT config_value FROM system_config WHERE config_key = 'storage_accuracy_mode_settings'`, [], (err, row) => {
      if (row && row.config_value) {
        try {
          const parsed = JSON.parse(row.config_value);
          return cb({
            ...DEFAULT_MODE_SETTINGS,
            ...parsed,
            health_low_max: Number(parsed.health_low_max ?? 40),
            health_tight_min: Number(parsed.health_tight_min ?? 85),
            health_overload_min: Number(parsed.health_overload_min ?? 100),
            tier_t1_max: Math.max(10, Number(parsed.tier_t1_max ?? 60)),
            tier_t2_max: Math.max(20, Number(parsed.tier_t2_max ?? 120)),
            tier_t3_max: Math.max(30, Number(parsed.tier_t3_max ?? 180)),
            walk_speed_mps: Math.max(0.2, Number(parsed.walk_speed_mps ?? 1.1)),
            pick_sec_per_item: Math.max(0, Number(parsed.pick_sec_per_item ?? 12)),
            elev_sec_7F: Math.max(0, Number(parsed.elev_sec_7F ?? 0)),
            elev_sec_6F: Math.max(0, Number(parsed.elev_sec_6F ?? 135)),
            elev_sec_8F: Math.max(0, Number(parsed.elev_sec_8F ?? 135)),
            elev_sec_4F: Math.max(0, Number(parsed.elev_sec_4F ?? 225)),
            elev_sec_3F: Math.max(0, Number(parsed.elev_sec_3F ?? 270)),
            elev_sec_2F: Math.max(0, Number(parsed.elev_sec_2F ?? 315)),
            elev_sec_1F: Math.max(0, Number(parsed.elev_sec_1F ?? 360)),
            route_calc_mode: parsed.route_calc_mode === 'LOOP' ? 'LOOP' : 'TRIP',
            waypoint_nodes: Array.isArray(parsed.waypoint_nodes) && parsed.waypoint_nodes.length > 0
              ? parsed.waypoint_nodes
              : DEFAULT_WAYPOINT_NODES,
            picking_routes: Array.isArray(parsed.picking_routes) ? parsed.picking_routes : [],
            agv_single_sku_per_slot: parsed.agv_single_sku_per_slot !== false,
            agv_slot_cf: Math.max(0.5, Number(parsed.agv_slot_cf ?? 7.1)),
            drawer_slot_cf: Math.max(0.2, Number(parsed.drawer_slot_cf ?? 1.8)),
            heavy_slot_cf: Math.max(1, Number(parsed.heavy_slot_cf ?? 39.8)),
            slot_fill_rate_pct: Math.min(100, Math.max(20, Number(parsed.slot_fill_rate_pct ?? 80))),
            sku_groups: Array.isArray(parsed.sku_groups) && parsed.sku_groups.length > 0
              ? parsed.sku_groups
              : DEFAULT_SKU_GROUPS
          });
        } catch (e) {}
      }
      cb({
        ...DEFAULT_MODE_SETTINGS,
        waypoint_nodes: DEFAULT_WAYPOINT_NODES,
        picking_routes: [],
        sku_groups: DEFAULT_SKU_GROUPS
      });
    });
  }

  function getFloorElevatorSec(floor, settings) {
    const f = String(floor || '').toUpperCase().trim();
    if (f.startsWith('7F')) return Number(settings.elev_sec_7F ?? 0);
    if (f.startsWith('6F')) return Number(settings.elev_sec_6F ?? 135);
    if (f.startsWith('8F')) return Number(settings.elev_sec_8F ?? 135);
    if (f.startsWith('4F')) return Number(settings.elev_sec_4F ?? 225);
    if (f.startsWith('3F')) return Number(settings.elev_sec_3F ?? 270);
    if (f.startsWith('2F')) return Number(settings.elev_sec_2F ?? 315);
    if (f.startsWith('1F')) return Number(settings.elev_sec_1F ?? 360);
    return Number(settings.elev_sec_6F ?? 135);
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
    const map = { A: 'A級爆品', B: 'B級常銷', C: 'C級慢銷', D: 'D級滯銷' };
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

  function calcRecordCubicFeet(rec, exactInv) {
    const directTotal = Number(rec.total_cubic_feet || 0);
    if (directTotal > 0) return directTotal;
    if (!exactInv) return 0;

    const invTotal = Number(exactInv.total_cubic_feet || 0);
    if (invTotal > 0) return invTotal;

    const qty = Number(rec.qty || exactInv.qty || 0);
    const unitCf = Number(exactInv.cubic_feet || 0);
    if (unitCf > 0) return Number((unitCf * qty).toFixed(4));

    const l = Number(exactInv.length || 0);
    const w = Number(exactInv.width || 0);
    const h = Number(exactInv.height || 0);
    if (l > 0 && w > 0 && h > 0) {
      return Number((((l * w * h) / 27000) * qty).toFixed(4));
    }
    return 0;
  }

  function loadAuditRecordsWithSales(cb, forceReload = false) {
    const now = Date.now();
    if (!forceReload && cacheStore.records && (now - cacheStore.recordsTs) < RECORDS_TTL_MS) {
      return cb(null, cacheStore.records);
    }

    db.all(`SELECT * FROM storage_audit_records`, [], (dErr, records) => {
      if (dErr) return cb(dErr, []);
      db.get(`SELECT imported_at FROM import_logs WHERE module_type = '80' ORDER BY id DESC LIMIT 1`, [], (lErr, latestLog) => {
        db.all(
          `SELECT item_id, item_name, borrow_proc, location, qty, age, zone_id, zone_name, floor, floor_zone, loc_type, big_zone_id, big_zone, vol_type, vol_check, length, width, height, cubic_feet, total_cubic_feet, monthly_sales, pick_days_m, assigned_floor, remark FROM inventory`,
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
                  const totalCf = calcRecordCubicFeet({ qty: iv.qty }, iv);
                  return {
                    id: idx + 1,
                    batch_id: 'main_inventory',
                    sku_id: iv.item_id || '',
                    sku_name: iv.item_name || '',
                    trade_type: iv.borrow_proc || '',
                    bin_code: iv.location || '',
                    qty: Number(iv.qty || 0),
                    age: Number(iv.age || 0),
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
              cacheStore.records = mapped;
              cacheStore.recordsTs = Date.now();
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
              const totalCf = calcRecordCubicFeet(rec, exact);
              const ageVal = Number(rec.age || (exact ? exact.age || 0 : 0));

              return {
                ...rec,
                age: ageVal,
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

            cacheStore.records = enriched;
            cacheStore.recordsTs = Date.now();
            cb(null, enriched);
          }
        );
      });
    });
  }

  return {
    requireSysAdmin,
    invalidateCache,
    getCachedReport,
    setCachedReport,
    getCachedLookup,
    setCachedLookup,
    DEFAULT_CATEGORIES_CATALOG,
    DEFAULT_SKU_GROUPS,
    DEFAULT_MODE_SETTINGS,
    VALID_ZONE_ROLES,
    formatZoneRoleLabel,
    normalizeBaseRackType,
    classifyRackSpecByCubicFeet,
    buildFloorRackInventory,
    getUnitCfCatalog,
    getLatestLocTypeHealthMap,
    lookupSingleUnitCf,
    computeRuleMaxCubicFeet,
    expandXRange,
    ensureTables,
    getModeSettings,
    getFloorElevatorSec,
    getCategoryDefinitions,
    classifySalesTier,
    formatTierLabel,
    parseBinCode,
    compareX,
    matchRuleForRecord,
    parseRuleAllowedTargets,
    calcRecordCubicFeet,
    loadAuditRecordsWithSales
  };
};