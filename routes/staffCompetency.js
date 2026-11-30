// routes/staffCompetency.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const https = require('https');
const sqlite3 = require('sqlite3');

module.exports = function(db) {
  const router = express.Router();
  const WAREHOUSES = ['林口倉', '3PL一組'];
  const SKILL_TYPE_ORDER = { field: 1, special: 2, cadre: 3 };

  let currentVersion = Date.now();
  function bumpVersion() {
    currentVersion = Date.now();
  }

  function dbRun(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.run(sql, params, function(err) {
        if (err) reject(err);
        else resolve(this);
      });
    });
  }

  function dbGet(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  }

  function dbAll(sql, params = []) {
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });
  }

  function getGeminiApiKey() {
    return new Promise((resolve) => {
      if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
        return resolve(process.env.GEMINI_API_KEY.trim());
      }
      try {
        const envPath = path.join(__dirname, '..', '.env');
        if (fs.existsSync(envPath)) {
          const content = fs.readFileSync(envPath, 'utf8');
          const match = content.match(/^\s*GEMINI_API_KEY\s*=\s*["']?([^"'\r\n]+)["']?/m);
          if (match && match[1]) {
            return resolve(match[1].trim());
          }
        }
      } catch (e) {}

      try {
        const mainDbPath = path.join(__dirname, '..', 'inventory_local.sqlite');
        if (fs.existsSync(mainDbPath)) {
          const mainDb = new sqlite3.Database(mainDbPath, sqlite3.OPEN_READONLY, (err) => {
            if (err) return resolve('');
            mainDb.get(`SELECT config_value FROM system_config WHERE config_key = 'gemini_api_key'`, [], (qErr, row) => {
              mainDb.close(() => {});
              resolve(row && row.config_value ? row.config_value.trim() : '');
            });
          });
          return;
        }
      } catch (e) {}
      resolve('');
    });
  }

  function callGeminiTextApi(apiKey, promptText) {
    return new Promise((resolve, reject) => {
      const payload = JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 2048
        }
      });

      const options = {
        hostname: 'generativelanguage.googleapis.com',
        path: `/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload)
        },
        timeout: 25000
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (res.statusCode >= 200 && res.statusCode < 300) {
              const text = parsed?.candidates?.[0]?.content?.parts?.[0]?.text || '';
              if (text.trim()) return resolve(text.trim());
            }
            reject(new Error(parsed?.error?.message || `HTTP ${res.statusCode}`));
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Gemini API 連線逾時'));
      });
      req.on('error', reject);
      req.write(payload);
      req.end();
    });
  }

  function getIsoWeekLabel(dateObj = new Date()) {
    const d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
    return {
      weekKey: `${d.getUTCFullYear()}-W${pad(weekNo)}`,
      dateStr
    };
  }

  let tablesReadyPromise = null;
  function ensureTables() {
    if (tablesReadyPromise) return tablesReadyPromise;
    tablesReadyPromise = (async () => {
      const skillCols = await dbAll(`PRAGMA table_info(staff_competency_skills)`);
      if (skillCols.length > 0 && (!skillCols.some(c => c.name === 'wh_name') || !skillCols.some(c => c.name === 'skill_id'))) {
        await dbRun(`DROP TABLE IF EXISTS staff_competency_skills`);
      }

      await dbRun(`
        CREATE TABLE IF NOT EXISTS staff_competency_skills (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          wh_name TEXT NOT NULL,
          skill_id TEXT NOT NULL,
          skill_group TEXT NOT NULL,
          skill_type TEXT NOT NULL,
          skill_name TEXT NOT NULL,
          sub_header TEXT DEFAULT '',
          sort_order INTEGER DEFAULT 0,
          UNIQUE(wh_name, skill_id)
        )
      `);

      const empCols = await dbAll(`PRAGMA table_info(staff_competency_employees)`);
      if (empCols.length > 0 && (!empCols.some(c => c.name === 'wh_name') || !empCols.some(c => c.name === 'emp_id'))) {
        await dbRun(`DROP TABLE IF EXISTS staff_competency_employees`);
      }

      await dbRun(`
        CREATE TABLE IF NOT EXISTS staff_competency_employees (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          wh_name TEXT NOT NULL,
          emp_id TEXT NOT NULL,
          emp_name TEXT NOT NULL,
          staff_group TEXT DEFAULT '未分組',
          shift_name TEXT DEFAULT '',
          job_title TEXT DEFAULT '現場人員',
          remark TEXT DEFAULT '',
          last_updated TEXT DEFAULT '',
          last_updated_by TEXT DEFAULT '',
          skills_json TEXT DEFAULT '{}',
          sort_order INTEGER DEFAULT 0,
          UNIQUE(wh_name, emp_id)
        )
      `);

      const updatedEmpCols = await dbAll(`PRAGMA table_info(staff_competency_employees)`);
      if (!updatedEmpCols.some(c => c.name === 'shift_name')) {
        await dbRun(`ALTER TABLE staff_competency_employees ADD COLUMN shift_name TEXT DEFAULT ''`);
      }
      if (!updatedEmpCols.some(c => c.name === 'job_title')) {
        await dbRun(`ALTER TABLE staff_competency_employees ADD COLUMN job_title TEXT DEFAULT '現場人員'`);
      }
      if (!updatedEmpCols.some(c => c.name === 'remark')) {
        await dbRun(`ALTER TABLE staff_competency_employees ADD COLUMN remark TEXT DEFAULT ''`);
      }
      if (!updatedEmpCols.some(c => c.name === 'last_updated_by')) {
        await dbRun(`ALTER TABLE staff_competency_employees ADD COLUMN last_updated_by TEXT DEFAULT ''`);
      }

      await dbRun(`
        CREATE TABLE IF NOT EXISTS staff_competency_snapshots (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          week_key TEXT NOT NULL,
          snapshot_name TEXT NOT NULL,
          snapshot_type TEXT DEFAULT 'auto',
          target_groups TEXT DEFAULT 'ALL',
          created_by TEXT DEFAULT 'system',
          created_at TEXT NOT NULL,
          payload_json TEXT NOT NULL
        )
      `);

      const snapCols = await dbAll(`PRAGMA table_info(staff_competency_snapshots)`);
      if (!snapCols.some(c => c.name === 'target_groups')) {
        await dbRun(`ALTER TABLE staff_competency_snapshots ADD COLUMN target_groups TEXT DEFAULT 'ALL'`);
      }
    })().catch(err => {
      tablesReadyPromise = null;
      throw err;
    });
    return tablesReadyPromise;
  }

  async function buildFullDataObject(filterGroups = null) {
    const result = {
      '林口倉': { skills: [], employees: [] },
      '3PL一組': { skills: [], employees: [] }
    };

    const allowedSet = Array.isArray(filterGroups) && filterGroups.length > 0
      ? new Set(filterGroups)
      : null;

    const skillRows = await dbAll(
      `SELECT id as db_id, wh_name, skill_id, skill_group, skill_type, skill_name, sub_header, sort_order
       FROM staff_competency_skills
       WHERE wh_name IN ('林口倉', '3PL一組')
       ORDER BY sort_order ASC, id ASC`
    );

    WAREHOUSES.forEach(wh => {
      const whRows = skillRows.filter(r => r.wh_name === wh);
      const groupOrder = [];
      whRows.forEach(r => {
        if (!groupOrder.includes(r.skill_group)) groupOrder.push(r.skill_group);
      });

      whRows.sort((a, b) => {
        const gIdxA = groupOrder.indexOf(a.skill_group);
        const gIdxB = groupOrder.indexOf(b.skill_group);
        if (gIdxA !== gIdxB) return gIdxA - gIdxB;

        const tOrderA = SKILL_TYPE_ORDER[a.skill_type] || 9;
        const tOrderB = SKILL_TYPE_ORDER[b.skill_type] || 9;
        if (tOrderA !== tOrderB) return tOrderA - tOrderB;

        if ((a.sort_order || 0) !== (b.sort_order || 0)) {
          return (a.sort_order || 0) - (b.sort_order || 0);
        }
        return (a.db_id || 0) - (b.db_id || 0);
      });

      result[wh].skills = whRows.map(r => ({
        id: r.skill_id,
        group: r.skill_group,
        type: r.skill_type,
        name: r.skill_name,
        subHeader: r.sub_header || ''
      }));
    });

    const empRows = await dbAll(
      `SELECT wh_name, emp_id, emp_name, staff_group, shift_name, job_title, remark, last_updated, last_updated_by, skills_json
       FROM staff_competency_employees
       WHERE wh_name IN ('林口倉', '3PL一組')
       ORDER BY sort_order ASC, id ASC`
    );

    empRows.forEach(r => {
      const grp = r.staff_group || '未分組';
      if (allowedSet && !allowedSet.has(grp)) return;
      if (!result[r.wh_name]) result[r.wh_name] = { skills: [], employees: [] };
      let parsedSkills = {};
      try { parsedSkills = JSON.parse(r.skills_json || '{}'); } catch (e) {}
      result[r.wh_name].employees.push({
        id: r.emp_id,
        name: r.emp_name,
        staffGroup: grp,
        shiftName: r.shift_name || '',
        jobTitle: r.job_title || '現場人員',
        remark: r.remark || '',
        lastUpdated: r.last_updated || '',
        lastUpdatedBy: r.last_updated_by || '',
        skills: parsedSkills
      });
    });

    return result;
  }

  async function ensureDailyAutoSnapshot(existingData = null, forceOverwriteToday = false) {
    try {
      await ensureTables();
      const now = new Date();
      const { weekKey, dateStr } = getIsoWeekLabel(now);
      const timeStr = now.toTimeString().slice(0, 5);
      const nowStr = `${dateStr} ${timeStr}`;

      const existingToday = await dbGet(
        `SELECT id FROM staff_competency_snapshots WHERE snapshot_type = 'auto' AND created_at LIKE ?`,
        [`${dateStr}%`]
      );
      if (existingToday && !forceOverwriteToday) return existingToday.id;

      const fullData = existingData || await buildFullDataObject();
      const totalEmps = (fullData['林口倉']?.employees?.length || 0) + (fullData['3PL一組']?.employees?.length || 0);
      if (totalEmps === 0) return null;

      const title = `${weekKey} 【全倉】每日自動備份 - 系統排程 (${nowStr})`;
      const payloadStr = JSON.stringify(fullData);

      let savedId;
      if (existingToday) {
        await dbRun(
          `UPDATE staff_competency_snapshots
           SET week_key = ?, snapshot_name = ?, created_at = ?, payload_json = ?
           WHERE id = ?`,
          [weekKey, title, nowStr, payloadStr, existingToday.id]
        );
        savedId = existingToday.id;
      } else {
        const info = await dbRun(
          `INSERT INTO staff_competency_snapshots (week_key, snapshot_name, snapshot_type, target_groups, created_by, created_at, payload_json)
           VALUES (?, ?, 'auto', 'ALL', '系統自動', ?, ?)`,
          [weekKey, title, nowStr, payloadStr]
        );
        savedId = info.lastID;
      }

      await dbRun(
        `DELETE FROM staff_competency_snapshots
         WHERE snapshot_type = 'auto'
           AND id NOT IN (
             SELECT id FROM staff_competency_snapshots WHERE snapshot_type = 'auto' ORDER BY id DESC LIMIT 60
           )`
      );

      return savedId;
    } catch (e) {
      console.error('每日自動備份略過:', e.message);
      return null;
    }
  }

  // 1. 輕量級版本號查詢
  router.get('/version', (req, res) => {
    res.json({ success: true, version: currentVersion });
  });

  // 2. 取得完整倉別資料
  router.get('/all', async (req, res) => {
    try {
      await ensureTables();
      const result = await buildFullDataObject();
      res.json({ success: true, version: currentVersion, data: result });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 3. 批次即時勾選同步
  router.post('/batch-toggle', async (req, res) => {
    const updates = req.body.updates;
    const defaultUpdatedBy = String(req.body.updatedBy || '').trim();
    if (!Array.isArray(updates) || updates.length === 0) {
      return res.json({ success: true, updated: 0, version: currentVersion });
    }

    try {
      await ensureTables();
      await ensureDailyAutoSnapshot();

      const grouped = new Map();
      updates.forEach(u => {
        if (!u.whName || !u.empId || !u.skillId) return;
        const key = `${u.whName}|||${u.empId}`;
        if (!grouped.has(key)) {
          grouped.set(key, {
            whName: u.whName,
            empId: u.empId,
            lastUpdated: u.lastUpdated || '',
            lastUpdatedBy: String(u.updatedBy || defaultUpdatedBy || '').trim(),
            changes: {}
          });
        }
        const entry = grouped.get(key);
        entry.changes[u.skillId] = u.val ? 1 : 0;
        if (u.lastUpdated) entry.lastUpdated = u.lastUpdated;
        if (u.updatedBy) entry.lastUpdatedBy = String(u.updatedBy).trim();
      });

      const entries = Array.from(grouped.values());
      if (entries.length === 0) {
        return res.json({ success: true, updated: 0, version: currentVersion });
      }

      await dbRun('BEGIN TRANSACTION');
      try {
        for (const item of entries) {
          const row = await dbGet(
            `SELECT skills_json FROM staff_competency_employees WHERE wh_name = ? AND emp_id = ?`,
            [item.whName, item.empId]
          );
          if (row) {
            let sk = {};
            try { sk = JSON.parse(row.skills_json || '{}'); } catch (e) {}
            Object.entries(item.changes).forEach(([sid, val]) => {
              if (val === 1) sk[sid] = 1;
              else delete sk[sid];
            });
            await dbRun(
              `UPDATE staff_competency_employees
               SET skills_json = ?, last_updated = ?, last_updated_by = COALESCE(NULLIF(?, ''), last_updated_by)
               WHERE wh_name = ? AND emp_id = ?`,
              [JSON.stringify(sk), item.lastUpdated, item.lastUpdatedBy, item.whName, item.empId]
            );
          }
        }
        await dbRun('COMMIT');
      } catch (txErr) {
        await dbRun('ROLLBACK').catch(() => {});
        throw txErr;
      }

      bumpVersion();
      res.json({ success: true, updated: entries.length, version: currentVersion });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 3.5 快速更新單一員工狀態備註
  router.post('/employee/remark', async (req, res) => {
    const { warehouse, empId, remark = '', lastUpdated = '', updatedBy = '' } = req.body;
    if (!warehouse || !empId) {
      return res.status(400).json({ success: false, message: '缺少倉別或員編參數' });
    }
    try {
      await ensureTables();
      await ensureDailyAutoSnapshot();
      const cleanRemark = String(remark || '').trim();
      const cleanUpdater = String(updatedBy || '').trim();
      await dbRun(
        `UPDATE staff_competency_employees
         SET remark = ?,
             last_updated = COALESCE(NULLIF(?, ''), last_updated),
             last_updated_by = COALESCE(NULLIF(?, ''), last_updated_by)
         WHERE wh_name = ? AND emp_id = ?`,
        [cleanRemark, lastUpdated, cleanUpdater, warehouse, empId]
      );
      bumpVersion();
      res.json({ success: true, version: currentVersion });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 3.6 快速切換單一員工職務（幹部 / 現場人員）
  router.post('/employee/job-title', async (req, res) => {
    const { warehouse, empId, jobTitle = '現場人員', lastUpdated = '', updatedBy = '' } = req.body;
    if (!warehouse || !empId) {
      return res.status(400).json({ success: false, message: '缺少倉別或員編參數' });
    }
    try {
      await ensureTables();
      await ensureDailyAutoSnapshot();
      const cleanTitle = String(jobTitle || '現場人員').trim() || '現場人員';
      const cleanUpdater = String(updatedBy || '').trim();
      await dbRun(
        `UPDATE staff_competency_employees
         SET job_title = ?,
             last_updated = COALESCE(NULLIF(?, ''), last_updated),
             last_updated_by = COALESCE(NULLIF(?, ''), last_updated_by)
         WHERE wh_name = ? AND emp_id = ?`,
        [cleanTitle, lastUpdated, cleanUpdater, warehouse, empId]
      );
      bumpVersion();
      res.json({ success: true, version: currentVersion });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 4. 新增或編輯單一員工資料
  router.post('/employee/save', async (req, res) => {
    const { originalWarehouse, originalEmpId, targetWarehouse, emp } = req.body;
    if (!targetWarehouse || !emp || !emp.id || !emp.name) {
      return res.status(400).json({ success: false, message: '缺少必要的人員資料' });
    }

    try {
      await ensureTables();
      await ensureDailyAutoSnapshot();

      await dbRun('BEGIN TRANSACTION');
      try {
        if (originalWarehouse && originalEmpId && (originalWarehouse !== targetWarehouse || originalEmpId !== emp.id)) {
          await dbRun(`DELETE FROM staff_competency_employees WHERE wh_name = ? AND emp_id = ?`, [originalWarehouse, originalEmpId]);
        }

        await dbRun(
          `INSERT INTO staff_competency_employees (wh_name, emp_id, emp_name, staff_group, shift_name, job_title, remark, last_updated, last_updated_by, skills_json, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 999)
           ON CONFLICT(wh_name, emp_id) DO UPDATE SET
             emp_name = excluded.emp_name,
             staff_group = excluded.staff_group,
             shift_name = excluded.shift_name,
             job_title = excluded.job_title,
             remark = excluded.remark,
             last_updated = excluded.last_updated,
             last_updated_by = COALESCE(NULLIF(excluded.last_updated_by, ''), staff_competency_employees.last_updated_by),
             skills_json = excluded.skills_json`,
          [
            targetWarehouse,
            String(emp.id).trim(),
            String(emp.name).trim(),
            emp.staffGroup || '未分組',
            emp.shiftName || '',
            String(emp.jobTitle || '現場人員').trim() || '現場人員',
            String(emp.remark || '').trim(),
            emp.lastUpdated || '',
            String(emp.lastUpdatedBy || '').trim(),
            JSON.stringify(emp.skills || {})
          ]
        );
        await dbRun('COMMIT');
      } catch (txErr) {
        await dbRun('ROLLBACK').catch(() => {});
        throw txErr;
      }

      bumpVersion();
      res.json({ success: true, version: currentVersion });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 5. 刪除單一員工
  router.post('/employee/delete', async (req, res) => {
    const { warehouse, empId } = req.body;
    try {
      await ensureTables();
      await ensureDailyAutoSnapshot();
      await dbRun(`DELETE FROM staff_competency_employees WHERE wh_name = ? AND emp_id = ?`, [warehouse, empId]);
      bumpVersion();
      res.json({ success: true, version: currentVersion });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 6. 新增單一能力項目
  router.post('/skill/add', async (req, res) => {
    const { warehouse, skill, isSysAdmin } = req.body;
    if (!isSysAdmin) {
      return res.status(403).json({ success: false, message: '⛔ 權限不足：只有系統管理員可以新增能力項目！' });
    }
    if (!warehouse || !skill || !skill.id || !skill.name) {
      return res.status(400).json({ success: false, message: '缺少能力項目參數' });
    }
    try {
      await ensureTables();
      await dbRun(
        `INSERT INTO staff_competency_skills (wh_name, skill_id, skill_group, skill_type, skill_name, sub_header, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, 999)
         ON CONFLICT(wh_name, skill_id) DO UPDATE SET
           skill_group = excluded.skill_group,
           skill_type = excluded.skill_type,
           skill_name = excluded.skill_name,
           sub_header = excluded.sub_header`,
        [warehouse, skill.id, skill.group, skill.type, skill.name, skill.subHeader || '']
      );
      bumpVersion();
      res.json({ success: true, version: currentVersion });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 6.5 修改單一能力項目
  router.post('/skill/update', async (req, res) => {
    const { warehouse, originalSkillId, skill, isSysAdmin } = req.body;
    if (!isSysAdmin) {
      return res.status(403).json({ success: false, message: '⛔ 權限不足：只有系統管理員可以修改能力項目！' });
    }
    if (!warehouse || !originalSkillId || !skill || !skill.name || !skill.group || !skill.type) {
      return res.status(400).json({ success: false, message: '缺少修改能力項目所需參數' });
    }

    const subHeader = skill.type === 'cadre'
      ? '幹部所需能力'
      : (skill.type === 'special' ? '異動單人員' : '現場人員所需能力');
    const newSkillId = `${skill.group}::${subHeader}::${skill.name}`;

    try {
      await ensureTables();
      await ensureDailyAutoSnapshot();

      const existingTarget = await dbGet(
        `SELECT id FROM staff_competency_skills WHERE wh_name = ? AND skill_id = ?`,
        [warehouse, originalSkillId]
      );
      if (!existingTarget) {
        return res.status(404).json({ success: false, message: '找不到欲修改的原能力項目' });
      }

      if (newSkillId !== originalSkillId) {
        const duplicateCheck = await dbGet(
          `SELECT id FROM staff_competency_skills WHERE wh_name = ? AND skill_id = ?`,
          [warehouse, newSkillId]
        );
        if (duplicateCheck) {
          return res.status(400).json({ success: false, message: `該組別已存在相同名稱與性質的能力項目「${skill.name}」！` });
        }
      }

      await dbRun('BEGIN TRANSACTION');
      try {
        await dbRun(
          `UPDATE staff_competency_skills
           SET skill_id = ?, skill_group = ?, skill_type = ?, skill_name = ?, sub_header = ?
           WHERE wh_name = ? AND skill_id = ?`,
          [newSkillId, skill.group, skill.type, skill.name, subHeader, warehouse, originalSkillId]
        );

        if (newSkillId !== originalSkillId) {
          const empRows = await dbAll(
            `SELECT id, skills_json FROM staff_competency_employees WHERE wh_name = ?`,
            [warehouse]
          );
          for (const r of empRows) {
            try {
              const sk = JSON.parse(r.skills_json || '{}');
              if (sk[originalSkillId] === 1) {
                delete sk[originalSkillId];
                sk[newSkillId] = 1;
                await dbRun(
                  `UPDATE staff_competency_employees SET skills_json = ? WHERE id = ?`,
                  [JSON.stringify(sk), r.id]
                );
              }
            } catch (e) {}
          }
        }
        await dbRun('COMMIT');
      } catch (txErr) {
        await dbRun('ROLLBACK').catch(() => {});
        throw txErr;
      }

      bumpVersion();
      res.json({ success: true, version: currentVersion });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 7. 刪除單一能力項目
  router.post('/skill/delete', async (req, res) => {
    const { warehouse, skillId, isSysAdmin } = req.body;
    if (!isSysAdmin) {
      return res.status(403).json({ success: false, message: '⛔ 權限不足：只有系統管理員可以刪除能力項目！' });
    }
    try {
      await ensureTables();
      await ensureDailyAutoSnapshot();
      await dbRun('BEGIN TRANSACTION');
      try {
        await dbRun(`DELETE FROM staff_competency_skills WHERE wh_name = ? AND skill_id = ?`, [warehouse, skillId]);
        const rows = await dbAll(`SELECT id, skills_json FROM staff_competency_employees WHERE wh_name = ?`, [warehouse]);
        for (const r of rows) {
          try {
            const sk = JSON.parse(r.skills_json || '{}');
            if (sk[skillId]) {
              delete sk[skillId];
              await dbRun(`UPDATE staff_competency_employees SET skills_json = ? WHERE id = ?`, [JSON.stringify(sk), r.id]);
            }
          } catch (e) {}
        }
        await dbRun('COMMIT');
      } catch (txErr) {
        await dbRun('ROLLBACK').catch(() => {});
        throw txErr;
      }
      bumpVersion();
      res.json({ success: true, version: currentVersion });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 8. 模式 A：最高管理員「主檔匯入」
  router.post('/import-master', async (req, res) => {
    const payload = req.body.data;
    const operatorBy = String(req.body.updatedBy || '').trim();
    if (!payload || typeof payload !== 'object') {
      return res.status(400).json({ success: false, message: '無效的主檔匯入資料' });
    }

    try {
      await ensureTables();
      const existingData = await buildFullDataObject();
      await ensureDailyAutoSnapshot(existingData);

      await dbRun('BEGIN TRANSACTION');
      try {
        for (const wh of WAREHOUSES) {
          const whBlock = payload[wh];
          if (!whBlock) continue;

          if (Array.isArray(whBlock.skills) && whBlock.skills.length > 0) {
            await dbRun(`DELETE FROM staff_competency_skills WHERE wh_name = ?`, [wh]);
            for (let idx = 0; idx < whBlock.skills.length; idx++) {
              const s = whBlock.skills[idx];
              await dbRun(
                `INSERT INTO staff_competency_skills (wh_name, skill_id, skill_group, skill_type, skill_name, sub_header, sort_order)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [wh, s.id, s.group, s.type, s.name, s.subHeader || '', idx]
              );
            }
          }

          if (Array.isArray(whBlock.employees)) {
            const prevMap = new Map((existingData[wh]?.employees || []).map(e => [e.id, e]));
            await dbRun(`DELETE FROM staff_competency_employees WHERE wh_name = ?`, [wh]);
            for (let idx = 0; idx < whBlock.employees.length; idx++) {
              const e = whBlock.employees[idx];
              const empId = String(e.id || '').trim();
              if (!empId) continue;
              const prev = prevMap.get(empId);
              const mergedSkills = { ...(prev?.skills || {}), ...(e.skills || {}) };
              const finalLastUpdated = e.lastUpdated || prev?.lastUpdated || '';
              const finalLastUpdatedBy = e.lastUpdatedBy || prev?.lastUpdatedBy || (e.lastUpdated ? operatorBy : '');
              const finalRemark = e.remark !== undefined && e.remark !== '' ? String(e.remark).trim() : (prev?.remark || '');
              const finalJobTitle = e.jobTitle && String(e.jobTitle).trim() ? String(e.jobTitle).trim() : (prev?.jobTitle || '現場人員');

              await dbRun(
                `INSERT INTO staff_competency_employees (wh_name, emp_id, emp_name, staff_group, shift_name, job_title, remark, last_updated, last_updated_by, skills_json, sort_order)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                  wh,
                  empId,
                  String(e.name || '').trim(),
                  e.staffGroup || prev?.staffGroup || '未分組',
                  e.shiftName || prev?.shiftName || '',
                  finalJobTitle,
                  finalRemark,
                  finalLastUpdated,
                  finalLastUpdatedBy,
                  JSON.stringify(mergedSkills),
                  idx
                ]
              );
            }
          }
        }
        await dbRun('COMMIT');
      } catch (txErr) {
        await dbRun('ROLLBACK').catch(() => {});
        throw txErr;
      }

      bumpVersion();
      const latestData = await buildFullDataObject();
      res.json({
        success: true,
        version: currentVersion,
        data: latestData,
        message: '🎉 主檔匯入完成！人員名冊、職務與技能結構已同步，既有打勾與備註紀錄已完整保留。'
      });
    } catch (err) {
      res.status(500).json({ success: false, message: '主檔寫入資料庫失敗：' + err.message });
    }
  });

  // 9. 模式 B：現場幹部「各組局部合併匯入」
  router.post('/import-group-merge', async (req, res) => {
    const { warehouse = '林口倉', groupsData, updatedBy = '' } = req.body;
    const operatorBy = String(updatedBy || '').trim();
    if (!Array.isArray(groupsData) || groupsData.length === 0) {
      return res.status(400).json({ success: false, message: '無效的各組匯入資料' });
    }

    try {
      await ensureTables();
      const existingData = await buildFullDataObject();
      await ensureDailyAutoSnapshot(existingData);

      const whSkills = existingData[warehouse]?.skills || [];
      const whEmps = existingData[warehouse]?.employees || [];
      const empMap = new Map(whEmps.map(e => [e.id, { ...e, skills: { ...(e.skills || {}) } }]));
      let mergedEmpCount = 0;

      groupsData.forEach(gBlock => {
        const targetGroup = gBlock.groupName;
        const groupSkillIds = new Set(
          whSkills.filter(s => s.group === targetGroup).map(s => s.id)
        );
        (gBlock.skillIds || []).forEach(sid => groupSkillIds.add(sid));

        (gBlock.employees || []).forEach(incoming => {
          const empId = String(incoming.id || '').trim();
          if (!empId) return;

          let targetEmp = empMap.get(empId);
          if (!targetEmp) {
            targetEmp = {
              id: empId,
              name: incoming.name,
              staffGroup: incoming.staffGroup || targetGroup,
              shiftName: incoming.shiftName || '',
              jobTitle: incoming.jobTitle || '現場人員',
              remark: incoming.remark || '',
              lastUpdated: incoming.lastUpdated || '',
              lastUpdatedBy: incoming.lastUpdated ? operatorBy : '',
              skills: {}
            };
            empMap.set(empId, targetEmp);
          } else {
            if (incoming.name) targetEmp.name = incoming.name;
            if (incoming.shiftName) targetEmp.shiftName = incoming.shiftName;
            if (incoming.jobTitle && String(incoming.jobTitle).trim()) targetEmp.jobTitle = String(incoming.jobTitle).trim();
            if (incoming.remark !== undefined && incoming.remark !== '') targetEmp.remark = incoming.remark;
            if (incoming.lastUpdated) {
              targetEmp.lastUpdated = incoming.lastUpdated;
              if (operatorBy) targetEmp.lastUpdatedBy = operatorBy;
            }
          }

          groupSkillIds.forEach(sid => {
            delete targetEmp.skills[sid];
          });
          Object.entries(incoming.skills || {}).forEach(([sid, val]) => {
            if (val === 1) targetEmp.skills[sid] = 1;
          });
          mergedEmpCount++;
        });
      });

      await dbRun('BEGIN TRANSACTION');
      try {
        for (const e of empMap.values()) {
          await dbRun(
            `INSERT INTO staff_competency_employees (wh_name, emp_id, emp_name, staff_group, shift_name, job_title, remark, last_updated, last_updated_by, skills_json, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 999)
             ON CONFLICT(wh_name, emp_id) DO UPDATE SET
               emp_name = excluded.emp_name,
               staff_group = excluded.staff_group,
               shift_name = excluded.shift_name,
               job_title = excluded.job_title,
               remark = excluded.remark,
               last_updated = excluded.last_updated,
               last_updated_by = COALESCE(NULLIF(excluded.last_updated_by, ''), staff_competency_employees.last_updated_by),
               skills_json = excluded.skills_json`,
            [
              warehouse,
              e.id,
              e.name,
              e.staffGroup || '未分組',
              e.shiftName || '',
              e.jobTitle || '現場人員',
              e.remark || '',
              e.lastUpdated || '',
              e.lastUpdatedBy || '',
              JSON.stringify(e.skills || {})
            ]
          );
        }
        await dbRun('COMMIT');
      } catch (txErr) {
        await dbRun('ROLLBACK').catch(() => {});
        throw txErr;
      }

      bumpVersion();
      const latestData = await buildFullDataObject();
      res.json({
        success: true,
        version: currentVersion,
        data: latestData,
        message: `🎉 各組局部合併成功！共更新 ${mergedEmpCount} 筆組員本組能力（他組人員與跨組能力皆已保留）。`
      });
    } catch (err) {
      res.status(500).json({ success: false, message: '各組匯入寫入資料庫失敗：' + err.message });
    }
  });

  // 10. 取得歷史備份快照清單
  router.get('/snapshots', async (req, res) => {
    try {
      await ensureTables();
      const rows = await dbAll(
        `SELECT id, week_key, snapshot_name, snapshot_type, target_groups, created_by, created_at
         FROM staff_competency_snapshots
         ORDER BY id DESC LIMIT 120`
      );
      res.json({ success: true, snapshots: rows });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 11. 取得單一快照的完整資料內容
  router.get('/snapshots/:id', async (req, res) => {
    try {
      await ensureTables();
      const row = await dbGet(`SELECT * FROM staff_competency_snapshots WHERE id = ?`, [req.params.id]);
      if (!row) return res.status(404).json({ success: false, message: '找不到該筆備份快照' });
      let parsed = {};
      try { parsed = JSON.parse(row.payload_json || '{}'); } catch (e) {}
      res.json({ success: true, snapshot: row, data: parsed });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 12. 記名＋分組獨立建立備份快照
  router.post('/snapshots/create', async (req, res) => {
    const {
      operatorName = '',
      operatorId = '',
      targetGroups = []
    } = req.body;

    try {
      await ensureTables();
      const cleanGroups = Array.isArray(targetGroups) ? targetGroups.filter(Boolean) : [];
      const isScoped = cleanGroups.length > 0;
      const targetGroupsStr = isScoped ? JSON.stringify(cleanGroups) : 'ALL';
      const fullData = await buildFullDataObject(isScoped ? cleanGroups : null);

      const { weekKey, dateStr } = getIsoWeekLabel(new Date());
      const timeStr = new Date().toTimeString().slice(0, 5);
      const whoLabel = operatorName
        ? (operatorId && operatorId !== operatorName ? `${operatorName}(${operatorId})` : operatorName)
        : (operatorId || '管理員');
      const scopeLabel = isScoped ? `【${cleanGroups.join('、')}】` : '【全倉】';
      const title = `${weekKey} ${scopeLabel}手動備份 - ${whoLabel} (${dateStr} ${timeStr})`;
      const payloadStr = JSON.stringify(fullData);

      const existingSameDay = await dbGet(
        `SELECT id FROM staff_competency_snapshots
         WHERE snapshot_type = 'manual'
           AND target_groups = ?
           AND created_by = ?
           AND created_at LIKE ?`,
        [targetGroupsStr, whoLabel, `${dateStr}%`]
      );

      let savedId;
      if (existingSameDay) {
        await dbRun(
          `UPDATE staff_competency_snapshots
           SET week_key = ?, snapshot_name = ?, created_at = ?, payload_json = ?
           WHERE id = ?`,
          [weekKey, title, `${dateStr} ${timeStr}`, payloadStr, existingSameDay.id]
        );
        savedId = existingSameDay.id;
      } else {
        const info = await dbRun(
          `INSERT INTO staff_competency_snapshots (week_key, snapshot_name, snapshot_type, target_groups, created_by, created_at, payload_json)
           VALUES (?, ?, 'manual', ?, ?, ?, ?)`,
          [weekKey, title, targetGroupsStr, whoLabel, `${dateStr} ${timeStr}`, payloadStr]
        );
        savedId = info.lastID;
      }

      bumpVersion();
      res.json({
        success: true,
        id: savedId,
        version: currentVersion,
        message: existingSameDay
          ? `🔄 已更新今日記名備份：${title}`
          : `📸 已建立記名備份：${title}`
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 13. 從歷史快照還原
  router.post('/snapshots/restore', async (req, res) => {
    const { snapshotId, warehouse, empId = '', staffGroup = '', allowedGroups = [], updatedBy = '' } = req.body;
    const operatorBy = String(updatedBy || '').trim();
    if (!snapshotId || !warehouse) {
      return res.status(400).json({ success: false, message: '缺少快照 ID 或倉別參數' });
    }

    try {
      await ensureTables();
      const row = await dbGet(`SELECT * FROM staff_competency_snapshots WHERE id = ?`, [snapshotId]);
      if (!row) return res.status(404).json({ success: false, message: '找不到該筆備份快照' });

      let snapData = {};
      try { snapData = JSON.parse(row.payload_json || '{}'); } catch (e) {}
      const snapEmps = snapData[warehouse]?.employees || [];

      const hasRestrict = Array.isArray(allowedGroups) && allowedGroups.length > 0 && !allowedGroups.includes('*');
      const allowSet = hasRestrict ? new Set(allowedGroups) : null;

      const targets = snapEmps.filter(e => {
        const grp = e.staffGroup || '未分組';
        if (allowSet && !allowSet.has(grp)) return false;
        if (empId) return e.id === empId;
        if (staffGroup) return grp === staffGroup;
        return true;
      });

      if (targets.length === 0) {
        return res.status(400).json({ success: false, message: '該備份快照中沒有符合您權限的可還原人員資料' });
      }

      await dbRun('BEGIN TRANSACTION');
      try {
        for (const e of targets) {
          await dbRun(
            `INSERT INTO staff_competency_employees (wh_name, emp_id, emp_name, staff_group, shift_name, job_title, remark, last_updated, last_updated_by, skills_json, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 999)
             ON CONFLICT(wh_name, emp_id) DO UPDATE SET
               emp_name = excluded.emp_name,
               staff_group = excluded.staff_group,
               shift_name = excluded.shift_name,
               job_title = excluded.job_title,
               remark = excluded.remark,
               last_updated = excluded.last_updated,
               last_updated_by = COALESCE(NULLIF(excluded.last_updated_by, ''), staff_competency_employees.last_updated_by),
               skills_json = excluded.skills_json`,
            [
              warehouse,
              e.id,
              e.name,
              e.staffGroup || '未分組',
              e.shiftName || '',
              e.jobTitle || '現場人員',
              e.remark || '',
              e.lastUpdated || '',
              operatorBy || e.lastUpdatedBy || '',
              JSON.stringify(e.skills || {})
            ]
          );
        }
        await dbRun('COMMIT');
      } catch (txErr) {
        await dbRun('ROLLBACK').catch(() => {});
        throw txErr;
      }

      bumpVersion();
      res.json({
        success: true,
        version: currentVersion,
        message: `↩️ 已成功從「${row.snapshot_name}」還原 ${targets.length} 位組員的能力紀錄（他組資料未受影響）！`
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 14. 🤖 AI 各組各班人力戰力值與風險分析報表
  //     掌握度 % 計算方式：幹部與現場人員採相同分母（該組全部項目），現場人員因未具幹部能力，% 數自然較低以區分戰力層級
  router.post('/ai-workforce-report', async (req, res) => {
    const { warehouse = '林口倉', targetGroup = 'all' } = req.body;
    try {
      await ensureTables();
      const fullData = await buildFullDataObject();
      const whBlock = fullData[warehouse] || { skills: [], employees: [] };
      const allSkills = whBlock.skills || [];
      let employees = whBlock.employees || [];

      if (targetGroup && targetGroup !== 'all') {
        employees = employees.filter(e => (e.staffGroup || '未分組') === targetGroup);
      }

      const isLeaveRemark = (rem) => /留職停薪|留停|育嬰|長假|病假|停薪/.test(String(rem || ''));
      const isSupportRemark = (rem) => /支援/.test(String(rem || ''));
      const isTraineeRemark = (rem) => /新進|訓練|實習/.test(String(rem || ''));

      const skillsByGroup = new Map();
      allSkills.forEach(s => {
        if (!skillsByGroup.has(s.group)) skillsByGroup.set(s.group, []);
        skillsByGroup.get(s.group).push(s);
      });

      const matrixMap = new Map();
      employees.forEach(emp => {
        const grp = emp.staffGroup || '未分組';
        const shift = emp.shiftName || '未設定班別';
        const key = `${grp}|||${shift}`;
        if (!matrixMap.has(key)) {
          matrixMap.set(key, {
            staffGroup: grp,
            shiftName: shift,
            emps: []
          });
        }
        matrixMap.get(key).emps.push(emp);
      });

      const breakdown = [];
      let totalHeadcount = 0;
      let totalLeaveCount = 0;
      let totalEffectiveCount = 0;
      let totalPowerScoreSum = 0;
      let highRiskSlotsCount = 0;

      Array.from(matrixMap.values()).forEach(bucket => {
        const grpSkills = skillsByGroup.get(bucket.staffGroup) || [];
        const fieldSkills = grpSkills.filter(s => s.type === 'field');
        const specialSkills = grpSkills.filter(s => s.type === 'special');
        const cadreSkills = grpSkills.filter(s => s.type === 'cadre');

        const headcount = bucket.emps.length;
        const leaveEmps = bucket.emps.filter(e => isLeaveRemark(e.remark));
        const activeEmps = bucket.emps.filter(e => !isLeaveRemark(e.remark));
        const activeCadres = activeEmps.filter(e => (e.jobTitle || '現場人員') === '幹部');
        const activeFieldStaff = activeEmps.filter(e => (e.jobTitle || '現場人員') !== '幹部');
        const cadreCount = activeCadres.length;
        const fieldStaffCount = activeFieldStaff.length;
        const supportCount = activeEmps.filter(e => isSupportRemark(e.remark)).length;
        const traineeCount = activeEmps.filter(e => isTraineeRemark(e.remark)).length;

        const leaveCount = leaveEmps.length;
        const effectiveCount = activeEmps.length;

        let activeMasterySum = 0;
        let slotPowerIndex = 0;

        activeEmps.forEach(e => {
          const sk = e.skills || {};
          // 幹部與現場人員採相同分母（該組全部能力項目），現場人員因未學幹部項目 % 數自然較低
          const grpDone = grpSkills.filter(s => sk[s.id] === 1).length;
          const pct = grpSkills.length > 0 ? (grpDone / grpSkills.length) * 100 : 0;
          activeMasterySum += pct;

          // 戰力值計算：現場技能 1.0 分 + 異動單技能 1.3 分 + 幹部技能 1.5 分
          const fDone = fieldSkills.filter(s => sk[s.id] === 1).length;
          const spDone = specialSkills.filter(s => sk[s.id] === 1).length;
          const caDone = cadreSkills.filter(s => sk[s.id] === 1).length;
          slotPowerIndex += Number((fDone * 1.0 + spDone * 1.3 + caDone * 1.5).toFixed(1));
        });

        const avgActiveMasteryPct = effectiveCount > 0 ? Math.round(activeMasterySum / effectiveCount) : 0;
        const roundedPower = Number(slotPowerIndex.toFixed(1));

        // 掃描該組各技能在「對應職務有效人員」中的覆蓋人數，找出 0 人或 1 人斷層
        const zeroSkills = [];
        const singleSkills = [];

        fieldSkills.forEach(s => {
          const capableCnt = activeEmps.filter(e => e.skills && e.skills[s.id] === 1).length;
          if (capableCnt === 0) zeroSkills.push(`[現場]${s.name}`);
          else if (capableCnt === 1) singleSkills.push(`[現場]${s.name}`);
        });

        if (cadreSkills.length > 0) {
          if (cadreCount === 0 && effectiveCount > 0) {
            zeroSkills.push(`【無在職幹部配置】`);
          } else if (cadreCount > 0) {
            cadreSkills.forEach(s => {
              const capableCadreCnt = activeCadres.filter(e => e.skills && e.skills[s.id] === 1).length;
              if (capableCadreCnt === 0) zeroSkills.push(`[幹部]${s.name}`);
              else if (capableCadreCnt === 1) singleSkills.push(`[幹部]${s.name}`);
            });
          }
        }

        specialSkills.forEach(s => {
          const capableCnt = activeEmps.filter(e => e.skills && e.skills[s.id] === 1).length;
          if (capableCnt === 0) zeroSkills.push(`[異動]${s.name}`);
          else if (capableCnt === 1) singleSkills.push(`[異動]${s.name}`);
        });

        const crossTrainCandidates = activeEmps
          .filter(e => !isTraineeRemark(e.remark) && grpSkills.length > 0)
          .map(e => {
            const isCadre = (e.jobTitle || '現場人員') === '幹部';
            const done = grpSkills.filter(s => e.skills && e.skills[s.id] === 1).length;
            const pct = Math.round((done / grpSkills.length) * 100);

            const targetPool = isCadre ? [...fieldSkills, ...cadreSkills] : fieldSkills;
            const missingPriority = targetPool
              .filter(s => !(e.skills && e.skills[s.id] === 1))
              .filter(s => {
                const tagName = s.type === 'cadre' ? `[幹部]${s.name}` : `[現場]${s.name}`;
                return zeroSkills.includes(tagName) || singleSkills.includes(tagName);
              })
              .map(s => s.type === 'cadre' ? `[幹部]${s.name}` : s.name);

            return {
              id: e.id,
              name: e.name,
              jobTitle: e.jobTitle || '現場人員',
              pct,
              missingPriority: missingPriority.slice(0, 3)
            };
          })
          .filter(x => x.pct >= 10 && x.pct <= 85 && x.missingPriority.length > 0)
          .sort((a, b) => b.pct - a.pct)
          .slice(0, 2);

        let riskLevel = '穩健';
        if (effectiveCount === 0 || avgActiveMasteryPct < 20 || zeroSkills.length >= 3) {
          riskLevel = '高風險';
          highRiskSlotsCount++;
        } else if (singleSkills.length >= 2 || avgActiveMasteryPct < 45 || leaveCount > 0 || (effectiveCount > 0 && cadreCount === 0 && cadreSkills.length > 0)) {
          riskLevel = '中風險';
        }

        totalHeadcount += headcount;
        totalLeaveCount += leaveCount;
        totalEffectiveCount += effectiveCount;
        totalPowerScoreSum += roundedPower;

        breakdown.push({
          staffGroup: bucket.staffGroup,
          shiftName: bucket.shiftName,
          headcount,
          cadreCount,
          fieldStaffCount,
          leaveCount,
          leaveNames: leaveEmps.map(e => `${e.name}(${e.remark})`),
          supportCount,
          traineeCount,
          effectiveCount,
          skillCount: grpSkills.length,
          avgActiveMasteryPct,
          powerIndex: roundedPower,
          zeroSkills,
          singleSkills,
          crossTrainCandidates,
          riskLevel
        });
      });

      breakdown.sort((a, b) => a.staffGroup.localeCompare(b.staffGroup) || a.shiftName.localeCompare(b.shiftName));

      const overallActiveMasteryPct = breakdown.length > 0
        ? Math.round(breakdown.reduce((acc, x) => acc + x.avgActiveMasteryPct * x.effectiveCount, 0) / Math.max(1, totalEffectiveCount))
        : 0;

      const compactSummary = breakdown.map(b => ({
        組別: b.staffGroup,
        班別: b.shiftName,
        編制: b.headcount,
        在職幹部: b.cadreCount,
        在職現場人員: b.fieldStaffCount,
        留停請假: b.leaveCount,
        留停明細: b.leaveNames,
        實際有效人力: b.effectiveCount,
        該組平均掌握度: `${b.avgActiveMasteryPct}%`,
        戰力值: b.powerIndex,
        風險等級: b.riskLevel,
        無人會做技能: b.zeroSkills.slice(0, 6),
        僅1人會做單點斷層: b.singleSkills.slice(0, 6),
        建議培訓對象: b.crossTrainCandidates.map(c => `${c.name}[${c.jobTitle}](${c.pct}%)補學[${c.missingPriority.join('、')}]`)
      }));

      let aiNarrative = '';
      let aiEngine = 'local-expert';
      const apiKey = await getGeminiApiKey();

      if (apiKey && breakdown.length > 0) {
        const prompt = `你是一位資深的電商物流中心（PChome 林口倉/3PL）現場人資與作業排班顧問。請根據以下【${warehouse}】各組各班的人員職務（幹部與現場人員的組掌握度皆以該組全部項目為分母，因此現場人員 % 數較低屬正常現象，可藉此評估儲備幹部潛力）、能力與狀態備註統計數據，產出一份專業、具體、可直接用於主管會議的「人力值與排班風險分析報表」（使用繁體中文，條列清晰，避免空泛廢話）：

分析數據：
${JSON.stringify(compactSummary, null, 2)}

請依照以下四個標題輸出（使用純文字與項目符號，方便主管直接複製貼上）：
1. 【整體戰力與有效人力總評】
2. 【高風險班別與單點技能斷層預警】（區分現場技能缺口與幹部職能缺口，點名具體組別與班別）
3. 【留職停薪／請假折損與跨班支援調度建議】
4. 【本週優先交叉訓練（多能工）培育名單】（現場人員優先補齊現場缺口、高掌握度現場人員可列為儲備幹部培訓）`;

        try {
          aiNarrative = await callGeminiTextApi(apiKey, prompt);
          aiEngine = 'gemini-2.5-flash';
        } catch (aiErr) {
          console.error('Gemini API 呼叫失敗，改用本地智慧診斷引擎:', aiErr.message);
        }
      }

      if (!aiNarrative) {
        const highRisks = breakdown.filter(b => b.riskLevel === '高風險');
        const leaveSlots = breakdown.filter(b => b.leaveCount > 0);
        const lines = [];
        lines.push(`1. 【整體戰力與有效人力總評】`);
        lines.push(`• 【${warehouse}】目前編制共 ${totalHeadcount} 人，扣除留停/長假 ${totalLeaveCount} 人後，實際可排班有效人力為 ${totalEffectiveCount} 人；該組有效平均掌握度為 ${overallActiveMasteryPct}%，總戰力指數 ${totalPowerScoreSum.toFixed(1)} 分。`);
        lines.push(``);
        lines.push(`2. 【高風險班別與單點技能斷層預警】`);
        if (highRisks.length === 0) {
          lines.push(`• 目前各組各班皆具備基礎作業人力，無嚴重停擺級斷層，仍建議持續追蹤單人技能項目。`);
        } else {
          highRisks.slice(0, 6).forEach(hr => {
            const gapInfo = hr.zeroSkills.length > 0
              ? `無人會做：[${hr.zeroSkills.slice(0, 4).join('、')}]`
              : (hr.singleSkills.length > 0 ? `僅1人會做：[${hr.singleSkills.slice(0, 4).join('、')}]` : `該組平均掌握度僅 ${hr.avgActiveMasteryPct}%`);
            lines.push(`• ⚠️ ${hr.staffGroup}（${hr.shiftName}）：有效人力 ${hr.effectiveCount} 人（幹部 ${hr.cadreCount} / 現場 ${hr.fieldStaffCount}），${gapInfo}，請假時極易造成作業瓶頸。`);
          });
        }
        lines.push(``);
        lines.push(`3. 【留職停薪／請假折損與跨班支援調度建議】`);
        if (leaveSlots.length === 0) {
          lines.push(`• 目前無留職停薪或長假折損紀錄，各班編制完整；建議由高掌握度班別支援尖峰時段。`);
        } else {
          leaveSlots.forEach(ls => {
            lines.push(`• ${ls.staffGroup}（${ls.shiftName}）有 ${ls.leaveCount} 人異動（${ls.leaveNames.join('、')}），實際人力降至 ${ls.effectiveCount} 人，建議從同組其他班別調派熟手支援。`);
          });
        }
        lines.push(``);
        lines.push(`4. 【本週優先交叉訓練（多能工）培育名單】`);
        const allCands = breakdown.flatMap(b => b.crossTrainCandidates.map(c => ({ ...c, group: b.staffGroup, shift: b.shiftName })));
        if (allCands.length === 0) {
          lines.push(`• 建議各組幹部針對「僅 1 人會做」的作業項目，指定 1~2 名日班或夜班資深人員進行跟班訓練。`);
        } else {
          allCands.slice(0, 6).forEach(c => {
            lines.push(`• ${c.group}（${c.shift}）${c.name}[${c.jobTitle}]（該組掌握度 ${c.pct}%）：建議優先補訓「${c.missingPriority.join('、')}」，消除單點斷層風險。`);
          });
        }
        aiNarrative = lines.join('\n');
      }

      res.json({
        success: true,
        engine: aiEngine,
        generatedAt: new Date().toLocaleString('zh-TW', { hour12: false }),
        summary: {
          warehouse,
          targetGroup,
          totalHeadcount,
          totalLeaveCount,
          totalEffectiveCount,
          overallActiveMasteryPct,
          totalPowerScore: Number(totalPowerScoreSum.toFixed(1)),
          highRiskSlotsCount
        },
        breakdown,
        aiNarrative
      });
    } catch (err) {
      res.status(500).json({ success: false, message: '產生人力值分析報表失敗：' + err.message });
    }
  });

  router.runDailyAutoBackup = async () => {
    return await ensureDailyAutoSnapshot(null, true);
  };

  return router;
};