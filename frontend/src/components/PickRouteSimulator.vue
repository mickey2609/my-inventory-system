<!-- frontend/src/components/PickRouteSimulator.vue -->
<template>
  <div class="sim-lab-wrap">
    <!-- ==================== 視角 1：模擬多筆下單購買 ＋ 動態撿貨路線 ==================== -->
    <div v-if="subView === 'ROUTE'" class="route-workspace" :class="{ 'builder-collapsed': !showOrderBuilder }">
      <!-- 左側收合後的展開按鈕 -->
      <button
        v-if="!showOrderBuilder"
        type="button"
        class="reopen-builder-btn"
        title="展開模擬下訂單面板"
        @click="showOrderBuilder = true"
      >
        ▶ 展開下單面板
      </button>

      <!-- 左側：3大模式撿貨單建構面板 -->
      <div v-show="showOrderBuilder" class="order-builder-panel">
        <div class="panel-head" style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
          <span>🛒 模擬下訂單購買</span>
          <div style="display: flex; gap: 5px; align-items: center;">
            <el-button v-if="orderResult" size="mini" type="danger" plain @click="clearSimulation">🗑️ 清除</el-button>
            <el-button v-if="orderMode === 'MANUAL'" size="mini" type="primary" plain @click="addNewOrderTab">+ 新增</el-button>
            <el-button size="mini" plain title="收合下單面板讓地圖變大" @click="showOrderBuilder = false">◀ 收合</el-button>
          </div>
        </div>

        <!-- 3 大模式切換列 -->
        <div class="mode-switch-bar">
          <el-radio-group v-model="orderMode" size="mini" style="width: 100%; display: flex;">
            <el-radio-button label="MANUAL" style="flex: 1;">1. 輸入ID</el-radio-button>
            <el-radio-button label="CONDITIONAL" style="flex: 1;">2. 條件式</el-radio-button>
            <el-radio-button label="RANDOM" style="flex: 1;">3. 隨機</el-radio-button>
          </el-radio-group>
        </div>

        <!-- 模式 2：條件式產生設定區 -->
        <div v-if="orderMode === 'CONDITIONAL'" class="cond-form-box">
          <div class="cond-row">
            <span class="cond-label">撿貨選擇</span>
            <el-radio-group v-model="condForm.lineType" size="mini">
              <el-radio-button label="SMALL">小線</el-radio-button>
              <el-radio-button label="LARGE">大線</el-radio-button>
              <el-radio-button label="MIXED">混單(大+小)</el-radio-button>
            </el-radio-group>
          </div>

          <div class="cond-row">
            <span class="cond-label">跨樓層</span>
            <el-switch v-model="condForm.allowCrossFloor" active-text="跨樓層" inactive-text="單樓層" size="small" />
          </div>

          <div class="cond-row-col">
            <span class="cond-label">勾選樓層：</span>
            <el-checkbox-group v-model="condForm.floors" size="mini" class="floor-check-group">
              <el-checkbox-button v-for="fl in condFloorOptions" :key="fl" :label="fl">{{ fl }}</el-checkbox-button>
            </el-checkbox-group>
          </div>

          <div class="cond-grid-3">
            <div class="cg-item">
              <span class="cg-label">撿貨單(張)</span>
              <el-input-number v-model="condForm.orderCount" :min="1" :max="20" size="mini" controls-position="right" style="width: 100%;" />
            </div>
            <div class="cg-item">
              <span class="cg-label">品項上限(品)</span>
              <el-input-number v-model="condForm.maxItemsPerOrder" :min="1" :max="100" size="mini" controls-position="right" style="width: 100%;" />
            </div>
            <div class="cg-item">
              <span class="cg-label">PCS上限</span>
              <el-input-number v-model="condForm.maxPcsPerItem" :min="1" :max="20" size="mini" controls-position="right" style="width: 100%;" />
            </div>
          </div>

          <el-button type="success" size="small" style="width: 100%; font-weight: bold; margin-top: 4px;" :loading="simLoading" :disabled="condForm.floors.length === 0" @click="runConditionalOrders">
            ⚡ 依條件產生撿貨單（FIFO 庫齡優先）
          </el-button>
        </div>

        <!-- 模式 3：隨機產生區 -->
        <div v-else-if="orderMode === 'RANDOM'" class="cond-form-box">
          <div class="random-tip">
            不設定複雜條件，系統將自動隨機抽取商品與數量，並一律套用 <strong>FIFO 庫齡優先＋自動跨儲位扣減</strong> 邏輯。
          </div>
          <div class="preset-btn-group" style="padding: 4px 0 0; border-bottom: none;">
            <el-button size="mini" type="primary" plain :loading="simLoading" @click="runPresetOrder('SMALL')">🎲 單筆小線</el-button>
            <el-button size="mini" type="warning" plain :loading="simLoading" @click="runPresetOrder('LARGE')">📦 單筆大線</el-button>
            <el-button size="mini" type="success" plain :loading="simLoading" @click="runPresetOrder('BATCH_3')">🔥 隨機3筆混合單</el-button>
          </div>
        </div>

        <!-- 模式 1：手動輸入 ID -->
        <template v-else>
          <div class="order-tabs-bar">
            <div v-for="(ord, oIdx) in orderDrafts" :key="ord.id" class="ord-tab-pill" :class="{ active: activeDraftIdx === oIdx }" @click="activeDraftIdx = oIdx">
              <span class="ord-dot" :style="{ background: orderColors[oIdx % orderColors.length] }"></span>
              <span>{{ ord.orderNo }} ({{ ord.items.length }})</span>
              <span v-if="orderDrafts.length > 1" class="ord-close" @click.stop="removeOrderTab(oIdx)">×</span>
            </div>
          </div>
          <div class="sku-picker-box">
            <el-select v-model="selectedSkuToAdd" filterable clearable size="mini" :placeholder="`搜尋商品ID加入【${currentDraft.orderNo}】...`" style="flex: 1; min-width: 0;">
              <el-option v-for="s in skuOptions.slice(0, 300)" :key="s.sku_id" :label="s.label" :value="s.sku_id" />
            </el-select>
            <el-input-number v-model="addQty" :min="1" :max="20" size="mini" style="width: 74px;" />
            <el-button size="mini" type="primary" :disabled="!selectedSkuToAdd" @click="addCartItem">+加入</el-button>
          </div>
          <div class="cart-list">
            <div v-if="currentDraft.items.length === 0" class="empty-cart-tip">
              請搜尋商品 ID 加入訂單，系統將自動依 <strong>庫齡優先 (FIFO)</strong> 並於儲位數量不足時 <strong>自動拆單至下一儲位</strong>！
            </div>
            <div v-for="(item, idx) in currentDraft.items" :key="item.sku_id + '-' + (item.bin_code || '') + '-' + idx" class="cart-item-row">
              <div class="ci-main">
                <div class="ci-title">{{ item.sku_id }}｜{{ item.sku_name }}</div>
                <div class="ci-meta">
                  樓層：<strong class="text-blue">{{ item.floor || '7F' }}</strong>
                  ｜儲位：<strong class="text-yellow">{{ item.bin_code || '-' }}</strong>
                  <span v-if="item.age !== undefined && item.age !== null">｜庫齡：<strong class="text-green">{{ item.age }}天</strong></span>
                  <span v-if="item.isSplit">｜<strong class="text-orange">拆單補撿</strong></span>
                </div>
              </div>
              <div class="ci-actions">
                <el-input-number v-model="item.qty" :min="1" :max="20" size="mini" style="width: 72px;" />
                <el-button size="mini" type="danger" icon="el-icon-delete" circle @click="currentDraft.items.splice(idx, 1)" />
              </div>
            </div>
          </div>
          <div class="cart-footer">
            <el-button type="success" size="small" style="width: 100%; font-weight: bold;" :loading="simLoading" :disabled="!hasAnyDraftItem" @click="simulateAllOrders">
              🚀 模擬全部 {{ validDraftCount }} 筆訂單動態路線
            </el-button>
          </div>
        </template>

        <div v-if="orderMode !== 'MANUAL' && !orderResult" class="clean-hint-box">
          產生完成後，請點擊下方 <strong>「📋 撿貨清單明細」</strong> 檢視完整商品ID、儲位、庫齡、月銷量與匯出 Excel。
        </div>

        <div v-if="orderResult" class="order-result-card">
          <div class="or-total-head" style="display: flex; justify-content: space-between; align-items: center; gap: 6px; flex-wrap: wrap;">
            <div>
              共 <strong>{{ orderResult.orderSummary.orderCount }} {{ isConsolidatedMode ? '張彙整總單' : '筆揀貨單' }}</strong>
              ｜總步行 <strong class="text-blue">{{ orderResult.orderSummary.totalDistanceM }} m</strong>
              ｜總耗時 <strong class="text-green">{{ formatSec(orderResult.orderSummary.totalDurationSec) }}</strong>
            </div>
            <el-button size="mini" type="primary" @click="showPickListModal = true">📋 撿貨清單明細</el-button>
          </div>
          <div class="or-sub-list">
            <div v-for="(os, idx) in orderResult.orderSummary.orderSummaries" :key="idx" class="or-sub-row">
              <span class="ord-dot" :style="{ background: orderColors[idx % orderColors.length] }"></span>
              <strong>{{ os.orderNo }}</strong>
              <span :class="os.packingLine.type === 'SMALL' ? 'text-yellow' : 'text-orange'">{{ os.packingLine.type === 'SMALL' ? '→小線' : '→大線' }}</span>
              <span>{{ os.distanceM }}m / {{ formatSec(os.durationSec) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 右側：真實建築比例連通平面圖畫布 ＋ 播放器 -->
      <div class="route-canvas-panel">
        <div class="canvas-toolbar">
          <div class="floor-pills">
            <button v-for="fl in availableFloors" :key="fl.key" class="fl-pill" :class="{ active: activeFloor === fl.key, visited: visitedFloors.includes(fl.key) }" @click="manualSelectFloor(fl.key)">
              {{ fl.label }}
              <span v-if="visitedFloors.includes(fl.key)" class="dot-ind">●</span>
            </button>
          </div>

          <div class="toolbar-right-group">
            <el-checkbox v-model="showEditorRoutes" size="mini" border>🗺️ 顯示手繪路線</el-checkbox>
            <el-checkbox v-model="overlapColorMode" size="mini" border title="開啟後：第1次走過藍色、第2次黃色、第3次以上紅色加粗">
              🔥 重複路線變色
            </el-checkbox>

            <div class="zoom-controls">
              <el-button size="mini" plain @click="adjustZoom(-0.25)">－</el-button>
              <span class="zoom-val">{{ Math.round(zoomScale * 100) }}%</span>
              <el-button size="mini" plain @click="adjustZoom(0.25)">＋</el-button>
              <el-button size="mini" plain @click="resetViewTransform">重置</el-button>
            </div>

            <div v-if="orderResult" class="player-controls">
              <el-button size="mini" type="primary" @click="togglePlay">{{ isPlaying ? '⏸ 暫停' : '▶ 播放' }}</el-button>
              <el-button size="mini" plain @click="resetAnimation">⏮ 重播</el-button>
              <el-button size="mini" plain title="直接跳到最後一步" @click="jumpToEnd">⏭ 結尾</el-button>
              <el-button size="mini" type="danger" plain @click="clearSimulation">🗑️ 清除</el-button>
              <el-select v-model="playSpeed" size="mini" style="width: 92px;">
                <el-option label="0.5x 慢速" :value="0.5" />
                <el-option label="1x 步行" :value="1" />
                <el-option label="2x 快走" :value="2" />
                <el-option label="4x 速覽" :value="4" />
                <el-option label="8x 極速" :value="8" />
                <el-option label="16x 飛快" :value="16" />
                <el-option label="32x 瞬移" :value="32" />
              </el-select>
            </div>
          </div>
        </div>

        <div v-if="currentStepObj" class="step-banner" :class="`step-${currentStepObj.type}`">
          <span class="sb-idx">步驟 {{ currentStepIdx + 1 }} / {{ orderResult.steps.length }}</span>
          <span class="sb-text">{{ currentStepObj.label }}</span>
          <span class="sb-metrics">累計：<strong>{{ currentStepObj.cumDistanceM }} m</strong> ｜ <strong>{{ formatSec(currentStepObj.cumDurationSec) }}</strong></span>
        </div>

        <!-- 可拖曳時間軸（進度條） -->
        <div v-if="orderResult && orderResult.steps && orderResult.steps.length > 1" class="timeline-bar">
          <span class="tl-label">⏱ 時間軸</span>
          <el-slider
            :model-value="currentStepIdx"
            :min="0"
            :max="orderResult.steps.length - 1"
            :show-tooltip="false"
            style="flex: 1; margin: 0 10px;"
            @input="onScrubTimeline"
          />
          <span class="tl-time">{{ formatSec(currentStepObj?.cumDurationSec || 0) }} / {{ formatSec(orderResult.orderSummary.totalDurationSec || 0) }}</span>
          <span v-if="overlapColorMode" class="tl-legend">
            <i style="background:#38bdf8;"></i>1次
            <i style="background:#facc15;"></i>2次
            <i style="background:#ef4444;"></i>3次+
          </span>
        </div>

        <!-- SVG 畫布 -->
        <div class="svg-stage" @wheel.prevent="onWheelZoom" @mousedown="startPan" @mousemove="onPan" @mouseup="endPan" @mouseleave="endPan">
          <svg
            :viewBox="`-4 -8 ${connectedFloorPlan.widthM + 8} ${connectedFloorPlan.depthM + 14}`"
            preserveAspectRatio="xMidYMid meet"
            class="sim-svg"
            :style="{ transform: `translate(${panX}px, ${panY}px) scale(${zoomScale})` }"
            @click="selectedMarkerSeq = null"
          >
            <rect x="0" y="-6.5" :width="connectedFloorPlan.widthM" height="4.8" rx="0.6" fill="rgba(250, 204, 21, 0.14)" stroke="rgba(250, 204, 21, 0.6)" stroke-width="0.25" />
            <text :x="connectedFloorPlan.widthM / 2" y="-3.3" fill="#fde047" font-size="2.6" font-weight="bold" text-anchor="middle">▲ 東側碼頭方向（柱心距 12m｜左 A → 右 D 連通視角）</text>
            <text :x="connectedFloorPlan.widthM / 2" :y="connectedFloorPlan.depthM + 4.2" fill="#64748b" font-size="2.4" font-weight="bold" text-anchor="middle">▼ 西側方向</text>
            <rect x="0" y="0" :width="connectedFloorPlan.widthM" :height="connectedFloorPlan.depthM" fill="#090e1a" stroke="#64748b" stroke-width="0.45" />

            <g v-for="sec in connectedFloorPlan.sections" :key="sec.id">
              <rect :x="sec.ox" :y="sec.oy" :width="sec.w" :height="sec.h" :fill="sec.closed ? 'rgba(239, 68, 68, 0.08)' : 'transparent'" stroke="#334155" stroke-width="0.35" stroke-dasharray="1.5,1" />
              <text :x="sec.ox + sec.w / 2" :y="sec.oy + 3.6" :fill="sec.closed ? '#f87171' : '#38bdf8'" font-size="2.8" font-weight="bold" text-anchor="middle">{{ sec.title }}</text>
            </g>

            <g v-for="(rm, idx) in connectedFloorPlan.rooms" :key="'rm' + idx">
              <rect :x="rm.x" :y="rm.y" :width="rm.w" :height="rm.h" :fill="rm.fill || 'rgba(51, 65, 85, 0.38)'" :stroke="rm.stroke || '#475569'" stroke-width="0.25" rx="0.3" />
              <text v-if="rm.label && rm.w >= 2.0 && rm.h >= 1.0" :x="rm.x + rm.w / 2" :y="rm.y + rm.h / 2 + 0.55" :fill="rm.textColor || '#94a3b8'" :font-size="rm.fontSize || Math.min(2.0, Math.max(0.95, Math.min(rm.w, rm.h) * 0.28))" font-weight="bold" text-anchor="middle">{{ rm.label }}</text>
            </g>

            <g v-for="(dv, idx) in connectedFloorPlan.dividers" :key="'dv' + idx">
              <line :x1="dv.x1" :y1="dv.y1" :x2="dv.x2" :y2="dv.y2" stroke="#38bdf8" stroke-width="0.3" stroke-dasharray="1.5,1" />
            </g>

            <g v-for="(rk, idx) in connectedFloorPlan.racks" :key="'rk' + idx">
              <rect :x="rk.x" :y="rk.y" :width="rk.w" :height="rk.h" :fill="rk.fill || '#1e293b'" :stroke="rk.stroke || '#64748b'" stroke-width="0.16" rx="0.15">
                <title>{{ rk.label }}</title>
              </rect>
              <text v-if="rk.shortLabel && (rk.w >= 3.2 || rk.h >= 5.5)" :x="rk.x + rk.w / 2" :y="rk.y + rk.h / 2 + 0.35" fill="#cbd5e1" font-size="0.95" font-weight="bold" text-anchor="middle" :transform="rk.h > rk.w * 1.6 ? `rotate(-90, ${rk.x + rk.w / 2}, ${rk.y + rk.h / 2})` : undefined">{{ rk.shortLabel }}</text>
            </g>

            <rect v-for="(col, cIdx) in connectedFloorPlan.columns" :key="'col' + cIdx" :x="col.x - 0.45" :y="col.y - 0.45" width="0.9" height="0.9" fill="#020617" stroke="#94a3b8" stroke-width="0.18" />

            <g v-for="(ov, idx) in connectedFloorPlan.overlays" :key="'ov' + idx">
              <rect :x="ov.x" :y="ov.y" :width="ov.w" :height="ov.h" :fill="ov.fill" :stroke="ov.stroke" stroke-width="0.45" :stroke-dasharray="ov.dashed ? '1.4,0.9' : 'none'" rx="0.5" />
              <text :x="ov.x + ov.w / 2" :y="ov.y + ov.h / 2 + 0.7" :fill="ov.textColor" :font-size="ov.fontSize || 2.1" font-weight="bold" text-anchor="middle">{{ ov.label }}</text>
            </g>

            <polyline v-for="rt in editorOverlayRoutes" :key="'ed-rt-' + rt.id" :points="rt.points" fill="none" :stroke="rt.isShortcut ? 'rgba(232, 121, 249, 0.72)' : 'rgba(56, 189, 248, 0.72)'" :stroke-width="rt.isShortcut ? 0.52 : 0.68" :stroke-dasharray="rt.isShortcut ? '1.2,0.9' : 'none'" />

            <g v-for="wp in editorOverlayWaypoints" :key="'ed-wp-' + wp.id">
              <circle :cx="wp.x" :cy="wp.y" r="1.15" :fill="wp.bg" stroke="#ffffff" stroke-width="0.25" />
              <text :x="wp.x" :y="wp.y - 1.8" fill="#f8fafc" font-size="1.65" font-weight="bold" text-anchor="middle">{{ wp.label }}</text>
            </g>

            <polyline v-for="(segPts, sIdx) in floorFullSegments" :key="'fseg' + sIdx" :points="segPts" fill="none" stroke="rgba(56, 189, 248, 0.35)" stroke-width="0.55" stroke-dasharray="1.4,1.0" />

            <template v-if="!overlapColorMode">
              <polyline v-for="(wSeg, wIdx) in floorWalkedSegments" :key="'wseg' + wIdx" :points="wSeg.points" fill="none" :stroke="wSeg.color" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round" />
            </template>
            <template v-else>
              <line v-for="(ol, oIdx) in floorOverlapLines" :key="'ol-' + oIdx" :x1="ol.x1" :y1="ol.y1" :x2="ol.x2" :y2="ol.y2" :stroke="ol.color" :stroke-width="ol.width" stroke-linecap="round" />
            </template>

            <g v-for="(pt, idx) in floorPickMarkers" :key="'mk' + idx" style="cursor: pointer;" @click.stop="selectedMarkerSeq = (selectedMarkerSeq === pt.seq ? null : pt.seq)">
              <circle v-if="selectedMarkerSeq === pt.seq" :cx="pt.x" :cy="pt.y" r="2.8" fill="rgba(250, 204, 21, 0.28)" stroke="#facc15" stroke-width="0.4" />
              <circle :cx="pt.x" :cy="pt.y" :r="selectedMarkerSeq === pt.seq ? 1.85 : 1.35" :fill="selectedMarkerSeq === pt.seq ? '#facc15' : pt.color" stroke="#0f172a" stroke-width="0.32" />
              <text :x="pt.x" :y="pt.y + 0.55" fill="#020617" font-size="1.4" font-weight="bold" text-anchor="middle" style="pointer-events: none;">{{ pt.seq }}</text>
            </g>

            <g v-if="walkerPos && walkerPos.floor === activeFloor" :transform="`translate(${walkerPos.x}, ${walkerPos.y})`">
              <circle r="3.2" :fill="walkerPos.isPicking ? 'rgba(250, 204, 21, 0.35)' : 'rgba(74, 222, 128, 0.3)'">
                <animate attributeName="r" values="2.0;3.8;2.0" dur="1.2s" repeatCount="indefinite" />
              </circle>
              <circle r="1.55" :fill="walkerPos.isPicking ? '#facc15' : '#22c55e'" stroke="#ffffff" stroke-width="0.38" />
              <polygon v-if="!walkerPos.isPicking" points="2.5,0 1.2,-0.85 1.2,0.85" fill="#ffffff" :transform="`rotate(${walkerPos.angleDeg})`" />
              <text y="-2.4" fill="#ffffff" font-size="1.9" font-weight="bold" text-anchor="middle">{{ walkerPos.isPicking ? '✋ 拿貨中...' : '🚶 步行中' }}</text>
            </g>

            <g v-if="selectedMarkerObj" :transform="`translate(${selectedMarkerObj.x}, ${selectedMarkerObj.y - 4.2})`" style="pointer-events: none;">
              <rect x="-11.5" y="-3.2" width="23" height="4.4" rx="0.8" fill="rgba(15, 23, 42, 0.96)" stroke="#facc15" stroke-width="0.4" />
              <text x="0" y="-0.3" fill="#fef08a" font-size="2.2" font-weight="bold" text-anchor="middle">#{{ selectedMarkerObj.seq }} {{ selectedMarkerObj.bin }}</text>
            </g>
          </svg>
          <div class="canvas-tip-overlay">💡 滾輪無段放大、拖曳平移 ｜ 點擊綠點可查看 #順序與儲位</div>
        </div>
      </div>
    </div>

    <!-- ==================== 視角 2：黃金區域最佳化配置建議（T1~T4 × 儲位類型 × 深色三層鑽取彈窗） ==================== -->
    <div v-else-if="subView === 'GOLDEN'" class="golden-workspace" v-loading="goldenLoading">
      <div class="golden-header-bar">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span>
            <strong>📊 庫存精算總量：</strong>
            全庫總才數 <span class="text-yellow font-bold">{{ goldenData.totalInventoryCf?.toLocaleString() || 0 }} 才</span>
            ｜共 <span class="text-blue font-bold">{{ goldenData.totalCategoriesCount || 0 }}</span> 組
          </span>
          <el-select v-model="goldenFilterLocType" size="mini" clearable placeholder="篩選儲位類型 (全部)" style="width: 170px;">
            <el-option v-for="lt in (goldenData.storageTypeList || [])" :key="lt" :label="lt" :value="lt" />
          </el-select>
        </div>
        <el-button size="mini" type="primary" icon="el-icon-refresh" @click="fetchGoldenPlan">重新精算配置</el-button>
      </div>

      <div class="golden-grid" style="grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); max-height: 620px;">
        <div v-for="zp in filteredGoldenZonePlans" :key="zp.id" class="golden-zone-card" :class="{ 'gz-top': zp.priority <= 2 }">
          <div class="gz-top-row">
            <span class="gz-rank">{{ zp.id }} 級距</span>
            <span class="gz-elev">{{ zp.elevatorNote }}</span>
          </div>
          <div class="gz-title">{{ zp.title }}</div>
          <div class="gz-cap-bar">
            <span>配置才數：<strong>{{ zp.usedCf.toLocaleString() }}</strong> / {{ zp.capacityCf.toLocaleString() }} 才 ({{ zp.utilizationPct }}%) <small class="text-dim">｜理論 {{ (zp.rawCapacityCf || 0).toLocaleString() }} 才</small></span>
            <div class="gz-progress"><div class="gz-progress-fill" :style="{ width: zp.utilizationPct + '%' }"></div></div>
          </div>

          <div v-if="zp.storageTypes && zp.storageTypes.length" class="gz-cat-list" style="gap: 8px; margin-top: 6px;">
            <div v-for="st in zp.storageTypes" :key="`${zp.id}-${st.locType}`" class="gz-type-block">
              <div
                class="gz-type-head gz-clickable"
                title="點擊檢視此儲位類型底下全部大區與小區明細"
                @click="openGoldenTypeModal(zp, st)"
              >
                <span class="text-blue font-bold">🗄️ {{ st.locType }}（健康度 {{ st.healthPct }}%）▸</span>
                <span class="text-yellow">{{ st.usedCf.toLocaleString() }} / {{ st.capacityCf.toLocaleString() }} 才</span>
              </div>
              <div class="text-dim" style="font-size: 10.5px; margin-bottom: 4px;">涵蓋：{{ st.zoneScope || '-' }}</div>
              <div v-if="st.categories.length === 0" class="text-dim" style="font-size: 11px;">（預留緩衝空間）</div>
              <div v-for="(cat, cIdx) in st.categories.slice(0, 6)" :key="cIdx" class="gz-cat-item gz-clickable" @click="openGoldenCatModal(zp, st, cat)">
                <div class="gz-cat-head">
                  <span class="text-green font-bold">{{ cat.label }}</span>
                  <span class="text-yellow">{{ cat.cf }} 才｜平均月銷 {{ (cat.avgSales ?? 0).toLocaleString() }} ▸</span>
                </div>
                <div class="gz-sub-zones">涵蓋 {{ cat.subZones.length }} 個小區（點擊檢視小區與商品明細）</div>
              </div>
            </div>
          </div>
          <div v-else class="text-dim" style="font-size: 12px;">（此級距無符合篩選之儲位類型）</div>
        </div>
      </div>

      <!-- 儲位類型 -> 全部大區明細（含小區多選篩選）彈窗 -->
      <el-dialog v-model="goldenTypeModal.visible" :title="`${goldenTypeModal.title} — 所有大區與小區明細`" width="920px" append-to-body class="dark-dialog">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px; flex-wrap: wrap;">
          <el-select
            v-model="goldenTypeModal.selectedZones"
            multiple
            collapse-tags
            filterable
            clearable
            size="small"
            placeholder="篩選小區（可多勾選，留空為全部）..."
            style="width: 340px;"
          >
            <el-option
              v-for="zOpt in goldenTypeZoneOptions"
              :key="zOpt.zoneId"
              :label="`${zOpt.zoneId} - ${zOpt.zoneName}`"
              :value="zOpt.zoneId"
            />
          </el-select>
          <span class="text-dim" style="font-size: 12px;">
            共 <strong class="text-blue">{{ filteredGoldenTypeRows.length }}</strong> 筆小區配置
          </span>
        </div>
        <el-table :data="filteredGoldenTypeRows" border size="small" max-height="55vh" class="dark-el-table">
          <el-table-column prop="catLabel" label="大區" min-width="140" sortable />
          <el-table-column prop="zoneId" label="小區編" width="85" align="center" sortable />
          <el-table-column prop="zoneName" label="小區名稱" min-width="130" />
          <el-table-column prop="volType" label="材積" width="76" align="center" />
          <el-table-column prop="dominantTrade" label="借/採" width="64" align="center" />
          <el-table-column prop="skuCount" label="SKU數" width="68" align="center" sortable />
          <el-table-column prop="allocatedCf" label="配置才數" width="88" align="right" sortable />
          <el-table-column prop="avgMonthlySales" label="平均月銷" width="88" align="right" sortable />
          <el-table-column label="商品明細" width="90" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openGoldenItemsModal(row)">查看商品</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-dialog>

      <!-- 大區 -> 小區 彈窗（深色底白字） -->
      <el-dialog v-model="goldenCatModal.visible" :title="`${goldenCatModal.title} — 小區清單`" width="780px" append-to-body class="dark-dialog">
        <el-table :data="goldenCatModal.subZones" border size="small" max-height="55vh" class="dark-el-table">
          <el-table-column prop="zoneId" label="小區編" width="90" align="center" />
          <el-table-column prop="zoneName" label="小區名稱" min-width="140" />
          <el-table-column prop="volType" label="材積" width="80" align="center" />
          <el-table-column prop="dominantTrade" label="借/採" width="65" align="center" />
          <el-table-column prop="skuCount" label="SKU數" width="70" align="center" />
          <el-table-column prop="allocatedCf" label="配置才數" width="90" align="right" />
          <el-table-column prop="avgMonthlySales" label="平均月銷" width="90" align="right" />
          <el-table-column label="商品明細" width="95" align="center">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="openGoldenItemsModal(row)">查看商品</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-dialog>

      <!-- 小區 -> 商品明細 彈窗（深色底白字，含撿貨區／庫區篩選） -->
      <el-dialog v-model="goldenItemsModal.visible" :title="`${goldenItemsModal.title} — 商品明細`" width="960px" append-to-body class="dark-dialog">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 8px; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <el-input v-model="goldenItemsModal.keyword" size="small" clearable placeholder="搜尋商品ID、名稱或儲位..." style="width: 240px;" />
            <el-checkbox-group v-model="goldenItemsModal.roleFilter" size="small">
              <el-checkbox label="PICK">🛒 撿貨區</el-checkbox>
              <el-checkbox label="STORAGE">📦 庫區</el-checkbox>
            </el-checkbox-group>
          </div>
          <el-button size="small" type="success" @click="exportGoldenItemsCsv">📥 匯出 CSV</el-button>
        </div>
        <el-table :data="filteredGoldenItems" border size="small" max-height="55vh" class="dark-el-table">
          <el-table-column prop="sku_id" label="商品ID" width="145" />
          <el-table-column prop="sku_name" label="商品名稱" min-width="220" show-overflow-tooltip />
          <el-table-column prop="floor" label="樓層" width="65" align="center" />
          <el-table-column prop="bin_code" label="目前儲位" width="110" align="center" />
          <el-table-column label="用途" width="76" align="center">
            <template #default="{ row }">
              <span :class="row._role === 'STORAGE' ? 'text-blue' : 'text-green'">
                {{ row._role === 'STORAGE' ? '庫區' : '撿貨區' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="qty" label="庫存數" width="75" align="right" />
          <el-table-column prop="total_cf" label="總才數" width="80" align="right" />
          <el-table-column prop="monthly_sales" label="月銷量" width="80" align="right" />
          <el-table-column prop="age" label="庫齡(天)" width="80" align="right" />
        </el-table>
      </el-dialog>
    </div>

    <!-- ==================== 視角 3：月銷量級距與優先移庫建議表 ==================== -->
    <div v-else class="stats-workspace">
      <!-- 1. 優先移庫建議移到最上方，免下滑即可直接檢視 -->
      <div class="panel-card">
        <div class="panel-head">🚀 優先移庫建議：關閉中殘留庫存 / 庫區爆品 / 遠端爆品（已依商品ID去重｜Top 15）</div>
        <div class="table-scroll" style="max-height: 320px;">
          <table class="dark-table">
            <thead>
              <tr><th>商品ID</th><th>商品名稱</th><th>月銷量</th><th>目前樓層/儲位</th><th>目前用途</th><th>往返距離</th><th>往返時間</th><th>優先處置建議</th></tr>
            </thead>
            <tbody>
              <tr v-if="!simData.topMoveCandidates || simData.topMoveCandidates.length === 0"><td colspan="8" class="empty-td">🎉 目前無關閉中殘留庫存或急需前移的爆品！</td></tr>
              <tr v-for="(c, i) in simData.topMoveCandidates" :key="c.sku_id + '-' + i">
                <td class="text-blue font-bold clickable-sku" @click="$copySkuId(c.sku_id)">{{ c.sku_id }}</td>
                <td class="text-left clickable-prod-name" @click="$openProductWeb(c.sku_id)">{{ c.sku_name }}</td>
                <td class="text-yellow font-bold">{{ c.monthly_sales }}</td>
                <td class="text-red font-bold">{{ c.floor }} / {{ c.bin_code }}</td>
                <td><span class="role-pill" :class="`role-${c.zoneRole}`">{{ c.zone_role_label }}</span></td>
                <td class="text-yellow font-bold">{{ c.roundTripM }} m</td>
                <td class="text-blue font-bold">{{ c.roundTripTimeLabel || '-' }}</td>
                <td class="text-left text-green">{{ c.moveReason }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 2. 現況 80 庫月銷量級距與黃金區位佔比分析 -->
      <div class="panel-card">
        <div class="panel-head">📊 現況 80 庫月銷量級距與黃金區位佔比分析</div>
        <div class="table-scroll">
          <table class="dark-table">
            <thead>
              <tr><th>月銷級距</th><th>品項數</th><th>儲位筆數</th><th>總庫存 PCS</th><th>總才數 (才)</th><th>月總銷量</th><th>月揀貨單天數</th><th>已放黃金區位</th><th>黃金區位佔比</th></tr>
            </thead>
            <tbody>
              <tr v-for="t in simData.tierDistribution" :key="t.tier">
                <td><span class="tier-pill" :class="`tier-${t.tier}`">{{ t.label }}</span></td>
                <td class="font-bold">{{ t.skuCount.toLocaleString() }}</td>
                <td>{{ t.binCount.toLocaleString() }}</td>
                <td class="text-yellow font-bold">{{ (t.totalPcs || 0).toLocaleString() }}</td>
                <td class="text-green font-bold">{{ (t.totalCf || 0).toLocaleString() }}</td>
                <td class="text-yellow font-bold">{{ Math.round(t.totalSales).toLocaleString() }}</td>
                <td class="text-blue font-bold">{{ Math.round(t.pickFreq || 0).toLocaleString() }}</td>
                <td class="text-green font-bold">{{ t.goldenBins.toLocaleString() }}</td>
                <td class="font-bold">{{ t.binCount > 0 ? ((t.goldenBins / t.binCount) * 100).toFixed(1) : 0 }}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 3. 類別 × 銷量級距精算 -->
      <div class="panel-card">
        <div class="panel-head" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span>🗂️ 類別 × 銷量級距精算（品項數 / PCS數 / 才數 / 應放儲位數）</span>
            <el-radio-group v-model="tierDrillLevel" size="mini">
              <el-radio-button label="CAT">大區總覽 ({{ filteredCatTierRows.length }})</el-radio-button>
              <el-radio-button label="ZONE">大區底下小區明細 ({{ filteredZoneTierRows.length }})</el-radio-button>
            </el-radio-group>
          </div>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <el-select v-model="tierFilterCat" size="mini" clearable filterable placeholder="篩選大區" style="width: 145px;">
              <el-option v-for="c in availableCatOptions" :key="c.code" :label="`${c.code}-${c.name}`" :value="c.code" />
            </el-select>
            <el-select v-model="tierFilterLevel" size="mini" style="width: 115px;">
              <el-option label="全部銷量級距" value="ALL" /><el-option label="A級爆品" value="A" /><el-option label="B級常銷" value="B" /><el-option label="C級慢銷" value="C" /><el-option label="D級滯銷" value="D" />
            </el-select>
            <el-button size="mini" type="success" icon="el-icon-download" @click="exportTierSlotPlanExcel">匯出精算表 Excel</el-button>
          </div>
        </div>
        <div class="table-scroll" style="max-height: 360px;">
          <table class="dark-table">
            <thead>
              <tr><th>大區編 / 大區名</th><th v-if="tierDrillLevel === 'ZONE'">小區編 / 小區名</th><th>月銷級距</th><th>品項數 (SKU)</th><th>目前儲位筆數</th><th>總庫存 PCS 數</th><th>總才數 (才)</th><th>純AGV層架</th><th>紙抽/小格</th><th>重型/落地</th><th>合計應放儲位數</th></tr>
            </thead>
            <tbody>
              <tr v-if="activeTierDrillRows.length === 0"><td :colspan="tierDrillLevel === 'ZONE' ? 11 : 10" class="empty-td">查無符合篩選條件的類別銷量資料</td></tr>
              <tr v-for="row in activeTierDrillRows" :key="row.key">
                <td class="font-bold text-blue">{{ row.catCode }} - {{ row.catName }}</td>
                <td v-if="tierDrillLevel === 'ZONE'" class="text-left font-bold">{{ row.zoneId }} - {{ row.zoneName }}</td>
                <td><span class="tier-pill" :class="`tier-${row.tier}`">{{ row.tierLabel }}</span></td>
                <td><strong>{{ row.skuCount.toLocaleString() }}</strong></td>
                <td>{{ row.currentBinCount.toLocaleString() }}</td>
                <td class="text-yellow font-bold">{{ row.totalPcs.toLocaleString() }}</td>
                <td class="text-green font-bold">{{ row.totalCf.toLocaleString() }}</td>
                <td class="text-yellow font-bold">{{ row.pureAgvSlots.toLocaleString() }}</td>
                <td class="text-blue font-bold">{{ row.sharedSmallSlots.toLocaleString() }}</td>
                <td class="text-green font-bold">{{ row.heavySlots.toLocaleString() }}</td>
                <td style="font-size: 13px;"><strong class="text-orange">{{ row.totalRecommendedSlots.toLocaleString() }} 格</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- 撿貨清單彈窗 -->
    <el-dialog v-model="showPickListModal" :title="`📋 ${isConsolidatedMode ? '彙整總單明細（固定撿貨順序）' : '模擬撿貨清單明細（固定撿貨順序）'}`" width="860px" top="6vh" draggable :modal="false" :close-on-click-modal="false" class="pick-list-floating-dialog dark-dialog">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 10px;">
        <el-input v-model="pickListKeyword" size="small" clearable placeholder="搜尋商品ID、商品名稱、樓層或儲位..." style="max-width: 340px;" />
        <span style="font-size: 12.5px; color: #94a3b8;">共 <strong class="text-blue">{{ filteredPickListRows.length }}</strong> 筆明細（可按住標題列自由拖曳）</span>
      </div>
      <el-table :data="filteredPickListRows" border size="small" max-height="60vh" style="width: 100%;" class="dark-el-table">
        <el-table-column prop="pickSeq" label="順序" width="70" align="center" sortable><template #default="{ row }"><strong class="text-yellow">#{{ row.pickSeq }}</strong></template></el-table-column>
        <el-table-column prop="sku_id" label="商品ID" width="165" sortable />
        <el-table-column prop="sku_name" label="商品名稱" min-width="220" show-overflow-tooltip />
        <el-table-column prop="floor" label="樓層" width="72" align="center" sortable />
        <el-table-column prop="bin_code" label="儲位" width="118" align="center" sortable />
        <el-table-column prop="order_qty" label="數量" width="72" align="center" sortable><template #default="{ row }"><strong class="text-blue">{{ row.order_qty }}</strong></template></el-table-column>
        <el-table-column prop="age" label="商品庫齡" width="96" align="center" sortable><template #default="{ row }"><span class="text-green font-bold">{{ row.age ?? 0 }} 天</span></template></el-table-column>
        <el-table-column prop="monthly_sales" label="月銷量" width="90" align="center" sortable><template #default="{ row }"><span class="text-yellow font-bold">{{ row.monthly_sales ?? 0 }}</span></template></el-table-column>
      </el-table>
      <template #footer>
        <el-button size="small" type="success" icon="el-icon-download" :disabled="filteredPickListRows.length === 0" @click="exportPickListExcel">匯出 Excel ({{ filteredPickListRows.length }} 筆)</el-button>
        <el-button size="small" @click="showPickListModal = false">關閉</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as XLSX from 'xlsx'
import { FLOOR_2F } from '../utils/floors/floor2F.js'
import { FLOOR_3F } from '../utils/floors/floor3F.js'
import { FLOOR_4F } from '../utils/floors/floor4F.js'
import { FLOOR_6F } from '../utils/floors/floor6F.js'
import { FLOOR_7F } from '../utils/floors/floor7F.js'
import { FLOOR_8F } from '../utils/floors/floor8F.js'
import { SHELL_2F_EAST, SHELL_2F_WEST, SHELL_6F, SHELL_7F, SHELL_8F } from '../utils/architecturalShells.js'

export default {
  name: 'PickRouteSimulator',
  props: {
    simData: { type: Object, default: () => ({ tierDistribution: [], categoryTierStats: [], zoneTierStats: [], topMoveCandidates: [] }) },
    subView: { type: String, default: 'ROUTE' }
  },
  data() {
    return {
      showOrderBuilder: true,
      selectedMarkerSeq: null,
      orderMode: 'CONDITIONAL',
      isConsolidatedMode: false,
      showPickListModal: false,
      pickListKeyword: '',
      condFloorOptions: ['2F東', '2F西', '3F', '4F', '6F', '7F', '8F'],
      condForm: { lineType: 'MIXED', allowCrossFloor: true, floors: ['7F'], orderCount: 3, maxItemsPerOrder: 20, maxPcsPerItem: 10 },
      skuOptions: [],
      selectedSkuToAdd: '',
      addQty: 1,
      orderColors: ['#4ade80', '#38bdf8', '#facc15', '#f472b6', '#c084fc'],
      orderDrafts: [{ id: 1, orderNo: '訂單 #1', items: [] }],
      activeDraftIdx: 0,
      simLoading: false,
      orderResult: null,
      showEditorRoutes: true,
      overlapColorMode: false,
      editorSettings: { waypoint_nodes: [], picking_routes: [] },
      activeFloor: '7F',
      isPlaying: false,
      playSpeed: 1,
      currentStepIdx: 0,
      stepElapsedSec: 0,
      animTimer: null,
      zoomScale: 1,
      panX: 0,
      panY: 0,
      isPanning: false,
      panStartX: 0,
      panStartY: 0,
      tierDrillLevel: 'CAT',
      tierFilterCat: '',
      tierFilterLevel: 'ALL',
      goldenLoading: false,
      goldenFilterLocType: '',
      goldenData: { hasData: false, totalInventoryCf: 0, totalCategoriesCount: 0, storageTypeList: [], zonePlans: [] },
      goldenTypeModal: { visible: false, title: '', allRows: [], selectedZones: [] },
      goldenCatModal: { visible: false, title: '', subZones: [] },
      goldenItemsModal: { visible: false, title: '', keyword: '', roleFilter: ['PICK', 'STORAGE'], items: [] }
    }
  },
  watch: {
    subView: {
      immediate: true,
      handler(val) { if (val === 'GOLDEN' && !this.goldenData.hasData) this.fetchGoldenPlan() }
    }
  },
  computed: {
    filteredGoldenZonePlans() {
      const plans = this.goldenData.zonePlans || []
      if (!this.goldenFilterLocType) return plans
      return plans.map(zp => ({
        ...zp,
        storageTypes: (zp.storageTypes || []).filter(st => st.locType === this.goldenFilterLocType)
      }))
    },
    goldenTypeZoneOptions() {
      const map = new Map()
      ;(this.goldenTypeModal.allRows || []).forEach(r => {
        if (r.zoneId && !map.has(r.zoneId)) map.set(r.zoneId, { zoneId: r.zoneId, zoneName: r.zoneName })
      })
      return Array.from(map.values()).sort((a, b) => a.zoneId.localeCompare(b.zoneId))
    },
    filteredGoldenTypeRows() {
      const sel = this.goldenTypeModal.selectedZones || []
      const rows = this.goldenTypeModal.allRows || []
      return sel.length === 0 ? rows : rows.filter(r => sel.includes(r.zoneId))
    },
    filteredGoldenItems() {
      const kw = (this.goldenItemsModal.keyword || '').trim().toLowerCase()
      const roles = this.goldenItemsModal.roleFilter || ['PICK', 'STORAGE']
      const list = (this.goldenItemsModal.items || []).map(it => {
        const layerMatch = String(it.bin_code || '').trim().toUpperCase().match(/([A-Z])$/)
        const layer = layerMatch ? layerMatch[1] : 'A'
        const inferredRole = (it.zone_role === 'STORAGE' || it.zone_role === 'PICK')
          ? it.zone_role
          : (['C', 'D', 'E', 'F', 'G'].includes(layer) ? 'STORAGE' : 'PICK')
        return { ...it, _role: inferredRole }
      })
      return list.filter(it => {
        if (!roles.includes(it._role)) return false
        if (!kw) return true
        return (
          String(it.sku_id || '').toLowerCase().includes(kw) ||
          String(it.sku_name || '').toLowerCase().includes(kw) ||
          String(it.bin_code || '').toLowerCase().includes(kw)
        )
      })
    },
    selectedMarkerObj() {
      return this.selectedMarkerSeq === null ? null : (this.floorPickMarkers.find(p => p.seq === this.selectedMarkerSeq) || null)
    },
    pickListRows() {
      if (!this.orderResult) return []
      const rows = []
      if (Array.isArray(this.orderResult.steps) && this.orderResult.steps.length > 0) {
        let seq = 1
        this.orderResult.steps.forEach(st => {
          if (st.type === 'PICK' && st.item) {
            const it = st.item
            rows.push({ pickSeq: seq++, orderNo: st.orderNo || it.orderNo || '', sku_id: it.sku_id || '', sku_name: it.sku_name || '', floor: st.floor || it.floor || '7F', bin_code: it.bin_code || '-', order_qty: Number(it.order_qty || 0), age: Number(it.age || 0), monthly_sales: Number(it.monthly_sales || 0) })
          }
        })
        if (rows.length > 0) return rows
      }
      let seq = 1
      ;(this.orderResult.orders || []).forEach(ord => (ord.items || []).forEach(it => rows.push({ pickSeq: seq++, orderNo: ord.orderNo, sku_id: it.sku_id || '', sku_name: it.sku_name || '', floor: it.floor || '7F', bin_code: it.bin_code || '-', order_qty: Number(it.order_qty || 0), age: Number(it.age || 0), monthly_sales: Number(it.monthly_sales || 0) })))
      return rows
    },
    filteredPickListRows() {
      const kw = (this.pickListKeyword || '').trim().toLowerCase()
      return !kw ? this.pickListRows : this.pickListRows.filter(r => r.sku_id.toLowerCase().includes(kw) || r.sku_name.toLowerCase().includes(kw) || r.floor.toLowerCase().includes(kw) || r.bin_code.toLowerCase().includes(kw))
    },
    editorOverlayRoutes() {
      if (!this.showEditorRoutes) return []
      const fl = this.activeFloor
      const rawRoutes = (this.editorSettings.picking_routes || []).filter(r => {
        if (!Array.isArray(r.points) || r.points.length < 2) return false
        const z = String(r.zoneId || ''), rf = String(r.floor || '')
        if (fl === '2F東') return z.startsWith('2F-E') || rf === '2F東'
        if (fl === '2F西') return z.startsWith('2F-W') || rf === '2F西'
        return z.startsWith(`${fl}-`) || rf === fl
      })
      if (rawRoutes.length === 0) return []
      const floorWps = (this.editorSettings.waypoint_nodes || []).filter(w => {
        const z = String(w.zoneId || '')
        if (fl === '2F東') return z.startsWith('2F-E')
        if (fl === '2F西') return z.startsWith('2F-W')
        return z.startsWith(`${fl}-`)
      })
      const parsePairKey = (wp) => {
        const zId = String(wp.zoneId || '').replace(/-STORAGE$/, '')
        const area = zId.split('-').find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''
        const m = String(wp.name || '').match(/(?:往|->|➔|>)\s*([A-D])\s*區?\s*(\d+)?/)
        return (!m || !area) ? null : `${[area, m[1]].sort().join('-')}#${m[2] || ''}`
      }
      const pairAvgY = new Map(), pairGroups = new Map()
      floorWps.forEach(wp => {
        const pk = parsePairKey(wp); if (!pk) return
        const g = this.toGlobalCoord(fl, wp.zoneId, wp.x, wp.y)
        if (!pairGroups.has(pk)) pairGroups.set(pk, [])
        pairGroups.get(pk).push({ wp, gx: g.x, gy: g.y })
      })
      pairGroups.forEach((arr, pk) => { if (arr.length >= 2) pairAvgY.set(pk, Number((arr.reduce((s, item) => s + item.gy, 0) / arr.length).toFixed(2))) })
      return rawRoutes.map(r => ({
        id: r.id, isShortcut: r.routeType === 'SHORTCUT',
        points: r.points.map(p => {
          const gp = this.toGlobalCoord(fl, r.zoneId, p.x, p.y)
          let bestY = gp.y
          pairGroups.forEach((arr, pk) => { if (pairAvgY.has(pk) && arr.find(it => Math.hypot(gp.x - it.gx, gp.y - it.gy) <= 1.2)) bestY = pairAvgY.get(pk) })
          return `${gp.x},${bestY}`
        }).join(' ')
      }))
    },
    editorOverlayWaypoints() {
      if (!this.showEditorRoutes) return []
      const fl = this.activeFloor
      const iconMap = { START: '🚩', PACK_SMALL: '🏁', PACK_LARGE: '📦', STAGING: '📥', ELEVATOR: '🛗' }
      const colorMap = { START: '#15803d', PACK_SMALL: '#b45309', PACK_LARGE: '#c2410c', STAGING: '#0369a1', ELEVATOR: '#0f766e' }
      return (this.editorSettings.waypoint_nodes || [])
        .filter(w => {
          if (w.type === 'CROSS_ZONE' || String(w.name || '').match(/(?:往|->|➔|>)\s*[A-D]\s*區?/)) return false
          const z = String(w.zoneId || '')
          if (fl === '2F東') return z.startsWith('2F-E') || w.floor === '2F東'
          if (fl === '2F西') return z.startsWith('2F-W') || w.floor === '2F西'
          return z.startsWith(`${fl}-`) || w.floor === fl
        })
        .map(w => {
          const g = this.toGlobalCoord(fl, w.zoneId, w.x, w.y)
          const flText = w.type === 'ELEVATOR' && Array.isArray(w.targetFloors) && w.targetFloors.length ? ` → ${w.targetFloors.join('/')}` : ''
          return { id: w.id, x: g.x, y: g.y, label: `${iconMap[w.type] || '📍'} ${w.name}${flText}`, bg: colorMap[w.type] || '#334155' }
        })
    },
    availableCatOptions() {
      const map = new Map()
      ;(this.simData.categoryTierStats || []).forEach(r => { if (r.catCode && !map.has(r.catCode)) map.set(r.catCode, { code: r.catCode, name: r.catName }) })
      return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code))
    },
    filteredCatTierRows() {
      return (this.simData.categoryTierStats || []).filter(r => (!this.tierFilterCat || r.catCode === this.tierFilterCat) && (this.tierFilterLevel === 'ALL' || r.tier === this.tierFilterLevel))
    },
    filteredZoneTierRows() {
      return (this.simData.zoneTierStats || []).filter(r => (!this.tierFilterCat || r.catCode === this.tierFilterCat) && (this.tierFilterLevel === 'ALL' || r.tier === this.tierFilterLevel))
    },
    activeTierDrillRows() { return this.tierDrillLevel === 'ZONE' ? this.filteredZoneTierRows : this.filteredCatTierRows },
    currentDraft() { return this.orderDrafts[this.activeDraftIdx] || this.orderDrafts[0] },
    hasAnyDraftItem() { return this.orderDrafts.some(o => o.items.length > 0) },
    validDraftCount() { return this.orderDrafts.filter(o => o.items.length > 0).length },
    availableFloors() {
      return [
        { key: '7F', label: '7F 全層 (A~D連通)' }, { key: '6F', label: '6F 東側 (B~D 3區)' },
        { key: '8F', label: '8F 東側 (A~D 4區)' }, { key: '3F', label: '3F 全層 (正中央重型架)' },
        { key: '4F', label: '4F 貴重區 (4B完整圖)' }, { key: '2F西', label: '2F 西側 (B/C 2區)' }, { key: '2F東', label: '2F 東側 (A~C 3區)' }
      ]
    },
    visitedFloors() { return this.orderResult?.orderSummary?.visitedFloors || [] },
    currentStepObj() { return (!this.orderResult || !this.orderResult.steps) ? null : (this.orderResult.steps[this.currentStepIdx] || null) },
    connectedFloorPlan() {
      const fl = this.activeFloor
      const extractShortLabel = (label, xCode) => { const m = String(label || '').match(/80([A-Z0-9]{2,4}\d{2,3})/); return m ? m[1] : xCode }

      if (fl === '7F') {
        const zoneKeys = [{ key: '7F-A', title: '7F-A 區 (AGV + N55~70)', ox: 0 }, { key: '7F-B', title: '7F-B 區 (N35~53)', ox: 60 }, { key: '7F-C', title: '7F-C 區 (N15~34)', ox: 120 }, { key: '7F-D', title: '7F-D 區 (N01~14 + S01~05)', ox: 180 }]
        const sections = [], rooms = [], racks = [], columns = [], dividers = []
        zoneKeys.forEach((zk) => {
          const shell = SHELL_7F[zk.key], zRacks = FLOOR_7F.zoneRacks[zk.key] || []
          sections.push({ id: zk.key, ox: zk.ox, oy: 0, w: 60, h: 132, title: zk.title })
          ;(shell.rooms || []).forEach((rm) => rooms.push({ x: zk.ox + rm.y, y: 132 - rm.x - rm.w, w: rm.h, h: rm.w, label: rm.label, fill: rm.label.includes('電梯') || rm.label.includes('客梯') ? 'rgba(56, 189, 248, 0.25)' : 'rgba(51, 65, 85, 0.45)', stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#38bdf8' : '#64748b', textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#7dd3fc' : '#94a3b8' }))
          zRacks.forEach((rk) => { const isClosed = String(rk.label || '').includes('關閉中'), isAgv = rk.xCode && rk.xCode.startsWith('M'); racks.push({ x: zk.ox + rk.y, y: 132 - rk.x - rk.w, w: rk.h, h: rk.w, label: rk.label, shortLabel: extractShortLabel(rk.label, rk.xCode), fill: isClosed ? '#334155' : (isAgv ? '#064e3b' : '#1e3a8a'), stroke: isClosed ? '#94a3b8' : (isAgv ? '#34d399' : '#60a5fa') }) })
          ;(shell.columns || []).forEach((c) => columns.push({ x: zk.ox + c.y, y: 132 - c.x }))
          dividers.push({ x1: zk.ox, y1: 24, x2: zk.ox + 60, y2: 24 })
        })
        return {
          widthM: 240, depthM: 132, sections, rooms, racks, columns, dividers, crossAisles: [],
          overlays: [
            { x: 12, y: 24, w: 24, h: 12, label: '小線出貨區 (≤30×21×39)', fill: 'rgba(250, 204, 21, 0.22)', stroke: '#facc15', textColor: '#fde047', fontSize: 1.9 },
            { x: 61, y: 36, w: 58, h: 10, label: '大線出貨區 (7F-B)', fill: 'rgba(249, 115, 22, 0.24)', stroke: '#fb923c', textColor: '#fdba74', fontSize: 2.2 },
            { x: 72, y: 48, w: 36, h: 12, label: '出發區 (綠框起點)', fill: 'rgba(34, 197, 94, 0.25)', stroke: '#22c55e', textColor: '#4ade80', dashed: true, fontSize: 2.2 }
          ]
        }
      }
      if (fl === '6F') return this.buildHorizontalEastUpPlan([{ key: '6F-B', title: '6F-B 區', ox: 0 }, { key: '6F-C', title: '6F-C 區', ox: 60 }, { key: '6F-D', title: '6F-D 區', ox: 120 }], SHELL_6F, FLOOR_6F.zoneRacks, 180, 24)
      if (fl === '8F') return this.buildHorizontalEastUpPlan([{ key: '8F-A', title: '8F-A 區', ox: 0 }, { key: '8F-B', title: '8F-B 區', ox: 60 }, { key: '8F-C', title: '8F-C 區', ox: 120 }, { key: '8F-D', title: '8F-D 區', ox: 180 }], SHELL_8F, FLOOR_8F.zoneRacks, 240, 24)
      if (fl === '3F') {
        const zoneKeys = [{ key: '7F-A', title: '3F-A 區（跨庫調撥／AGV貨架F機器人區）', ox: 0 }, { key: '7F-B', title: '3F-B 區（AS/RS左庫＋重型架80E05~08）', ox: 60 }, { key: '7F-C', title: '3F-C 區（AS/RS右庫＋重型架80E01~04）', ox: 120 }, { key: '7F-D', title: '3F-D 區（自動化工作站＋循環分揀線）', ox: 180 }]
        const sections = [], rooms = [], columns = [], dividers = []
        zoneKeys.forEach((zk) => {
          const shell = SHELL_7F[zk.key]
          sections.push({ id: zk.key.replace('7F', '3F'), ox: zk.ox, oy: 0, w: 60, h: 132, title: zk.title })
          ;(shell.rooms || []).forEach((rm) => rooms.push({ x: zk.ox + rm.y, y: 132 - rm.x - rm.w, w: rm.h, h: rm.w, label: rm.label, fill: rm.label.includes('電梯') || rm.label.includes('客梯') ? 'rgba(56, 189, 248, 0.25)' : 'rgba(51, 65, 85, 0.45)', stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#38bdf8' : '#64748b', textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#7dd3fc' : '#94a3b8' }))
          ;(shell.columns || []).forEach((c) => columns.push({ x: zk.ox + c.y, y: 132 - c.x }))
          dividers.push({ x1: zk.ox, y1: 24, x2: zk.ox + 60, y2: 24 })
        })
        rooms.push({ x: 34, y: 11, w: 20, h: 7, label: '跨庫調撥區', fill: 'rgba(34, 197, 94, 0.14)', stroke: '#22c55e', textColor: '#4ade80', fontSize: 2.0 })
        rooms.push({ x: 12, y: 27, w: 46, h: 82, label: '🤖 3A AGV貨架F 機器人行駛區', fill: 'rgba(16, 185, 129, 0.08)', stroke: '#10b981', textColor: '#34d399', fontSize: 2.2 })
        for (let gx = 18; gx <= 52; gx += 6.8) dividers.push({ x1: gx, y1: 28, x2: gx, y2: 108 })
        rooms.push({ x: 22, y: 44, w: 3.2, h: 3.2, label: 'AGV', fill: '#10b981', stroke: '#ffffff', textColor: '#020617', fontSize: 1.0 }, { x: 42, y: 68, w: 3.2, h: 3.2, label: 'AGV', fill: '#10b981', stroke: '#ffffff', textColor: '#020617', fontSize: 1.0 }, { x: 28, y: 92, w: 3.2, h: 3.2, label: 'AGV', fill: '#10b981', stroke: '#ffffff', textColor: '#020617', fontSize: 1.0 })
        for (let b = 0; b < 5; b++) rooms.push({ x: 18 + b * 8.4, y: 113, w: 7.6, h: 7, label: `緩衝線${b + 1}`, fill: 'rgba(245, 158, 11, 0.16)', stroke: '#f59e0b', textColor: '#fcd34d', fontSize: 1.4 })
        rooms.push({ x: 70, y: 36, w: 34, h: 80, label: '自動化立體倉 (AS/RS 左庫)', fill: 'rgba(148, 163, 184, 0.22)', stroke: '#94a3b8', textColor: '#e2e8f0', fontSize: 2.3 }, { x: 136, y: 36, w: 34, h: 80, label: '自動化立體倉 (AS/RS 右庫)', fill: 'rgba(148, 163, 184, 0.22)', stroke: '#94a3b8', textColor: '#e2e8f0', fontSize: 2.3 })
        for (let rx = 74; rx <= 100; rx += 5.2) dividers.push({ x1: rx, y1: 37, x2: rx, y2: 115 })
        for (let rx = 140; rx <= 166; rx += 5.2) dividers.push({ x1: rx, y1: 37, x2: rx, y2: 115 })
        rooms.push({ x: 64, y: 27.5, w: 152, h: 2.8, label: '═══ 東側自動化主輸送幹線 ═══', fill: 'rgba(249, 115, 22, 0.28)', stroke: '#fb923c', textColor: '#fdba74', fontSize: 1.6 }, { x: 64.5, y: 30.3, w: 2.4, h: 95.2, label: '', fill: 'rgba(245, 158, 11, 0.30)', stroke: '#f59e0b' }, { x: 174.5, y: 30.3, w: 2.4, h: 95.2, label: '', fill: 'rgba(245, 158, 11, 0.30)', stroke: '#f59e0b' }, { x: 181.5, y: 30.3, w: 2.4, h: 85.0, label: '', fill: 'rgba(249, 115, 22, 0.28)', stroke: '#fb923c' }, { x: 64.5, y: 123.0, w: 121.5, h: 2.6, label: '═══ 西側自動化主輸送幹線 ═══', fill: 'rgba(249, 115, 22, 0.28)', stroke: '#fb923c', textColor: '#fdba74', fontSize: 1.6 })
        for (let st = 0; st < 6; st++) { const wy = 36 + st * 9.0; rooms.push({ x: 183.9, y: wy + 2.2, w: 2.6, h: 2.0, label: '', fill: 'rgba(249, 115, 22, 0.35)', stroke: '#fb923c' }, { x: 186.5, y: wy, w: 16, h: 6.5, label: `自動化工作站 #${st + 1}`, fill: 'rgba(34, 197, 94, 0.22)', stroke: '#4ade80', textColor: '#86efac', fontSize: 1.4 }, { x: 206.5, y: wy, w: 16, h: 6.5, label: `分揀滑道 #${st + 1}`, fill: 'rgba(16, 185, 129, 0.18)', stroke: '#34d399', textColor: '#6ee7b7', fontSize: 1.4 }) }
        rooms.push({ x: 186.5, y: 93, w: 36, h: 28, label: '自動化循環分揀環線', fill: 'rgba(56, 189, 248, 0.14)', stroke: '#38bdf8', textColor: '#7dd3fc', fontSize: 2.0 }, { x: 108, y: 36, w: 24, h: 12, label: '出貨區 (12m)', fill: 'rgba(250, 204, 21, 0.22)', stroke: '#facc15', textColor: '#fde047', fontSize: 2.2 }, { x: 108, y: 96, w: 24, h: 12, label: '待上架區 (12m)', fill: 'rgba(56, 189, 248, 0.20)', stroke: '#38bdf8', textColor: '#7dd3fc', fontSize: 2.2 })
        const racks = (FLOOR_3F.zoneRacks['3F-BC-PICK'] || []).map((rk) => ({ x: 108 + rk.y, y: 120 - rk.x - rk.w, w: rk.h, h: rk.w, label: rk.label, shortLabel: extractShortLabel(rk.label, rk.xCode), fill: '#1e3a8a', stroke: '#60a5fa' }))
        return { widthM: 240, depthM: 132, sections, rooms, racks, columns, dividers, overlays: [], crossAisles: [] }
      }
      if (fl === '4F') {
        const shell4B = SHELL_6F['6F-B']
        const rooms = (shell4B.rooms || []).map((rm) => ({ x: rm.x, y: rm.y, w: rm.w, h: rm.h, label: rm.label, fill: rm.label.includes('電梯') || rm.label.includes('客梯') ? 'rgba(192, 132, 252, 0.28)' : 'rgba(51, 65, 85, 0.45)', stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#c084fc' : '#64748b', textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#f3e8ff' : '#94a3b8' }))
        const vx = 39.8, vy = 1.5, vw = 8.2, vh = 7.2
        rooms.push({ x: vx, y: vy, w: vw, h: vh, label: '', fill: 'rgba(250, 204, 21, 0.22)', stroke: '#facc15' }, { x: vx + 6.8, y: vy + vh, w: 1.4, h: 1.0, label: '入口', fill: '#f59e0b', stroke: '#fef08a', textColor: '#0f172a', fontSize: 0.8 })
        const raw4H = FLOOR_4F.zoneRacks['4F-MAIN'] || []
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
        raw4H.forEach(rk => { minX = Math.min(minX, Number(rk.x)); maxX = Math.max(maxX, Number(rk.x) + Number(rk.w)); minY = Math.min(minY, Number(rk.y)); maxY = Math.max(maxY, Number(rk.y) + Number(rk.h)) })
        const spanW = Math.max(1, maxX - minX), spanH = Math.max(1, maxY - minY)
        const scale = Math.min(spanW > (vw - 0.8) ? (vw - 0.8) / spanW : 1, spanH > (vh - 0.8) ? (vh - 0.8) / spanH : 1)
        const offsetX = vx + (vw - spanW * scale) / 2, offsetY = vy + (vh - spanH * scale) / 2
        const racks4H = raw4H.map((rk) => ({ x: Number((offsetX + (Number(rk.x) - minX) * scale).toFixed(2)), y: Number((offsetY + (Number(rk.y) - minY) * scale).toFixed(2)), w: Number((Number(rk.w) * scale).toFixed(2)), h: Number((Number(rk.h) * scale).toFixed(2)), label: rk.label, shortLabel: rk.xCode, fill: '#78350f', stroke: '#facc15' }))
        return { widthM: 60, depthM: 24, sections: [{ id: '4F-B', ox: 0, oy: 0, w: 60, h: 24, title: '4F-B 區（貴重區 80H01~18 右切齊 48m 柱心）' }], rooms, racks: racks4H, columns: shell4B.columns || [], dividers: [], overlays: [], crossAisles: [] }
      }
      if (fl === '2F西') return this.buildHorizontalEastUpPlan([{ key: '2F-W-B', title: '2F西-B 區 (重型2層)', ox: 0 }, { key: '2F-W-C', title: '2F西-C 區 (🚫 已關閉)', ox: 60, closed: true }], SHELL_2F_WEST, FLOOR_2F.zoneRacks, 120, 24)
      return this.buildHorizontalEastUpPlan([{ key: '2F-E-A', title: '2F東-A 區 (📦 庫區)', ox: 0 }, { key: '2F-E-B', title: '2F東-B 區 (📦 庫區)', ox: 60 }, { key: '2F-E-C', title: '2F東-C 區 (🚫 已關閉)', ox: 120, closed: true }], SHELL_2F_EAST, FLOOR_2F.zoneRacks, 180, 24)
    },
    floorPickMarkers() {
      if (!this.orderResult || !this.orderResult.steps) return []
      const list = []; let seq = 1
      this.orderResult.steps.forEach(st => { if (st.type === 'PICK' && st.floor === this.activeFloor) list.push({ seq: seq++, x: st.to.x, y: st.to.y, bin: st.item?.bin_code || '', color: this.orderColors[(st.orderIndex || 0) % this.orderColors.length] }) })
      return list
    },
    floorFullSegments() {
      if (!this.orderResult || !this.orderResult.steps) return []
      return this.orderResult.steps.filter(st => st.floor === this.activeFloor && st.type !== 'ELEVATOR' && Array.isArray(st.waypoints) && st.waypoints.length >= 2).map(st => st.waypoints.map(w => `${w.x},${w.y}`).join(' '))
    },
    walkerPos() {
      const st = this.currentStepObj; if (!st) return null
      const pts = Array.isArray(st.waypoints) && st.waypoints.length >= 2 ? st.waypoints : [st.from, st.to]
      const segs = []; let totalLen = 0
      for (let i = 1; i < pts.length; i++) { const dx = pts[i].x - pts[i - 1].x, dy = pts[i].y - pts[i - 1].y, len = Math.hypot(dx, dy); segs.push({ p1: pts[i - 1], p2: pts[i], len, angleDeg: Math.round((Math.atan2(dy, dx) * 180) / Math.PI) }); totalLen += len }
      const speed = Math.max(0.2, Number(this.simData?.settings?.walk_speed_mps || 1.1))
      const walkTimeSec = totalLen > 0 ? totalLen / speed : 0
      const isPicking = st.type === 'PICK' && this.stepElapsedSec >= walkTimeSec
      const walkRatio = walkTimeSec > 0 ? Math.min(1, Math.max(0, this.stepElapsedSec / walkTimeSec)) : 1
      if (totalLen === 0 || segs.length === 0) return { floor: st.floor, x: st.to.x, y: st.to.y, angleDeg: 0, isPicking, partialPoints: [] }
      const targetDist = totalLen * walkRatio; let acc = 0
      const partialPoints = [{ x: pts[0].x, y: pts[0].y }]
      for (const sg of segs) {
        if (acc + sg.len >= targetDist) {
          const r = sg.len > 0 ? (targetDist - acc) / sg.len : 1
          const curX = Number((sg.p1.x + (sg.p2.x - sg.p1.x) * r).toFixed(2)), curY = Number((sg.p1.y + (sg.p2.y - sg.p1.y) * r).toFixed(2))
          partialPoints.push({ x: curX, y: curY })
          return { floor: st.floor, x: curX, y: curY, angleDeg: sg.angleDeg, isPicking, partialPoints }
        }
        acc += sg.len; partialPoints.push({ x: sg.p2.x, y: sg.p2.y })
      }
      const last = pts[pts.length - 1]
      return { floor: st.floor, x: last.x, y: last.y, angleDeg: segs[segs.length - 1].angleDeg, isPicking, partialPoints }
    },
    floorWalkedSegments() {
      if (!this.orderResult || !this.orderResult.steps) return []
      const resSegs = []
      for (let i = 0; i <= this.currentStepIdx; i++) {
        const st = this.orderResult.steps[i]
        if (!st || st.floor !== this.activeFloor || st.type === 'ELEVATOR') continue
        const color = this.orderColors[(st.orderIndex || 0) % this.orderColors.length]
        if (i < this.currentStepIdx) { if (Array.isArray(st.waypoints) && st.waypoints.length >= 2) resSegs.push({ color, points: st.waypoints.map(w => `${w.x},${w.y}`).join(' ') }) }
        else if (this.walkerPos && this.walkerPos.partialPoints.length >= 2) resSegs.push({ color, points: this.walkerPos.partialPoints.map(w => `${w.x},${w.y}`).join(' ') })
      }
      return resSegs
    },
    floorOverlapLines() {
      if (!this.overlapColorMode || !this.orderResult || !this.orderResult.steps) return []
      const segMap = new Map()
      const normKey = (a, b) => {
        const k1 = `${Math.round(a.x * 2)},${Math.round(a.y * 2)}`, k2 = `${Math.round(b.x * 2)},${Math.round(b.y * 2)}`
        return k1 <= k2 ? `${k1}|${k2}` : `${k2}|${k1}`
      }
      for (let i = 0; i <= this.currentStepIdx; i++) {
        const st = this.orderResult.steps[i]
        if (!st || st.floor !== this.activeFloor || st.type === 'ELEVATOR') continue
        const pts = i < this.currentStepIdx ? (st.waypoints || []) : (this.walkerPos?.partialPoints || [])
        for (let k = 1; k < pts.length; k++) {
          const p1 = pts[k - 1], p2 = pts[k]
          if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 0.05) continue
          const key = normKey(p1, p2)
          if (!segMap.has(key)) segMap.set(key, { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, count: 0 })
          segMap.get(key).count++
        }
      }
      return Array.from(segMap.values()).map(s => ({
        x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2,
        color: s.count >= 3 ? '#ef4444' : (s.count === 2 ? '#facc15' : '#38bdf8'),
        width: s.count >= 3 ? 1.65 : (s.count === 2 ? 1.3 : 1.0)
      }))
    }
  },
  mounted() { this.fetchLookupSkus(); this.fetchEditorSettings() },
  beforeUnmount() { this.stopTimer() },
  methods: {
    openGoldenTypeModal(zp, st) {
      const allRows = []
      ;(st.categories || []).forEach(cat => {
        ;(cat.subZones || []).forEach(sz => {
          allRows.push({ ...sz, catLabel: cat.label })
        })
      })
      this.goldenTypeModal = {
        visible: true,
        title: `${zp.id}｜${st.locType}`,
        allRows,
        selectedZones: []
      }
    },
    openGoldenCatModal(zp, st, cat) {
      this.goldenCatModal = {
        visible: true,
        title: `${zp.id}｜${st.locType}｜${cat.label}`,
        subZones: cat.subZones || []
      }
    },
    openGoldenItemsModal(subZone) {
      this.goldenItemsModal = {
        visible: true,
        title: `${subZone.zoneId} - ${subZone.zoneName}`,
        keyword: '',
        roleFilter: ['PICK', 'STORAGE'],
        items: subZone.items || []
      }
    },
    exportGoldenItemsCsv() {
      const headers = ['商品ID', '商品名稱', '樓層', '目前儲位', '用途', '庫存數', '總才數', '月銷量', '庫齡(天)']
      const rows = this.filteredGoldenItems.map(r => [
        r.sku_id, `"${String(r.sku_name || '').replace(/"/g, '""')}"`, r.floor, r.bin_code,
        r._role === 'STORAGE' ? '庫區' : '撿貨區', r.qty, r.total_cf, r.monthly_sales, r.age
      ].join(','))
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `黃金區商品明細_${this.goldenItemsModal.title}.csv`
      a.click()
      URL.revokeObjectURL(url)
    },
    toGlobalCoord(floorKey, zoneId, rx, ry) {
      const z = String(zoneId || '').replace(/-STORAGE$/, ''), x = Number(rx || 0), y = Number(ry || 0)
      if (floorKey === '7F') { const ox = { '7F-A': 0, '7F-B': 60, '7F-C': 120, '7F-D': 180 }[z] ?? 60; return { x: Number((ox + y).toFixed(2)), y: Number((132 - x).toFixed(2)) } }
      if (floorKey === '6F') { const ox = { '6F-B': 0, '6F-C': 60, '6F-D': 120 }[z] ?? 0; return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) } }
      if (floorKey === '8F') { const ox = { '8F-A': 0, '8F-B': 60, '8F-C': 120, '8F-D': 180 }[z] ?? 0; return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) } }
      if (floorKey === '2F東') { const ox = { '2F-E-A': 0, '2F-E-B': 60, '2F-E-C': 120 }[z] ?? 0; return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) } }
      if (floorKey === '2F西') { const ox = { '2F-W-B': 0, '2F-W-C': 60 }[z] ?? 0; return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) } }
      if (floorKey === '3F') return { x: Number((108 + y).toFixed(2)), y: Number((120 - x).toFixed(2)) }
      if (floorKey === '4F') return { x: Number((39.8 + x).toFixed(2)), y: Number((1.5 + y).toFixed(2)) }
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) }
    },
    onScrubTimeline(idx) {
      this.stopTimer()
      if (!this.orderResult?.steps) return
      const safeIdx = Math.max(0, Math.min(this.orderResult.steps.length - 1, Number(idx)))
      this.currentStepIdx = safeIdx
      const st = this.orderResult.steps[safeIdx]
      this.stepElapsedSec = Math.max(0, Number(st?.durationSec || 0))
      if (st?.floor && st.floor !== this.activeFloor) this.activeFloor = st.floor
    },
    jumpToEnd() {
      if (!this.orderResult?.steps?.length) return
      this.onScrubTimeline(this.orderResult.steps.length - 1)
    },
    async fetchEditorSettings() {
      try { const res = await axios.get('/api/storage-accuracy/mode-settings'); if (res.data?.success && res.data.settings) this.editorSettings = res.data.settings } catch (e) {}
    },
    exportPickListExcel() {
      if (this.filteredPickListRows.length === 0) return
      const rows = [['撿貨順序', '單號', '商品ID', '商品名稱', '樓層', '儲位', '撿貨數量(PCS)', '商品庫齡(天)', '月銷量']]
      this.filteredPickListRows.forEach((r) => rows.push([r.pickSeq, r.orderNo, r.sku_id, r.sku_name, r.floor, r.bin_code, r.order_qty, r.age, r.monthly_sales]))
      const ws = XLSX.utils.aoa_to_sheet(rows), wb = XLSX.utils.book_new()
      const sheetTitle = this.isConsolidatedMode ? '彙整總單明細' : '模擬撿貨清單'
      XLSX.utils.book_append_sheet(wb, ws, sheetTitle)
      XLSX.writeFile(wb, `80庫_${sheetTitle}_${new Date().toISOString().slice(0, 10)}.xlsx`)
      ElMessage.success(`🎉 已匯出 ${sheetTitle} Excel！`)
    },
    exportTierSlotPlanExcel() {
      const isZone = this.tierDrillLevel === 'ZONE'
      const rows = [isZone ? ['大區編', '大區名', '小區編', '小區名', '月銷級距', '總品項數(SKU)', '借品項數', '採品項數', '目前儲位筆數', '總PCS數', '借PCS數', '採PCS數', '總才數(才)', '純AGV層架格數(1格1品)', '紙抽/中型格/小藍格數(可並放)', '重型/落地格數(可並放)', '合計應放儲位數(格)'] : ['大區編', '大區名', '月銷級距', '總品項數(SKU)', '借品項數', '採品項數', '目前儲位筆數', '總PCS數', '借PCS數', '採PCS數', '總才數(才)', '純AGV層架格數(1格1品)', '紙抽/中型格/小藍格數(可並放)', '重型/落地格數(可並放)', '合計應放儲位數(格)']]
      this.activeTierDrillRows.forEach(r => rows.push([r.catCode, r.catName, ...(isZone ? [r.zoneId, r.zoneName] : []), r.tierLabel, r.skuCount, r.borrowSkuCount, r.buySkuCount, r.currentBinCount, r.totalPcs, r.borrowPcs, r.buyPcs, r.totalCf, r.pureAgvSlots, r.sharedSmallSlots, r.heavySlots, r.totalRecommendedSlots]))
      const ws = XLSX.utils.aoa_to_sheet(rows), wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, isZone ? '小區銷量級距應放儲位' : '大區銷量級距應放儲位')
      XLSX.writeFile(wb, `80庫_${isZone ? '小區' : '大區'}_銷量級距應放儲位精算_${new Date().toISOString().slice(0, 10)}.xlsx`)
      ElMessage.success('🎉 已匯出銷量級距與應放儲位數精算表 Excel！')
    },
    buildHorizontalEastUpPlan(zoneList, shellMap, rackMap, totalW, totalH) {
      const sections = [], rooms = [], racks = [], columns = []
      zoneList.forEach((zk) => {
        const shell = shellMap[zk.key] || { rooms: [], columns: [] }, zRacks = rackMap[zk.key] || []
        sections.push({ id: zk.key, ox: zk.ox, oy: 0, w: 60, h: totalH, title: zk.title, closed: Boolean(zk.closed) })
        ;(shell.rooms || []).forEach((rm) => rooms.push({ x: zk.ox + rm.x, y: rm.y, w: rm.w, h: rm.h, label: rm.label, fill: rm.label.includes('電梯') || rm.label.includes('客梯') ? 'rgba(56, 189, 248, 0.25)' : 'rgba(51, 65, 85, 0.45)', stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#38bdf8' : '#64748b', textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#7dd3fc' : '#94a3b8' }))
        zRacks.forEach((rk) => { const isClosed = zk.closed || String(rk.label || '').includes('不使用'), m = String(rk.label || '').match(/80([A-Z0-9]{2,4}\d{2,3})/); racks.push({ x: zk.ox + rk.x, y: rk.y, w: rk.w, h: rk.h, label: rk.label, shortLabel: m ? m[1] : rk.xCode, fill: isClosed ? '#334155' : '#1e3a8a', stroke: isClosed ? '#94a3b8' : '#60a5fa' }) })
        ;(shell.columns || []).forEach((c) => columns.push({ x: zk.ox + c.x, y: c.y }))
      })
      return { widthM: totalW, depthM: totalH, sections, rooms, racks, columns, dividers: [], overlays: [], crossAisles: [] }
    },
    formatSec(sec) { const s = Math.max(0, Math.round(Number(sec || 0))), m = Math.floor(s / 60), r = s % 60; return m > 0 ? `${m}分${String(r).padStart(2, '0')}秒` : `${r}秒` },
    adjustZoom(delta) { this.zoomScale = Math.min(4.5, Math.max(0.75, Number((this.zoomScale + delta).toFixed(2)))) },
    onWheelZoom(e) { this.adjustZoom(e.deltaY < 0 ? 0.15 : -0.15) },
    resetViewTransform() { this.zoomScale = 1; this.panX = 0; this.panY = 0 },
    startPan(e) { this.isPanning = true; this.panStartX = e.clientX - this.panX; this.panStartY = e.clientY - this.panY },
    onPan(e) { if (!this.isPanning) return; this.panX = e.clientX - this.panStartX; this.panY = e.clientY - this.panStartY },
    endPan() { this.isPanning = false },
    addNewOrderTab() { const nextNum = this.orderDrafts.length + 1; this.orderDrafts.push({ id: Date.now() + nextNum, orderNo: `訂單 #${nextNum}`, items: [] }); this.activeDraftIdx = this.orderDrafts.length - 1 },
    removeOrderTab(idx) { this.orderDrafts.splice(idx, 1); if (this.activeDraftIdx >= this.orderDrafts.length) this.activeDraftIdx = Math.max(0, this.orderDrafts.length - 1) },
    async fetchLookupSkus() { try { const res = await axios.get('/api/storage-accuracy/lookup-options'); if (res.data?.success) this.skuOptions = res.data.skus || [] } catch (e) {} },
    addCartItem() {
      const found = this.skuOptions.find(s => s.sku_id === this.selectedSkuToAdd); if (!found) return
      const existing = this.currentDraft.items.find(c => c.sku_id === found.sku_id)
      if (existing) existing.qty += this.addQty
      else this.currentDraft.items.push({ sku_id: found.sku_id, sku_name: found.sku_name, qty: this.addQty, floor: '', bin_code: '' })
      this.selectedSkuToAdd = ''; this.addQty = 1
    },
    clearSimulation() {
      this.stopTimer(); this.selectedMarkerSeq = null; this.orderResult = null; this.isConsolidatedMode = false; this.showPickListModal = false; this.pickListKeyword = ''
      this.currentStepIdx = 0; this.stepElapsedSec = 0; this.orderDrafts = [{ id: Date.now(), orderNo: '訂單 #1', items: [] }]; this.activeDraftIdx = 0; this.resetViewTransform()
      ElMessage.info('已清除當下的模擬撿貨路線')
    },
    async askForConsolidation(ordersPayload) {
      if (!ordersPayload || ordersPayload.length < 2) { this.isConsolidatedMode = false; this.startAnimation(); return }
      try {
        await ElMessageBox.confirm(`已成功產生 ${ordersPayload.length} 張撿貨單！\n是否要將這些單據合併產生一張「彙整總單」？\n（彙整單會先加總同儲位數量，並依動線從頭撿到尾，不逐張折返跑）`, '📋 是否產生彙整單？', { confirmButtonText: '✔ 產生彙整單（從頭撿到尾）', cancelButtonText: '維持逐張撿貨', type: 'info' })
        this.simLoading = true
        const res = await axios.post('/api/storage-accuracy/simulate-order', { orders: ordersPayload, consolidateBatch: true, fifoPriority: true, allowSplitBin: true, allowCrossFloor: this.condForm.allowCrossFloor, floors: [...this.condForm.floors] })
        if (res.data?.success) { this.isConsolidatedMode = true; this.selectedMarkerSeq = null; this.orderResult = res.data; this.startAnimation(); ElMessage.success('📋 已產生彙整總單，並以單一動線從頭撿到尾！') }
      } catch (e) { this.isConsolidatedMode = false; this.startAnimation() }
      finally { this.simLoading = false }
    },
    async runConditionalOrders() {
      this.stopTimer(); this.orderResult = null; this.simLoading = true; this.isConsolidatedMode = false; this.selectedMarkerSeq = null
      try {
        const res = await axios.post('/api/storage-accuracy/simulate-order', { mode: 'CONDITIONAL', lineType: this.condForm.lineType, allowCrossFloor: this.condForm.allowCrossFloor, floors: [...this.condForm.floors], orderCount: this.condForm.orderCount, maxItemsPerOrder: this.condForm.maxItemsPerOrder, maxPcsPerItem: this.condForm.maxPcsPerItem, fifoPriority: true, allowSplitBin: true })
        if (res.data?.success) {
          this.orderResult = res.data
          this.orderDrafts = (res.data.orders || []).map((ord, idx) => ({ id: Date.now() + idx, orderNo: ord.orderNo, items: (ord.items || []).map(it => ({ sku_id: it.sku_id, sku_name: it.sku_name, qty: it.order_qty, floor: it.floor, bin_code: it.bin_code, age: it.age, isSplit: Boolean(it.isSplit), line_cf: it.line_cf })) }))
          this.activeDraftIdx = 0
          await this.askForConsolidation(this.orderDrafts.map(o => ({ orderNo: o.orderNo, items: o.items.map(c => ({ sku_id: c.sku_id, qty: c.qty })) })))
        }
      } catch (e) { ElMessage.error(e.response?.data?.message || '條件式產生失敗：' + e.message) }
      finally { this.simLoading = false }
    },
    async runPresetOrder(preset) {
      this.simLoading = true; this.isConsolidatedMode = false; this.selectedMarkerSeq = null; this.stopTimer()
      try {
        const res = await axios.post('/api/storage-accuracy/simulate-order', { preset, fifoPriority: true, allowSplitBin: true })
        if (res.data?.success) {
          this.orderResult = res.data
          this.orderDrafts = (res.data.orders || []).map((ord, idx) => ({ id: Date.now() + idx, orderNo: ord.orderNo, items: (ord.items || []).map(it => ({ sku_id: it.sku_id, sku_name: it.sku_name, qty: it.order_qty, floor: it.floor, bin_code: it.bin_code, age: it.age, isSplit: Boolean(it.isSplit), line_cf: it.line_cf })) }))
          this.activeDraftIdx = 0; this.startAnimation()
        }
      } catch (e) { ElMessage.error(e.response?.data?.message || '模擬訂單失敗：' + e.message) }
      finally { this.simLoading = false }
    },
    async simulateAllOrders() {
      const validOrders = this.orderDrafts.filter(o => o.items.length > 0).map(o => ({ orderNo: o.orderNo, items: o.items.map(c => ({ sku_id: c.sku_id, qty: c.qty })) }))
      if (validOrders.length === 0) return
      this.simLoading = true; this.isConsolidatedMode = false; this.selectedMarkerSeq = null; this.stopTimer()
      try {
        const res = await axios.post('/api/storage-accuracy/simulate-order', { orders: validOrders, fifoPriority: true, allowSplitBin: true })
        if (res.data?.success) {
          this.orderResult = res.data
          this.orderDrafts = (res.data.orders || []).map((ord, idx) => ({ id: Date.now() + idx, orderNo: ord.orderNo, items: (ord.items || []).map(it => ({ sku_id: it.sku_id, sku_name: it.sku_name, qty: it.order_qty, floor: it.floor, bin_code: it.bin_code, age: it.age, isSplit: Boolean(it.isSplit), line_cf: it.line_cf })) }))
          this.startAnimation()
        }
      } catch (e) { ElMessage.error(e.response?.data?.message || '模擬訂單失敗：' + e.message) }
      finally { this.simLoading = false }
    },
    startAnimation() { this.currentStepIdx = 0; this.stepElapsedSec = 0; if (this.orderResult?.steps?.[0]) this.activeFloor = this.orderResult.steps[0].floor; this.isPlaying = true; this.runTimer() },
    resetAnimation() { this.stopTimer(); this.startAnimation() },
    togglePlay() {
      if (this.isPlaying) this.stopTimer()
      else {
        const steps = this.orderResult?.steps || [], lastStep = steps[steps.length - 1]
        if (this.currentStepIdx >= steps.length - 1 && this.stepElapsedSec >= (lastStep?.durationSec || 1)) { this.currentStepIdx = 0; this.stepElapsedSec = 0 }
        this.isPlaying = true; this.runTimer()
      }
    },
    stopTimer() { this.isPlaying = false; if (this.animTimer) { clearInterval(this.animTimer); this.animTimer = null } },
    runTimer() {
      if (this.animTimer) clearInterval(this.animTimer)
      this.animTimer = setInterval(() => {
        if (!this.isPlaying || !this.orderResult) return
        const steps = this.orderResult.steps || []; if (steps.length === 0) return
        const curStep = steps[this.currentStepIdx], stepDur = Math.max(1.2, Number(curStep?.durationSec || 2))
        this.stepElapsedSec += 0.25 * this.playSpeed
        if (this.stepElapsedSec >= stepDur) {
          if (this.currentStepIdx < steps.length - 1) {
            this.currentStepIdx++; this.stepElapsedSec = 0
            const nextStep = steps[this.currentStepIdx]
            if (nextStep && nextStep.floor && nextStep.floor !== this.activeFloor) this.activeFloor = nextStep.floor
          } else { this.stepElapsedSec = stepDur; this.stopTimer() }
        }
      }, 50)
    },
    manualSelectFloor(fl) { this.activeFloor = fl; this.selectedMarkerSeq = null; this.resetViewTransform() },
    async fetchGoldenPlan() {
      this.goldenLoading = true
      try { const res = await axios.get('/api/storage-accuracy/golden-zone-plan'); if (res.data?.success) this.goldenData = res.data }
      catch (e) { ElMessage.error('載入黃金區域配置建議失敗：' + e.message) }
      finally { this.goldenLoading = false }
    }
  }
}
</script>

<style scoped>
.sim-lab-wrap { flex: 1; display: flex; flex-direction: column; gap: 8px; background: #0f172a; border: 1px solid #334155; border-radius: 8px; padding: 10px; min-height: 600px; position: relative; }
.route-workspace { flex: 1; display: grid; grid-template-columns: 360px 1fr; gap: 10px; min-height: 540px; position: relative; }
.route-workspace.builder-collapsed { grid-template-columns: 1fr; }
.reopen-builder-btn { position: absolute; top: 52px; left: 10px; z-index: 40; background: rgba(15, 23, 42, 0.92); border: 1px solid #38bdf8; color: #38bdf8; font-size: 12px; font-weight: bold; padding: 6px 12px; border-radius: 6px; cursor: pointer; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5); }
.reopen-builder-btn:hover { background: #0284c7; color: #ffffff; }
.clean-hint-box { padding: 12px; margin: 10px; background: rgba(15, 23, 42, 0.7); border: 1px dashed #475569; border-radius: 6px; font-size: 12px; color: #94a3b8; line-height: 1.6; text-align: center; }
.order-builder-panel, .route-canvas-panel { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.panel-head { background: #0f172a; padding: 8px 10px; font-size: 13px; font-weight: bold; border-bottom: 1px solid #334155; }
.mode-switch-bar { padding: 8px; border-bottom: 1px solid #334155; background: #0f172a; }
.cond-form-box { padding: 10px; border-bottom: 1px solid #334155; display: flex; flex-direction: column; gap: 8px; font-size: 12px; }
.cond-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cond-row-col { display: flex; flex-direction: column; gap: 4px; }
.cond-label { color: #cbd5e1; font-weight: bold; font-size: 11.5px; }
.floor-check-group { display: flex; flex-wrap: wrap; gap: 2px; }
.cond-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.cg-item { display: flex; flex-direction: column; gap: 3px; }
.cg-label { font-size: 10.5px; color: #94a3b8; text-align: center; }
.random-tip { font-size: 11.5px; color: #94a3b8; line-height: 1.5; background: rgba(15, 23, 42, 0.7); padding: 6px 8px; border-radius: 6px; border: 1px dashed #475569; }
.preset-btn-group { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px; border-bottom: 1px solid #334155; }
.preset-btn-group .el-button { margin-left: 0 !important; flex: 1 1 auto; }
.order-tabs-bar { display: flex; flex-wrap: wrap; gap: 5px; padding: 6px 8px; background: #0f172a; border-bottom: 1px solid #334155; }
.ord-tab-pill { display: inline-flex; align-items: center; gap: 5px; background: #1e293b; border: 1px solid #475569; color: #cbd5e1; padding: 3px 8px; border-radius: 12px; font-size: 11px; cursor: pointer; }
.ord-tab-pill.active { border-color: #38bdf8; background: rgba(56, 189, 248, 0.18); color: #ffffff; font-weight: bold; }
.ord-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
.ord-close { color: #94a3b8; font-weight: bold; margin-left: 2px; }
.ord-close:hover { color: #f87171; }
.sku-picker-box { display: flex; gap: 6px; padding: 8px; border-bottom: 1px solid #334155; }
.cart-list { flex: 1; overflow-y: auto; padding: 8px; display: flex; flex-direction: column; gap: 6px; min-height: 180px; }
.empty-cart-tip { color: #94a3b8; font-size: 12px; text-align: center; padding: 28px 12px; line-height: 1.6; }
.cart-item-row { display: flex; justify-content: space-between; align-items: center; gap: 6px; background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 6px 8px; }
.ci-title { font-size: 12px; font-weight: bold; color: #f8fafc; }
.ci-meta { font-size: 11px; color: #94a3b8; margin-top: 2px; }
.ci-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.cart-footer { padding: 8px; border-top: 1px solid #334155; }
.order-result-card { margin: 8px; padding: 10px; background: #0f172a; border: 1px solid #475569; border-radius: 6px; font-size: 12px; }
.or-total-head { padding-bottom: 6px; margin-bottom: 6px; border-bottom: 1px solid #334155; }
.or-sub-list { display: flex; flex-direction: column; gap: 5px; max-height: 220px; overflow-y: auto; }
.or-sub-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11.5px; color: #cbd5e1; }
.canvas-toolbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding: 8px 10px; background: #0f172a; border-bottom: 1px solid #334155; }
.floor-pills { display: flex; flex-wrap: wrap; gap: 4px; }
.fl-pill { background: #1e293b; color: #94a3b8; border: 1px solid #334155; padding: 4px 9px; border-radius: 4px; font-size: 11px; cursor: pointer; }
.fl-pill.visited { color: #e2e8f0; border-color: #64748b; }
.fl-pill.active { background: #0284c7; color: #ffffff; border-color: #38bdf8; font-weight: bold; }
.dot-ind { color: #4ade80; margin-left: 3px; }
.toolbar-right-group { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.zoom-controls { display: flex; align-items: center; gap: 4px; }
.zoom-val { font-size: 11px; color: #cbd5e1; min-width: 38px; text-align: center; }
.player-controls { display: flex; align-items: center; gap: 5px; }
.step-banner { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 12px; font-size: 12px; background: rgba(56, 189, 248, 0.14); border-bottom: 1px solid #334155; color: #f8fafc; }
.step-banner.step-ELEVATOR { background: rgba(192, 132, 252, 0.2); color: #f3e8ff; }
.sb-idx { font-weight: bold; color: #38bdf8; white-space: nowrap; }
.sb-text { flex: 1; font-weight: bold; }
.sb-metrics { white-space: nowrap; color: #cbd5e1; }
.timeline-bar { display: flex; align-items: center; gap: 8px; padding: 4px 12px; background: #0f172a; border-bottom: 1px solid #334155; font-size: 11.5px; color: #cbd5e1; }
.tl-label { font-weight: bold; color: #38bdf8; white-space: nowrap; }
.tl-time { white-space: nowrap; color: #94a3b8; font-family: monospace; }
.tl-legend { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; margin-left: 6px; font-size: 11px; }
.tl-legend i { display: inline-block; width: 10px; height: 4px; border-radius: 2px; }
.svg-stage { position: relative; flex: 1; display: flex; align-items: center; justify-content: center; background: #020617; overflow: hidden; cursor: grab; min-height: 490px; }
.svg-stage:active { cursor: grabbing; }
.sim-svg { width: 100%; height: 100%; min-height: 490px; transform-origin: center center; transition: transform 0.05s linear; }
.canvas-tip-overlay { position: absolute; bottom: 8px; right: 10px; background: rgba(15, 23, 42, 0.85); border: 1px solid #334155; padding: 3px 8px; border-radius: 4px; font-size: 11px; color: #94a3b8; pointer-events: none; }
.golden-workspace, .stats-workspace { display: flex; flex-direction: column; gap: 10px; }
.golden-header-bar { display: flex; justify-content: space-between; align-items: center; background: #1e293b; padding: 8px 12px; border-radius: 6px; border: 1px solid #334155; font-size: 12px; flex-wrap: wrap; gap: 8px; }
.golden-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 10px; max-height: 620px; overflow-y: auto; }
.golden-zone-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; }
.golden-zone-card.gz-top { border-color: #facc15; background: linear-gradient(180deg, rgba(250, 204, 21, 0.08) 0%, #1e293b 45%); }
.gz-top-row { display: flex; justify-content: space-between; font-size: 11px; }
.gz-rank { background: rgba(250, 204, 21, 0.2); color: #fde047; padding: 1px 6px; border-radius: 4px; font-weight: bold; }
.gz-elev { color: #38bdf8; }
.gz-title { font-size: 13px; font-weight: bold; color: #f8fafc; }
.gz-cap-bar { font-size: 11px; color: #cbd5e1; }
.gz-progress { height: 5px; background: #0f172a; border-radius: 3px; margin-top: 3px; overflow: hidden; }
.gz-progress-fill { height: 100%; background: #4ade80; }
.gz-cat-list { display: flex; flex-direction: column; gap: 5px; margin-top: 4px; }
.gz-type-block { background: rgba(15, 23, 42, 0.85); border: 1px solid #334155; border-radius: 6px; padding: 7px 9px; }
.gz-type-head { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 2px; padding: 2px 4px; border-radius: 4px; }
.gz-cat-item { background: #0f172a; padding: 5px 8px; border-radius: 4px; border: 1px solid #334155; font-size: 11px; }
.gz-clickable { cursor: pointer; transition: border-color 0.15s ease, background 0.15s ease; margin-top: 4px; }
.gz-clickable:hover { border-color: #38bdf8; background: rgba(56, 189, 248, 0.12); }
.gz-cat-head { display: flex; justify-content: space-between; }
.gz-sub-zones { color: #94a3b8; margin-top: 2px; }
.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.table-scroll { max-height: 280px; overflow: auto; }
.dark-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dark-table th { position: sticky; top: 0; z-index: 10; background: #0f172a; color: #cbd5e1; padding: 8px 6px; border-bottom: 1px solid #475569; border-right: 1px solid #334155; white-space: nowrap; }
.dark-table td { padding: 6px 8px; border-bottom: 1px solid #334155; border-right: 1px solid #334155; text-align: center; }
.text-left { text-align: left !important; }
.empty-td { padding: 24px !important; color: #94a3b8; }
.role-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; }
.role-PICK { background: rgba(74, 222, 128, 0.16); color: #4ade80; }
.role-STORAGE { background: rgba(56, 189, 248, 0.16); color: #38bdf8; }
.role-BOTH { background: rgba(250, 204, 21, 0.16); color: #facc15; }
.role-CLOSED { background: rgba(239, 68, 68, 0.2); color: #f87171; }
.tier-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; }
.tier-A { background: rgba(239, 68, 68, 0.2); color: #f87171; }
.tier-B { background: rgba(250, 204, 21, 0.2); color: #facc15; }
.tier-C { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }
.tier-D { background: rgba(148, 163, 184, 0.2); color: #94a3b8; }
.text-blue { color: #38bdf8; } .text-yellow { color: #facc15; } .text-orange { color: #fb923c; } .text-green { color: #4ade80; } .text-red { color: #f87171; } .text-dim { color: #94a3b8; } .font-bold { font-weight: bold; }
:deep(.el-overlay) { pointer-events: none; }
:deep(.el-dialog.pick-list-floating-dialog) { pointer-events: auto; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.75); border: 1px solid #38bdf8; }
:deep(.dark-el-table) {
  background-color: #0f172a !important;
  color: #f8fafc !important;
  --el-table-bg-color: #0f172a;
  --el-table-tr-bg-color: #0f172a;
  --el-table-header-bg-color: #1e293b;
  --el-table-row-hover-bg-color: #1e293b;
  --el-table-border-color: #334155;
  --el-table-text-color: #f8fafc;
  --el-table-header-text-color: #38bdf8;
}
</style>