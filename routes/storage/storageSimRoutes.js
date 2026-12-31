// routes/storage/storageSimRoutes.js
module.exports = function mountSimRoutes(router, db, h) {
  const FLOORPLAN_RACK_COORDS = (() => {
    const map = {};
    const reg = (fl, xCode, x, y, w, hVal, zoneOffsetY = 0, zoneOffsetElev = 0) => {
      const key = `${fl}|${xCode}`;
      if (!map[key]) map[key] = [];
      map[key].push({ x, y, w, h: hVal, len: Number(Math.max(w, hVal).toFixed(2)), zoneOffsetY, zoneOffsetElev });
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

    reg('7F', 'N70', 1.0, 12.6, 11.0, 1.05, 0, 0);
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

    for (let hIdx = 1; hIdx <= 17; hIdx++) reg('4F', `H${String(hIdx).padStart(2, '0')}`, 2.4, 2.8, 1.5, 0.65, 0, 0);
    reg('4F', 'H18', 0, 5.7, 6.0, 0.6, 0, 0);

    [1.0, 4.4, 6.2, 9.6, 12.8, 16.2, 18.0, 21.4].forEach((yPos, idx) => {
      reg('3F', `E0${8 - idx}`, 12.6, yPos, 46.8, 1.6, 0, 18);
    });

    reg('2F東', 'C2A', 16.0, 15.0, 39.2, 9.0, 0, 12);
    reg('2F東', 'C2B', 13.5, 0.0, 44.1, 11.0, 0, 24);
    reg('2F東', 'C2C', 14.5, 0.0, 42.9, 11.0, 0, 36);
    [1.4, 4.8, 6.4, 10.6, 12.2, 15.8, 17.6, 22.3].forEach((yPos, idx) => {
      reg('2F西', `D0${idx + 1}`, 5.0, yPos, 39.0, 1.0, 0, 48);
    });

    return map;
  })();

  function isPureAgvRackType(rawStorageType) {
    const t = String(rawStorageType || '').trim().toUpperCase();
    if (!t) return false;
    if (t.includes('紙抽') || t.includes('中型層架(格)') || t.includes('小藍格')) return false;
    return t.includes('AGV') || /^A(30|40)/.test(t);
  }

  // 計算 T1~T4 撿貨區建議保留 PCS 數（依設定可切換「按天數」或「固定 PCS」）
  function calcPickKeepTarget(tier, monthlySales, settings = {}) {
    const mSales = Math.max(0, Number(monthlySales || 0));
    const defaults = {
      A: { mode: 'DAYS', val: 14 },
      B: { mode: 'DAYS', val: 7 },
      C: { mode: 'DAYS', val: 3 },
      D: { mode: 'PCS', val: 2 }
    };
    const keyMap = { A: 't1', B: 't2', C: 't3', D: 't4' };
    const k = keyMap[tier] || 't4';
    const def = defaults[tier] || defaults.D;
    const mode = settings[`pick_keep_mode_${k}`] || def.mode;
    const val = Math.max(1, Number(settings[`pick_keep_val_${k}`] ?? def.val));

    if (mode === 'PCS' || tier === 'D') {
      return { mode: 'PCS', val, targetPcs: val, desc: `固定保留 ${val} PCS` };
    }
    const targetPcs = mSales > 0 ? Math.max(1, Math.ceil((mSales / 30) * val)) : 1;
    return { mode: 'DAYS', val, targetPcs, desc: `保留 ${val} 天銷量 (約 ${targetPcs} PCS)` };
  }

  // 全樓層通用座標轉換（編輯器區域座標 -> 模擬器全層連通座標）
  function toGlobalFloorCoord(floorKey, zoneId, rx, ry) {
    const z = String(zoneId || '').replace(/-STORAGE$/, '');
    const x = Number(rx || 0), y = Number(ry || 0);
    if (floorKey === '7F') {
      const ox = { '7F-A': 0, '7F-B': 60, '7F-C': 120, '7F-D': 180 }[z] ?? 60;
      return { x: Number((ox + y).toFixed(2)), y: Number((132 - x).toFixed(2)) };
    }
    if (floorKey === '6F') {
      const ox = { '6F-B': 0, '6F-C': 60, '6F-D': 120 }[z] ?? 0;
      return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) };
    }
    if (floorKey === '8F') {
      const ox = { '8F-A': 0, '8F-B': 60, '8F-C': 120, '8F-D': 180 }[z] ?? 0;
      return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) };
    }
    if (floorKey === '2F東') {
      const ox = { '2F-E-A': 0, '2F-E-B': 60, '2F-E-C': 120 }[z] ?? 0;
      return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) };
    }
    if (floorKey === '2F西') {
      const ox = { '2F-W-B': 0, '2F-W-C': 60 }[z] ?? 0;
      return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) };
    }
    if (floorKey === '3F') {
      return { x: Number((108 + y).toFixed(2)), y: Number((120 - x).toFixed(2)) };
    }
    if (floorKey === '4F') {
      return { x: Number((39.8 + x).toFixed(2)), y: Number((1.5 + y).toFixed(2)) };
    }
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  }

  function matchFloorKey(floorKey, zoneId, recFloor) {
    const z = String(zoneId || '');
    const rf = String(recFloor || '');
    if (floorKey === '2F東') return z.startsWith('2F-E') || rf === '2F東';
    if (floorKey === '2F西') return z.startsWith('2F-W') || rf === '2F西';
    return z.startsWith(`${floorKey}-`) || rf === floorKey;
  }

  // 7. 三種擺放模式分析
  router.get('/audit/simulate-modes', (req, res) => {
    h.ensureTables(() => {
      h.getModeSettings((settings) => {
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
              walk_distance_m: Number(r.walk_distance_m || 0),
              round_trip_sec: Math.round(Number(r.round_trip_sec || 0)),
              zone_role: h.VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
              _specificity: is5CharSingle ? 3 : (isSingleX && ySpan < 900 ? 2 : (isSingleX ? 1 : 0)),
              _ySpan: ySpan
            };
          }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

          h.loadAuditRecordsWithSales((err, records) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            if (!records || records.length === 0) return res.json({ success: true, hasData: false });

            const walkSpeedMps = Math.max(0.2, Number(settings.walk_speed_mps || 1.1));
            const allWps = Array.isArray(settings.waypoint_nodes) ? settings.waypoint_nodes : [];
            const allRoutes = Array.isArray(settings.picking_routes) ? settings.picking_routes : [];
            const isLoopMode = settings.route_calc_mode === 'LOOP';

            const calcRealRoundTripMetrics = (rec, matchedRule) => {
              const f = String(rec.floor || '').toUpperCase().trim();
              const a = String(rec.area || '').toUpperCase().trim();
              const parsed = h.parseBinCode(rec.bin_code);
              const zId = `${f}-${a}`;
              const customDistM = matchedRule ? Number(matchedRule.walk_distance_m || 0) : 0;
              const customSec = matchedRule ? Math.round(Number(matchedRule.round_trip_sec || 0)) : 0;
              const verticalSec = h.getFloorElevatorSec(f, settings);

              if (customDistM > 0 || customSec > 0) {
                const roundTripM = customDistM > 0 ? Number(customDistM.toFixed(1)) : Number((Math.max(0, customSec - verticalSec) * walkSpeedMps).toFixed(1));
                const roundTripSec = customSec > 0 ? customSec : Math.round(roundTripM / walkSpeedMps + verticalSec * (f.startsWith('7F') ? 0 : 2) + (f.startsWith('7F') ? 0 : 10));
                const mins = Math.floor(roundTripSec / 60), secs = roundTripSec % 60;
                return { roundTripM, roundTripSec, roundTripTimeLabel: mins > 0 ? `${mins}分${String(secs).padStart(2, '0')}秒` : `${secs}秒` };
              }

              let fpList = null;
              if (parsed) {
                fpList = FLOORPLAN_RACK_COORDS[`${f}|${parsed.subX}`] || FLOORPLAN_RACK_COORDS[`${f}|${parsed.x}`] ||
                  (f.startsWith('2F') ? (FLOORPLAN_RACK_COORDS[`2F東|${parsed.subX}`] || FLOORPLAN_RACK_COORDS[`2F西|${parsed.x}`]) : null);
              }
              const fp = fpList && fpList.length > 0 ? fpList[0] : null;
              const zoneRoutes = allRoutes.filter(r => r.zoneId === zId || r.zoneId === `${zId}-STORAGE`);
              const mainRoutes = zoneRoutes.filter(r => r.routeType !== 'SHORTCUT' && Array.isArray(r.points) && r.points.length >= 2).sort((x, y) => (Number(x.order) || 999) - (Number(y.order) || 999));
              const shortcutRoutes = zoneRoutes.filter(r => r.routeType === 'SHORTCUT' && Array.isArray(r.points) && r.points.length >= 2);

              if (fp && mainRoutes.length > 0) {
                const targetX = fp.x + fp.w / 2, targetY = fp.y + fp.h / 2, rt = mainRoutes[0];
                let bestIdx = 0, minSnapDist = Infinity;
                rt.points.forEach((p, idx) => {
                  const d = Math.abs(Number(p.x) - targetX) + Math.abs(Number(p.y) - targetY);
                  if (d < minSnapDist) { minSnapDist = d; bestIdx = idx; }
                });
                let pathBefore = 0, pathAfter = 0;
                for (let i = 1; i <= bestIdx; i++) pathBefore += Math.abs(rt.points[i].x - rt.points[i - 1].x) + Math.abs(rt.points[i].y - rt.points[i - 1].y);
                for (let i = bestIdx + 1; i < rt.points.length; i++) pathAfter += Math.abs(rt.points[i].x - rt.points[i - 1].x) + Math.abs(rt.points[i].y - rt.points[i - 1].y);
                let totalWalkM = pathBefore + minSnapDist * 2 + pathAfter;
                shortcutRoutes.forEach(sc => {
                  const sA = sc.points[0], sB = sc.points[sc.points.length - 1];
                  const scLen = Math.abs(sB.x - sA.x) + Math.abs(sB.y - sA.y);
                  const startPt = rt.points[0], endPt = rt.points[rt.points.length - 1];
                  totalWalkM = Math.min(totalWalkM,
                    Math.abs(startPt.x - sA.x) + Math.abs(startPt.y - sA.y) + scLen + Math.abs(sB.x - targetX) + Math.abs(sB.y - targetY) + Math.abs(endPt.x - targetX) + Math.abs(endPt.y - targetY),
                    Math.abs(startPt.x - sB.x) + Math.abs(startPt.y - sB.y) + scLen + Math.abs(sA.x - targetX) + Math.abs(sA.y - targetY) + Math.abs(endPt.x - targetX) + Math.abs(endPt.y - targetY)
                  );
                });
                if (isLoopMode) totalWalkM += Math.abs(rt.points[rt.points.length - 1].x - rt.points[0].x) + Math.abs(rt.points[rt.points.length - 1].y - rt.points[0].y);
                const packWp = allWps.find(w => (w.type === 'PACK_SMALL' || w.type === 'PACK_LARGE') && w.zoneId === zId) || { dwellSec: 10 };
                const roundTripM = Number(totalWalkM.toFixed(1));
                const roundTripSec = Math.round(roundTripM / walkSpeedMps + verticalSec * (f.startsWith('7F') ? 0 : 2) + Number(packWp.dwellSec || 0));
                const mins = Math.floor(roundTripSec / 60), secs = roundTripSec % 60;
                return { roundTripM, roundTripSec, roundTripTimeLabel: mins > 0 ? `${mins}分${String(secs).padStart(2, '0')}秒` : `${secs}秒` };
              }

              const hasCustomLen = matchedRule && matchedRule.rack_length_m > 0 && matchedRule.rack_length_m !== 20;
              const effectiveRackLenM = hasCustomLen ? matchedRule.rack_length_m : (fp ? fp.len : 20);
              let aisleDepthM = effectiveRackLenM * 0.4;
              if (parsed) {
                const yStart = matchedRule ? Math.max(1, parseInt(matchedRule.y_start || '1', 10)) : 1;
                const yEnd = matchedRule ? Math.max(yStart + 1, parseInt(matchedRule.y_end || '60', 10)) : 60;
                aisleDepthM = Math.min(1, Math.max(0, (parsed.y - yStart) / Math.max(1, yEnd - yStart))) * effectiveRackLenM;
              }
              let oneWayM = 65;
              if (fp) {
                if (f.startsWith('7F')) oneWayM = Math.abs(86.0 - (fp.x + fp.w)) + Math.abs(30.0 - (fp.zoneOffsetY + fp.y)) + aisleDepthM;
                else oneWayM = 38.0 + fp.zoneOffsetElev + Math.abs((fp.x >= 8.0 ? fp.x : fp.x + fp.w) - 8.0) + Math.abs(fp.y - 12.0) + aisleDepthM;
              } else {
                let rowIndexOffsetM = 0;
                if (parsed) { const mNum = parsed.x.match(/(\d+)$/); if (mNum) rowIndexOffsetM = (parseInt(mNum[1], 10) % 30) * 1.4; }
                let zoneEntryM = 45;
                if (f.startsWith('7F')) zoneEntryM = a === 'A' ? 6 : (a === 'B' ? 24 : (a === 'C' ? 34 : 42));
                else if (f.startsWith('6F')) zoneEntryM = a === 'B' ? 48 : (a === 'C' ? 56 : 64);
                else if (f.startsWith('8F')) zoneEntryM = a === 'A' ? 54 : (a === 'B' ? 62 : (a === 'C' ? 68 : 74));
                else if (f.startsWith('4F')) zoneEntryM = 88;
                else if (f.startsWith('3F')) zoneEntryM = 96;
                else if (f.startsWith('2F')) zoneEntryM = f.includes('東') ? 115 : 128;
                else if (f.startsWith('1F')) zoneEntryM = 135;
                oneWayM = zoneEntryM + rowIndexOffsetM + aisleDepthM;
              }
              const roundTripM = Number((oneWayM * 2).toFixed(1));
              const roundTripSec = Math.round(
                roundTripM / walkSpeedMps +
                verticalSec * (f.startsWith('7F') ? 0 : 2) +
                (f.startsWith('7F') ? 0 : 10)
              );
              const mins = Math.floor(roundTripSec / 60), secs = roundTripSec % 60;
              return { roundTripM, roundTripSec, roundTripTimeLabel: mins > 0 ? `${mins}分${String(secs).padStart(2, '0')}秒` : `${secs}秒` };
            };

            const hasConfiguredHotRules = rules.some(r => r.zone_role !== 'CLOSED' && r.zone_role !== 'STORAGE' && (r.allowed_sales_tiers.includes('A') || r.allowed_sales_tiers.includes('B')));
            const isRealGoldenZone = (rec, matchedRule, zoneRole) => {
              if (zoneRole === 'CLOSED' || zoneRole === 'STORAGE') return false;
              if (matchedRule && matchedRule.allowed_sales_tiers.length > 0) return matchedRule.allowed_sales_tiers.includes('A') || matchedRule.allowed_sales_tiers.includes('B');
              if (!hasConfiguredHotRules) {
                const f = String(rec.floor || '').toUpperCase().trim(), a = String(rec.area || '').toUpperCase().trim(), parsed = h.parseBinCode(rec.bin_code);
                if (f.startsWith('7F')) return true;
                if (f.startsWith('6F') && (a === 'B' || a === 'C') && (!parsed || parsed.y <= 60)) return true;
              }
              return false;
            };

            let currentTotalMeters = 0, currentTotalSeconds = 0, totalPickFrequency = 0, hotItemsCount = 0, hotItemsInGoldenZone = 0, closedZoneStockCount = 0, hotInStorageOnlyCount = 0;
            const catFloorSpread = {};
            const tierDistribution = {
              A: { tier: 'A', label: `A級爆品 (≥${settings.tierA_min})`, skuCount: 0, binCount: 0, totalPcs: 0, totalCf: 0, totalSales: 0, goldenBins: 0 },
              B: { tier: 'B', label: `B級常銷 (${settings.tierB_min}~${settings.tierA_min - 1})`, skuCount: 0, binCount: 0, totalPcs: 0, totalCf: 0, totalSales: 0, goldenBins: 0 },
              C: { tier: 'C', label: `C級慢銷 (${settings.tierC_min}~${settings.tierB_min - 1})`, skuCount: 0, binCount: 0, totalPcs: 0, totalCf: 0, totalSales: 0, goldenBins: 0 },
              D: { tier: 'D', label: `D級滯銷 (0)`, skuCount: 0, binCount: 0, totalPcs: 0, totalCf: 0, totalSales: 0, goldenBins: 0 }
            };
            const seenSkuTier = new Set();
            const enrichedRecords = records.map(rec => {
              const matchedRule = h.matchRuleForRecord(rec, rules);
              const zoneRole = matchedRule ? matchedRule.zone_role : 'PICK';
              const { roundTripM, roundTripSec, roundTripTimeLabel } = calcRealRoundTripMetrics(rec, matchedRule);
              // 移除 Math.max(1, ...) 強制進位，月銷 0 的 D 級即為 0
              const rawPickDays = Number(rec.pick_days_m || 0);
              const pickFreq = rawPickDays > 0 ? rawPickDays : Math.ceil(Math.max(0, Number(rec.monthly_sales || 0)) / 3);
              return { ...rec, matchedRule, zoneRole, roundTripM, roundTripSec, roundTripTimeLabel, pickFreq, isGolden: isRealGoldenZone(rec, matchedRule, zoneRole) };
            });

            const agvSingleSkuOnly = settings.agv_single_sku_per_slot !== false;
            const agvSlotCf = Math.max(0.5, Number(settings.agv_slot_cf ?? 7.1));
            const drawerSlotCf = Math.max(0.2, Number(settings.drawer_slot_cf ?? 1.8));
            const heavySlotCf = Math.max(1, Number(settings.heavy_slot_cf ?? 39.8));
            const fillRatio = Math.min(1, Math.max(0.2, Number(settings.slot_fill_rate_pct ?? 80) / 100));
            const catTierMap = new Map(), zoneTierMap = new Map();

            const ensureGroupTierBucket = (targetMap, groupKey, meta, tier) => {
              const fullKey = `${groupKey}|${tier}`;
              if (!targetMap.has(fullKey)) targetMap.set(fullKey, { key: fullKey, ...meta, tier, tierLabel: h.formatTierLabel(tier), skuSet: new Set(), borrowSkuSet: new Set(), buySkuSet: new Set(), binSet: new Set(), totalPcs: 0, borrowPcs: 0, buyPcs: 0, totalCf: 0, skuDetailMap: new Map() });
              return targetMap.get(fullKey);
            };
            const accumulateSkuSlotData = (bucket, rec) => {
              const sku = String(rec.sku_id || '').trim(), qty = Number(rec.qty || 0), cf = Number(rec.total_cubic_feet || 0);
              const trade = String(rec.trade_type || '').trim(), volType = String(rec.volume_type || rec.vol_type || '小材積').trim();
              const rawType = String(rec.storage_type || (rec.matchedRule ? rec.matchedRule.storage_type : '') || '').trim(), age = Number(rec.age || 0);
              if (sku) { bucket.skuSet.add(sku); if (trade === '借') bucket.borrowSkuSet.add(sku); else if (trade === '採') bucket.buySkuSet.add(sku); }
              if (rec.bin_code) bucket.binSet.add(rec.bin_code);
              bucket.totalPcs += qty; if (trade === '借') bucket.borrowPcs += qty; else if (trade === '採') bucket.buyPcs += qty; bucket.totalCf += cf;
              if (!sku) return;
              if (!bucket.skuDetailMap.has(sku)) bucket.skuDetailMap.set(sku, { skuId: sku, volType, rawType, totalCf: 0, ageSet: new Set(), isPureAgv: false, isDrawerOrGrid: false });
              const sd = bucket.skuDetailMap.get(sku);
              sd.totalCf += cf; sd.ageSet.add(age);
              if (isPureAgvRackType(rawType)) sd.isPureAgv = true;
              if (rawType.includes('紙抽') || rawType.includes('中型層架(格)') || rawType.includes('小藍格')) sd.isDrawerOrGrid = true;
            };
            const finalizeBucketMetrics = (b) => {
              let pureAgvSlots = 0, sharedSmallSlots = 0, heavySlots = 0, sharedSmallCf = 0, heavyCf = 0;
              b.skuDetailMap.forEach(sd => {
                if (sd.volType === '大材積' || sd.volType === '超大材' || sd.totalCf > agvSlotCf) heavyCf += sd.totalCf;
                else if (sd.isDrawerOrGrid) sharedSmallCf += sd.totalCf;
                else if (sd.isPureAgv || (sd.volType === '小材積' && agvSingleSkuOnly)) pureAgvSlots += Math.max(Math.max(1, sd.ageSet.size), Math.max(1, Math.ceil(sd.totalCf / Math.max(0.5, agvSlotCf * fillRatio))));
                else sharedSmallCf += sd.totalCf;
              });
              if (sharedSmallCf > 0) sharedSmallSlots = Math.max(1, Math.ceil(sharedSmallCf / Math.max(0.2, drawerSlotCf * fillRatio)));
              if (heavyCf > 0) heavySlots = Math.max(1, Math.ceil(heavyCf / Math.max(1, heavySlotCf * fillRatio)));
              const { skuSet, borrowSkuSet, buySkuSet, binSet, skuDetailMap, ...rest } = b;
              return { ...rest, skuCount: skuSet.size, borrowSkuCount: borrowSkuSet.size, buySkuCount: buySkuSet.size, currentBinCount: binSet.size, totalPcs: Math.round(b.totalPcs), borrowPcs: Math.round(b.borrowPcs), buyPcs: Math.round(b.buyPcs), totalCf: Number(b.totalCf.toFixed(1)), pureAgvSlots, sharedSmallSlots, heavySlots, totalRecommendedSlots: pureAgvSlots + sharedSmallSlots + heavySlots };
            };

            enrichedRecords.forEach(rec => {
              const tier = h.classifySalesTier(rec.monthly_sales, settings), qty = Number(rec.qty || 0), cf = Number(rec.total_cubic_feet || 0);
              if (rec.zoneRole === 'CLOSED') closedZoneStockCount++;
              if (rec.zoneRole === 'PICK' || rec.zoneRole === 'BOTH') {
                currentTotalMeters += rec.pickFreq * rec.roundTripM;
                currentTotalSeconds += rec.pickFreq * rec.roundTripSec;
                totalPickFrequency += rec.pickFreq;
              } else if (rec.zoneRole === 'STORAGE' && (tier === 'A' || tier === 'B')) {
                hotInStorageOnlyCount++;
              }
              if (tier === 'A' || tier === 'B') { hotItemsCount++; if (rec.isGolden) hotItemsInGoldenZone++; }
              const td = tierDistribution[tier];
              td.binCount++; td.totalPcs += qty; td.totalCf += cf; td.totalSales += Number(rec.monthly_sales || 0); if (rec.isGolden) td.goldenBins++;
              const skuKey = `${tier}|${rec.sku_id}`; if (!seenSkuTier.has(skuKey)) { seenSkuTier.add(skuKey); td.skuCount++; }
              if (rec.cat_name && String(rec.cat_name).trim().toUpperCase() !== '#N/A' && rec.zoneRole !== 'CLOSED') {
                if (!catFloorSpread[rec.cat_name]) catFloorSpread[rec.cat_name] = new Set();
                catFloorSpread[rec.cat_name].add(rec.floor || '未知');
              }
              const zId = String(rec.zone_id || '').trim() || '未編碼', zName = String(rec.zone_name || '未命名小區').trim();
              const cCode = String(rec.cat_code || '').trim() || zId.slice(0, 2) || '未分類', cName = String(rec.cat_name || cCode).trim();
              if (cName.toUpperCase() !== '#N/A') {
                accumulateSkuSlotData(ensureGroupTierBucket(catTierMap, `${cCode}|${cName}`, { catCode: cCode, catName: cName }, tier), rec);
                accumulateSkuSlotData(ensureGroupTierBucket(zoneTierMap, `${cCode}|${zId}|${zName}`, { catCode: cCode, catName: cName, zoneId: zId, zoneName: zName }, tier), rec);
              }
            });

            const tierOrder = { A: 1, B: 2, C: 3, D: 4 };
            const categoryTierStats = Array.from(catTierMap.values()).map(finalizeBucketMetrics).sort((a, b) => a.catCode.localeCompare(b.catCode) || (tierOrder[a.tier] || 9) - (tierOrder[b.tier] || 9));
            const zoneTierStats = Array.from(zoneTierMap.values()).map(finalizeBucketMetrics).sort((a, b) => a.catCode.localeCompare(b.catCode) || a.zoneId.localeCompare(b.zoneId) || (tierOrder[a.tier] || 9) - (tierOrder[b.tier] || 9));
            Object.values(tierDistribution).forEach(td => { td.totalPcs = Math.round(td.totalPcs); td.totalCf = Number(td.totalCf.toFixed(1)); });

            // 統一三模式步行距離與秒數計算（含電梯時間，修正 savedHours 顯示為 0 的問題）
            const activePickRecords = enrichedRecords.filter(r => r.zoneRole === 'PICK' || r.zoneRole === 'BOTH');
            const allSlotMetrics = activePickRecords.map(r => ({ m: r.roundTripM, sec: r.roundTripSec })).sort((a, b) => a.sec - b.sec || a.m - b.m);
            const recordsByFreqDesc = [...activePickRecords].sort((a, b) => b.pickFreq - a.pickFreq);
            let pureSalesMeters = 0, pureSalesSeconds = 0;
            recordsByFreqDesc.forEach((r, idx) => {
              const slot = allSlotMetrics[idx] || { m: 60, sec: Math.round(60 / walkSpeedMps) };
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

            const avgCatFloors = Object.values(catFloorSpread).length > 0 ? Object.values(catFloorSpread).reduce((acc, s) => acc + s.size, 0) / Object.values(catFloorSpread).length : 1;
            const currentHotRatio = hotItemsCount > 0 ? Math.round((hotItemsInGoldenZone / hotItemsCount) * 100) : 0;
            const misallocatedHotRatio = Math.max(5, 100 - currentHotRatio);

            const modesComparison = [
              { mode: 'CAT_TRADE', name: '模式 1：大區 + 借採（屬性分區導向）', walkDistanceIndex: currentKm, totalHours: currentHours, walkUnit: 'km / 月', walkSavingPct: 0, savedKm: 0, savedHours: 0, goldenHotPct: currentHotRatio, findEaseScore: Math.min(98, Math.max(78, Math.round(100 - avgCatFloors * 3.5))), moveEffortLevel: '低（維持現有大區骨架）', pros: '同大區商品高度集中，人員看區名就能直覺找貨、盤點最容易', cons: '同大區內的爆品與滯銷品混放，需頻繁從 7F A區跨夾層上下至 2F/3F/4F 走動（時間含電梯往返）', recommended: false },
              { mode: 'SALES_TRADE', name: '模式 2：月銷 + 借採（純熱度動線導向）', walkDistanceIndex: pureSalesKm, totalHours: pureSalesHours, walkUnit: 'km / 月', walkSavingPct: currentTotalMeters > 0 ? Number((((currentTotalMeters - pureSalesMeters) / currentTotalMeters) * 100).toFixed(1)) : 0, savedKm: Number(Math.max(0, currentKm - pureSalesKm).toFixed(1)), savedHours: Number(Math.max(0, currentHours - pureSalesHours).toFixed(1)), goldenHotPct: Math.min(98, Math.max(currentHotRatio + 22, 88)), findEaseScore: 64, moveEffortLevel: `高（約 ${Math.min(65, Math.round(misallocatedHotRatio * 0.85))}% 撿貨區儲位需大調整）`, pros: 'A/B 級爆品全數集中於 7F/6F 撿貨黃金區，每月行走公里數最短', cons: '不同大區商品混雜在一起，失去品類邏輯，極度依賴系統儲位導引', recommended: false },
              { mode: 'CAT_SALES_TRADE', name: '模式 3：大區 + 月銷 + 借採（黃金平衡模式）', walkDistanceIndex: hybridKm, totalHours: hybridHours, walkUnit: 'km / 月', walkSavingPct: currentTotalMeters > 0 ? Number((((currentTotalMeters - hybridMeters) / currentTotalMeters) * 100).toFixed(1)) : 0, savedKm: Number(Math.max(0, currentKm - hybridKm).toFixed(1)), savedHours: Number(Math.max(0, currentHours - hybridSeconds / 3600).toFixed(1)), goldenHotPct: Math.min(92, Math.max(currentHotRatio + 15, 78)), findEaseScore: Math.min(95, Math.max(82, Math.round(98 - avgCatFloors * 3.0))), moveEffortLevel: `中（僅需將遠端 2F~4F 的 A/B 爆品前移約 ${Math.min(35, Math.round(misallocatedHotRatio * 0.45))}%）`, pros: '保留「大區＋借採」找貨直覺，將 D級滯銷品放 T4、爆品集中「撿貨區」前段', cons: '規則設定需同時維護大區、月銷級距與區域用途', recommended: true }
            ];

            const topMoveCandidates = enrichedRecords
              .map(r => {
                const tier = h.classifySalesTier(r.monthly_sales, settings);
                const keepPlan = calcPickKeepTarget(tier, r.monthly_sales, settings);
                let moveReason = '';
                if (r.zoneRole === 'CLOSED') moveReason = '🚫 位於「關閉中」區域，需立即清空移出';
                else if (r.zoneRole === 'STORAGE' && (tier === 'A' || tier === 'B')) moveReason = `📦 爆品誤放純「庫區」，建議優先調整${keepPlan.desc}至撿貨區`;
                else if ((tier === 'A' || tier === 'B') && !r.isGolden) moveReason = `🔥 爆品未放在黃金撿貨區，建議優先調整${keepPlan.desc}前移縮短動線`;
                else if ((tier === 'A' || tier === 'B') && r.roundTripM >= 165) moveReason = `🚶 爆品位於遠端低樓層，建議優先調整${keepPlan.desc}拉回黃金區`;
                return { ...r, sales_tier: tier, zone_role_label: h.formatZoneRoleLabel(r.zoneRole), moveReason, pickKeepDesc: keepPlan.desc };
              })
              .filter(r => r.moveReason !== '')
              .sort((a, b) => (a.zoneRole === 'CLOSED' ? -1 : 1) - (b.zoneRole === 'CLOSED' ? -1 : 1) || Number(b.monthly_sales || 0) - Number(a.monthly_sales || 0))
              .slice(0, 15);

            res.json({ success: true, hasData: true, settings, totalRecords: records.length, closedZoneStockCount, hotInStorageOnlyCount, totalPickFrequency, tierDistribution: Object.values(tierDistribution), categoryTierStats, zoneTierStats, modesComparison, topMoveCandidates });
          });
        });
      });
    });
  });

  // 9. 模擬多筆訂單購買
  router.post('/simulate-order', (req, res) => {
    h.ensureTables(() => {
      h.getModeSettings((settings) => {
        const walkSpeedMps = Math.max(0.2, Number(settings.walk_speed_mps || 1.1));
        const pickSecPerItem = Math.max(0, Number(settings.pick_sec_per_item ?? 12));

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
              zone_role: h.VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
              _specificity: is5CharSingle ? 3 : (isSingleX && ySpan < 900 ? 2 : (isSingleX ? 1 : 0)),
              _ySpan: ySpan
            };
          }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

          h.loadAuditRecordsWithSales((err, records) => {
            if (err) return res.status(500).json({ success: false, message: err.message });
            if (!records || records.length === 0) return res.status(400).json({ success: false, message: '尚無 80 庫庫存資料，請先匯入庫存！' });

            const pickableRecords = records.filter(rec => {
              const fl = String(rec.floor || '').trim();
              if (!fl || fl === '1F') return false;
              const matchedRule = h.matchRuleForRecord(rec, rules);
              const role = matchedRule ? matchedRule.zone_role : 'PICK';
              return role === 'PICK' || role === 'BOTH';
            });

            db.all(`SELECT item_id, cubic_feet FROM inventory`, [], (invErr, invDims) => {
              const cfBySku = new Map();
              (invDims || []).forEach(iv => { if (iv.item_id && Number(iv.cubic_feet || 0) > 0) cfBySku.set(String(iv.item_id).trim(), Number(iv.cubic_feet)); });

              const {
                orders: rawOrders, preset, items, mode, lineType,
                allowCrossFloor = true, floors: selectedFloors,
                orderCount = 1, maxItemsPerOrder = 20, maxPcsPerItem = 10,
                consolidateBatch = false, simMode = 'CURRENT'
              } = req.body || {};

              const getRecBinKey = (r, idx) => `${r.floor || ''}|${r.bin_code || ''}|${r.sku_id || ''}|${Number(r.age || 0)}|${idx}`;
              const allRecordsIndexed = (pickableRecords.length > 0 ? pickableRecords : records).map((r, idx) => ({ ...r, _binKey: getRecBinKey(r, idx) }));
              const remainingQtyMap = new Map();
              allRecordsIndexed.forEach(r => remainingQtyMap.set(r._binKey, Math.max(0, Number(r.qty || 0))));

              const isStrictSingleFloor = !allowCrossFloor;
              const globalAllowedFloorSet = (Array.isArray(selectedFloors) && selectedFloors.length > 0)
                ? new Set(selectedFloors.map(f => String(f).trim()))
                : null;

              const allocateSkuWithFifo = (skuId, needQty, allowedFloorSet = null) => {
                const effSet = allowedFloorSet || (isStrictSingleFloor ? globalAllowedFloorSet : null);
                let candidates = allRecordsIndexed.filter(r =>
                  r.sku_id === skuId && (remainingQtyMap.get(r._binKey) || 0) > 0 && (!effSet || effSet.has(String(r.floor || '').trim()))
                );
                if (candidates.length === 0 && !isStrictSingleFloor) {
                  candidates = allRecordsIndexed.filter(r => r.sku_id === skuId && (remainingQtyMap.get(r._binKey) || 0) > 0);
                }
                candidates.sort((a, b) => (Number(b.age || 0) - Number(a.age || 0)) || ((remainingQtyMap.get(a._binKey) || 0) - (remainingQtyMap.get(b._binKey) || 0)));

                const allocations = [];
                let remain = Math.max(1, Math.round(Number(needQty || 1)));
                for (let i = 0; i < candidates.length && remain > 0; i++) {
                  const rec = candidates[i];
                  const avail = remainingQtyMap.get(rec._binKey) || 0;
                  if (avail <= 0) continue;
                  const take = Math.min(avail, remain);
                  remainingQtyMap.set(rec._binKey, avail - take);
                  remain -= take;
                  const unitCf = cfBySku.get(skuId) || (Number(rec.qty || 0) > 0 ? Number(rec.total_cubic_feet || 0) / Number(rec.qty) : 0.05);
                  allocations.push({ ...rec, order_qty: take, unit_cf: Number(unitCf.toFixed(4)), isSplit: allocations.length > 0 });
                }
                return allocations;
              };

              const smallPool = allRecordsIndexed.filter(r => r.volume_type === '小材積' && r.floor === '7F');
              const largePool = allRecordsIndexed.filter(r => r.volume_type === '大材積' || r.volume_type === '超大材');
              const crossFloorPool = allRecordsIndexed.filter(r => r.floor !== '7F' && r.floor !== '1F');
              const pickRandomSkus = (arr, n) => {
                const seen = new Set(), uniqueList = [];
                for (const r of arr) if (!seen.has(r.sku_id) && (remainingQtyMap.get(r._binKey) || 0) > 0) { seen.add(r.sku_id); uniqueList.push(r.sku_id); }
                const copy = [...uniqueList], chosen = [];
                while (copy.length > 0 && chosen.length < n) chosen.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
                return chosen;
              };

              let rawOrderQueue = [];
              if (mode === 'CONDITIONAL') {
                const clampedOrderCnt = Math.min(20, Math.max(1, Number(orderCount || 1)));
                const clampedMaxItems = Math.min(100, Math.max(1, Number(maxItemsPerOrder || 20)));
                const clampedMaxPcs = Math.min(20, Math.max(1, Number(maxPcsPerItem || 10)));
                const floorList = Array.isArray(selectedFloors) && selectedFloors.length > 0 ? selectedFloors.map(f => String(f).trim()) : ['7F'];
                const allowedFloorSet = new Set(floorList);

                for (let o = 0; o < clampedOrderCnt; o++) {
                  const targetFloorsForThisOrder = allowCrossFloor ? allowedFloorSet : new Set([floorList[o % floorList.length]]);
                  let pool = allRecordsIndexed.filter(r => targetFloorsForThisOrder.has(String(r.floor || '').trim()));
                  if (lineType === 'SMALL') { const sp = pool.filter(r => r.volume_type === '小材積'); if (sp.length > 0) pool = sp; }
                  else if (lineType === 'LARGE') { const lp = pool.filter(r => r.volume_type === '大材積' || r.volume_type === '超大材'); if (lp.length > 0) pool = lp; }
                  if (pool.length === 0 && !isStrictSingleFloor) pool = allRecordsIndexed;
                  const skuIds = pickRandomSkus(pool, Math.min(clampedMaxItems, Math.max(1, Math.ceil(Math.random() * clampedMaxItems))));
                  const allocatedItems = [];
                  skuIds.forEach(skuId => allocatedItems.push(...allocateSkuWithFifo(skuId, Math.max(1, Math.ceil(Math.random() * clampedMaxPcs)), targetFloorsForThisOrder)));
                  if (allocatedItems.length > 0) rawOrderQueue.push({ orderNo: `撿貨單 #${o + 1}`, items: allocatedItems });
                }
              } else if (Array.isArray(rawOrders) && rawOrders.length > 0) {
                rawOrders.forEach((ord, idx) => {
                  const allocatedItems = [];
                  (ord.items || []).forEach(it => allocatedItems.push(...allocateSkuWithFifo(String(it.sku_id || '').trim(), Math.max(1, Number(it.qty || 1)), null)));
                  if (allocatedItems.length > 0) rawOrderQueue.push({ orderNo: ord.orderNo || `訂單 #${idx + 1}`, items: allocatedItems });
                });
              } else if (Array.isArray(items) && items.length > 0) {
                const allocatedItems = [];
                items.forEach(it => allocatedItems.push(...allocateSkuWithFifo(String(it.sku_id || '').trim(), Math.max(1, Number(it.qty || 1)), null)));
                if (allocatedItems.length > 0) rawOrderQueue.push({ orderNo: '訂單 #1', items: allocatedItems });
              } else {
                const modePreset = String(preset || 'MIXED').toUpperCase();
                const buildPresetItems = (mp) => {
                  let skuIds = mp === 'SMALL' ? pickRandomSkus(smallPool.length > 0 ? smallPool : allRecordsIndexed, 3)
                    : (mp === 'LARGE' ? [...pickRandomSkus(largePool.length > 0 ? largePool : allRecordsIndexed, 2), ...pickRandomSkus(smallPool, 1)]
                      : [...pickRandomSkus(smallPool, 2), ...pickRandomSkus(crossFloorPool.length > 0 ? crossFloorPool : allRecordsIndexed, 2)]);
                  const out = [];
                  skuIds.forEach(skuId => out.push(...allocateSkuWithFifo(skuId, mp === 'SMALL' ? 1 : Math.ceil(Math.random() * 2), null)));
                  return out;
                };
                rawOrderQueue = modePreset === 'BATCH_3'
                  ? [{ orderNo: '訂單 #1 (小線單)', items: buildPresetItems('SMALL') }, { orderNo: '訂單 #2 (大線單)', items: buildPresetItems('LARGE') }, { orderNo: '訂單 #3 (跨樓層單)', items: buildPresetItems('MULTI_FLOOR') }]
                  : [{ orderNo: '訂單 #1', items: buildPresetItems(modePreset) }];
              }

              if (rawOrderQueue.length === 0 || rawOrderQueue.every(o => o.items.length === 0)) {
                return res.status(400).json({ success: false, message: '找不到符合條件的可撿貨商品' });
              }

              let orderQueue = [];
              if (consolidateBatch) {
                const mergedMap = new Map();
                rawOrderQueue.forEach(rawOrd => {
                  rawOrd.items.forEach(it => {
                    const key = `${it.floor || '7F'}|${it.bin_code || ''}|${it.sku_id}`;
                    if (!mergedMap.has(key)) mergedMap.set(key, { ...it, order_qty: 0 });
                    mergedMap.get(key).order_qty += Number(it.order_qty || 0);
                  });
                });
                orderQueue = [{ orderNo: `彙整總單 (含 ${rawOrderQueue.length} 張單)`, isConsolidated: true, items: Array.from(mergedMap.values()) }];
              } else {
                const floorPriority = { '7F': 1, '6F': 2, '8F': 3, '4F': 4, '3F': 5, '2F東': 6, '2F西': 7 };
                rawOrderQueue.forEach((rawOrd) => {
                  const byFloor = new Map();
                  rawOrd.items.forEach(it => {
                    const fl = String(it.floor || '7F').trim();
                    if (!byFloor.has(fl)) byFloor.set(fl, []);
                    byFloor.get(fl).push(it);
                  });
                  Array.from(byFloor.keys()).sort((a, b) => (floorPriority[a] || 99) - (floorPriority[b] || 99)).forEach(fl => {
                    orderQueue.push({ orderNo: byFloor.size > 1 ? `${rawOrd.orderNo} [${fl}獨立撿貨單]` : rawOrd.orderNo, parentOrderNo: rawOrd.orderNo, targetFloor: fl, items: byFloor.get(fl) });
                  });
                });
              }

              const ZONE_X_OFFSET_7F = { A: 0, B: 60, C: 120, D: 180 };
              const SMALL_LINE_MAX_CF = Number(((30 * 21 * 39) / 27000).toFixed(4));
              const AGV_M_SVG_X = {
                53: 77.55, 52: 75.95, 51: 75.00, 50: 73.75, 49: 72.80, 48: 71.55, 47: 70.60, 46: 69.35, 45: 68.40,
                44: 67.60, 43: 66.65, 40: 63.55, 39: 62.60, 38: 61.45, 37: 60.50, 36: 59.35, 35: 58.40,
                34: 57.25, 33: 56.30, 32: 55.60, 31: 54.65, 30: 53.55, 29: 52.60, 28: 51.55, 27: 50.60,
                26: 49.55, 25: 48.60, 24: 47.55, 23: 46.60, 22: 45.55, 21: 44.60, 20: 43.60, 19: 42.65,
                18: 41.55, 17: 40.60, 16: 39.55, 15: 38.60, 14: 37.55, 13: 36.60, 12: 35.55, 11: 34.60,
                10: 33.55, 9: 32.60, 8: 31.60, 7: 30.65, 6: 29.15, 5: 28.20, 4: 26.85, 3: 25.90, 2: 24.55, 1: 23.60
              };
              const getAgvAisleInfo = (mNum) => {
                const n = Math.min(53, Math.max(1, Number(mNum) || 1));
                if (n === 1) return { aisleIdx: 1, aisleName: 'M01獨立走道', aisleX: Number((AGV_M_SVG_X[1] + 0.975).toFixed(2)) };
                const evenNum = n % 2 === 0 ? n : n - 1, oddNum = evenNum + 1;
                const xEven = AGV_M_SVG_X[evenNum] ?? AGV_M_SVG_X[n], xOdd = AGV_M_SVG_X[oddNum];
                if (xOdd !== undefined) return { aisleIdx: Math.floor(evenNum / 2) + 1, aisleName: `M${String(evenNum).padStart(2, '0')}/M${String(oddNum).padStart(2, '0')}共用走道`, aisleX: Number((((xEven + 0.425) + (xOdd + 0.425)) / 2).toFixed(2)) };
                return { aisleIdx: Math.floor(n / 2) + 1, aisleName: `M${String(n).padStart(2, '0')}走道`, aisleX: Number((xEven + 0.975).toFixed(2)) };
              };
              const AGV_H_AISLES = [36.0, 65.0, 81.5, 98.0];
              const HEAVY_RACK_ROWS_7F = [
                { area: 'D', code: 'N14', ox: 180, y: 5.4 }, { area: 'D', code: 'N13', ox: 180, y: 6.6 }, { area: 'D', code: 'N12', ox: 180, y: 10.1 }, { area: 'D', code: 'N11', ox: 180, y: 12.8 }, { area: 'D', code: 'N10', ox: 180, y: 16.9 }, { area: 'D', code: 'N09', ox: 180, y: 18.1 }, { area: 'D', code: 'N08', ox: 180, y: 22.1 }, { area: 'D', code: 'N07', ox: 180, y: 24.8 }, { area: 'D', code: 'N06', ox: 180, y: 28.9 }, { area: 'D', code: 'N05', ox: 180, y: 30.1 }, { area: 'D', code: 'N04', ox: 180, y: 34.1 }, { area: 'D', code: 'N03', ox: 180, y: 36.8 }, { area: 'D', code: 'N02', ox: 180, y: 40.9 }, { area: 'D', code: 'N01', ox: 180, y: 42.1 },
                { area: 'C', code: 'N34', ox: 120, y: 1.4 }, { area: 'C', code: 'N33', ox: 120, y: 5.2 }, { area: 'C', code: 'N32', ox: 120, y: 6.4 }, { area: 'C', code: 'N31', ox: 120, y: 10.2 }, { area: 'C', code: 'N30', ox: 120, y: 13.2 }, { area: 'C', code: 'N29', ox: 120, y: 16.9 }, { area: 'C', code: 'N28', ox: 120, y: 18.1 }, { area: 'C', code: 'N27', ox: 120, y: 22.1 }, { area: 'C', code: 'N26', ox: 120, y: 24.8 }, { area: 'C', code: 'N25', ox: 120, y: 28.9 }, { area: 'C', code: 'N24', ox: 120, y: 30.1 }, { area: 'C', code: 'N23', ox: 120, y: 34.1 }, { area: 'C', code: 'N22', ox: 120, y: 36.8 }, { area: 'C', code: 'N21', ox: 120, y: 40.9 }, { area: 'C', code: 'N20', ox: 120, y: 42.1 }, { area: 'C', code: 'N19', ox: 120, y: 46.1 }, { area: 'C', code: 'N18', ox: 120, y: 48.8 }, { area: 'C', code: 'N17', ox: 120, y: 52.4 }, { area: 'C', code: 'N16', ox: 120, y: 53.6 }, { area: 'C', code: 'N15', ox: 120, y: 57.5 },
                { area: 'B', code: 'N53', ox: 60, y: 4.9 }, { area: 'B', code: 'N52', ox: 60, y: 6.1 }, { area: 'B', code: 'N51', ox: 60, y: 10.1 }, { area: 'B', code: 'N50', ox: 60, y: 12.8 }, { area: 'B', code: 'N49', ox: 60, y: 16.9 }, { area: 'B', code: 'N48', ox: 60, y: 18.1 }, { area: 'B', code: 'N47', ox: 60, y: 22.1 }, { area: 'B', code: 'N46', ox: 60, y: 24.8 }, { area: 'B', code: 'N45', ox: 60, y: 28.9 }, { area: 'B', code: 'N44', ox: 60, y: 30.1 }, { area: 'B', code: 'N43', ox: 60, y: 34.1 }, { area: 'B', code: 'N42', ox: 60, y: 36.8 }, { area: 'B', code: 'N41', ox: 60, y: 40.9 }, { area: 'B', code: 'N40', ox: 60, y: 42.1 }, { area: 'B', code: 'N39', ox: 60, y: 46.1 }, { area: 'B', code: 'N38', ox: 60, y: 49.2 }, { area: 'B', code: 'N37', ox: 60, y: 52.4 }, { area: 'B', code: 'N36', ox: 60, y: 53.6 }, { area: 'B', code: 'N35', ox: 60, y: 57.5 },
                { area: 'A', code: 'N70', ox: 0, y: 12.6 }, { area: 'A', code: 'N69', ox: 0, y: 16.9 }, { area: 'A', code: 'N68', ox: 0, y: 18.1 }, { area: 'A', code: 'N67', ox: 0, y: 22.1 }, { area: 'A', code: 'N66', ox: 0, y: 24.8 }, { area: 'A', code: 'N65', ox: 0, y: 28.9 }, { area: 'A', code: 'N64', ox: 0, y: 30.1 }, { area: 'A', code: 'N63', ox: 0, y: 34.1 }, { area: 'A', code: 'N62', ox: 0, y: 36.8 }, { area: 'A', code: 'N61', ox: 0, y: 40.9 }, { area: 'A', code: 'N60', ox: 0, y: 42.1 }, { area: 'A', code: 'N59', ox: 0, y: 46.1 }, { area: 'A', code: 'N58', ox: 0, y: 48.8 }, { area: 'A', code: 'N57', ox: 0, y: 52.4 }, { area: 'A', code: 'N56', ox: 0, y: 53.6 }, { area: 'A', code: 'N55', ox: 0, y: 57.2 }
              ];

              const locateItemOnMap = (it) => {
                const fl = String(it.floor || '7F').trim();
                const ar = String(it.area || 'A').trim().toUpperCase();
                const parsed = h.parseBinCode(it.bin_code);

                if (fl === '7F') {
                  const xCode = parsed ? parsed.x : '', ySlot = parsed ? parsed.y : 35;
                  if (xCode.startsWith('M')) {
                    const aisleInfo = getAgvAisleInfo(parseInt(xCode.slice(1), 10) || 1);
                    let segY = 55.0;
                    if (ySlot <= 52) segY = 48.5 + (Math.min(52, Math.max(1, ySlot)) / 52) * 14.8;
                    else if (ySlot <= 67) segY = 66.2 + ((Math.min(67, Math.max(56, ySlot)) - 56) / 11) * 13.6;
                    else if (ySlot <= 79) segY = 82.7 + ((Math.min(79, Math.max(68, ySlot)) - 68) / 11) * 13.6;
                    else segY = 100.6 + ((Math.min(85, Math.max(80, ySlot)) - 80) / 5) * 6.4;
                    return { floor: '7F', zoneType: 'AGV', area: 'A', x: aisleInfo.aisleX, y: Number(segY.toFixed(2)), aisleName: aisleInfo.aisleName, aisleIdx: aisleInfo.aisleIdx };
                  }
                  if (xCode === 'O01') return { floor: '7F', zoneType: 'AGV', area: 'A', x: 58.0, y: 73.0, aisleName: 'O01貴重櫃走道', aisleIdx: 99 };
                  const matchedRow = HEAVY_RACK_ROWS_7F.find(r => r.code === xCode) || HEAVY_RACK_ROWS_7F.find(r => r.area === ar) || HEAVY_RACK_ROWS_7F[13];
                  const rowIdx = HEAVY_RACK_ROWS_7F.indexOf(matchedRow);
                  let aisleSvgX = matchedRow.ox + matchedRow.y + 1.85;
                  const nextRow = HEAVY_RACK_ROWS_7F[rowIdx + 1];
                  if (nextRow && nextRow.ox === matchedRow.ox && (nextRow.y - (matchedRow.y + 1.05)) >= 1.8) aisleSvgX = matchedRow.ox + matchedRow.y + 1.05 + (nextRow.y - (matchedRow.y + 1.05)) / 2;
                  else if (rowIdx > 0 && HEAVY_RACK_ROWS_7F[rowIdx - 1].ox === matchedRow.ox && (matchedRow.y - (HEAVY_RACK_ROWS_7F[rowIdx - 1].y + 1.05)) >= 1.8) aisleSvgX = matchedRow.ox + HEAVY_RACK_ROWS_7F[rowIdx - 1].y + 1.05 + (matchedRow.y - (HEAVY_RACK_ROWS_7F[rowIdx - 1].y + 1.05)) / 2;
                  const aisleSvgY = Number((37.0 + ((Math.min(75, Math.max(1, ySlot)) - 1) / 74) * 89.0).toFixed(2));
                  return { floor: '7F', zoneType: 'HEAVY', area: matchedRow.area, x: Number(aisleSvgX.toFixed(2)), y: aisleSvgY, rowCode: matchedRow.code, rowOrder: rowIdx };
                }
                if (fl === '6F') {
                  const zKey = ['B', 'C', 'D'].includes(ar) ? ar : 'B';
                  const idx = { B: 0, C: 1, D: 2 }[zKey];
                  const yVal = parsed ? parsed.y : 30;
                  return { floor: '6F', area: zKey, x: Number((idx * 60 + 14 + (yVal % 36)).toFixed(1)), y: parsed && parsed.x.startsWith('L') ? 18.0 : 6.5 };
                }
                if (fl === '8F') {
                  const zKey = ['A', 'B', 'C', 'D'].includes(ar) ? ar : 'A';
                  const idx = { A: 0, B: 1, C: 2, D: 3 }[zKey];
                  const yVal = parsed ? parsed.y : 30;
                  return { floor: '8F', area: zKey, x: Number((idx * 60 + 14 + (yVal % 36)).toFixed(1)), y: parsed && parsed.x.startsWith('Q') ? 18.0 : 6.5 };
                }
                if (fl === '3F') {
                  const rowNum = parsed ? parseInt(parsed.x.replace(/\D/g, '') || '1', 10) : 4;
                  const yVal = parsed ? parsed.y : 20;
                  return { floor: '3F', area: rowNum >= 5 ? 'B' : 'C', x: Number((109.0 + (8 - Math.min(8, Math.max(1, rowNum))) * 2.8).toFixed(1)), y: Number((60.6 + (Math.min(39, yVal) / 39) * 46.8).toFixed(1)) };
                }
                if (fl === '4F') {
                  const rowNum = parsed ? parseInt(parsed.x.replace(/\D/g, '') || '1', 10) : 5;
                  return { floor: '4F', area: 'B', x: Number((40.8 + (rowNum % 6) * 0.9).toFixed(1)), y: Number((2.6 + Math.floor(rowNum / 6) * 1.6).toFixed(1)) };
                }
                const isWest = fl.includes('西'), zKey = ['A', 'B', 'C'].includes(ar) ? ar : 'B';
                const idx = isWest ? (zKey === 'C' ? 1 : 0) : ({ A: 0, B: 1, C: 2 }[zKey] || 0);
                return { floor: fl, area: zKey, x: idx * 60 + 28.0, y: 12.0 };
              };

              const floorGraphCache = new Map();
              const getFloorRouteEngine = (fl) => {
                if (floorGraphCache.has(fl)) return floorGraphCache.get(fl);
                const routes = (Array.isArray(settings.picking_routes) ? settings.picking_routes : [])
                  .filter(r => matchFloorKey(fl, r.zoneId, r.floor) && Array.isArray(r.points) && r.points.length >= 2)
                  .map(r => ({ ...r, gPoints: r.points.map(p => toGlobalFloorCoord(fl, r.zoneId, p.x, p.y)) }));

                const orderedMain = routes.filter(r => r.routeType !== 'SHORTCUT').sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
                const mainSegs = [];
                let cumDist = 0;
                orderedMain.forEach((rt, rIdx) => {
                  for (let i = 0; i < rt.gPoints.length - 1; i++) {
                    const a = rt.gPoints[i], b = rt.gPoints[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
                    if (len > 0.05) { mainSegs.push({ routeOrder: Number(rt.order) || (rIdx + 1), a, b, len, startDist: cumDist }); cumDist += len; }
                  }
                });

                const getRouteProgress = (p) => {
                  if (mainSegs.length === 0) return Infinity;
                  let bestDist = Infinity, bestProg = Infinity;
                  mainSegs.forEach(seg => {
                    const dx = seg.b.x - seg.a.x, dy = seg.b.y - seg.a.y, lenSq = dx * dx + dy * dy;
                    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((p.x - seg.a.x) * dx + (p.y - seg.a.y) * dy) / lenSq)) : 0;
                    const d = Math.hypot(p.x - (seg.a.x + t * dx), p.y - (seg.a.y + t * dy));
                    if (d < bestDist) { bestDist = d; bestProg = seg.startDist + t * seg.len; }
                  });
                  return bestProg;
                };

                const rawSegments = [];
                routes.forEach(rt => {
                  for (let i = 0; i < rt.gPoints.length - 1; i++) {
                    const a = rt.gPoints[i], b = rt.gPoints[i + 1];
                    if (Math.hypot(b.x - a.x, b.y - a.y) > 0.05) rawSegments.push({ a, b });
                  }
                });

                const graphNodes = [], graphEdges = new Map();
                const addNode = (x, y) => {
                  const idx = graphNodes.findIndex(n => Math.hypot(n.x - x, n.y - y) < 2.0);
                  if (idx !== -1) return idx;
                  const nIdx = graphNodes.length;
                  graphNodes.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) });
                  graphEdges.set(nIdx, []);
                  return nIdx;
                };
                const addEdge = (a, b) => {
                  if (a === b) return;
                  const list = graphEdges.get(a);
                  if (list.some(e => e.to === b)) return;
                  const w = Math.hypot(graphNodes[b].x - graphNodes[a].x, graphNodes[b].y - graphNodes[a].y);
                  list.push({ to: b, w });
                  graphEdges.get(b).push({ to: a, w });
                };
                const getInter = (s1, s2) => {
                  const x1 = s1.a.x, y1 = s1.a.y, x2 = s1.b.x, y2 = s1.b.y, x3 = s2.a.x, y3 = s2.a.y, x4 = s2.b.x, y4 = s2.b.y;
                  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
                  if (Math.abs(denom) <= 1e-6) return null;
                  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
                  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
                  return (t >= -0.05 && t <= 1.05 && u >= -0.05 && u <= 1.05) ? { x: x1 + t * (x2 - x1), y: y1 + t * (y2 - y1) } : null;
                };

                rawSegments.forEach((seg, i) => {
                  const splitPts = [seg.a, seg.b];
                  rawSegments.forEach((other, j) => { if (i !== j) { const inter = getInter(seg, other); if (inter) splitPts.push(inter); } });
                  splitPts.sort((p1, p2) => Math.hypot(p1.x - seg.a.x, p1.y - seg.a.y) - Math.hypot(p2.x - seg.a.x, p2.y - seg.a.y));
                  for (let k = 0; k < splitPts.length - 1; k++) addEdge(addNode(splitPts[k].x, splitPts[k].y), addNode(splitPts[k + 1].x, splitPts[k + 1].y));
                });
                for (let i = 0; i < graphNodes.length; i++) for (let j = i + 1; j < graphNodes.length; j++) if (Math.hypot(graphNodes[j].x - graphNodes[i].x, graphNodes[j].y - graphNodes[i].y) <= 4.0) addEdge(i, j);

                const findPath = (p1, p2) => {
                  if (graphNodes.length < 2) return null;
                  let startIdx = 0, endIdx = 0, minD1 = Infinity, minD2 = Infinity;
                  graphNodes.forEach((n, idx) => {
                    const d1 = Math.hypot(n.x - p1.x, n.y - p1.y), d2 = Math.hypot(n.x - p2.x, n.y - p2.y);
                    if (d1 < minD1) { minD1 = d1; startIdx = idx; }
                    if (d2 < minD2) { minD2 = d2; endIdx = idx; }
                  });
                  if (minD1 > 35 || minD2 > 180) return null;
                  const dist = new Array(graphNodes.length).fill(Infinity), prev = new Array(graphNodes.length).fill(-1), visited = new Array(graphNodes.length).fill(false);
                  dist[startIdx] = 0;
                  for (let step = 0; step < graphNodes.length; step++) {
                    let u = -1, best = Infinity;
                    for (let i = 0; i < graphNodes.length; i++) if (!visited[i] && dist[i] < best) { best = dist[i]; u = i; }
                    if (u === -1 || u === endIdx) break;
                    visited[u] = true;
                    for (const edge of (graphEdges.get(u) || [])) if (dist[u] + edge.w < dist[edge.to]) { dist[edge.to] = dist[u] + edge.w; prev[edge.to] = u; }
                  }
                  if (dist[endIdx] === Infinity) return null;
                  const chain = [];
                  for (let at = endIdx; at !== -1; at = prev[at]) chain.push(graphNodes[at]);
                  chain.reverse();
                  const path = [{ x: p1.x, y: p1.y }];
                  if (chain[0] && Math.abs(p1.x - chain[0].x) > 0.3 && Math.abs(p1.y - chain[0].y) > 0.3) path.push({ x: p1.x, y: chain[0].y });
                  chain.forEach(n => path.push({ x: n.x, y: n.y }));
                  const last = chain[chain.length - 1];
                  if (last && Math.abs(p2.x - last.x) > 0.3 && Math.abs(p2.y - last.y) > 0.3) path.push({ x: p2.x, y: last.y });
                  path.push({ x: p2.x, y: p2.y });
                  return path;
                };

                const engine = { getRouteProgress, findPath };
                floorGraphCache.set(fl, engine);
                return engine;
              };

              const allWps7F = (Array.isArray(settings.waypoint_nodes) ? settings.waypoint_nodes : [])
                .filter(w => String(w.zoneId || '').startsWith('7F'))
                .map(w => ({ ...w, g: toGlobalFloorCoord('7F', w.zoneId, w.x, w.y) }));

              const customStartWp = allWps7F.find(w => w.type === 'START');
              const customSmallPackWp = allWps7F.find(w => w.type === 'PACK_SMALL');
              const customLargePackWp = allWps7F.find(w => w.type === 'PACK_LARGE');

              const buildFloorWaypoints = (floorKey, p1, p2) => {
                const customPath = getFloorRouteEngine(floorKey).findPath(p1, p2);
                if (customPath && customPath.length >= 2) return customPath;

                if (floorKey === '7F') {
                  const pts = [{ x: p1.x, y: p1.y }];
                  const pushPt = (nx, ny) => { const last = pts[pts.length - 1]; if (Math.abs(last.x - nx) > 0.15 || Math.abs(last.y - ny) > 0.15) pts.push({ x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)) }); };
                  if (Math.abs(p1.x - p2.x) < 0.6) { pushPt(p2.x, p2.y); return pts; }
                  const isP1Agv = p1.x >= 23.0 && p1.x <= 78.5 && p1.y >= 46.5 && p1.y <= 109.0;
                  const isP2Agv = p2.x >= 23.0 && p2.x <= 78.5 && p2.y >= 46.5 && p2.y <= 109.0;
                  if (p1.y >= 47 && p1.y <= 60 && p1.x >= 72 && p1.x <= 108 && p2.x >= 60) { pushPt(70.0, p1.y); pushPt(70.0, 73.0); pushPt(p2.x, 73.0); pushPt(p2.x, p2.y); return pts; }
                  if (isP1Agv && isP2Agv) {
                    let bestH = AGV_H_AISLES[0], minCost = Infinity;
                    AGV_H_AISLES.forEach(hy => { const cost = Math.abs(p1.y - hy) + Math.abs(p2.y - hy); if (cost < minCost) { minCost = cost; bestH = hy; } });
                    pushPt(p1.x, bestH); pushPt(p2.x, bestH); pushPt(p2.x, p2.y); return pts;
                  }
                  if (!isP1Agv && isP2Agv) {
                    const exitY = p1.y <= 54 ? 35.0 : (p1.y <= 88 ? 73.0 : 102.0);
                    pushPt(p1.x, exitY); if (exitY !== 35.0) { pushPt(60.5, exitY); pushPt(60.5, 36.0); }
                    pushPt(p2.x, 36.0); pushPt(p2.x, p2.y); return pts;
                  }
                  if (isP1Agv && !isP2Agv) {
                    pushPt(p1.x, 36.0);
                    if (p2.x <= 40) { pushPt(p2.x, 36.0); pushPt(p2.x, p2.y); }
                    else { pushPt(59.5, 36.0); pushPt(59.5, p2.y); pushPt(p2.x, p2.y); }
                    return pts;
                  }
                  const HEAVY_H_AISLES = [35.0, 73.0, 102.0, 128.0];
                  const exitY = ((p1.rowOrder ?? 0) % 2 === 0) ? (HEAVY_H_AISLES.find(hy => hy >= p1.y - 0.5) || 128.0) : ([...HEAVY_H_AISLES].reverse().find(hy => hy <= p1.y + 0.5) || 35.0);
                  pushPt(p1.x, exitY); pushPt(p2.x, exitY); pushPt(p2.x, p2.y);
                  return pts;
                }

                return [{ x: p1.x, y: p1.y }, { x: p2.x, y: p1.y }, { x: p2.x, y: p2.y }];
              };

              const getElevatorConfig = (floor, area) => {
                const fl = String(floor || '').trim();
                const ar = String(area || '').trim().toUpperCase();
                const waitSec = h.getFloorElevatorSec(fl, settings);
                const wantSide = (fl.includes('西') || fl === '3F') ? 'WEST' : (fl.includes('東') ? 'EAST' : '');

                const customElev = allWps7F.find(w => w.type === 'ELEVATOR' && Array.isArray(w.targetFloors) && w.targetFloors.includes(fl) && (!wantSide || w.side === wantSide) && (!w.area || w.area === ar))
                  || allWps7F.find(w => w.type === 'ELEVATOR' && Array.isArray(w.targetFloors) && w.targetFloors.includes(fl));

                if (customElev) {
                  const targetSide = customElev.side || wantSide, targetArea = customElev.area || ar;
                  const targetWp = (Array.isArray(settings.waypoint_nodes) ? settings.waypoint_nodes : []).find(w =>
                    w.type === 'ELEVATOR' && matchFloorKey(fl, w.zoneId, w.floor) && w.side === targetSide && w.area === targetArea
                  );
                  const tg = targetWp ? toGlobalFloorCoord(fl, targetWp.zoneId, targetWp.x, targetWp.y) : null;
                  return {
                    elevatorName: `${customElev.name}（前往 ${fl}）`,
                    waitSec,
                    x7F: customElev.g.x,
                    y7F: customElev.g.y,
                    xTarget: tg ? tg.x : (fl === '4F' ? 49.8 : (fl === '3F' ? 116.0 : 57.0)),
                    yTarget: tg ? tg.y : (fl === '4F' ? 21.0 : (fl === '3F' ? 112.0 : 9.0))
                  };
                }

                if (fl === '4F') return { elevatorName: '中央客梯／貨梯（4F貴重區）', waitSec, x7F: 112.0, y7F: 128.0, xTarget: 49.8, yTarget: 21.0 };
                if (fl === '6F') {
                  const zKey = ['B', 'C', 'D'].includes(ar) ? ar : 'B';
                  const idx6 = { B: 0, C: 1, D: 2 }[zKey];
                  return { elevatorName: `東側 ${zKey}區 5T 大貨梯`, waitSec, x7F: (ZONE_X_OFFSET_7F[zKey] || 60) + (zKey === 'C' ? 2.0 : 57.0), y7F: 24.0, xTarget: idx6 * 60 + (zKey === 'C' ? 2.2 : (zKey === 'D' ? 51.0 : 58.0)), yTarget: zKey === 'D' ? 8.0 : 21.0 };
                }
                if (fl === '8F') {
                  const zKey = ['A', 'B', 'C', 'D'].includes(ar) ? ar : 'A';
                  const idx8 = { A: 0, B: 1, C: 2, D: 3 }[zKey];
                  return { elevatorName: `東側 ${zKey}區 5T 大貨梯`, waitSec, x7F: (ZONE_X_OFFSET_7F[zKey] || 0) + (zKey === 'A' ? 9.0 : (zKey === 'C' ? 2.0 : 57.0)), y7F: 24.0, xTarget: idx8 * 60 + (zKey === 'A' ? 9.0 : (zKey === 'C' ? 2.0 : (zKey === 'D' ? 51.0 : 58.0))), yTarget: zKey === 'A' || zKey === 'D' ? 8.0 : 21.0 };
                }
                const zKey = ar === 'C' ? 'C' : 'B';
                return { elevatorName: `西側 ${zKey}區 5T 大貨梯`, waitSec, x7F: zKey === 'C' ? 124.0 : 116.0, y7F: 128.0, xTarget: fl === '3F' ? (zKey === 'C' ? 124.0 : 116.0) : 57.0, yTarget: fl === '3F' ? 112.0 : 9.0 };
              };

              const allSteps = [], orderSummaries = [];
              let cumDistanceM = 0, cumDurationSec = 0;
              const startPt7F = customStartWp ? { floor: '7F', x: customStartWp.g.x, y: customStartWp.g.y } : { floor: '7F', x: 90.0, y: 54.0 };
              let cur = { ...startPt7F };

              const pushWalkStep = (orderIndex, orderNo, toPt, label, itemInfo = null, pickSec = 0) => {
                const waypoints = buildFloorWaypoints(toPt.floor, cur, toPt);
                let distM = 0;
                for (let k = 1; k < waypoints.length; k++) distM += Math.abs(waypoints[k].x - waypoints[k - 1].x) + Math.abs(waypoints[k].y - waypoints[k - 1].y);
                distM = Number(distM.toFixed(1));
                const walkSec = Math.round(distM / walkSpeedMps);
                cumDistanceM = Number((cumDistanceM + distM).toFixed(1));
                cumDurationSec += walkSec + pickSec;
                allSteps.push({ orderIndex, orderNo, type: itemInfo ? 'PICK' : 'WALK', floor: toPt.floor, from: { x: cur.x, y: cur.y }, to: { x: toPt.x, y: toPt.y }, waypoints, distanceM: distM, durationSec: walkSec + pickSec, cumDistanceM, cumDurationSec, label, item: itemInfo });
                cur = { ...toPt };
              };

              orderQueue.forEach((ord, ordIdx) => {
                let orderTotalCf = 0, hasOversizeItem = false;
                const startDistBefore = cumDistanceM, startSecBefore = cumDurationSec;
                ord.items.forEach(it => {
                  const lineCf = Number((it.unit_cf * it.order_qty).toFixed(4));
                  it.line_cf = lineCf; orderTotalCf += lineCf;
                  if (it.volume_type === '大材積' || it.volume_type === '超大材' || it.unit_cf > SMALL_LINE_MAX_CF) hasOversizeItem = true;
                });
                orderTotalCf = Number(orderTotalCf.toFixed(4));
                const isSmallLine = !hasOversizeItem && orderTotalCf <= SMALL_LINE_MAX_CF;
                const packingLine = isSmallLine
                  ? { type: 'SMALL', name: '7F-A 小線出貨區 (≤30×21×39cm)', floor: '7F', x: customSmallPackWp ? customSmallPackWp.g.x : 24.0, y: customSmallPackWp ? customSmallPackWp.g.y : 30.0 }
                  : { type: 'LARGE', name: '7F-B 大線出貨區 (>30×21×39cm)', floor: '7F', x: customLargePackWp ? customLargePackWp.g.x : 90.0, y: customLargePackWp ? customLargePackWp.g.y : 41.0 };

                if (ordIdx > 0) pushWalkStep(ordIdx, ord.orderNo, startPt7F, `🔄 返回【7F-B 綠框出發區】領取新撿貨單【${ord.orderNo}】`);
                allSteps.push({ orderIndex: ordIdx, orderNo: ord.orderNo, type: 'START', floor: '7F', from: startPt7F, to: startPt7F, waypoints: [startPt7F], distanceM: 0, durationSec: 0, cumDistanceM, cumDurationSec, label: `🚩 【${ord.orderNo}】從 7F-B 綠框出發（預計送往：${packingLine.name}）` });

                const locatedItems = ord.items.map(it => ({ ...it, loc: locateItemOnMap(it) }));

                if (simMode === 'SALES_TRADE' || simMode === 'CAT_SALES_TRADE') {
                  locatedItems.forEach((it, vIdx) => {
                    const tier = h.classifySalesTier(it.monthly_sales, settings);
                    if (tier !== 'A' && tier !== 'B') return;
                    const shouldMove = simMode === 'SALES_TRADE' ? (it.loc.floor !== '7F' || it.loc.x > 85 || it.loc.y > 72) : (it.loc.floor !== '7F' || it.loc.x > 130 || it.loc.y > 95);
                    if (shouldMove) {
                      const isHeavy = it.volume_type === '大材積' || it.volume_type === '超大材';
                      it.loc = isHeavy
                        ? { floor: '7F', zoneType: 'HEAVY', area: 'B', x: Number((72 + (vIdx % 5) * 3.8).toFixed(2)), y: Number((49 + ((vIdx * 3) % 16)).toFixed(2)), rowCode: '虛擬前移-B區', rowOrder: 38 + (vIdx % 5) }
                        : { floor: '7F', zoneType: 'AGV', area: 'A', x: Number((38 + (vIdx % 6) * 2.8).toFixed(2)), y: Number((52 + ((vIdx * 2) % 14)).toFixed(2)), aisleName: '虛擬黃金區-A前段', aisleIdx: 8 + (vIdx % 6) };
                      it.isVirtualMoved = true;
                    }
                  });
                }

                const engine7F = getFloorRouteEngine('7F');
                const items7F = locatedItems
                  .filter(it => it.loc.floor === '7F')
                  .map(it => ({ ...it, routeProgress: engine7F.getRouteProgress(it.loc) }))
                  .sort((a, b) => {
                    if (Number.isFinite(a.routeProgress) && Number.isFinite(b.routeProgress) && Math.abs(a.routeProgress - b.routeProgress) > 0.05) return a.routeProgress - b.routeProgress;
                    const typeA = a.loc.zoneType === 'AGV' ? 2 : 1, typeB = b.loc.zoneType === 'AGV' ? 2 : 1;
                    if (typeA !== typeB) return typeA - typeB;
                    return typeA === 1 ? ((b.loc.x - a.loc.x) || (a.loc.y - b.loc.y)) : ((a.loc.aisleIdx - b.loc.aisleIdx) || (a.loc.y - b.loc.y));
                  });

                items7F.forEach((it, idx) => {
                  const aisleHint = it.loc.aisleName ? ` [${it.loc.aisleName}]` : (it.loc.rowCode ? ` [${it.loc.area}區-${it.loc.rowCode}]` : '');
                  pushWalkStep(ordIdx, ord.orderNo, it.loc, `📦 [${ord.orderNo}] 7F 撿貨 (${idx + 1}/${items7F.length})${aisleHint}：${it.bin_code}｜${it.sku_name} ×${it.order_qty}${it.isSplit ? ' [拆單補撿]' : ''}${it.isVirtualMoved ? ' [✨虛擬前移]' : ''}`, it, pickSecPerItem);
                });

                const otherItems = locatedItems.filter(it => it.loc.floor !== '7F');
                const floorGroupMap = new Map();
                otherItems.forEach(it => {
                  const gKey = `${it.loc.floor}`;
                  if (!floorGroupMap.has(gKey)) floorGroupMap.set(gKey, []);
                  floorGroupMap.get(gKey).push(it);
                });

                floorGroupMap.forEach((groupList, flKey) => {
                  const flEngine = getFloorRouteEngine(flKey);
                  groupList.forEach(it => { it.routeProgress = flEngine.getRouteProgress(it.loc); });
                  groupList.sort((a, b) => {
                    if (Number.isFinite(a.routeProgress) && Number.isFinite(b.routeProgress) && Math.abs(a.routeProgress - b.routeProgress) > 0.05) {
                      return a.routeProgress - b.routeProgress;
                    }
                    return (a.loc.x - b.loc.x) || (a.loc.y - b.loc.y);
                  });

                  const firstItem = groupList[0];
                  const elev = getElevatorConfig(firstItem.loc.floor, firstItem.loc.area || firstItem.area);

                  pushWalkStep(ordIdx, ord.orderNo, { floor: '7F', x: elev.x7F, y: elev.y7F }, `🚶 [${ord.orderNo}] 前往 7F ${elev.elevatorName} 口`);

                  cumDurationSec += elev.waitSec;
                  allSteps.push({
                    orderIndex: ordIdx, orderNo: ord.orderNo, type: 'ELEVATOR', floor: firstItem.loc.floor,
                    from: { x: elev.x7F, y: elev.y7F }, to: { x: elev.xTarget, y: elev.yTarget }, waypoints: [{ x: elev.xTarget, y: elev.yTarget }],
                    distanceM: 0, durationSec: elev.waitSec, cumDistanceM, cumDurationSec,
                    label: `🛗 [${ord.orderNo}] 搭乘【${elev.elevatorName}】前往 ${firstItem.loc.floor}（等梯＋升降 ${elev.waitSec}秒）`
                  });
                  cur = { floor: firstItem.loc.floor, x: elev.xTarget, y: elev.yTarget };

                  groupList.forEach((it, idx) => {
                    pushWalkStep(ordIdx, ord.orderNo, { floor: it.loc.floor, x: it.loc.x, y: it.loc.y }, `📦 [${ord.orderNo}] ${it.loc.floor} 撿貨 (${idx + 1}/${groupList.length})：${it.bin_code}｜${it.sku_name} ×${it.order_qty}${it.isSplit ? ' [拆單補撿]' : ''}`, it, pickSecPerItem);
                  });

                  pushWalkStep(ordIdx, ord.orderNo, { floor: firstItem.loc.floor, x: elev.xTarget, y: elev.yTarget }, `🚶 [${ord.orderNo}] 返回 ${firstItem.loc.floor} ${elev.elevatorName} 口`);

                  cumDurationSec += elev.waitSec;
                  allSteps.push({
                    orderIndex: ordIdx, orderNo: ord.orderNo, type: 'ELEVATOR', floor: '7F',
                    from: { x: elev.xTarget, y: elev.yTarget }, to: { x: elev.x7F, y: elev.y7F }, waypoints: [{ x: elev.x7F, y: elev.y7F }],
                    distanceM: 0, durationSec: elev.waitSec, cumDistanceM, cumDurationSec,
                    label: `🛗 [${ord.orderNo}] 搭乘【${elev.elevatorName}】返回 7F`
                  });
                  cur = { floor: '7F', x: elev.x7F, y: elev.y7F };
                });

                pushWalkStep(ordIdx, ord.orderNo, { floor: '7F', x: packingLine.x, y: packingLine.y }, `🏁 【${ord.orderNo}】結單送達：【${packingLine.name}】`, null, 10);

                orderSummaries.push({
                  orderNo: ord.orderNo,
                  itemCount: ord.items.length,
                  totalQty: ord.items.reduce((s, x) => s + x.order_qty, 0),
                  totalCubicFeet: orderTotalCf,
                  packingLine,
                  distanceM: Number((cumDistanceM - startDistBefore).toFixed(1)),
                  durationSec: cumDurationSec - startSecBefore
                });
              });

              res.json({
                success: true, simMode,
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

  // 10. 黃金區域最佳化配置建議（排除純庫區 STORAGE，僅統計撿貨區，並回傳 T1~T4 需求才數與缺口）
  router.get('/golden-zone-plan', (req, res) => {
    h.ensureTables(() => {
      h.getModeSettings((settings) => {
        h.getUnitCfCatalog((unitCfCatalog) => {
          h.getLatestLocTypeHealthMap((healthMap) => {
            db.all(`SELECT * FROM storage_placement_rules WHERE enabled = 1`, [], (rErr, ruleRows) => {
              const rules = (ruleRows || []).map(r => ({
                ...r,
                zone_role: h.VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK',
                walk_distance_m: Number(r.walk_distance_m || 0),
                round_trip_sec: Math.round(Number(r.round_trip_sec || 0))
              }));

              h.loadAuditRecordsWithSales((err, records) => {
                if (err) return res.status(500).json({ success: false, message: err.message });
                if (!records || records.length === 0) return res.json({ success: true, hasData: false });

                const defaultFillRatio = Math.min(1, Math.max(0.2, Number(settings.slot_fill_rate_pct ?? 80) / 100));
                const getHealthPct = (rawType) => {
                  const t = String(rawType || '').trim();
                  const base = h.normalizeBaseRackType(t);
                  const rate = healthMap[t] || healthMap[base] || 0;
                  return rate > 0 ? Math.min(100, rate) : Math.round(defaultFillRatio * 100);
                };

                const walkSpeedMps = Math.max(0.2, Number(settings.walk_speed_mps ?? 1.1));
                const t1Max = Number(settings.tier_t1_max ?? 60);
                const t2Max = Number(settings.tier_t2_max ?? 120);
                const t3Max = Number(settings.tier_t3_max ?? 180);
                const tierAMin = Number(settings.tierA_min ?? 51);
                const tierBMin = Number(settings.tierB_min ?? 10);
                const tierCMin = Number(settings.tierC_min ?? 1);

                const classifyItemTier = (sales) => {
                  const s = Number(sales || 0);
                  if (s >= tierAMin) return 'T1';
                  if (s >= tierBMin) return 'T2';
                  if (s >= tierCMin) return 'T3';
                  return 'T4';
                };

                const groupAgg = new Map();
                let totalInventoryCf = 0;

                records.forEach(rec => {
                  const cf = Number(rec.total_cubic_feet || 0);
                  const sales = Number(rec.monthly_sales || 0);
                  const catCode = String(rec.cat_code || '').trim() || 'XX';
                  const catName = String(rec.cat_name || '未分類').trim();
                  const zoneId = String(rec.zone_id || '').trim() || '未編碼';
                  const zoneName = String(rec.zone_name || zoneId).trim();
                  const volType = String(rec.volume_type || '小材積').trim();
                  const trade = String(rec.trade_type || '').trim();
                  const sku = String(rec.sku_id || '').trim();
                  const itemTier = classifyItemTier(sales);
                  totalInventoryCf += cf;

                  const key = `${itemTier}|${catCode}|${zoneId}|${volType}`;
                  if (!groupAgg.has(key)) {
                    groupAgg.set(key, {
                      itemTier, catCode, catName, zoneId, zoneName, volType,
                      skuSet: new Set(), skuSalesMap: new Map(), items: [],
                      binCount: 0, totalCf: 0, borrowCf: 0, buyCf: 0
                    });
                  }
                  const g = groupAgg.get(key);
                  if (sku) {
                    g.skuSet.add(sku);
                    if (!g.skuSalesMap.has(sku) || sales > g.skuSalesMap.get(sku)) {
                      g.skuSalesMap.set(sku, sales);
                    }
                  }
                  g.binCount++;
                  g.totalCf += cf;
                  if (trade === '借') g.borrowCf += cf;
                  if (trade === '採') g.buyCf += cf;
                  g.items.push({
                    sku_id: sku,
                    sku_name: rec.sku_name || '',
                    floor: rec.floor || '',
                    bin_code: rec.bin_code || '',
                    qty: Number(rec.qty || 0),
                    total_cf: Number(cf.toFixed(2)),
                    monthly_sales: Math.round(sales),
                    age: Number(rec.age || 0),
                    trade_type: trade
                  });
                });

                const demandGroups = Array.from(groupAgg.values()).map(g => {
                  const skuSalesArr = Array.from(g.skuSalesMap.values());
                  const avgSales = skuSalesArr.length > 0
                    ? Math.round(skuSalesArr.reduce((s, v) => s + v, 0) / skuSalesArr.length)
                    : 0;
                  return {
                    itemTier: g.itemTier,
                    catCode: g.catCode,
                    catName: g.catName,
                    zoneId: g.zoneId,
                    zoneName: g.zoneName,
                    volType: g.volType,
                    skuCount: g.skuSet.size,
                    binCount: g.binCount,
                    totalCf: Number(g.totalCf.toFixed(1)),
                    avgMonthlySales: avgSales,
                    heatDensity: Number((avgSales / Math.max(1, g.totalCf)).toFixed(2)),
                    dominantTrade: g.borrowCf >= g.buyCf ? '借' : '採',
                    items: g.items.sort((a, b) => b.monthly_sales - a.monthly_sales).slice(0, 200)
                  };
                }).sort((a, b) => b.avgMonthlySales - a.avgMonthlySales || b.heatDensity - a.heatDensity);

                const tierMeta = [
                  { id: 'T1', title: `T1 頂級黃金區（往返 < ${t1Max} 秒｜月銷 ≥ ${tierAMin}）`, priority: 1, elevNote: '7F-B 前段、7F-A 前段、O 區' },
                  { id: 'T2', title: `T2 次級黃金區（往返 ${t1Max}~${t2Max - 1} 秒｜月銷 ${tierBMin}~${tierAMin - 1}）`, priority: 2, elevNote: '7F-B 後段、7F-A 中段、7F-C 前段' },
                  { id: 'T3', title: `T3 一般區（往返 ${t2Max}~${t3Max - 1} 秒｜月銷 ${tierCMin}~${tierBMin - 1}）`, priority: 3, elevNote: '7F-D（含 7F-A/C 遠段）' },
                  { id: 'T4', title: `T4 遠端區（往返 ≥ ${t3Max} 秒｜月銷 = 0）`, priority: 4, elevNote: '3F-B/C、2F東-A/B、2F西-B、4F-B、6F-B/C、8F-B/C/D' }
                ];
                const tierMap = new Map(tierMeta.map(m => [m.id, { ...m, rawCapCf: 0, capacityCf: 0, usedCf: 0, typeBuckets: new Map() }]));

                const getRuleEstSec = (r) => {
                  const fl = String(r.floor || '7F').trim();
                  const ar = String(r.area || 'B').trim().toUpperCase();
                  const xCode = String(r.x_start || '').trim().toUpperCase();
                  const elevRoundTrip = fl.startsWith('7F') ? 0 : h.getFloorElevatorSec(fl, settings) * 2;
                  const dwellSec = 10;

                  if (r.round_trip_sec > 0) return Math.round(r.round_trip_sec);
                  if (r.walk_distance_m > 0) {
                    return Math.round(r.walk_distance_m / walkSpeedMps + elevRoundTrip + dwellSec);
                  }

                  if (fl.startsWith('7F')) {
                    const mNumMatch = xCode.match(/^M(\d+)/);
                    const mNum = mNumMatch ? parseInt(mNumMatch[1], 10) : -1;
                    const nNumMatch = xCode.match(/^N(\d+)/);
                    const nNum = nNumMatch ? parseInt(nNumMatch[1], 10) : -1;

                    if (ar === 'A') {
                      if (xCode.startsWith('O') || (mNum >= 1 && mNum <= 5)) return Math.round(t1Max * 0.92);
                      if (mNum >= 40 && mNum <= 53) return Math.round(t2Max + (t3Max - t2Max) * 0.25);
                      return Math.round(t1Max + (t2Max - t1Max) * 0.45);
                    }
                    if (ar === 'B') {
                      if (nNum >= 52 && nNum <= 75) return Math.round(t1Max + (t2Max - t1Max) * 0.4);
                      return Math.round(t1Max * 0.75);
                    }
                    if (ar === 'C') {
                      if (nNum >= 15 && nNum <= 22) return Math.round(t2Max + (t3Max - t2Max) * 0.2);
                      return Math.round(t1Max + (t2Max - t1Max) * 0.85);
                    }
                    return Math.round(t2Max + (t3Max - t2Max) * 0.5);
                  }

                  const estRoundTripM = (fl.startsWith('6F') || fl.startsWith('8F')) ? 480 : 600;
                  return Math.round(estRoundTripM / walkSpeedMps + elevRoundTrip + dwellSec);
                };

                // 只統計「撿貨區 (PICK / BOTH)」，排除 CLOSED、1F 以及純庫區 STORAGE
                rules.forEach(r => {
                  if (r.zone_role === 'CLOSED' || r.zone_role === 'STORAGE' || String(r.floor).startsWith('1F')) return;
                  const estSec = getRuleEstSec(r);
                  const tierId = estSec < t1Max ? 'T1' : (estSec < t2Max ? 'T2' : (estSec < t3Max ? 'T3' : 'T4'));
                  const tBucket = tierMap.get(tierId);

                  const rawCap = h.computeRuleMaxCubicFeet(r, unitCfCatalog);
                  if (rawCap <= 0) return;
                  const lt = String(r.storage_type || '未分類').trim();
                  const healthPct = getHealthPct(lt);
                  const effCap = rawCap * (healthPct / 100);

                  tBucket.rawCapCf += rawCap;
                  tBucket.capacityCf += effCap;

                  if (!tBucket.typeBuckets.has(lt)) {
                    tBucket.typeBuckets.set(lt, {
                      locType: lt,
                      healthPct,
                      rawCapCf: 0,
                      capacityCf: 0,
                      usedCf: 0,
                      zonesSet: new Set(),
                      allowedVols: (lt.includes('重型') || lt.includes('落地')) ? ['大材積', '超大材', '小材積'] : ['小材積'],
                      assignedGroups: []
                    });
                  }
                  const tb = tBucket.typeBuckets.get(lt);
                  tb.rawCapCf += rawCap;
                  tb.capacityCf += effCap;
                  const scopeTag = `${r.floor}-${r.area || ''}${r.x_start ? `(${r.x_start})` : ''}`;
                  tb.zonesSet.add(scopeTag);
                });

                const tierOrder = ['T1', 'T2', 'T3', 'T4'];
                demandGroups.forEach(dg => {
                  let remainCf = dg.totalCf;
                  const startIdx = Math.max(0, tierOrder.indexOf(dg.itemTier));
                  for (let i = startIdx; i < tierOrder.length; i++) {
                    if (remainCf <= 0.5) break;
                    const tBucket = tierMap.get(tierOrder[i]);
                    for (const tb of tBucket.typeBuckets.values()) {
                      if (remainCf <= 0.5) break;
                      if (!tb.allowedVols.includes(dg.volType)) continue;
                      const avail = tb.capacityCf - tb.usedCf;
                      if (avail <= 5) continue;
                      const alloc = Math.min(remainCf, avail);
                      tb.usedCf += alloc;
                      tBucket.usedCf += alloc;
                      remainCf -= alloc;
                      tb.assignedGroups.push({
                        catCode: dg.catCode,
                        catName: dg.catName,
                        zoneId: dg.zoneId,
                        zoneName: dg.zoneName,
                        volType: dg.volType,
                        skuCount: dg.skuCount,
                        avgMonthlySales: dg.avgMonthlySales,
                        dominantTrade: dg.dominantTrade,
                        allocatedCf: Number(alloc.toFixed(1)),
                        items: dg.items
                      });
                    }
                  }
                });

                const allStorageTypes = new Set();
                const zonePlans = tierMeta.map(meta => {
                  const t = tierMap.get(meta.id);
                  const storageTypes = Array.from(t.typeBuckets.values()).map(tb => {
                    allStorageTypes.add(tb.locType);
                    const catMap = new Map();
                    tb.assignedGroups.forEach(ag => {
                      const cKey = `${ag.catCode}-${ag.catName}`;
                      if (!catMap.has(cKey)) catMap.set(cKey, { label: cKey, cf: 0, salesAcc: 0, skuAcc: 0, subZones: [] });
                      const c = catMap.get(cKey);
                      c.cf = Number((c.cf + ag.allocatedCf).toFixed(1));
                      c.salesAcc += ag.avgMonthlySales * Math.max(1, ag.skuCount);
                      c.skuAcc += Math.max(1, ag.skuCount);
                      c.subZones.push(ag);
                    });
                    return {
                      locType: tb.locType,
                      healthPct: tb.healthPct,
                      rawCapCf: Math.round(tb.rawCapCf),
                      capacityCf: Math.round(tb.capacityCf),
                      usedCf: Math.round(tb.usedCf),
                      utilizationPct: tb.capacityCf > 0 ? Math.min(100, Math.round((tb.usedCf / tb.capacityCf) * 100)) : 0,
                      zoneScope: Array.from(tb.zonesSet).slice(0, 8).join('、'),
                      categories: Array.from(catMap.values())
                        .map(c => ({
                          label: c.label,
                          cf: c.cf,
                          avgSales: c.skuAcc > 0 ? Math.round(c.salesAcc / c.skuAcc) : 0,
                          subZones: c.subZones
                        }))
                        .sort((a, b) => b.avgSales - a.avgSales)
                    };
                  }).sort((a, b) => b.capacityCf - a.capacityCf);

                  const tierDemandCf = Math.round(
                    demandGroups
                      .filter(dg => dg.itemTier === t.id)
                      .reduce((s, dg) => s + Number(dg.totalCf || 0), 0)
                  );
                  const surplusCf = Math.round(t.capacityCf - tierDemandCf);

                  return {
                    id: t.id,
                    title: t.title,
                    priority: t.priority,
                    elevatorNote: t.elevNote,
                    rawCapacityCf: Math.round(t.rawCapCf),
                    capacityCf: Math.round(t.capacityCf),
                    usedCf: Math.round(t.usedCf),
                    demandCf: tierDemandCf,
                    surplusCf,
                    isShortage: surplusCf < 0,
                    utilizationPct: t.capacityCf > 0 ? Math.min(100, Math.round((t.usedCf / t.capacityCf) * 100)) : 0,
                    storageTypes
                  };
                });

                res.json({
                  success: true,
                  hasData: true,
                  totalInventoryCf: Number(totalInventoryCf.toFixed(1)),
                  totalCategoriesCount: demandGroups.length,
                  storageTypeList: Array.from(allStorageTypes).sort(),
                  healthMap,
                  zonePlans
                });
              });
            });
          });
        });
      });
    });
  });

  // 11. AI 智慧診斷分析模組（排除 #N/A 大區統計、明確區分才數健康度與儲格佔用率、爆品改建議保留天數/PCS）
  router.get('/ai-diagnosis', (req, res) => {
    h.ensureTables(() => {
      h.getModeSettings((settings) => {
        h.getCategoryDefinitions((catDefs) => {
          db.all(`SELECT * FROM storage_placement_rules WHERE enabled = 1`, [], (rErr, ruleRows) => {
            const rules = (ruleRows || []).map(r => {
              const isSingleX = r.x_start === r.x_end, is5CharSingle = isSingleX && String(r.x_start).length >= 5;
              const ySpan = Math.abs(parseInt(r.y_end || '999', 10) - parseInt(r.y_start || '0', 10));
              return { ...r, zone_role: h.VALID_ZONE_ROLES.includes(r.zone_role) ? r.zone_role : 'PICK', _specificity: is5CharSingle ? 3 : (isSingleX && ySpan < 900 ? 2 : (isSingleX ? 1 : 0)), _ySpan: ySpan };
            }).sort((a, b) => b._specificity - a._specificity || a._ySpan - b._ySpan || b.id - a.id);

            db.all(`SELECT floor, zone, loc_type, cubic_feet, grid_count FROM locations_master`, [], (mErr, masterRows) => {
              h.loadAuditRecordsWithSales(async (err, records) => {
                if (err) return res.status(500).json({ success: false, message: err.message });
                if (!records || records.length === 0) return res.json({ success: true, hasData: false, message: '尚無 80 庫庫存資料，請先匯入庫存！' });

                const VOL_ORDER = ['小材積', '大材積', '超大材'];
                const normalizeVol = (v) => { const s = String(v || '').trim(); return s.includes('超大') ? '超大材' : (s.includes('大') ? '大材積' : '小材積'); };
                const catNameByCode = new Map();
                h.DEFAULT_CATEGORIES_CATALOG.forEach(c => { if (c.cat_code && c.cat_name) catNameByCode.set(c.cat_code, c.cat_name); });
                records.forEach(rec => {
                  const cCode = String(rec.cat_code || '').trim() || String(rec.zone_id || '').slice(0, 2);
                  const cName = String(rec.cat_name || '').trim();
                  if (cCode && cName && cName !== cCode && cName.toUpperCase() !== '#N/A') catNameByCode.set(cCode, cName);
                });

                const defFloorByZoneVol = new Map(), defFloorsByCatVol = new Map(), zoneMetaById = new Map();
                (catDefs || []).forEach(d => {
                  const zId = String(d.zone_id || '').trim(), zName = String(d.zone_name || '').trim(), vol = normalizeVol(d.vol), fl = String(d.floor || '').trim();
                  const cCode = String(d.cat_code || zId.slice(0, 2)).trim(), rawCName = String(d.cat_name || '').trim();
                  if (rawCName.toUpperCase() === '#N/A') return;
                  const cName = (rawCName && rawCName !== cCode) ? rawCName : (catNameByCode.get(cCode) || cCode);
                  if (cCode && cName && cName !== cCode && !catNameByCode.has(cCode)) catNameByCode.set(cCode, cName);
                  if (zId && !zoneMetaById.has(zId)) zoneMetaById.set(zId, { zoneName: zName, catCode: cCode, catName: cName });
                  if (zId && vol && fl) defFloorByZoneVol.set(`${zId}|${vol}`, fl);
                  if (cCode && vol && fl) { const ck = `${cCode}|${vol}`; if (!defFloorsByCatVol.has(ck)) defFloorsByCatVol.set(ck, new Set()); defFloorsByCatVol.get(ck).add(fl); }
                });

                const floorCapMap = {}, bigZoneVolMap = {}, smallZoneVolMap = {};
                let closedZoneCount = 0, hotInStorageCount = 0, mislocatedCfTotal = 0;
                (masterRows || []).forEach(m => {
                  const fl = String(m.floor || '').trim(); if (!fl) return;
                  if (!floorCapMap[fl]) floorCapMap[fl] = { floor: fl, planGrids: 0, planCf: 0, usedBins: new Set(), skuSet: new Set(), pcs: 0, usedCf: 0 };
                  floorCapMap[fl].planGrids += Number(m.grid_count || 0); floorCapMap[fl].planCf += Number(m.cubic_feet || 0);
                });
                (catDefs || []).forEach(d => {
                  const zId = String(d.zone_id || '').trim(), zName = String(d.zone_name || '').trim(), vol = normalizeVol(d.vol), fl = String(d.floor || '').trim(), cCode = String(d.cat_code || zId.slice(0, 2)).trim(), cName = catNameByCode.get(cCode) || String(d.cat_name || '').trim() || cCode;
                  if (cName.toUpperCase() === '#N/A') return;
                  if (cCode) { const bKey = `${cCode}|${vol}`; if (!bigZoneVolMap[bKey]) bigZoneVolMap[bKey] = { key: bKey, catCode: cCode, catName: cName, volType: vol, definedFloorsSet: new Set(), skuSet: new Set(), pcs: 0, totalCf: 0, mismatchedCf: 0, actualFloors: {} }; if (fl) bigZoneVolMap[bKey].definedFloorsSet.add(fl); }
                  if (zId) { const sKey = `${zId}|${vol}`; if (!smallZoneVolMap[sKey]) smallZoneVolMap[sKey] = { key: sKey, zoneId: zId, zoneName: zName || zId, catCode: cCode, catName: cName, volType: vol, definedFloor: fl || '-', skuSet: new Set(), pcs: 0, totalCf: 0, mismatchedCf: 0, actualFloors: {} }; }
                });

                records.forEach(rec => {
                  const fl = String(rec.floor || '未知').trim(), bin = String(rec.bin_code || '').trim(), sku = String(rec.sku_id || '').trim(), qty = Number(rec.qty || 0), cf = Number(rec.total_cubic_feet || 0), vol = normalizeVol(rec.volume_type || rec.vol_type);
                  const zId = String(rec.zone_id || '').trim() || '未編碼', zName = String(rec.zone_name || zoneMetaById.get(zId)?.zoneName || '未命名小區').trim();
                  const cCode = String(rec.cat_code || '').trim() || zId.slice(0, 2) || '未分類', rawCName = String(rec.cat_name || '').trim(), cName = (rawCName && rawCName !== cCode) ? rawCName : (catNameByCode.get(cCode) || cCode);
                  const salesTier = h.classifySalesTier(rec.monthly_sales, settings), matchedRule = h.matchRuleForRecord(rec, rules), role = matchedRule ? matchedRule.zone_role : 'PICK';
                  if (role === 'CLOSED') closedZoneCount++;
                  if (role === 'STORAGE' && (salesTier === 'A' || salesTier === 'B')) hotInStorageCount++;
                  if (!floorCapMap[fl]) floorCapMap[fl] = { floor: fl, planGrids: 0, planCf: 0, usedBins: new Set(), skuSet: new Set(), pcs: 0, usedCf: 0 };
                  if (bin) floorCapMap[fl].usedBins.add(bin); if (sku) floorCapMap[fl].skuSet.add(sku); floorCapMap[fl].pcs += qty; floorCapMap[fl].usedCf += cf;
                  const expectedSmallFloor = defFloorByZoneVol.get(`${zId}|${vol}`) || '', expectedBigSet = defFloorsByCatVol.get(`${cCode}|${vol}`) || null;
                  let isFloorMismatch = false;
                  if (expectedSmallFloor && expectedSmallFloor !== '自動化' && expectedSmallFloor !== '超商') isFloorMismatch = fl !== expectedSmallFloor;
                  else if (expectedBigSet && expectedBigSet.size > 0) { const validFloors = Array.from(expectedBigSet).filter(x => x !== '自動化' && x !== '超商'); if (validFloors.length > 0 && !validFloors.includes(fl)) isFloorMismatch = true; }
                  if (isFloorMismatch) mislocatedCfTotal += cf;

                  // 統計表排除 #N/A 大區
                  if (rawCName.toUpperCase() === '#N/A' || cName.toUpperCase() === '#N/A') return;

                  const bKey = `${cCode}|${vol}`; if (!bigZoneVolMap[bKey]) bigZoneVolMap[bKey] = { key: bKey, catCode: cCode, catName: cName, volType: vol, definedFloorsSet: new Set(), skuSet: new Set(), pcs: 0, totalCf: 0, mismatchedCf: 0, actualFloors: {} };
                  if (cName && cName !== cCode) bigZoneVolMap[bKey].catName = cName; if (sku) bigZoneVolMap[bKey].skuSet.add(sku); bigZoneVolMap[bKey].pcs += qty; bigZoneVolMap[bKey].totalCf += cf; if (isFloorMismatch) bigZoneVolMap[bKey].mismatchedCf += cf; bigZoneVolMap[bKey].actualFloors[fl] = (bigZoneVolMap[bKey].actualFloors[fl] || 0) + cf;
                  const sKey = `${zId}|${vol}`; if (!smallZoneVolMap[sKey]) smallZoneVolMap[sKey] = { key: sKey, zoneId: zId, zoneName: zName, catCode: cCode, catName: cName, volType: vol, definedFloor: expectedSmallFloor || '-', skuSet: new Set(), pcs: 0, totalCf: 0, mismatchedCf: 0, actualFloors: {} };
                  if (cName && cName !== cCode) smallZoneVolMap[sKey].catName = cName; if (sku) smallZoneVolMap[sKey].skuSet.add(sku); smallZoneVolMap[sKey].pcs += qty; smallZoneVolMap[sKey].totalCf += cf; if (isFloorMismatch) smallZoneVolMap[sKey].mismatchedCf += cf; smallZoneVolMap[sKey].actualFloors[fl] = (smallZoneVolMap[sKey].actualFloors[fl] || 0) + cf;
                });

                const floorOrder = ['1F', '2F東', '2F西', '3F', '4F', '6F', '7F', '8F'];
                const sortFloors = (arr) => arr.sort((a, b) => (floorOrder.indexOf(a) === -1 ? 99 : floorOrder.indexOf(a)) - (floorOrder.indexOf(b) === -1 ? 99 : floorOrder.indexOf(b)));
                const floorSummary = Object.values(floorCapMap).map(f => ({ floor: f.floor, planGrids: f.planGrids, planCf: Number(f.planCf.toFixed(1)), usedBins: f.usedBins.size, skuCount: f.skuSet.size, pcs: Math.round(f.pcs), usedCf: Number(f.usedCf.toFixed(1)), cfUsagePct: f.planCf > 0 ? Number(((f.usedCf / f.planCf) * 100).toFixed(1)) : 0, gridUsagePct: f.planGrids > 0 ? Number(((f.usedBins.size / f.planGrids) * 100).toFixed(1)) : 0 })).sort((a, b) => (floorOrder.indexOf(a.floor) === -1 ? 99 : floorOrder.indexOf(a.floor)) - (floorOrder.indexOf(b.floor) === -1 ? 99 : floorOrder.indexOf(b.floor)));
                const bigTotalCfByCat = {}; Object.values(bigZoneVolMap).forEach(b => { bigTotalCfByCat[b.catCode] = (bigTotalCfByCat[b.catCode] || 0) + b.totalCf; });
                const bigZoneAnalysis = Object.values(bigZoneVolMap).map(b => ({ key: b.key, catCode: b.catCode, catName: b.catName, volType: b.volType, definedFloors: b.definedFloorsSet.size > 0 ? sortFloors(Array.from(b.definedFloorsSet)).join('、') : '-', skuCount: b.skuSet.size, pcs: Math.round(b.pcs), totalCf: Number(b.totalCf.toFixed(1)), mismatchedCf: Number(b.mismatchedCf.toFixed(1)), mainActualFloor: Object.entries(b.actualFloors).sort((a, b) => b[1] - a[1])[0]?.[0] || '-' })).sort((a, b) => (bigTotalCfByCat[b.catCode] || 0) - (bigTotalCfByCat[a.catCode] || 0) || a.catCode.localeCompare(b.catCode) || VOL_ORDER.indexOf(a.volType) - VOL_ORDER.indexOf(b.volType));
                const smallZoneAnalysis = Object.values(smallZoneVolMap).map(s => ({ key: s.key, zoneId: s.zoneId, zoneName: s.zoneName, catCode: s.catCode, catName: s.catName, volType: s.volType, definedFloors: s.definedFloor || '-', skuCount: s.skuSet.size, pcs: Math.round(s.pcs), totalCf: Number(s.totalCf.toFixed(1)), mismatchedCf: Number(s.mismatchedCf.toFixed(1)), mainActualFloor: Object.entries(s.actualFloors).sort((a, b) => b[1] - a[1])[0]?.[0] || '-' })).sort((a, b) => b.mismatchedCf - a.mismatchedCf || b.totalCf - a.totalCf || a.zoneId.localeCompare(b.zoneId) || VOL_ORDER.indexOf(a.volType) - VOL_ORDER.indexOf(b.volType));

                const t1Keep = calcPickKeepTarget('A', 60, settings);
                const t2Keep = calcPickKeepTarget('B', 30, settings);
                const topMismatchSmall = smallZoneAnalysis.filter(s => s.mismatchedCf > 50).slice(0, 8);
                const crowdedFloors = floorSummary.filter(f => f.gridUsagePct >= 85 || f.cfUsagePct >= 60);
                let aiReportText = '', engineUsed = '地端智慧診斷引擎';
                const apiKey = process.env.GEMINI_API_KEY || '';
                if (apiKey) {
                  try {
                    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: `你是台灣大型電商物流中心（80倉）的資深倉儲動線與儲位規劃顧問。請用純文字（不要使用 ### 或 ** 等 Markdown 符號）分三段給出診斷建議：\n- 各樓層現況（區分才數健康度 vs 儲格佔用率）：${JSON.stringify(floorSummary)}\n- 大區×材積前10大：${JSON.stringify(bigZoneAnalysis.filter(x => x.totalCf > 0).slice(0, 10))}\n- 小區×材積跨層錯位前8大：${JSON.stringify(topMismatchSmall)}\n- 關閉區殘留：${closedZoneCount} 筆；爆品誤放純庫區：${hotInStorageCount} 筆（依實務不需全移，只需補移保留量：A級 ${t1Keep.mode === 'DAYS' ? t1Keep.val + '天銷量' : t1Keep.val + 'PCS'}、B級 ${t2Keep.mode === 'DAYS' ? t2Keep.val + '天銷量' : t2Keep.val + 'PCS'} 下來撿貨區，其餘留庫區當備貨）。` }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 1024 } }) });
                    const data = await resp.json(), candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (candidateText) { aiReportText = candidateText; engineUsed = 'Gemini 3.5 Flash-Lite 雲端智慧引擎'; }
                  } catch (aiErr) { console.warn('Gemini AI 儲位診斷呼叫失敗:', aiErr.message); }
                }
                if (!aiReportText) {
                  const lines = [`1. 各樓層容量與瓶頸預警（區分才數健康度與儲格佔用率）`];
                  if (crowdedFloors.length > 0) crowdedFloors.forEach(cf => lines.push(`- ${cf.floor} 警戒：儲格佔用率 ${cf.gridUsagePct}%（${cf.usedBins}/${cf.planGrids} 格），才數使用率 ${cf.cfUsagePct}%。`));
                  else lines.push(`- 目前各樓層儲格佔用率皆在安全水位內，7F 承載全庫主力庫存。`);
                  lines.push(`\n2. 「小區 × 材積」複合條件跨層錯位診斷`);
                  if (topMismatchSmall.length > 0) { lines.push(`- 全庫共有 ${Number(mislocatedCfTotal.toFixed(1)).toLocaleString()} 才 跨層錯位，優先建議調撥：`); topMismatchSmall.slice(0, 5).forEach((sz, i) => lines.push(`  ${i + 1}. ${sz.zoneId}（${sz.zoneName}）×【${sz.volType}】：應放 ${sz.definedFloors}，目前 ${sz.mismatchedCf.toLocaleString()} 才 在 ${sz.mainActualFloor}。`)); }
                  else lines.push(`- 各「小區 × 材積」組合擺放樓層與類別定義高度吻合。`);
                  lines.push(
                    `\n3. 立即執行行動建議`,
                    `- 關閉區清理：目前有 ${closedZoneCount} 筆 位於「關閉中」區段。`,
                    `- 爆品補移（純庫區）：有 ${hotInStorageCount} 筆 A/B 級熱銷品誤放純庫區。不需將全部庫存移入撿貨區，只需依參數補移（A級 ${t1Keep.mode === 'DAYS' ? t1Keep.val + '天銷量' : t1Keep.val + 'PCS'}、B級 ${t2Keep.mode === 'DAYS' ? t2Keep.val + '天銷量' : t2Keep.val + 'PCS'}）至撿貨區即可。`
                  );
                  aiReportText = lines.join('\n');
                }
                res.json({ success: true, hasData: true, engineUsed, generatedAt: new Date().toLocaleString('zh-TW', { hour12: false }), kpis: { totalUsedCf: Number(floorSummary.reduce((s, f) => s + f.usedCf, 0).toFixed(1)), mislocatedCfTotal: Number(mislocatedCfTotal.toFixed(1)), closedZoneCount, hotInStorageCount }, floorSummary, bigZoneAnalysis, smallZoneAnalysis, aiReportText });
              });
            });
          });
        });
      });
    });
  });
};