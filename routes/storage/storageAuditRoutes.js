// routes/storage/storageAuditRoutes.js
module.exports = function mountAuditRoutes(router, db, h) {
  // 5. 接收前端分批上傳的 80 庫 CSV 明細快照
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

  // 6. 依據順位計算準確率（同步回傳每排/每格實際存放總才數 usedCf）
  router.get('/audit/report', (req, res) => {
    h.ensureTables(() => {
      h.getModeSettings((settings) => {
        h.getCategoryDefinitions((catDefs) => {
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

                  const parsed = h.parseBinCode(rec.bin_code);

                  if (isOk) passed++;
                  else {
                    failed++;
                    if (exceptions.length < 5000) {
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
                        qty: rec.qty,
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
                      const keys = [parsed.x];
                      if (parsed.subX && parsed.subX !== parsed.x) keys.push(parsed.subX);

                      keys.forEach(kCode => {
                        const xKey = `${baseFloor}|${kCode}`;
                        if (!byXRow[xKey]) {
                          byXRow[xKey] = { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, usedCf: 0, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } };
                        }
                        const xs = byXRow[xKey];
                        xs.total++;
                        xs.usedCf = Number((xs.usedCf + recTotalCf).toFixed(2));
                        if (isOk) xs.passed++; else xs.failed++;
                        if (rec.trade_type === '借') xs.borrowCnt++;
                        if (rec.trade_type === '採') xs.buyCnt++;
                        if (rec.cat_name) xs.cats[rec.cat_name] = (xs.cats[rec.cat_name] || 0) + 1;
                        xs.tiers[salesTier] = (xs.tiers[salesTier] || 0) + 1;
                      });

                      const slotKey = `${baseFloor}|${parsed.x}|${parsed.y}`;
                      if (!bySlot[slotKey]) {
                        bySlot[slotKey] = { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, usedCf: 0, layerCf: {}, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } };
                      }
                      const ss = bySlot[slotKey];
                      ss.total++;
                      ss.usedCf = Number((ss.usedCf + recTotalCf).toFixed(2));
                      const lCode = parsed.layer || 'A';
                      ss.layerCf[lCode] = Number(((ss.layerCf[lCode] || 0) + recTotalCf).toFixed(2));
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
                  role: k,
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
};