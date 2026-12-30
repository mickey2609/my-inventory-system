// routes/storage/storageAuditRoutes.js
module.exports = function mountAuditRoutes(router, db, h) {
  // 5. 接收前端分批上傳的 80 庫 CSV 明細快照（含 F 欄庫齡 age）
  router.post('/audit/upload-chunk', h.requireSysAdmin, (req, res) => {
    const { batchId, isFirstChunk, rows } = req.body;
    if (!batchId || !Array.isArray(rows)) {
      return res.status(400).json({ success: false, message: '無效的上傳批次資料' });
    }

    h.ensureTables(() => {
      db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        if (isFirstChunk) {
          db.run(`DELETE FROM storage_audit_records`);
        }
        const stmt = db.prepare(`
          INSERT INTO storage_audit_records
          (batch_id, sku_id, sku_name, trade_type, bin_code, qty, age, floor, area, storage_type, cat_code, cat_name, zone_id, zone_name, vol_type, volume_type, total_cubic_feet, monthly_sales, pick_days_m, note)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        rows.forEach(r => {
          stmt.run(
            batchId,
            r.sku_id || '',
            r.sku_name || '',
            r.trade_type || '',
            r.bin_code || '',
            Number(r.qty || 0),
            Number(r.age || 0),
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
            h.invalidateCache('ALL');
            res.json({ success: true, inserted: rows.length });
          });
        });
      });
    });
  });

  // 5.5 按需查詢單一段儲位內的全部存放商品明細（含庫齡 age 與 FIFO 混放標記）
  router.get('/segment-items', (req, res) => {
    const floor = String(req.query.floor || '').trim();
    const xStart = String(req.query.x_start || '').trim().toUpperCase();
    const xEnd = String(req.query.x_end || xStart).trim().toUpperCase();
    const rawY1 = parseInt(req.query.y_start || '0', 10);
    const rawY2 = parseInt(req.query.y_end || '999', 10);
    const yStart = Math.min(Number.isNaN(rawY1) ? 0 : rawY1, Number.isNaN(rawY2) ? 999 : rawY2);
    const yEnd = Math.max(Number.isNaN(rawY1) ? 0 : rawY1, Number.isNaN(rawY2) ? 999 : rawY2);
    const layerStart = String(req.query.layer_start || 'A').trim().toUpperCase();
    const layerEnd = String(req.query.layer_end || 'Z').trim().toUpperCase();

    if (!xStart) {
      return res.status(400).json({ success: false, message: '缺少 X 軸排號參數' });
    }

    h.ensureTables(() => {
      h.getModeSettings((settings) => {
        h.loadAuditRecordsWithSales((err, records) => {
          if (err) return res.status(500).json({ success: false, message: err.message });

          const binSkuAges = new Map();
          (records || []).forEach(rec => {
            const b = String(rec.bin_code || '').trim().toUpperCase();
            const s = String(rec.sku_id || '').trim();
            if (!b || !s) return;
            const k = `${b}|${s}`;
            if (!binSkuAges.has(k)) binSkuAges.set(k, new Set());
            binSkuAges.get(k).add(Number(rec.age || 0));
          });

          const is5CharRule = xStart.length >= 5 || xEnd.length >= 5;
          const matchedItems = [];
          let totalQty = 0;
          let totalCf = 0;
          let fifoMixedCount = 0;

          (records || []).forEach(rec => {
            const parsed = h.parseBinCode(rec.bin_code);
            if (!parsed) return;

            if (floor) {
              const rf = floor;
              const df = String(rec.floor || '').trim();
              const is2FMatch = rf.startsWith('2F') && (df.startsWith('2F') || (!df && parsed.x.startsWith('C2'))) &&
                (rf === '2F' || df === '2F' || !df || df.startsWith(rf) || rf.startsWith(df));
              if (rf !== df && !is2FMatch) return;
            }

            const targetX = is5CharRule ? parsed.subX : parsed.x;
            if (!h.compareX(targetX, xStart, xEnd)) return;

            if (!is5CharRule) {
              if (parsed.y < yStart || parsed.y > yEnd) return;
            }
            if (layerStart && layerEnd) {
              if (parsed.layer < layerStart || parsed.layer > layerEnd) return;
            }

            const qty = Number(rec.qty || 0);
            const age = Number(rec.age || 0);
            const itemTotalCf = Number(rec.total_cubic_feet || 0);
            const unitCf = qty > 0 ? Number((itemTotalCf / qty).toFixed(4)) : 0;
            const tier = h.classifySalesTier(rec.monthly_sales, settings);

            const cleanBin = String(rec.bin_code || '').trim().toUpperCase();
            const cleanSku = String(rec.sku_id || '').trim();
            const agesSet = binSkuAges.get(`${cleanBin}|${cleanSku}`);
            const isFifoMixed = Boolean(agesSet && agesSet.size > 1);
            if (isFifoMixed) fifoMixedCount++;

            totalQty += qty;
            totalCf += itemTotalCf;

            matchedItems.push({
              sku_id: cleanSku,
              sku_name: rec.sku_name || '',
              trade_type: rec.trade_type || '',
              bin_code: cleanBin,
              qty,
              age,
              fifo_mixed: isFifoMixed,
              fifo_ages_text: isFifoMixed ? Array.from(agesSet).sort((a, b) => a - b).join(' / ') + '天' : '',
              unit_cubic_feet: unitCf,
              total_cubic_feet: Number(itemTotalCf.toFixed(2)),
              cat_code: rec.cat_code || '',
              cat_name: rec.cat_name || '',
              zone_id: rec.zone_id || '',
              zone_name: rec.zone_name || '',
              volume_type: rec.volume_type || rec.vol_type || '',
              monthly_sales: Number(rec.monthly_sales || 0),
              sales_tier: tier,
              sales_tier_label: h.formatTierLabel(tier)
            });
          });

          matchedItems.sort((a, b) => b.total_cubic_feet - a.total_cubic_feet || b.qty - a.qty || a.bin_code.localeCompare(b.bin_code));

          res.json({
            success: true,
            summary: {
              itemCount: matchedItems.length,
              totalQty,
              totalCf: Number(totalCf.toFixed(2)),
              fifoMixedCount
            },
            items: matchedItems
          });
        });
      });
    });
  });

  // 5.8 平面圖「規劃模擬模式」需求彙總 API
  router.get('/planning-demand', (req, res) => {
    h.ensureTables(() => {
      h.getUnitCfCatalog((unitCfCatalog) => {
        h.loadAuditRecordsWithSales((err, records) => {
          if (err) return res.status(500).json({ success: false, message: err.message });

          const batchMap = new Map();
          (records || []).forEach(rec => {
            const cCode = String(rec.cat_code || '').trim() || '未分類';
            const cName = String(rec.cat_name || cCode).trim();
            const zId = String(rec.zone_id || '').trim() || '未編碼';
            const zName = String(rec.zone_name || zId).trim();
            const sku = String(rec.sku_id || '').trim();
            const age = Number(rec.age || 0);
            const vol = String(rec.volume_type || rec.vol_type || '小材積').trim() || '小材積';
            const cf = Number(rec.total_cubic_feet || 0);
            const qty = Number(rec.qty || 0);
            const sales = Number(rec.monthly_sales || 0);
            const fl = String(rec.floor || '未知').trim();

            const bKey = `${cCode}|${zId}|${sku}|${age}`;
            if (!batchMap.has(bKey)) {
              batchMap.set(bKey, {
                cat_code: cCode,
                cat_name: cName,
                zone_id: zId,
                zone_name: zName,
                sku_id: sku,
                age,
                vol_type: vol,
                cf: 0,
                qty: 0,
                sales: 0,
                floors: {}
              });
            }
            const b = batchMap.get(bKey);
            b.cf += cf;
            b.qty += qty;
            b.sales = Math.max(b.sales, sales);
            b.floors[fl] = (b.floors[fl] || 0) + cf;
          });

          const catAgg = new Map();
          const zoneAgg = new Map();

          batchMap.forEach(b => {
            const refGridCf = b.vol_type.includes('超大') ? 45.5 : (b.vol_type.includes('大') ? 31.3 : 7.1);
            const requiredSlots = b.cf > 0 ? Math.max(1, Math.ceil(b.cf / refGridCf)) : 1;
            const fifoPlanningCf = Number(Math.max(b.cf * 1.15, requiredSlots * refGridCf * 0.65).toFixed(1));

            const cKey = b.cat_code;
            if (!catAgg.has(cKey)) {
              catAgg.set(cKey, {
                token: `CAT:${b.cat_code}|${b.cat_name}`,
                type: 'CAT',
                code: b.cat_code,
                name: b.cat_name,
                label: `${b.cat_code}-${b.cat_name}`,
                skuSet: new Set(),
                batchCount: 0,
                rawCf: 0,
                fifoRequiredCf: 0,
                requiredSlots: 0,
                totalQty: 0,
                monthlySales: 0,
                floors: {}
              });
            }
            const ca = catAgg.get(cKey);
            ca.skuSet.add(b.sku_id);
            ca.batchCount++;
            ca.rawCf += b.cf;
            ca.fifoRequiredCf += fifoPlanningCf;
            ca.requiredSlots += requiredSlots;
            ca.totalQty += b.qty;
            ca.monthlySales += b.sales;
            Object.entries(b.floors).forEach(([fl, fcf]) => {
              ca.floors[fl] = (ca.floors[fl] || 0) + fcf;
            });

            const zKey = `${b.zone_id}|${b.zone_name}`;
            if (!zoneAgg.has(zKey)) {
              zoneAgg.set(zKey, {
                token: `ZONE:${b.zone_id}|${b.zone_name}`,
                type: 'ZONE',
                code: b.zone_id,
                name: b.zone_name,
                catCode: b.cat_code,
                catName: b.cat_name,
                label: `${b.zone_id}-${b.zone_name}`,
                skuSet: new Set(),
                batchCount: 0,
                rawCf: 0,
                fifoRequiredCf: 0,
                requiredSlots: 0,
                totalQty: 0,
                monthlySales: 0,
                floors: {}
              });
            }
            const za = zoneAgg.get(zKey);
            za.skuSet.add(b.sku_id);
            za.batchCount++;
            za.rawCf += b.cf;
            za.fifoRequiredCf += fifoPlanningCf;
            za.requiredSlots += requiredSlots;
            za.totalQty += b.qty;
            za.monthlySales += b.sales;
            Object.entries(b.floors).forEach(([fl, fcf]) => {
              za.floors[fl] = (za.floors[fl] || 0) + fcf;
            });
          });

          const formatList = (mapObj) => Array.from(mapObj.values()).map(x => ({
            token: x.token,
            type: x.type,
            code: x.code,
            name: x.name,
            catCode: x.catCode || x.code,
            catName: x.catName || x.name,
            label: x.label,
            skuCount: x.skuSet.size,
            batchCount: x.batchCount,
            rawCf: Number(x.rawCf.toFixed(1)),
            fifoRequiredCf: Number(x.fifoRequiredCf.toFixed(1)),
            requiredSlots: x.requiredSlots,
            totalQty: x.totalQty,
            monthlySales: Math.round(x.monthlySales),
            mainFloor: Object.entries(x.floors).sort((a, b) => b[1] - a[1])[0]?.[0] || '-'
          })).sort((a, b) => b.fifoRequiredCf - a.fifoRequiredCf);

          res.json({
            success: true,
            categories: formatList(catAgg),
            zones: formatList(zoneAgg),
            unitCfCatalog
          });
        });
      });
    });
  });

  // 6. 依據順位計算準確率（口徑 B：總筆數為分母，但獨立列出免稽核筆數與「未稽核明細 unAudited」）
  router.get('/audit/report', (req, res) => {
    const force = req.query.force === '1' || req.query.force === 'true';
    const isExportAll = req.query.export === '1' || req.query.export === 'true';

    h.ensureTables(() => {
      h.getModeSettings((settings) => {
        const activeMode = req.query.mode || settings.mode || 'CAT_TRADE';

        if (!force && !isExportAll) {
          const cached = h.getCachedReport(activeMode);
          if (cached) {
            return res.json(cached);
          }
        }

        h.getCategoryDefinitions((catDefs) => {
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
                const targets = h.parseRuleAllowedTargets(r);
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
                  max_cubic_feet: Number(r.max_cubic_feet || 0),
                  zone_role: h.VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
                  _specificity: specificity,
                  _ySpan: ySpan
                };
              }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

              const openRules = rules.filter(r => r.zone_role !== 'CLOSED');
              const { floorHasBaseType, pickBestAvailableOnFloor } = h.buildFloorRackInventory(masterRows || [], openRules);

              h.loadAuditRecordsWithSales((dErr, records) => {
                if (dErr) return res.status(500).json({ success: false, message: dErr.message });

                const totalCount = (records || []).length;
                if (totalCount === 0) {
                  const emptyPayload = {
                    success: true,
                    hasData: false,
                    activeMode,
                    settings,
                    summary: { total: 0, audited: 0, unAuditedCount: 0, passed: 0, auditedPassed: 0, failed: 0, fifoMixedBins: 0, accuracyPct: 0, accuracyFormulaNote: '口徑 B：總筆數為分母（含未設規則免稽核筆數視同合格）' },
                    byTrade: [],
                    byFloor: [],
                    byCategory: [],
                    bySalesTier: [],
                    byZoneRole: [],
                    byXRow: {},
                    bySlot: {},
                    exceptions: [],
                    unAudited: []
                  };
                  if (!isExportAll) h.setCachedReport(activeMode, emptyPayload);
                  return res.json(emptyPayload);
                }

                const binSkuAgeQtyMap = new Map();
                records.forEach(rec => {
                  const b = String(rec.bin_code || '').trim().toUpperCase();
                  const s = String(rec.sku_id || '').trim();
                  if (!b || !s) return;
                  const k = `${b}|${s}`;
                  if (!binSkuAgeQtyMap.has(k)) binSkuAgeQtyMap.set(k, new Map());
                  const ageMap = binSkuAgeQtyMap.get(k);
                  const ageVal = Number(rec.age || 0);
                  ageMap.set(ageVal, (ageMap.get(ageVal) || 0) + Number(rec.qty || 0));
                });

                const fifoMixedBinSet = new Set();
                binSkuAgeQtyMap.forEach((ageMap, k) => {
                  if (ageMap.size > 1) fifoMixedBinSet.add(k);
                });

                let audited = 0, unAuditedCount = 0, passed = 0, auditedPassed = 0, failed = 0;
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
                const byXRowSkuSets = {};
                const bySlotSkuSets = {};
                const exceptions = [];
                const unAudited = [];

                const targetTokenMap = {};
                const tierTargetMap = {};
                const allOpenTargets = [];

                openRules.forEach(r => {
                  const xLabel = r.x_start === r.x_end ? r.x_start : `${r.x_start}~${r.x_end}`;
                  const roleTag = `[${h.formatZoneRoleLabel(r.zone_role)}]`;
                  const areaStr = r.area ? `${r.area}區` : '';
                  const label = `${r.floor} ${areaStr} ${xLabel}${roleTag}${r.allowed_trade !== 'ALL' ? '(' + r.allowed_trade + ')' : ''}`.replace(/\s+/g, ' ');
                  const targetObj = {
                    floor: r.floor || '',
                    area: areaStr,
                    xLabel,
                    baseRackType: h.normalizeBaseRackType(r.storage_type),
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
                  const salesTier = h.classifySalesTier(rec.monthly_sales, settings);
                  const matchedRule = h.matchRuleForRecord(rec, rules);
                  const zoneRole = matchedRule ? matchedRule.zone_role : 'PICK';
                  const itemGroups = skuToGroupsMap.get(String(rec.sku_id || '').trim()) || null;
                  const actualVolJudgment = String(rec.volume_type || '').trim();
                  const recTotalCf = Number(rec.total_cubic_feet || 0);
                  const recQty = Number(rec.qty || 0);

                  const cleanBin = String(rec.bin_code || '').trim().toUpperCase();
                  const cleanSku = String(rec.sku_id || '').trim();
                  const binSkuKey = `${cleanBin}|${cleanSku}`;
                  const isFifoMixed = fifoMixedBinSet.has(binSkuKey);

                  const isClosedZone = zoneRole === 'CLOSED';
                  const ruleTargets = matchedRule ? matchedRule.allowed_targets : [];
                  const hasActiveConstraint = Boolean(
                    isFifoMixed ||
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

                    if (isFifoMixed) {
                      isOk = false;
                      const ageMap = binSkuAgeQtyMap.get(binSkuKey);
                      const detailStr = Array.from(ageMap.entries())
                        .sort((a, b) => a[0] - b[0])
                        .map(([a, q]) => `庫齡${a}天(${q}PCS)`)
                        .join(' 與 ');
                      reasons.push(`⚠️ FIFO 庫齡混放（同儲位混放 ${detailStr}，建議分格存放）`);
                    }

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

                    if (isOk) auditedPassed++;
                  } else {
                    unAuditedCount++;
                    // 收集未稽核明細供查詢原因（畫面預設上限 5000 筆，匯出全部時不限制）
                    if (isExportAll || unAudited.length < 5000) {
                      const unAuditReason = !matchedRule
                        ? '找不到對應啟用規則（未建規則）'
                        : '有配對規則，但借/採、專區/大區、材積、月銷皆設為「不限」';
                      unAudited.push({
                        sku_id: cleanSku,
                        sku_name: rec.sku_name || '',
                        trade_type: rec.trade_type || '',
                        floor: rec.floor || '',
                        area: rec.area || '',
                        bin_code: cleanBin,
                        cat_code: rec.cat_code || '',
                        cat_name: rec.cat_name || '',
                        zone_id: rec.zone_id || '',
                        zone_name: rec.zone_name || '',
                        qty: recQty,
                        total_cubic_feet: Number(recTotalCf.toFixed(2)),
                        monthly_sales: Number(rec.monthly_sales || 0),
                        sales_tier: salesTier,
                        matched_rule_name: matchedRule ? (matchedRule.zone_name || `${matchedRule.x_start}~${matchedRule.x_end}`) : '-',
                        un_audit_reason: unAuditReason
                      });
                    }
                  }

                  const parsed = h.parseBinCode(rec.bin_code);

                  if (isOk) passed++;
                  else {
                    failed++;
                    if (isExportAll || exceptions.length < 5000) {
                      const idealSpec = h.classifyRackSpecByCubicFeet(recTotalCf);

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
                          finalRackType = pickBestAvailableOnFloor(suggestedFloor, recTotalCf, idealSpec);
                        }
                      } else if (defFloor) {
                        suggestedFloor = defFloor;
                        suggestedArea = '依類別定義樓層分配';
                        if (!floorHasBaseType(suggestedFloor, idealSpec.baseType)) {
                          finalRackType = pickBestAvailableOnFloor(suggestedFloor, recTotalCf, idealSpec);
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
                            finalRackType = pickBestAvailableOnFloor(suggestedFloor, recTotalCf, idealSpec);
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
                        total_cubic_feet: Number(recTotalCf.toFixed(2)),
                        monthly_sales: rec.monthly_sales,
                        sales_tier: salesTier,
                        sales_tier_label: h.formatTierLabel(salesTier),
                        floor: rec.floor,
                        area: rec.area,
                        bin_code: rec.bin_code,
                        x_code: parsed ? parsed.x : '',
                        sub_x_code: parsed ? parsed.subX : '',
                        y_code: parsed ? parsed.y : 0,
                        layer_code: parsed ? parsed.layer : '',
                        qty: recQty,
                        age: Number(rec.age || 0),
                        fifo_mixed: isFifoMixed,
                        zone_role: zoneRole,
                        zone_role_label: h.formatZoneRoleLabel(zoneRole),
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
                      const lCode = parsed.layer || 'A';
                      const keys = [parsed.x];
                      if (parsed.subX && parsed.subX !== parsed.x) keys.push(parsed.subX);

                      keys.forEach(kCode => {
                        const xKey = `${baseFloor}|${kCode}`;
                        if (!byXRow[xKey]) {
                          byXRow[xKey] = { total: 0, passed: 0, failed: 0, fifoMixedCnt: 0, borrowCnt: 0, buyCnt: 0, pcs: 0, usedCf: 0, layerPcs: {}, layerCf: {}, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } };
                          byXRowSkuSets[xKey] = { all: new Set(), byLayer: {} };
                        }
                        const xs = byXRow[xKey];
                        const xsSkus = byXRowSkuSets[xKey];
                        xs.total++;
                        xs.pcs += recQty;
                        xs.usedCf = Number((xs.usedCf + recTotalCf).toFixed(2));
                        xs.layerPcs[lCode] = (xs.layerPcs[lCode] || 0) + recQty;
                        xs.layerCf[lCode] = Number(((xs.layerCf[lCode] || 0) + recTotalCf).toFixed(2));
                        if (cleanSku) {
                          xsSkus.all.add(cleanSku);
                          if (!xsSkus.byLayer[lCode]) xsSkus.byLayer[lCode] = new Set();
                          xsSkus.byLayer[lCode].add(cleanSku);
                        }
                        if (isOk) xs.passed++; else xs.failed++;
                        if (isFifoMixed) xs.fifoMixedCnt++;
                        if (rec.trade_type === '借') xs.borrowCnt++;
                        if (rec.trade_type === '採') xs.buyCnt++;
                        if (rec.cat_name) xs.cats[rec.cat_name] = (xs.cats[rec.cat_name] || 0) + 1;
                        xs.tiers[salesTier] = (xs.tiers[salesTier] || 0) + 1;
                      });

                      const slotKey = `${baseFloor}|${parsed.x}|${parsed.y}`;
                      if (!bySlot[slotKey]) {
                        bySlot[slotKey] = { total: 0, passed: 0, failed: 0, fifoMixedCnt: 0, borrowCnt: 0, buyCnt: 0, pcs: 0, usedCf: 0, layerPcs: {}, layerCf: {}, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } };
                        bySlotSkuSets[slotKey] = { all: new Set(), byLayer: {} };
                      }
                      const ss = bySlot[slotKey];
                      const ssSkus = bySlotSkuSets[slotKey];
                      ss.total++;
                      ss.pcs += recQty;
                      ss.usedCf = Number((ss.usedCf + recTotalCf).toFixed(2));
                      ss.layerPcs[lCode] = (ss.layerPcs[lCode] || 0) + recQty;
                      ss.layerCf[lCode] = Number(((ss.layerCf[lCode] || 0) + recTotalCf).toFixed(2));
                      if (cleanSku) {
                        ssSkus.all.add(cleanSku);
                        if (!ssSkus.byLayer[lCode]) ssSkus.byLayer[lCode] = new Set();
                        ssSkus.byLayer[lCode].add(cleanSku);
                      }
                      if (isOk) ss.passed++; else ss.failed++;
                      if (isFifoMixed) ss.fifoMixedCnt++;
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

                  // 【11】統計表排除 #N/A 大區（明細仍保留可查）
                  const cKey = String(rec.cat_name || '未分類').trim();
                  if (cKey && cKey.toUpperCase() !== '#N/A') {
                    if (!catStats[cKey]) catStats[cKey] = { label: cKey, total: 0, passed: 0, failed: 0 };
                    catStats[cKey].total++;
                    if (isOk) catStats[cKey].passed++; else catStats[cKey].failed++;
                  }

                  tierStats[salesTier].total++;
                  if (isOk) tierStats[salesTier].passed++; else tierStats[salesTier].failed++;

                  if (roleStats[zoneRole]) {
                    roleStats[zoneRole].total++;
                    if (isOk) roleStats[zoneRole].passed++; else roleStats[zoneRole].failed++;
                  }
                });

                Object.entries(byXRowSkuSets).forEach(([k, sets]) => {
                  byXRow[k].skus = Array.from(sets.all);
                  byXRow[k].layerSkus = {};
                  Object.entries(sets.byLayer).forEach(([lc, s]) => {
                    byXRow[k].layerSkus[lc] = Array.from(s);
                  });
                });
                Object.entries(bySlotSkuSets).forEach(([k, sets]) => {
                  bySlot[k].skus = Array.from(sets.all);
                  bySlot[k].layerSkus = {};
                  Object.entries(sets.byLayer).forEach(([lc, s]) => {
                    bySlot[k].layerSkus[lc] = Array.from(s);
                  });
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
                  role: k,
                  ...roleStats[k],
                  accuracyPct: roleStats[k].total > 0 ? Number(((roleStats[k].passed / roleStats[k].total) * 100).toFixed(2)) : 0
                }));

                const reportPayload = {
                  success: true,
                  hasData: true,
                  activeMode,
                  settings,
                  summary: {
                    total: totalCount,
                    audited,
                    unAuditedCount,
                    passed,
                    auditedPassed,
                    failed,
                    fifoMixedBins: fifoMixedBinSet.size,
                    accuracyPct: totalCount > 0 ? Number(((passed / totalCount) * 100).toFixed(2)) : 0,
                    accuracyFormulaNote: `口徑 B：總筆數 ${totalCount.toLocaleString()} 為分母（合格 ${passed.toLocaleString()} 含未設規則免稽核 ${unAuditedCount.toLocaleString()} 筆視同合格）`
                  },
                  byTrade: toArr(tradeStats),
                  byFloor: toArr(floorStats),
                  byCategory: toArr(catStats),
                  bySalesTier,
                  byZoneRole,
                  byXRow,
                  bySlot,
                  exceptions,
                  unAudited
                };

                if (!isExportAll) h.setCachedReport(activeMode, reportPayload);
                res.json(reportPayload);
              }, force);
            });
          });
        });
      });
    });
  });

  // 6.5 匯出全部未稽核明細 CSV（不受 5,000 筆畫面顯示限制）
  router.get('/audit/export-unaudited', (req, res) => {
    req.query.export = '1';
    const origJson = res.json.bind(res);
    res.json = (payload) => {
      if (!payload || !payload.success) return origJson(payload);
      const rows = payload.unAudited || [];
      const headers = ['未稽核原因', '樓層', '區域', '儲位', '商品ID', '商品名稱', '借/採', '大區碼', '大區名', '小區碼', '小區名', '數量(PCS)', '總才數', '月銷量', '銷量級距', '配對規則名稱'];
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csvLines = [headers.join(',')];
      rows.forEach(r => {
        csvLines.push([
          esc(r.un_audit_reason), esc(r.floor), esc(r.area), esc(r.bin_code),
          esc(r.sku_id), esc(r.sku_name), esc(r.trade_type), esc(r.cat_code),
          esc(r.cat_name), esc(r.zone_id), esc(r.zone_name), r.qty,
          r.total_cubic_feet, r.monthly_sales, esc(r.sales_tier), esc(r.matched_rule_name)
        ].join(','));
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="unaudited_records_all.csv"');
      res.send('\uFEFF' + csvLines.join('\n'));
    };
    router.handle({ ...req, url: '/audit/report', path: '/audit/report' }, res, () => {});
  });
};