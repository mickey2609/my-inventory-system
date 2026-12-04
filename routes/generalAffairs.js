// C:\Users\mickey2609\my-inventory-system\routes\generalAffairs.js
const express = require('express');
const router = express.Router();
const path = require('path');
const Database = require('better-sqlite3');
const seedData = require('./gaSeedData');

const gaDb = new Database(path.join(__dirname, '..', 'general_affairs.sqlite'));
gaDb.pragma('journal_mode = WAL');

// 自動建表
gaDb.exec(`
  CREATE TABLE IF NOT EXISTS ga_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_code TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL,
    item_name TEXT NOT NULL,
    unit TEXT DEFAULT '個',
    current_stock INTEGER DEFAULT 0,
    safety_stock INTEGER DEFAULT 5,
    is_active INTEGER DEFAULT 1,
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS ga_employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    emp_id TEXT UNIQUE NOT NULL,
    emp_name TEXT NOT NULL,
    full_label TEXT NOT NULL,
    dept_group TEXT DEFAULT '',
    shift TEXT DEFAULT ''
  );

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
  );
`);

// 啟動時自動檢查：若尚無品項主檔，自動匯入 Excel 的 200 項品項（初期庫存 0）與 460 位員工
(function initSeedIfEmpty() {
  try {
    const itemCount = gaDb.prepare(`SELECT COUNT(*) AS cnt FROM ga_items`).get().cnt;
    if (itemCount === 0 && seedData && Array.isArray(seedData.ITEMS)) {
      const insItem = gaDb.prepare(`
        INSERT OR IGNORE INTO ga_items (item_code, category, item_name, unit, current_stock, safety_stock)
        VALUES (@code, @cat, @name, @unit, 0, 5)
      `);
      gaDb.transaction(() => {
        for (const it of seedData.ITEMS) insItem.run(it);
      })();
      console.log(`✅ [總務模組] 自動初始化匯入 ${seedData.ITEMS.length} 項文具耗材主檔（初期庫存 0）`);
    }

    const empCount = gaDb.prepare(`SELECT COUNT(*) AS cnt FROM ga_employees`).get().cnt;
    if (empCount === 0 && seedData && Array.isArray(seedData.EMPLOYEES)) {
      const insEmp = gaDb.prepare(`
        INSERT OR IGNORE INTO ga_employees (emp_id, emp_name, full_label)
        VALUES (@id, @name, @label)
      `);
      gaDb.transaction(() => {
        for (const emp of seedData.EMPLOYEES) {
          insEmp.run({ id: emp.id, name: emp.name, label: `${emp.id}-${emp.name}` });
        }
      })();
      console.log(`✅ [總務模組] 自動初始化匯入 ${seedData.EMPLOYEES.length} 位員工名單`);
    }
  } catch (e) {
    console.error('❌ [總務模組] 自動初始化資料失敗:', e.message);
  }
})();

const DEPT_GROUPS = [
  '進貨組', '上架組', '撿出組', '庫存組', '還貨組', '驗退組',
  '行政組(管理)', '總務', '工務', 'HR_人事', '職安', '職護',
  '物流技術', '現場維運科', '自動化維運處', '網路管理科',
  '3PL服務1組', '3PL服務2組', '駐點單位', '清潔', '警衛'
];

const SHIFTS = [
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

// 1. 取得品項主檔、即時庫存（含待發放預扣量）、員工名單
router.get('/meta', (req, res) => {
  try {
    const items = gaDb.prepare(`
      SELECT i.*,
        COALESCE((
          SELECT SUM(t.qty) FROM ga_transactions t
          WHERE t.item_code = i.item_code AND t.status = 'PENDING' AND t.tx_type IN ('2-領用', '3-借用')
        ), 0) AS pending_qty
      FROM ga_items i
      WHERE i.is_active = 1
      ORDER BY i.category ASC, i.item_code ASC
    `).all();

    const employees = gaDb.prepare(`SELECT * FROM ga_employees ORDER BY emp_id ASC`).all();
    const pendingCount = gaDb.prepare(`SELECT COUNT(*) AS cnt FROM ga_transactions WHERE status = 'PENDING'`).get().cnt;

    res.json({
      success: true,
      items,
      employees,
      pendingCount,
      deptGroups: DEPT_GROUPS,
      shifts: SHIFTS,
      units: UNITS
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. 現場幹部填單申請（PENDING，尚未扣庫存）
router.post('/apply', (req, res) => {
  const { apply_date, dept_group, shift, applicant, remark, items } = req.body;
  if (!dept_group || !applicant || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: '請完整填寫組別、領用人與至少一項申請物品' });
  }

  const batchNo = 'GA-' + Date.now();
  const dateStr = apply_date || new Date().toISOString().slice(0, 10);

  const insertStmt = gaDb.prepare(`
    INSERT INTO ga_transactions (
      batch_no, apply_date, dept_group, shift, category, tx_type,
      item_code, item_name, qty, unit, applicant, remark, status, borrow_status
    ) VALUES (
      @batch_no, @apply_date, @dept_group, @shift, @category, @tx_type,
      @item_code, @item_name, @qty, @unit, @applicant, @remark, 'PENDING', @borrow_status
    )
  `);

  try {
    gaDb.transaction(() => {
      for (const row of items) {
        const txType = row.tx_type || '2-領用';
        insertStmt.run({
          batch_no: batchNo,
          apply_date: dateStr,
          dept_group,
          shift: shift || '',
          category: row.category,
          tx_type: txType,
          item_code: row.item_code,
          item_name: row.item_name,
          qty: Number(row.qty),
          unit: row.unit || '個',
          applicant,
          remark: row.remark || remark || '',
          borrow_status: txType === '3-借用' ? 'PENDING_BORROW' : ''
        });
      }
    })();
    res.json({ success: true, batch_no: batchNo, message: '申請單已送出，待總務發放後扣帳！' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. 總務按「確認已發放」（單筆或批次，正式扣除庫存）
router.post('/issue', (req, res) => {
  const { ids, issuer } = req.body;
  if (!Array.isArray(ids) || ids.length === 0 || !issuer) {
    return res.status(400).json({ success: false, message: '請勾選要發放的申請單並填寫發放人' });
  }

  const getTx = gaDb.prepare(`SELECT * FROM ga_transactions WHERE id = ?`);
  const getItem = gaDb.prepare(`SELECT * FROM ga_items WHERE item_code = ?`);
  const updateStock = gaDb.prepare(`
    UPDATE ga_items SET current_stock = current_stock - ?, updated_at = datetime('now', 'localtime')
    WHERE item_code = ?
  `);
  const completeTx = gaDb.prepare(`
    UPDATE ga_transactions
    SET status = 'COMPLETED',
        issuer = ?,
        issued_at = datetime('now', 'localtime'),
        borrow_status = CASE WHEN tx_type = '3-借用' THEN 'BORROWED' ELSE borrow_status END
    WHERE id = ?
  `);

  try {
    gaDb.transaction(() => {
      for (const id of ids) {
        const record = getTx.get(id);
        if (!record) throw new Error(`找不到單據 ID: ${id}`);
        if (record.status !== 'PENDING') throw new Error(`單據 ${record.item_name} 已處理過`);

        const item = getItem.get(record.item_code);
        if (!item) throw new Error(`找不到品項主檔: ${record.item_code}`);
        if (item.current_stock < record.qty) {
          throw new Error(`【${record.item_name}】現有庫存僅 ${item.current_stock} ${record.unit}，不足發放數量 ${record.qty}！請先登記進貨或調整期初庫存。`);
        }

        updateStock.run(record.qty, record.item_code);
        completeTx.run(issuer, id);
      }
    })();
    res.json({ success: true, message: `已完成 ${ids.length} 筆發放並正式扣除庫存！` });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// 4. 總務駁回申請單
router.post('/reject/:id', (req, res) => {
  const { id } = req.params;
  const { issuer, reason } = req.body;
  try {
    const info = gaDb.prepare(`
      UPDATE ga_transactions
      SET status = 'REJECTED',
          issuer = ?,
          remark = CASE WHEN ? != '' THEN remark || ' [駁回: ' || ? || ']' ELSE remark END,
          issued_at = datetime('now', 'localtime')
      WHERE id = ? AND status = 'PENDING'
    `).run(issuer || '總務', reason || '', reason || '', id);

    if (info.changes === 0) return res.status(400).json({ success: false, message: '單據不存在或已處理' });
    res.json({ success: true, message: '已駁回該筆申請單' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5. 總務登記「1-進貨」或「4-報廢」
router.post('/stock-move', (req, res) => {
  const { apply_date, tx_type, item_code, qty, unit, operator, remark } = req.body;
  const numQty = Number(qty);
  if (!item_code || !numQty || numQty <= 0 || !['1-進貨', '4-報廢'].includes(tx_type)) {
    return res.status(400).json({ success: false, message: '請選擇正確的異動類型與大於 0 的數量' });
  }

  const item = gaDb.prepare(`SELECT * FROM ga_items WHERE item_code = ?`).get(item_code);
  if (!item) return res.status(404).json({ success: false, message: '找不到品項主檔' });
  if (tx_type === '4-報廢' && item.current_stock < numQty) {
    return res.status(400).json({ success: false, message: `目前庫存僅 ${item.current_stock}，無法報廢 ${numQty}` });
  }

  const delta = tx_type === '1-進貨' ? numQty : -numQty;
  const batchNo = 'GA-MV-' + Date.now();
  const dateStr = apply_date || new Date().toISOString().slice(0, 10);

  try {
    gaDb.transaction(() => {
      gaDb.prepare(`
        UPDATE ga_items
        SET current_stock = current_stock + ?,
            unit = COALESCE(NULLIF(?, ''), unit),
            updated_at = datetime('now', 'localtime')
        WHERE item_code = ?
      `).run(delta, unit || '', item_code);

      gaDb.prepare(`
        INSERT INTO ga_transactions (
          batch_no, apply_date, dept_group, shift, category, tx_type,
          item_code, item_name, qty, unit, applicant, remark, status, issuer, issued_at
        ) VALUES (
          ?, ?, '總務', '日班 8:00-17:00', ?, ?,
          ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, datetime('now', 'localtime')
        )
      `).run(
        batchNo, dateStr, item.category, tx_type,
        item.item_code, item.item_name, numQty, unit || item.unit,
        operator || '總務', remark || '', operator || '總務'
      );
    })();
    res.json({ success: true, message: `${tx_type} 登記成功，庫存已即時更新！` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 6. 設備借用歸還（3-借用 -> RETURNED，庫存加回）
router.post('/return/:id', (req, res) => {
  const { id } = req.params;
  const record = gaDb.prepare(`SELECT * FROM ga_transactions WHERE id = ?`).get(id);
  if (!record || record.borrow_status !== 'BORROWED') {
    return res.status(400).json({ success: false, message: '該筆紀錄非外借中狀態' });
  }

  try {
    gaDb.transaction(() => {
      gaDb.prepare(`
        UPDATE ga_items SET current_stock = current_stock + ?, updated_at = datetime('now', 'localtime')
        WHERE item_code = ?
      `).run(record.qty, record.item_code);

      gaDb.prepare(`
        UPDATE ga_transactions SET borrow_status = 'RETURNED', returned_at = datetime('now', 'localtime')
        WHERE id = ?
      `).run(id);
    })();
    res.json({ success: true, message: '設備已歸還並加回庫存！' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 7. 查詢申請單與進銷存流水明細
router.get('/transactions', (req, res) => {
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
    const rows = gaDb.prepare(sql).all(...params);
    res.json({ success: true, rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 8. 月度組別領用總明細（對應 Excel【領用總明細】）
router.get('/monthly-summary', (req, res) => {
  const year = req.query.year || String(new Date().getFullYear());
  try {
    const rows = gaDb.prepare(`
      SELECT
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
      ORDER BY dept_group ASC, item_code ASC
    `).all(year);

    res.json({ success: true, year, rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 9. 單筆新增/編輯品項與安全存量，或批次匯入期初庫存
router.post('/items/upsert', (req, res) => {
  const { item_code, category, item_name, unit, current_stock, safety_stock } = req.body;
  if (!item_code || !category || !item_name) {
    return res.status(400).json({ success: false, message: '編號、類別與品名為必填' });
  }
  try {
    gaDb.prepare(`
      INSERT INTO ga_items (item_code, category, item_name, unit, current_stock, safety_stock, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
      ON CONFLICT(item_code) DO UPDATE SET
        category = excluded.category,
        item_name = excluded.item_name,
        unit = excluded.unit,
        current_stock = excluded.current_stock,
        safety_stock = excluded.safety_stock,
        updated_at = datetime('now', 'localtime')
    `).run(item_code.trim(), category, item_name.trim(), unit || '個', Number(current_stock || 0), Number(safety_stock || 5));

    res.json({ success: true, message: '品項主檔與庫存已儲存！' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.post('/items/batch-import', (req, res) => {
  const { rows } = req.body; // [{ item_code, current_stock, safety_stock, unit }]
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ success: false, message: '沒有可匯入的資料' });
  }
  const stmt = gaDb.prepare(`
    UPDATE ga_items
    SET current_stock = ?,
        safety_stock = COALESCE(?, safety_stock),
        unit = COALESCE(NULLIF(?, ''), unit),
        updated_at = datetime('now', 'localtime')
    WHERE item_code = ?
  `);
  let updated = 0;
  try {
    gaDb.transaction(() => {
      for (const r of rows) {
        if (!r.item_code) continue;
        const info = stmt.run(Number(r.current_stock || 0), r.safety_stock != null ? Number(r.safety_stock) : null, r.unit || '', String(r.item_code).trim());
        updated += info.changes;
      }
    })();
    res.json({ success: true, message: `已成功更新 ${updated} 項品項的庫存數量！` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;