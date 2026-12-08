// routes/generalAffairs.js
const express = require('express');
const router = express.Router();
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const seedData = require('./gaSeedData');

const gaDb = new sqlite3.Database(path.join(__dirname, '..', 'general_affairs.sqlite'), (err) => {
  if (err) console.error('❌ [總務文具耗材庫] 連線失敗:', err.message);
  else console.log('✅ [總務文具耗材庫] (general_affairs.sqlite) 已獨立連結！');
});
gaDb.configure('busyTimeout', 15000);

const dbRun = (sql, params = []) =>
  new Promise((resolve, reject) => {
    gaDb.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });

const dbGet = (sql, params = []) =>
  new Promise((resolve, reject) => {
    gaDb.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });

const dbAll = (sql, params = []) =>
  new Promise((resolve, reject) => {
    gaDb.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });

const DEFAULT_DEPT_GROUPS = [
  '進貨組', '上架組', '撿出組', '庫存組', '還貨組', '驗退組',
  '行政組(管理)', '行政-總務', '工務', 'HR_人事', '職安', '職護',
  '物流技術', '現場維運科', '自動化維運處', '網路管理科',
  '3PL服務1組', '3PL服務2組', '駐點單位', '清潔', '警衛'
];

const DEFAULT_SHIFTS = [
  '日班 8:00-17:00',
  '夜班 16:00-01:00',
  '大夜班 00:30-09:00',
  '早班 07:30-16:30',
  '晚班 09:30-18:30'
];

const UNITS = [
  '支', '盒', '打', '個', '罐', '台', '入', '條', '包', '本',
  '捲', '卡', '塊', '瓶', '箱', '桶', '組', '雙', '對', '袋'
];

async function ensureTablesAndSeed() {
  await dbRun('PRAGMA journal_mode = WAL');
  await dbRun('PRAGMA synchronous = NORMAL');

  await dbRun(`
    CREATE TABLE IF NOT EXISTS ga_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_code TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      item_name TEXT NOT NULL,
      unit TEXT DEFAULT '個',
      current_stock INTEGER DEFAULT 0,
      safety_stock INTEGER DEFAULT 5,
      max_limit INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      updated_at TEXT DEFAULT (datetime('now', 'localtime'))
    )
  `);

  // 兼容舊資料庫，若無 max_limit 欄位則自動補上
  const cols = await dbAll(`PRAGMA table_info(ga_items)`);
  if (!cols.some(c => c.name === 'max_limit')) {
    await dbRun(`ALTER TABLE ga_items ADD COLUMN max_limit INTEGER DEFAULT 0`).catch(() => {});
  }

  await dbRun(`
    CREATE TABLE IF NOT EXISTS ga_employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      emp_id TEXT UNIQUE NOT NULL,
      emp_name TEXT NOT NULL,
      full_label TEXT NOT NULL,
      dept_group TEXT DEFAULT '',
      shift TEXT DEFAULT ''
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS ga_org_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opt_type TEXT NOT NULL,
      opt_value TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      UNIQUE(opt_type, opt_value)
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS ga_meta_flags (
      flag_key TEXT PRIMARY KEY,
      flag_val TEXT DEFAULT ''
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS ga_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_no TEXT NOT NULL,
      apply_date TEXT NOT NULL,
      dept_group TEXT NOT NULL,
      shift TEXT DEFAULT '',
      category TEXT NOT NULL,
      tx_type TEXT NOT NULL,
      item_code TEXT NOT NULL,
      item_name TEXT NOT NULL,
      qty INTEGER NOT NULL,
      unit TEXT NOT NULL,
      applicant TEXT NOT NULL,
      remark TEXT DEFAULT '',
      status TEXT DEFAULT 'PENDING',
      issuer TEXT DEFAULT '',
      issued_at TEXT DEFAULT '',
      borrow_status TEXT DEFAULT '',
      returned_at TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    )
  `);

  await dbRun(`DELETE FROM ga_employees WHERE emp_id = 'ADMIN'`);

  const itemRow = await dbGet(`SELECT COUNT(*) AS cnt FROM ga_items`);
  const expectedItems = (seedData && Array.isArray(seedData.ITEMS)) ? seedData.ITEMS : [];
  if ((!itemRow || itemRow.cnt < expectedItems.length) && expectedItems.length > 0) {
    await dbRun('BEGIN TRANSACTION');
    try {
      for (const it of expectedItems) {
        await dbRun(
          `INSERT OR IGNORE INTO ga_items (item_code, category, item_name, unit, current_stock, safety_stock, max_limit)
           VALUES (?, ?, ?, ?, 0, 5, 0)`,
          [it.code, it.cat, it.name, it.unit]
        );
      }
      await dbRun('COMMIT');
    } catch (e) {
      await dbRun('ROLLBACK').catch(() => {});
    }
  }

  const orgFlag = await dbGet(`SELECT flag_val FROM ga_meta_flags WHERE flag_key = 'org_seeded'`);
  const orgRow = await dbGet(`SELECT COUNT(*) AS cnt FROM ga_org_options`);
  if (!orgFlag && (!orgRow || orgRow.cnt === 0)) {
    await dbRun('BEGIN TRANSACTION');
    try {
      for (let i = 0; i < DEFAULT_DEPT_GROUPS.length; i++) {
        await dbRun(`INSERT OR IGNORE INTO ga_org_options (opt_type, opt_value, sort_order) VALUES ('GROUP', ?, ?)`, [DEFAULT_DEPT_GROUPS[i], i + 1]);
      }
      for (let i = 0; i < DEFAULT_SHIFTS.length; i++) {
        await dbRun(`INSERT OR IGNORE INTO ga_org_options (opt_type, opt_value, sort_order) VALUES ('SHIFT', ?, ?)`, [DEFAULT_SHIFTS[i], i + 1]);
      }
      await dbRun(`INSERT OR REPLACE INTO ga_meta_flags (flag_key, flag_val) VALUES ('org_seeded', '1')`);
      await dbRun('COMMIT');
    } catch (e) {
      await dbRun('ROLLBACK').catch(() => {});
    }
  }

  const empFlag = await dbGet(`SELECT flag_val FROM ga_meta_flags WHERE flag_key = 'emp_seeded'`);
  const empRow = await dbGet(`SELECT COUNT(*) AS cnt FROM ga_employees`);
  const expectedEmps = (seedData && Array.isArray(seedData.EMPLOYEES)) ? seedData.EMPLOYEES : [];
  if (!empFlag && (!empRow || empRow.cnt === 0) && expectedEmps.length > 0) {
    await dbRun('BEGIN TRANSACTION');
    try {
      for (const emp of expectedEmps) {
        await dbRun(
          `INSERT OR IGNORE INTO ga_employees (emp_id, emp_name, full_label)
           VALUES (?, ?, ?)`,
          [emp.id, emp.name, `${emp.id}-${emp.name}`]
        );
      }
      await dbRun(`INSERT OR REPLACE INTO ga_meta_flags (flag_key, flag_val) VALUES ('emp_seeded', '1')`);
      await dbRun('COMMIT');
    } catch (e) {
      await dbRun('ROLLBACK').catch(() => {});
    }
  }
}

ensureTablesAndSeed().catch(err => console.error('❌ [總務模組] 啟動初始化錯誤:', err.message));

// 1. 取得品項主檔（含待發放預扣量、可用庫存與每品項領用上限）、組別、班別、領用人清單
router.get('/meta', async (req, res) => {
  try {
    await ensureTablesAndSeed();

    const items = await dbAll(`
      SELECT i.*,
        COALESCE((
          SELECT SUM(t.qty) FROM ga_transactions t
          WHERE t.item_code = i.item_code AND t.status = 'PENDING' AND t.tx_type IN ('2-領用', '3-借用')
        ), 0) AS pending_qty
      FROM ga_items i
      WHERE i.is_active = 1
      ORDER BY i.category ASC, i.item_code ASC
    `);

    const formattedItems = items.map(it => ({
      ...it,
      max_limit: Number(it.max_limit || 0),
      available_stock: Math.max(0, Number(it.current_stock || 0) - Number(it.pending_qty || 0))
    }));

    const employees = await dbAll(`SELECT * FROM ga_employees ORDER BY emp_id ASC`);
    const groupRows = await dbAll(`SELECT opt_value FROM ga_org_options WHERE opt_type = 'GROUP' ORDER BY sort_order ASC, id ASC`);
    const shiftRows = await dbAll(`SELECT opt_value FROM ga_org_options WHERE opt_type = 'SHIFT' ORDER BY sort_order ASC, id ASC`);
    const pendingRow = await dbGet(`SELECT COUNT(*) AS cnt FROM ga_transactions WHERE status = 'PENDING'`);

    res.json({
      success: true,
      items: formattedItems,
      employees,
      pendingCount: pendingRow ? pendingRow.cnt : 0,
      deptGroups: groupRows.map(r => r.opt_value),
      shifts: shiftRows.map(r => r.opt_value),
      units: UNITS
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 1.0 免系統帳號快速登入驗證（輸入員編即可）
router.post('/verify-applicant', async (req, res) => {
  const empId = String(req.body.emp_id || '').trim();
  if (!empId) {
    return res.status(400).json({ success: false, message: '請輸入員工編號！' });
  }
  try {
    await ensureTablesAndSeed();
    const emp = await dbGet(`SELECT * FROM ga_employees WHERE emp_id = ?`, [empId]);
    if (!emp) {
      return res.status(404).json({
        success: false,
        message: `查無員編「${empId}」，請確認輸入是否正確，或請總務人員於「領用人管理」新增名單！`
      });
    }
    res.json({
      success: true,
      employee: emp
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 1.1 一鍵清空舊的「領用組別、班別、領用人」並重新匯入新名單
router.post('/org-reset-import', async (req, res) => {
  const { clearGroups, groups, clearShifts, shifts, clearEmployees, employees } = req.body;

  try {
    await dbRun('BEGIN TRANSACTION');

    let gCount = 0;
    if (clearGroups) {
      await dbRun(`DELETE FROM ga_org_options WHERE opt_type = 'GROUP'`);
      await dbRun(`INSERT OR REPLACE INTO ga_meta_flags (flag_key, flag_val) VALUES ('org_seeded', '1')`);
      if (Array.isArray(groups)) {
        for (let i = 0; i < groups.length; i++) {
          const val = String(groups[i] || '').trim();
          if (!val) continue;
          await dbRun(`INSERT OR IGNORE INTO ga_org_options (opt_type, opt_value, sort_order) VALUES ('GROUP', ?, ?)`, [val, i + 1]);
          gCount++;
        }
      }
    }

    let sCount = 0;
    if (clearShifts) {
      await dbRun(`DELETE FROM ga_org_options WHERE opt_type = 'SHIFT'`);
      await dbRun(`INSERT OR REPLACE INTO ga_meta_flags (flag_key, flag_val) VALUES ('org_seeded', '1')`);
      if (Array.isArray(shifts)) {
        for (let i = 0; i < shifts.length; i++) {
          const val = String(shifts[i] || '').trim();
          if (!val) continue;
          await dbRun(`INSERT OR IGNORE INTO ga_org_options (opt_type, opt_value, sort_order) VALUES ('SHIFT', ?, ?)`, [val, i + 1]);
          sCount++;
        }
      }
    }

    let eCount = 0;
    if (clearEmployees) {
      await dbRun(`DELETE FROM ga_employees`);
      await dbRun(`INSERT OR REPLACE INTO ga_meta_flags (flag_key, flag_val) VALUES ('emp_seeded', '1')`);
      if (Array.isArray(employees) && employees.length > 0) {
        for (const emp of employees) {
          const empId = String(emp.emp_id || '').trim();
          const empName = String(emp.emp_name || '').trim();
          const deptGroup = String(emp.dept_group || '').trim();
          const shift = String(emp.shift || '').trim();
          if (!empId && !empName) continue;
          const finalId = empId || empName;
          const finalName = empName || empId;
          const fullLabel = empId && empName && empId !== empName ? `${empId}-${empName}` : finalName;

          await dbRun(
            `INSERT OR REPLACE INTO ga_employees (emp_id, emp_name, full_label, dept_group, shift)
             VALUES (?, ?, ?, ?, ?)`,
            [finalId, finalName, fullLabel, deptGroup, shift]
          );
          eCount++;
        }
      }
    }

    await dbRun('COMMIT');
    res.json({
      success: true,
      message: `已成功清空舊資料並重新匯入（組別 ${gCount} 筆、班別 ${sCount} 筆、領用人 ${eCount} 筆）！`
    });
  } catch (err) {
    await dbRun('ROLLBACK').catch(() => {});
    res.status(500).json({ success: false, message: err.message });
  }
});

// 1.2 領用人管理：單筆新增或修改
router.post('/employees/upsert', async (req, res) => {
  const empId = String(req.body.emp_id || '').trim();
  const empName = String(req.body.emp_name || '').trim();
  const deptGroup = String(req.body.dept_group || '').trim();
  const shift = String(req.body.shift || '').trim();

  if (!empId || !empName) {
    return res.status(400).json({ success: false, message: '員編與姓名為必填欄位！' });
  }

  const fullLabel = empId !== empName ? `${empId}-${empName}` : empName;

  try {
    await dbRun(`INSERT OR REPLACE INTO ga_meta_flags (flag_key, flag_val) VALUES ('emp_seeded', '1')`);
    await dbRun(
      `INSERT INTO ga_employees (emp_id, emp_name, full_label, dept_group, shift)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(emp_id) DO UPDATE SET
         emp_name = excluded.emp_name,
         full_label = excluded.full_label,
         dept_group = excluded.dept_group,
         shift = excluded.shift`,
      [empId, empName, fullLabel, deptGroup, shift]
    );
    res.json({ success: true, message: `領用人【${fullLabel}】已儲存！` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 1.3 領用人管理：刪除單筆人員
router.delete('/employees/:empId', async (req, res) => {
  const empId = String(req.params.empId || '').trim();
  try {
    await dbRun(`DELETE FROM ga_employees WHERE emp_id = ?`, [empId]);
    res.json({ success: true, message: `已刪除員編 ${empId}` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. 現場幹部填單申請（驗證可用庫存、每品項領用上限、最多 10 項）
router.post('/apply', async (req, res) => {
  const { apply_date, dept_group, shift, applicant, remark, items } = req.body;
  if (!dept_group || !shift || !applicant || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: '請完整選擇領用組別、班別、領用人與至少一項申請物品' });
  }
  if (items.length > 10) {
    return res.status(400).json({ success: false, message: '單張申請單最多可申請 10 個品項！' });
  }

  try {
    const validEmp = await dbGet(`SELECT * FROM ga_employees WHERE full_label = ?`, [applicant]);
    if (!validEmp) {
      return res.status(400).json({ success: false, message: `領用人「${applicant}」不在有效人員清單中，請從清單內選取！` });
    }

    const reqQtyByCode = new Map();
    for (const row of items) {
      const q = Number(row.qty || 0);
      if (!row.item_code || q <= 0) {
        return res.status(400).json({ success: false, message: '申請品項與數量必須大於 0' });
      }
      reqQtyByCode.set(row.item_code, (reqQtyByCode.get(row.item_code) || 0) + q);
    }

    for (const [code, totalReq] of reqQtyByCode.entries()) {
      const itemRow = await dbGet(`SELECT * FROM ga_items WHERE item_code = ?`, [code]);
      if (!itemRow) {
        return res.status(400).json({ success: false, message: `找不到品項：${code}` });
      }
      const pendRow = await dbGet(
        `SELECT COALESCE(SUM(qty), 0) AS p_qty FROM ga_transactions
         WHERE item_code = ? AND status = 'PENDING' AND tx_type IN ('2-領用', '3-借用')`,
        [code]
      );
      const pendingQty = pendRow ? Number(pendRow.p_qty || 0) : 0;
      const available = Math.max(0, Number(itemRow.current_stock || 0) - pendingQty);
      const maxLimit = Number(itemRow.max_limit || 0);

      if (available <= 0) {
        return res.status(400).json({
          success: false,
          message: `【${itemRow.item_name}】目前無可用庫存（現有 ${itemRow.current_stock}、已預扣 ${pendingQty}），無法申請！`
        });
      }
      if (maxLimit > 0 && totalReq > maxLimit) {
        return res.status(400).json({
          success: false,
          message: `【${itemRow.item_name}】每品項領用上限為 ${maxLimit} ${itemRow.unit}，無法申請 ${totalReq} ${itemRow.unit}！`
        });
      }
      if (totalReq > available) {
        return res.status(400).json({
          success: false,
          message: `【${itemRow.item_name}】可用庫存僅剩 ${available} ${itemRow.unit}（現有 ${itemRow.current_stock}、待發放預扣 ${pendingQty}），無法申請 ${totalReq} ${itemRow.unit}！`
        });
      }
    }

    const batchNo = 'GA-' + Date.now();
    const dateStr = apply_date || new Date().toISOString().slice(0, 10);

    await dbRun('BEGIN TRANSACTION');
    for (const row of items) {
      const txType = row.tx_type || '2-領用';
      await dbRun(
        `INSERT INTO ga_transactions (
          batch_no, apply_date, dept_group, shift, category, tx_type,
          item_code, item_name, qty, unit, applicant, remark, status, borrow_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
        [
          batchNo,
          dateStr,
          dept_group,
          shift,
          row.category,
          txType,
          row.item_code,
          row.item_name,
          Number(row.qty),
          row.unit || '個',
          applicant,
          row.remark || remark || '',
          txType === '3-借用' ? 'PENDING_BORROW' : ''
        ]
      );
    }
    await dbRun('COMMIT');
    res.json({ success: true, batch_no: batchNo, message: '申請單已送出並預扣庫存，待總務發放！' });
  } catch (err) {
    await dbRun('ROLLBACK').catch(() => {});
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. 總務按「確認已發放」（單筆或批次，正式扣除庫存）
router.post('/issue', async (req, res) => {
  const { ids, issuer } = req.body;
  if (!Array.isArray(ids) || ids.length === 0 || !issuer) {
    return res.status(400).json({ success: false, message: '請勾選要發放的申請單並填寫發放人' });
  }

  try {
    await dbRun('BEGIN TRANSACTION');
    for (const id of ids) {
      const record = await dbGet(`SELECT * FROM ga_transactions WHERE id = ?`, [id]);
      if (!record) throw new Error(`找不到單據 ID: ${id}`);
      if (record.status !== 'PENDING') throw new Error(`單據 ${record.item_name} 已處理過`);

      const item = await dbGet(`SELECT * FROM ga_items WHERE item_code = ?`, [record.item_code]);
      if (!item) throw new Error(`找不到品項主檔: ${record.item_code}`);
      if (item.current_stock < record.qty) {
        throw new Error(`【${record.item_name}】現有庫存僅 ${item.current_stock} ${record.unit}，不足發放數量 ${record.qty}！`);
      }

      await dbRun(
        `UPDATE ga_items SET current_stock = current_stock - ?, updated_at = datetime('now', 'localtime') WHERE item_code = ?`,
        [record.qty, record.item_code]
      );

      await dbRun(
        `UPDATE ga_transactions
         SET status = 'COMPLETED',
             issuer = ?,
             issued_at = datetime('now', 'localtime'),
             borrow_status = CASE WHEN tx_type = '3-借用' THEN 'BORROWED' ELSE borrow_status END
         WHERE id = ?`,
        [issuer, id]
      );
    }
    await dbRun('COMMIT');
    res.json({ success: true, message: `已完成 ${ids.length} 筆發放並正式扣除庫存！` });
  } catch (err) {
    await dbRun('ROLLBACK').catch(() => {});
    res.status(400).json({ success: false, message: err.message });
  }
});

// 4. 總務駁回申請單
router.post('/reject/:id', async (req, res) => {
  const { id } = req.params;
  const { issuer, reason } = req.body;
  try {
    const info = await dbRun(
      `UPDATE ga_transactions
       SET status = 'REJECTED',
           issuer = ?,
           remark = CASE WHEN ? != '' THEN remark || ' [駁回: ' || ? || ']' ELSE remark END,
           issued_at = datetime('now', 'localtime')
       WHERE id = ? AND status = 'PENDING'`,
      [issuer || '總務', reason || '', reason || '', id]
    );

    if (info.changes === 0) return res.status(400).json({ success: false, message: '單據不存在或已處理' });
    res.json({ success: true, message: '已駁回該筆申請單（預扣庫存已自動釋放）' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5. 總務登記「1-進貨」或「4-報廢」
router.post('/stock-move', async (req, res) => {
  const { apply_date, tx_type, item_code, qty, unit, operator, remark } = req.body;
  const numQty = Number(qty);
  if (!item_code || !numQty || numQty <= 0 || !['1-進貨', '4-報廢'].includes(tx_type)) {
    return res.status(400).json({ success: false, message: '請選擇正確的異動類型與大於 0 的數量' });
  }

  try {
    const item = await dbGet(`SELECT * FROM ga_items WHERE item_code = ?`, [item_code]);
    if (!item) return res.status(404).json({ success: false, message: '找不到品項主檔' });
    if (tx_type === '4-報廢' && item.current_stock < numQty) {
      return res.status(400).json({ success: false, message: `目前庫存僅 ${item.current_stock}，無法報廢 ${numQty}` });
    }

    const delta = tx_type === '1-進貨' ? numQty : -numQty;
    const batchNo = 'GA-MV-' + Date.now();
    const dateStr = apply_date || new Date().toISOString().slice(0, 10);

    await dbRun('BEGIN TRANSACTION');
    await dbRun(
      `UPDATE ga_items
       SET current_stock = current_stock + ?,
           unit = COALESCE(NULLIF(?, ''), unit),
           updated_at = datetime('now', 'localtime')
       WHERE item_code = ?`,
      [delta, unit || '', item_code]
    );

    await dbRun(
      `INSERT INTO ga_transactions (
        batch_no, apply_date, dept_group, shift, category, tx_type,
        item_code, item_name, qty, unit, applicant, remark, status, issuer, issued_at
      ) VALUES (
        ?, ?, '行政-總務', '日班 8:00-17:00', ?, ?,
        ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, datetime('now', 'localtime')
      )`,
      [
        batchNo, dateStr, item.category, tx_type,
        item.item_code, item.item_name, numQty, unit || item.unit,
        operator || '行政-總務', remark || '', operator || '行政-總務'
      ]
    );
    await dbRun('COMMIT');
    res.json({ success: true, message: `${tx_type} 登記成功，庫存已即時更新！` });
  } catch (err) {
    await dbRun('ROLLBACK').catch(() => {});
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5.1 庫存盤點過帳調整（5-盤點調整）
router.post('/stocktake', async (req, res) => {
  const { apply_date, operator, entries } = req.body;
  if (!Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ success: false, message: '沒有需要盤點更新的品項' });
  }

  const batchNo = 'GA-ST-' + Date.now();
  const dateStr = apply_date || new Date().toISOString().slice(0, 10);
  let adjustedCount = 0;

  try {
    await dbRun('BEGIN TRANSACTION');
    for (const row of entries) {
      const code = String(row.item_code || '').trim();
      const actualQty = Number(row.actual_stock);
      if (!code || isNaN(actualQty) || actualQty < 0) continue;

      const item = await dbGet(`SELECT * FROM ga_items WHERE item_code = ?`, [code]);
      if (!item) continue;

      const systemQty = Number(item.current_stock || 0);
      const diff = actualQty - systemQty;
      if (diff === 0) continue;

      await dbRun(
        `UPDATE ga_items SET current_stock = ?, updated_at = datetime('now', 'localtime') WHERE item_code = ?`,
        [actualQty, code]
      );

      const diffLabel = diff > 0 ? `盤盈 +${diff}` : `盤虧 ${diff}`;
      const note = row.remark ? `${diffLabel} (${row.remark})` : `${diffLabel}（帳面 ${systemQty} ➔ 實盤 ${actualQty}）`;

      await dbRun(
        `INSERT INTO ga_transactions (
          batch_no, apply_date, dept_group, shift, category, tx_type,
          item_code, item_name, qty, unit, applicant, remark, status, issuer, issued_at
        ) VALUES (
          ?, ?, '行政-總務', '日班 8:00-17:00', ?, '5-盤點調整',
          ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, datetime('now', 'localtime')
        )`,
        [
          batchNo, dateStr, item.category,
          item.item_code, item.item_name, Math.abs(diff), item.unit,
          operator || '行政-總務', note, operator || '行政-總務'
        ]
      );
      adjustedCount++;
    }
    await dbRun('COMMIT');
    res.json({
      success: true,
      message: adjustedCount > 0
        ? `盤點過帳完成！共調整 ${adjustedCount} 項有差異品項並寫入盤點流水。`
        : '所有盤點品項帳實相符，無需調整庫存！'
    });
  } catch (err) {
    await dbRun('ROLLBACK').catch(() => {});
    res.status(500).json({ success: false, message: err.message });
  }
});

// 6. 設備借用歸還
router.post('/return/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const record = await dbGet(`SELECT * FROM ga_transactions WHERE id = ?`, [id]);
    if (!record || record.borrow_status !== 'BORROWED') {
      return res.status(400).json({ success: false, message: '該筆紀錄非外借中狀態' });
    }

    await dbRun('BEGIN TRANSACTION');
    await dbRun(
      `UPDATE ga_items SET current_stock = current_stock + ?, updated_at = datetime('now', 'localtime') WHERE item_code = ?`,
      [record.qty, record.item_code]
    );
    await dbRun(
      `UPDATE ga_transactions SET borrow_status = 'RETURNED', returned_at = datetime('now', 'localtime') WHERE id = ?`,
      [id]
    );
    await dbRun('COMMIT');
    res.json({ success: true, message: '設備已歸還並加回庫存！' });
  } catch (err) {
    await dbRun('ROLLBACK').catch(() => {});
    res.status(500).json({ success: false, message: err.message });
  }
});

// 7. 查詢申請單與進銷存流水明細
router.get('/transactions', async (req, res) => {
  const { status, dept_group, category, tx_type, borrow_status, keyword, start_date, end_date } = req.query;
  let sql = `SELECT * FROM ga_transactions WHERE 1=1`;
  const params = [];

  if (status) { sql += ` AND status = ?`; params.push(status); }
  if (dept_group) { sql += ` AND dept_group = ?`; params.push(dept_group); }
  if (category) { sql += ` AND category = ?`; params.push(category); }
  if (tx_type) { sql += ` AND tx_type = ?`; params.push(tx_type); }
  if (borrow_status) { sql += ` AND borrow_status = ?`; params.push(borrow_status); }
  if (start_date) { sql += ` AND apply_date >= ?`; params.push(start_date); }
  if (end_date) { sql += ` AND apply_date <= ?`; params.push(end_date); }
  if (keyword) {
    sql += ` AND (item_name LIKE ? OR applicant LIKE ? OR batch_no LIKE ?)`;
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }

  sql += ` ORDER BY id DESC LIMIT 500`;
  try {
    const rows = await dbAll(sql, params);
    res.json({ success: true, rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 8. 月度組別領用總明細
router.get('/monthly-summary', async (req, res) => {
  const year = req.query.year || String(new Date().getFullYear());
  try {
    const rows = await dbAll(
      `SELECT
        substr(apply_date, 1, 4) AS year,
        dept_group,
        category,
        item_code,
        item_name,
        unit,
        CAST(substr(apply_date, 6, 2) AS INTEGER) AS month,
        tx_type,
        SUM(qty) AS total_qty
      FROM ga_transactions
      WHERE status = 'COMPLETED'
        AND substr(apply_date, 1, 4) = ?
        AND tx_type IN ('1-進貨', '2-領用')
      GROUP BY dept_group, item_code, month, tx_type
      ORDER BY dept_group ASC, item_code ASC`,
      [year]
    );

    res.json({ success: true, year, rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 9. 單筆新增/編輯品項、安全存量與每品項領用上限
router.post('/items/upsert', async (req, res) => {
  const { item_code, category, item_name, unit, current_stock, safety_stock, max_limit } = req.body;
  if (!item_code || !category || !item_name) {
    return res.status(400).json({ success: false, message: '編號、類別與品名為必填' });
  }
  try {
    await dbRun(
      `INSERT INTO ga_items (item_code, category, item_name, unit, current_stock, safety_stock, max_limit, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
       ON CONFLICT(item_code) DO UPDATE SET
         category = excluded.category,
         item_name = excluded.item_name,
         unit = excluded.unit,
         current_stock = excluded.current_stock,
         safety_stock = excluded.safety_stock,
         max_limit = excluded.max_limit,
         updated_at = datetime('now', 'localtime')`,
      [
        item_code.trim(),
        category,
        item_name.trim(),
        unit || '個',
        Number(current_stock || 0),
        Number(safety_stock || 5),
        Number(max_limit || 0)
      ]
    );

    res.json({ success: true, message: '品項主檔、庫存與領用上限已儲存！' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 10. 批次匯入期初庫存（支援可選第3欄：每品項領用上限）
router.post('/items/batch-import', async (req, res) => {
  const { rows } = req.body;
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ success: false, message: '沒有可匯入的資料' });
  }

  let updated = 0;
  try {
    await dbRun('BEGIN TRANSACTION');
    for (const r of rows) {
      if (!r.item_code) continue;
      const info = await dbRun(
        `UPDATE ga_items
         SET current_stock = ?,
             safety_stock = COALESCE(?, safety_stock),
             max_limit = COALESCE(?, max_limit),
             unit = COALESCE(NULLIF(?, ''), unit),
             updated_at = datetime('now', 'localtime')
         WHERE item_code = ?`,
        [
          Number(r.current_stock || 0),
          r.safety_stock != null ? Number(r.safety_stock) : null,
          r.max_limit != null ? Number(r.max_limit) : null,
          r.unit || '',
          String(r.item_code).trim()
        ]
      );
      updated += info.changes;
    }
    await dbRun('COMMIT');
    res.json({ success: true, message: `已成功更新 ${updated} 項品項的庫存與上限設定！` });
  } catch (err) {
    await dbRun('ROLLBACK').catch(() => {});
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;