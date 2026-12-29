// routes/storage/storageRulesRoutes.js
module.exports = function mountRulesRoutes(router, db, h) {
  // 0. 讀取 / 儲存參數設定
  router.get('/mode-settings', (req, res) => {
    h.ensureTables(() => {
      h.getModeSettings((settings) => {
        res.json({ success: true, settings });
      });
    });
  });

  router.post('/mode-settings/save', h.requireSysAdmin, (req, res) => {
    const incoming = req.body.settings || {};
    const cleanGroups = Array.isArray(incoming.sku_groups)
      ? incoming.sku_groups
          .filter(g => g && String(g.name || '').trim())
          .map(g => ({
            name: String(g.name).trim(),
            skus: Array.from(new Set((Array.isArray(g.skus) ? g.skus : []).map(s => String(s).trim()).filter(Boolean)))
          }))
      : h.DEFAULT_SKU_GROUPS;

    const validWpTypes = ['START', 'PACK_SMALL', 'PACK_LARGE', 'STAGING', 'CROSS_ZONE', 'ELEVATOR'];
    const cleanWaypoints = Array.isArray(incoming.waypoint_nodes)
      ? incoming.waypoint_nodes
          .filter(w => w && String(w.name || '').trim())
          .map((w, idx) => ({
            id: String(w.id || `wp_${Date.now()}_${idx}`),
            type: validWpTypes.includes(w.type) ? w.type : 'STAGING',
            name: String(w.name).trim(),
            floor: String(w.floor || '7F').trim(),
            zoneId: String(w.zoneId || '7F-B').trim(),
            side: String(w.side || '').trim(),
            area: String(w.area || '').trim(),
            x: Number(Number(w.x || 0).toFixed(2)),
            y: Number(Number(w.y || 0).toFixed(2)),
            targetFloors: Array.isArray(w.targetFloors) ? w.targetFloors.map(String) : [],
            dwellSec: Math.max(0, Math.round(Number(w.dwellSec || 0)))
          }))
      : [];

    const validRouteTypes = ['SMALL', 'LARGE', 'SHORTCUT', 'REPLENISH', 'GENERAL'];
    const cleanRoutes = Array.isArray(incoming.picking_routes)
      ? incoming.picking_routes
          .filter(rt => rt && Array.isArray(rt.points) && rt.points.length >= 2)
          .map((rt, idx) => ({
            id: String(rt.id || `rt_${Date.now()}_${idx}`),
            name: String(rt.name || `撿貨路線 #${idx + 1}`).trim(),
            floor: String(rt.floor || '7F').trim(),
            zoneId: String(rt.zoneId || '7F-A').trim(),
            routeType: validRouteTypes.includes(rt.routeType) ? rt.routeType : 'GENERAL',
            order: rt.routeType === 'SHORTCUT' ? null : (Number.isFinite(Number(rt.order)) && Number(rt.order) > 0 ? Number(rt.order) : null),
            color: String(rt.color || '#38bdf8'),
            oneWay: rt.routeType === 'SHORTCUT' ? false : rt.oneWay !== false,
            points: rt.points.map(p => ({
              x: Number(Number(p.x || 0).toFixed(2)),
              y: Number(Number(p.y || 0).toFixed(2))
            }))
          }))
      : [];

    const lowMax = Math.max(1, Math.min(99, Number(incoming.health_low_max ?? 40)));
    const tightMin = Math.max(lowMax + 1, Math.min(100, Number(incoming.health_tight_min ?? 85)));
    const overloadMin = Math.max(tightMin, Number(incoming.health_overload_min ?? 100));

    const t1Max = Math.max(10, Number(incoming.tier_t1_max ?? 60));
    const t2Max = Math.max(t1Max + 1, Number(incoming.tier_t2_max ?? 120));
    const t3Max = Math.max(t2Max + 1, Number(incoming.tier_t3_max ?? 180));

    const clean = {
      mode: ['CAT_TRADE', 'SALES_TRADE', 'CAT_SALES_TRADE'].includes(incoming.mode) ? incoming.mode : 'CAT_TRADE',
      tierA_min: Math.max(1, Number(incoming.tierA_min || 50)),
      tierB_min: Math.max(1, Number(incoming.tierB_min || 10)),
      tierC_min: Math.max(1, Number(incoming.tierC_min || 1)),
      health_low_max: lowMax,
      health_tight_min: tightMin,
      health_overload_min: overloadMin,
      tier_t1_max: t1Max,
      tier_t2_max: t2Max,
      tier_t3_max: t3Max,
      walk_speed_mps: Math.max(0.2, Math.min(5, Number(incoming.walk_speed_mps ?? 1.1))),
      pick_sec_per_item: Math.max(0, Math.min(300, Number(incoming.pick_sec_per_item ?? 12))),
      elev_sec_7F: Math.max(0, Number(incoming.elev_sec_7F ?? 0)),
      elev_sec_6F: Math.max(0, Number(incoming.elev_sec_6F ?? 135)),
      elev_sec_8F: Math.max(0, Number(incoming.elev_sec_8F ?? 135)),
      elev_sec_4F: Math.max(0, Number(incoming.elev_sec_4F ?? 225)),
      elev_sec_3F: Math.max(0, Number(incoming.elev_sec_3F ?? 270)),
      elev_sec_2F: Math.max(0, Number(incoming.elev_sec_2F ?? 315)),
      elev_sec_1F: Math.max(0, Number(incoming.elev_sec_1F ?? 360)),
      route_calc_mode: incoming.route_calc_mode === 'LOOP' ? 'LOOP' : 'TRIP',
      waypoint_nodes: cleanWaypoints,
      picking_routes: cleanRoutes,
      agv_single_sku_per_slot: incoming.agv_single_sku_per_slot !== false,
      agv_slot_cf: Math.max(0.5, Number(incoming.agv_slot_cf ?? 7.1)),
      drawer_slot_cf: Math.max(0.2, Number(incoming.drawer_slot_cf ?? 1.8)),
      heavy_slot_cf: Math.max(1, Number(incoming.heavy_slot_cf ?? 39.8)),
      slot_fill_rate_pct: Math.min(100, Math.max(20, Number(incoming.slot_fill_rate_pct ?? 80))),
      sku_groups: cleanGroups
    };
    db.run(
      `INSERT INTO system_config (config_key, config_value) VALUES ('storage_accuracy_mode_settings', ?)
       ON CONFLICT(config_key) DO UPDATE SET config_value = EXCLUDED.config_value`,
      [JSON.stringify(clean)],
      (err) => {
        if (err) return res.status(500).json({ success: false, message: err.message });
        h.invalidateCache('REPORT');
        res.json({ success: true, settings: clean, message: '🎉 參數設定（動線點位/路線、電梯時間、T1~T4分級門檻、儲位格數規則與專區）已儲存！' });
      }
    );
  });

  // 0.3 讀取 / 儲存類別定義對照表
  router.get('/category-definitions', (req, res) => {
    h.ensureTables(() => {
      h.getCategoryDefinitions((definitions) => {
        res.json({ success: true, count: definitions.length, definitions });
      });
    });
  });

  router.post('/category-definitions/save', h.requireSysAdmin, (req, res) => {
    const rows = Array.isArray(req.body.definitions) ? req.body.definitions : [];
    const defaultCatMap = new Map(h.DEFAULT_CATEGORIES_CATALOG.map(c => [c.cat_code, c.cat_name]));
    const cleaned = rows
      .filter(r => r && (r.zone_id || r.cat_code || r.zone_name || r.cat_name))
      .map(r => {
        const zId = String(r.zone_id || r['區編'] || '').trim();
        const cCode = String(r.cat_code || r['大區編'] || zId.slice(0, 2)).trim();
        const cName = String(r.cat_name || r['大區名'] || defaultCatMap.get(cCode) || '').trim();
        return {
          vol: String(r.vol || r['材積'] || '').trim(),
          floor: String(r.floor || r['樓層'] || '').trim(),
          zone_id: zId,
          zone_name: String(r.zone_name || r['區名'] || '').trim(),
          cat_code: cCode,
          cat_name: cName
        };
      });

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

    h.ensureTables(() => {
      db.run(
        `INSERT INTO system_config (config_key, config_value) VALUES ('storage_category_definitions', ?)
         ON CONFLICT(config_key) DO UPDATE SET config_value = EXCLUDED.config_value`,
        [JSON.stringify(cleaned)],
        (err) => {
          if (err) return res.status(500).json({ success: false, message: err.message });
          h.invalidateCache('ALL');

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

  // 0.5 取得下拉選單選項（帶記憶體快取）
  router.get('/lookup-options', (req, res) => {
    const cached = h.getCachedLookup();
    if (cached && req.query.force !== '1') {
      return res.json(cached);
    }

    h.ensureTables(() => {
      h.getCategoryDefinitions((catDefs) => {
        h.loadAuditRecordsWithSales((err, records) => {
          if (err) return res.status(500).json({ success: false, message: err.message });
          const skuMap = new Map();
          const zoneMap = new Map();
          const catMap = new Map();

          h.DEFAULT_CATEGORIES_CATALOG.forEach(c => {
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

          const payload = {
            success: true,
            categoryDefCount: (catDefs || []).length,
            skus: Array.from(skuMap.values()).sort((a, b) => a.sku_id.localeCompare(b.sku_id)),
            zones: Array.from(zoneMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
            categories: Array.from(catMap.values()).sort((a, b) => a.label.localeCompare(b.label))
          };
          h.setCachedLookup(payload);
          res.json(payload);
        });
      });
    });
  });

  // 1. 取得所有儲位擺放規則
  router.get('/rules', (req, res) => {
    h.ensureTables(() => {
      h.getUnitCfCatalog((unitCfCatalog) => {
        db.all(`SELECT * FROM storage_placement_rules ORDER BY floor ASC, x_start ASC, y_start ASC, id ASC`, [], (err, rows) => {
          if (err) return res.status(500).json({ success: false, message: err.message });
          const rules = (rows || []).map(r => {
            let cats = [], vols = [], tiers = [];
            try { cats = JSON.parse(r.allowed_categories || '[]'); } catch (e) {}
            try { vols = JSON.parse(r.allowed_volumes || '[]'); } catch (e) {}
            try { tiers = JSON.parse(r.allowed_sales_tiers || '[]'); } catch (e) {}
            const targets = h.parseRuleAllowedTargets(r);
            const zoneRole = h.VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK';
            return {
              ...r,
              allowed_categories: cats,
              allowed_targets: targets,
              allowed_volumes: vols,
              allowed_sales_tiers: tiers,
              rack_length_m: Number(r.rack_length_m || 20),
              walk_distance_m: Number(r.walk_distance_m || 0),
              round_trip_sec: Math.round(Number(r.round_trip_sec || 0)),
              max_cubic_feet: Number(r.max_cubic_feet || 0),
              rack_grid_count: Number(r.rack_grid_count || 0),
              sub_storage_type: String(r.sub_storage_type || ''),
              sub_rack_grid_count: Number(r.sub_rack_grid_count || 0),
              zone_role: zoneRole,
              enabled: r.enabled === 1
            };
          });
          res.json({ success: true, rules, unitCfCatalog });
        });
      });
    });
  });

  // 2. 儲存 / 更新單條規則
  router.post('/rules/save', h.requireSysAdmin, (req, res) => {
    const rule = req.body.rule;
    if (!rule || !rule.zone_name || !rule.floor || !rule.x_start) {
      return res.status(400).json({ success: false, message: '請填寫區域名稱、樓層與 X 軸排號' });
    }
    h.getUnitCfCatalog((unitCfCatalog) => {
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
      const walkDistM = Math.max(0, Number(rule.walk_distance_m || 0));
      const roundTripSec = Math.max(0, Math.round(Number(rule.round_trip_sec || 0)));
      const zoneRole = h.VALID_ZONE_ROLES.includes(rule.zone_role) ? rule.zone_role : 'PICK';
      const storageType = String(rule.storage_type || '').trim();
      const mainGridCount = Math.max(0, Math.round(Number(rule.rack_grid_count || 0)));
      const subStorageType = String(rule.sub_storage_type || '').trim();
      const subGridCount = subStorageType ? Math.max(0, Math.round(Number(rule.sub_rack_grid_count || 0))) : 0;

      const resolvedMaxCf = h.computeRuleMaxCubicFeet(
        {
          floor: rule.floor,
          area: rule.area || '',
          storage_type: storageType,
          rack_grid_count: mainGridCount,
          sub_storage_type: subStorageType,
          sub_rack_grid_count: subGridCount,
          max_cubic_feet: rule.max_cubic_feet
        },
        unitCfCatalog
      );
      const enabledInt = rule.enabled !== false ? 1 : 0;

      if (rule.id) {
        db.run(`
          UPDATE storage_placement_rules SET
            zone_name = ?, floor = ?, storage_type = ?, area = ?,
            x_start = ?, x_end = ?, y_start = ?, y_end = ?,
            layer_start = ?, layer_end = ?,
            allowed_trade = ?, allowed_categories = ?, allowed_targets = ?, allowed_volumes = ?, allowed_sales_tiers = ?,
            rack_length_m = ?, walk_distance_m = ?, round_trip_sec = ?, max_cubic_feet = ?, rack_grid_count = ?, sub_storage_type = ?, sub_rack_grid_count = ?,
            zone_role = ?, enabled = ?, remark = ?
          WHERE id = ?
        `, [
          rule.zone_name, rule.floor, storageType, rule.area || '',
          xStart, xEnd,
          String(rule.y_start || '001').padStart(3, '0'), String(rule.y_end || '999').padStart(3, '0'),
          String(rule.layer_start || 'A').toUpperCase(), String(rule.layer_end || 'Z').toUpperCase(),
          rule.allowed_trade || 'ALL', catsJson, targetsJson, volsJson, tiersJson,
          rackLen, walkDistM, roundTripSec, resolvedMaxCf, mainGridCount, subStorageType, subGridCount,
          zoneRole, enabledInt, rule.remark || '', rule.id
        ], (err) => {
          if (err) return res.status(500).json({ success: false, message: err.message });
          h.invalidateCache('REPORT');
          res.json({ success: true, max_cubic_feet: resolvedMaxCf });
        });
      } else {
        db.run(`
          INSERT INTO storage_placement_rules
          (zone_name, floor, storage_type, area, x_start, x_end, y_start, y_end, layer_start, layer_end, allowed_trade, allowed_categories, allowed_targets, allowed_volumes, allowed_sales_tiers, rack_length_m, walk_distance_m, round_trip_sec, max_cubic_feet, rack_grid_count, sub_storage_type, sub_rack_grid_count, zone_role, enabled, remark, sort_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 999)
        `, [
          rule.zone_name, rule.floor, storageType, rule.area || '',
          xStart, xEnd,
          String(rule.y_start || '001').padStart(3, '0'), String(rule.y_end || '999').padStart(3, '0'),
          String(rule.layer_start || 'A').toUpperCase(), String(rule.layer_end || 'Z').toUpperCase(),
          rule.allowed_trade || 'ALL', catsJson, targetsJson, volsJson, tiersJson,
          rackLen, walkDistM, roundTripSec, resolvedMaxCf, mainGridCount, subStorageType, subGridCount,
          zoneRole, enabledInt, rule.remark || ''
        ], function(err) {
          if (err) return res.status(500).json({ success: false, message: err.message });
          h.invalidateCache('REPORT');
          res.json({ success: true, id: this.lastID, max_cubic_feet: resolvedMaxCf });
        });
      }
    });
  });

  // 3. 把「區間規則」展開成單條 X 軸
  router.post('/rules/expand', h.requireSysAdmin, (req, res) => {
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
          const xList = h.expandXRange(r.x_start, r.x_end);
          if (xList.length <= 1) return;

          db.run(`DELETE FROM storage_placement_rules WHERE id = ?`, [r.id]);
          xList.forEach((xCode, idx) => {
            db.run(`
              INSERT INTO storage_placement_rules
              (zone_name, floor, storage_type, area, x_start, x_end, y_start, y_end, layer_start, layer_end, allowed_trade, allowed_categories, allowed_targets, allowed_volumes, allowed_sales_tiers, rack_length_m, walk_distance_m, round_trip_sec, max_cubic_feet, rack_grid_count, sub_storage_type, sub_rack_grid_count, zone_role, enabled, remark, sort_order)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
              `${r.zone_name}-${xCode}`, r.floor, r.storage_type, r.area,
              xCode, xCode, r.y_start, r.y_end, r.layer_start, r.layer_end,
              r.allowed_trade, r.allowed_categories, r.allowed_targets || '[]', r.allowed_volumes, r.allowed_sales_tiers || '[]',
              Number(r.rack_length_m || 20), Number(r.walk_distance_m || 0), Math.round(Number(r.round_trip_sec || 0)), Number(r.max_cubic_feet || 0),
              Number(r.rack_grid_count || 0), String(r.sub_storage_type || ''), Number(r.sub_rack_grid_count || 0),
              r.zone_role || 'PICK', r.enabled, r.remark,
              (r.sort_order || 0) + idx
            ]);
            expandedCount++;
          });
        });
        db.run('COMMIT', (cErr) => {
          if (cErr) return res.status(500).json({ success: false, message: cErr.message });
          h.invalidateCache('REPORT');
          res.json({ success: true, expandedCount, message: `🎉 已成功展開為 ${expandedCount} 條獨立 X 軸排號規則！` });
        });
      });
    });
  });

  // 4. 刪除單條規則
  router.post('/rules/delete', h.requireSysAdmin, (req, res) => {
    const { id } = req.body;
    db.run(`DELETE FROM storage_placement_rules WHERE id = ?`, [id], (err) => {
      if (err) return res.status(500).json({ success: false, message: err.message });
      h.invalidateCache('REPORT');
      res.json({ success: true });
    });
  });

  // 4.5 批次刪除多條規則
  router.post('/rules/batch-delete', h.requireSysAdmin, (req, res) => {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    if (ids.length === 0) {
      return res.status(400).json({ success: false, message: '未選擇任何要刪除的規則' });
    }
    const placeholders = ids.map(() => '?').join(',');
    db.run(`DELETE FROM storage_placement_rules WHERE id IN (${placeholders})`, ids, function(err) {
      if (err) return res.status(500).json({ success: false, message: err.message });
      h.invalidateCache('REPORT');
      res.json({ success: true, deletedCount: this.changes, message: `🗑️ 已成功批次刪除 ${this.changes} 條規則！` });
    });
  });

  // 8. 一鍵自動學習
  router.post('/rules/auto-suggest', h.requireSysAdmin, (req, res) => {
    h.ensureTables(() => {
      h.getModeSettings((settings) => {
        db.all(`SELECT * FROM storage_placement_rules WHERE zone_role != 'CLOSED'`, [], (rErr, rules) => {
          h.loadAuditRecordsWithSales((dErr, records) => {
            if (!records || records.length === 0) {
              return res.status(400).json({ success: false, message: '請先匯入一份 80 庫 CSV 資料，系統才能自動分析各區分布！' });
            }

            const zoneCatCounts = {};
            const zoneTierCounts = {};

            records.forEach(rec => {
              const matched = h.matchRuleForRecord(rec, rules);
              if (matched) {
                if (rec.cat_code || rec.cat_name) {
                  const tok = `CAT:${rec.cat_code || ''}|${rec.cat_name || ''}`;
                  if (!zoneCatCounts[matched.id]) zoneCatCounts[matched.id] = {};
                  zoneCatCounts[matched.id][tok] = (zoneCatCounts[matched.id][tok] || 0) + 1;
                }
                const tier = h.classifySalesTier(rec.monthly_sales, settings);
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
                h.invalidateCache('REPORT');
                res.json({ success: true, message: '🎉 已根據目前 80 庫實際分布自動填入各開放區段主要大區與月銷級距！' });
              });
            });
          });
        });
      });
    });
  });
};