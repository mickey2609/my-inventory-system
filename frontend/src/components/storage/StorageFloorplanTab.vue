<!-- frontend/src/components/storage/StorageFloorplanTab.vue -->
<template>
  <div class="tab-content" v-loading="loading || batchSaving || sandboxLoading">
    <div v-if="!isStandaloneSummary" class="panel-card fp-toolbar compact-fp-toolbar">
      <!-- 單行緊湊主工具列 -->
      <div class="fp-single-bar">
        <div class="fp-bar-group">
          <el-select v-model="selectedMapFloor" size="mini" style="width: 82px;" @change="selectMapFloor">
            <el-option v-for="fl in ['2F', '3F', '4F', '6F', '7F', '8F']" :key="fl" :label="`🏢 ${fl}`" :value="fl" />
          </el-select>

          <el-select v-model="selectedZoneId" size="mini" style="width: 175px;" @change="selectMapZone">
            <el-option :label="`🌐 ${selectedMapFloor} 全層總覽`" value="ALL" />
            <el-option
              v-for="z in formattedFloorZones"
              :key="z.id"
              :label="`${zoneLocks[z.id] ? '🔒 ' : ''}${z.shortBtnLabel}`"
              :value="z.id"
            />
          </el-select>

          <div
            v-if="currentZoneObj && selectedZoneId !== 'ALL'"
            class="zone-lock-box"
            :class="isCurrentZoneLocked ? 'is-locked' : 'is-unlocked'"
            :title="isCurrentZoneLocked ? '本區已防異動鎖定（總表同步保護）' : '本區可編輯'"
          >
            <span style="font-size: 11px; font-weight: bold;">{{ isCurrentZoneLocked ? '🔒鎖定' : '🔓可編' }}</span>
            <el-switch
              v-if="isSysAdmin"
              :model-value="isCurrentZoneLocked"
              active-color="#ef4444"
              inactive-color="#475569"
              @change="onToggleCurrentZoneLock"
            />
          </div>

          <el-select v-model="mapColorMode" size="mini" style="width: 215px;" @change="onColorModeChange">
            <el-option label="🎨 預設（全部異常總覽）" value="DEFAULT" />
            <el-option label="🚶 依行走距離／往返時間" value="WALK_DISTANCE" />
            <el-option label="🔄 依借／採規則與異常" value="TRADE_TYPE" />
            <el-option label="⚠️ FIFO 庫齡混放專查" value="FIFO_MIXED" />
            <el-option label="🗂️ 依專區／區名／大區" value="CATEGORY" />
            <el-option label="📦 依材積判斷設定與異常" value="VOLUME_TYPE" />
            <el-option label="🔥 依月銷級距設定與異常" value="SALES_TIER" />
            <el-option label="🏷️ 依區域用途（撿/庫/關）" value="ZONE_ROLE" />
            <el-option label="🩺 依存放健康度（才數）" value="CUBIC_HEALTH" />
            <el-option label="📐 規劃模擬（大區＋FIFO）" value="PLANNING_SANDBOX" />
          </el-select>

          <!-- 主模式切換（改為直接點擊按鈕，不用下拉） -->
          <el-button-group v-if="isSysAdmin && selectedZoneId !== 'ALL'">
            <el-button
              size="mini"
              :type="mapToolMode === 'SELECT' ? 'primary' : 'default'"
              :plain="mapToolMode !== 'SELECT'"
              @click="switchToolMode('SELECT')"
            >
              🖱️ 選取
            </el-button>
            <el-button
              size="mini"
              :type="mapToolMode === 'PLACE_NODE' ? 'success' : 'default'"
              :plain="mapToolMode !== 'PLACE_NODE'"
              :disabled="isCurrentZoneLocked"
              @click="switchToolMode('PLACE_NODE')"
            >
              📍 放點位
            </el-button>
            <el-button
              size="mini"
              :type="mapToolMode === 'DRAW_ROUTE' ? 'warning' : 'default'"
              :plain="mapToolMode !== 'DRAW_ROUTE'"
              :disabled="isCurrentZoneLocked"
              @click="switchToolMode('DRAW_ROUTE')"
            >
              ✏️ 畫路線
            </el-button>
          </el-button-group>

          <!-- 圖層顯示篩選 -->
          <el-popover placement="bottom" :width="210" trigger="click">
            <template #reference>
              <el-button size="mini" :type="visibleLayers.length > 0 ? 'primary' : 'default'" plain>
                🗺️ 圖層 ({{ visibleLayers.length }}/{{ layerOptions.length }})
              </el-button>
            </template>
            <div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px;">
              <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 6px;">
                <span style="font-weight: bold;">選擇要顯示的圖層</span>
                <div>
                  <el-button link type="primary" size="small" @click="selectAllLayers">全選</el-button>
                  <el-button link type="info" size="small" @click="visibleLayers = []">全不選</el-button>
                </div>
              </div>
              <el-checkbox-group v-model="visibleLayers" style="display: flex; flex-direction: column; gap: 6px;">
                <el-checkbox v-for="opt in layerOptions" :key="opt.value" :label="opt.value">
                  {{ opt.label }}
                </el-checkbox>
              </el-checkbox-group>
            </div>
          </el-popover>

          <!-- 另開獨立視窗：全樓層全區路線統整表 -->
          <el-button
            size="mini"
            type="info"
            plain
            title="另開獨立視窗顯示全樓層全區路線與點位統整表，可搭配雙螢幕邊看邊改"
            @click="openStandaloneRouteSummary"
          >
            📋 路線統整表 ({{ (modeSettings.picking_routes || []).length }})
          </el-button>

          <el-checkbox
            v-if="isSysAdmin && selectedZoneId !== 'ALL'"
            v-model="showShortcutHelp"
            size="mini"
            border
            title="顯示／隱藏畫布快捷鍵與方向鍵微調說明"
          >
            ⌨️ 快捷鍵
          </el-checkbox>

          <el-popover placement="bottom" :width="340" trigger="click">
            <template #reference>
              <el-button size="mini" plain>⚙️ 選取與圖例</el-button>
            </template>
            <div style="display: flex; flex-direction: column; gap: 10px; font-size: 12px;">
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <el-checkbox v-model="autoWideAisle" size="mini" border title="圖面放大(>100%)或切換到繪製路線時，自動讓貨架瘦身、走道變寬，不影響真實距離">
                  🔍 放大自動寬走道（繪線好點）
                </el-checkbox>
              </div>
              <div v-if="isSysAdmin" style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                <el-checkbox v-model="mapMultiSelectMode" size="mini" border>累加多選 (Ctrl)</el-checkbox>
                <el-button size="mini" type="info" plain @click="selectAllRacksInZone">全選本區</el-button>
                <el-button v-if="selectedMapRacks.length > 0" size="mini" plain @click="clearMapSelection">
                  清除 ({{ selectedMapRacks.length }})
                </el-button>
              </div>
              <div class="fp-legend" style="flex-direction: column; align-items: flex-start; gap: 6px;">
                <span class="leg-item"><i class="leg-dot dot-cat"></i> 撿貨區 / 健康 / T1黃金(&lt;{{ modeSettings.tier_t1_max ?? 60 }}s)</span>
                <span class="leg-item"><i class="leg-dot dot-buy"></i> 僅限「採」/ 庫區 / T2黃金({{ modeSettings.tier_t1_max ?? 60 }}~{{ (modeSettings.tier_t2_max ?? 120) - 1 }}s)</span>
                <span class="leg-item"><i class="leg-dot dot-borrow"></i> 僅限「借」/ 緊繃 / T3一般({{ modeSettings.tier_t2_max ?? 120 }}~{{ (modeSettings.tier_t3_max ?? 180) - 1 }}s)</span>
                <span class="leg-item"><i class="leg-dot dot-err"></i> 異常 / 超載 / T4遠端(≥{{ modeSettings.tier_t3_max ?? 180 }}s)</span>
                <span class="leg-item"><i class="leg-dot dot-closed"></i> 🚫 關閉中</span>
                <span class="leg-item"><i class="leg-dot dot-stair"></i> 樓梯（階梯線條）</span>
                <span class="leg-item"><i class="leg-dot dot-elev"></i> 電梯（交叉符號／門扇）</span>
              </div>
            </div>
          </el-popover>
        </div>

        <div class="fp-bar-group">
          <div v-if="currentZoneObj && selectedZoneId !== 'ALL'" class="zone-reconcile-pill" :title="currentZoneReconcileStats.roleHint">
            <span>📊 <strong class="text-blue">{{ currentZoneReconcileStats.skuCount.toLocaleString() }}</strong>項</span>
            <span class="pill-sep">/</span>
            <span><strong class="text-yellow">{{ currentZoneReconcileStats.totalPcs.toLocaleString() }}</strong>PCS</span>
          </div>

          <div v-if="selectedZoneId !== 'ALL'" class="fp-zoom-controls">
            <el-button size="mini" @click="mapZoom = Math.max(0.5, Number((mapZoom - 0.15).toFixed(2)))">－</el-button>
            <span class="font-bold" style="font-size: 11.5px; min-width: 38px; text-align: center;">{{ Math.round(mapZoom * 100) }}%</span>
            <el-button size="mini" @click="mapZoom = Math.min(2.2, Number((mapZoom + 0.15).toFixed(2)))">＋</el-button>
          </div>
        </div>
      </div>

      <!-- 動線編輯工具列（全按鈕化，點了就用） -->
      <div v-if="isSysAdmin && mapToolMode !== 'SELECT' && selectedZoneId !== 'ALL'" class="fp-route-tool-bar">
        <template v-if="mapToolMode === 'PLACE_NODE'">
          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
            <el-button-group>
              <el-button
                v-for="nt in nodeTypeButtons"
                :key="nt.value"
                size="mini"
                :type="newNodeDraft.type === nt.value ? 'primary' : 'default'"
                :plain="newNodeDraft.type !== nt.value"
                @click="selectNewNodeType(nt.value)"
              >
                {{ nt.label }}
              </el-button>
            </el-button-group>

            <el-autocomplete
              v-model="newNodeDraft.name"
              :fetch-suggestions="queryCrossZoneWaypointSuggestions"
              size="mini"
              placeholder="預設名稱（可修改）..."
              style="width: 175px;"
              clearable
            />

            <template v-if="newNodeDraft.type === 'ELEVATOR'">
              <el-select v-model="newNodeDraft.side" size="mini" style="width: 78px;">
                <el-option label="東側" value="EAST" />
                <el-option label="西側" value="WEST" />
              </el-select>
              <el-select v-model="newNodeDraft.area" size="mini" style="width: 72px;">
                <el-option v-for="ar in ['A', 'B', 'C', 'D']" :key="ar" :label="`${ar}區`" :value="ar" />
              </el-select>
              <el-select
                v-model="newNodeDraft.targetFloors"
                multiple
                collapse-tags
                size="mini"
                placeholder="到達樓層..."
                style="width: 145px;"
              >
                <el-option v-for="fl in ['1F', '2F東', '2F西', '3F', '4F', '6F', '7F', '8F']" :key="fl" :label="fl" :value="fl" />
              </el-select>
            </template>

            <span class="text-yellow" style="font-size: 11.5px; font-weight: bold;">👆 點擊平面圖放置標記</span>
            <el-button size="mini" plain @click="switchToolMode('SELECT')">完成</el-button>
          </div>
        </template>

        <template v-else-if="mapToolMode === 'DRAW_ROUTE'">
          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
            <!-- 僅保留「主路線」與「虛路線」兩個按鈕 -->
            <el-button-group>
              <el-button
                size="mini"
                :type="drawingRouteDraft.routeType === 'GENERAL' ? 'primary' : 'default'"
                :plain="drawingRouteDraft.routeType !== 'GENERAL'"
                @click="selectRouteDrawType('GENERAL')"
              >
                🔵 主路線
              </el-button>
              <el-button
                size="mini"
                :type="drawingRouteDraft.routeType === 'SHORTCUT' ? 'warning' : 'default'"
                :plain="drawingRouteDraft.routeType !== 'SHORTCUT'"
                @click="selectRouteDrawType('SHORTCUT')"
              >
                🟣 虛路線
              </el-button>
            </el-button-group>

            <el-input v-model="drawingRouteDraft.name" size="mini" placeholder="路線名稱（預設）..." style="width: 155px;" />
            <el-checkbox v-model="orthoSnapEnabled" size="mini" border title="開啟後自動對齊水平與垂直，畫出90度筆直線段（按住Shift可畫斜線）">
              📐 正交拉直
            </el-checkbox>
            <el-checkbox v-model="autoWideAisle" size="mini" border title="讓所有貨架自動瘦身，把空間讓給走道方便畫線">
              🔍 寬走道
            </el-checkbox>
            <span class="text-yellow" style="font-size: 11.5px; font-weight: bold;">
              已點 {{ drawingRouteDraft.points.length }} 點
            </span>
            <el-button size="mini" type="success" :disabled="drawingRouteDraft.points.length < 2" @click="finishDrawingRoute">
              ✔ 完成路線
            </el-button>
            <el-button v-if="drawingRouteDraft.points.length > 0" size="mini" plain @click="undoLastRoutePoint">
              ↩ 退回一點
            </el-button>
            <el-button size="mini" type="danger" plain @click="cancelDrawingRoute">取消</el-button>
          </div>
        </template>

        <div style="display: flex; align-items: center; gap: 6px;">
          <span class="text-dim" style="font-size: 11px;">
            本區：點位 <strong class="text-green">{{ currentZoneWaypoints.length }}</strong> ／ 路線 <strong class="text-blue">{{ currentZoneRoutes.length }}</strong>
          </span>
          <el-button v-if="currentZoneRoutes.length > 0" size="mini" type="danger" plain @click="clearCurrentZoneRoutes">
            🗑️ 清除路線
          </el-button>
        </div>
      </div>

      <!-- 單條路線轉角微調提示列 -->
      <div v-if="isSysAdmin && editingRouteId && selectedZoneId !== 'ALL'" class="fp-route-tool-bar" style="border-color: #facc15; background: rgba(113, 63, 18, 0.35);">
        <span class="text-yellow" style="font-size: 12px; font-weight: bold;">
          ✏️ 正在調整路線：拖曳黃色大圓點（支援方向鍵微調）、點藍色小圓點可「中間加點」、右鍵或 Delete 可「刪除節點」（改名請至統整表）
        </span>
        <div style="display: flex; align-items: center; gap: 6px;">
          <el-button
            size="mini"
            type="primary"
            title="複製目前選取的路線（快捷鍵 Ctrl + D），自動偏移避免重疊"
            @click="duplicateEditingRoute"
          >
            📋 複製此線
          </el-button>
          <el-button
            size="mini"
            type="danger"
            title="刪除目前選取的路線"
            @click="deleteEditingRoute"
          >
            🗑️ 刪除此線
          </el-button>
          <el-button
            size="mini"
            type="warning"
            :disabled="selectedVertexIdx < 0"
            title="先點一下路線上的黃色圓點，再按此按鈕即可從該點拉出 T 型或十字型分支"
            @click="startBranchFromSelectedVertex"
          >
            🌿 從選取節點長出分支 (T/十)
          </el-button>
          <el-button size="mini" type="success" @click="editingRouteId = null; selectedVertexIdx = -1">✔ 完成調整</el-button>
        </div>
      </div>
    </div>

    <!-- 🌐 全層總覽（只讀）模式 -->
    <FloorplanOverviewMap
      v-if="!isStandaloneSummary && selectedZoneId === 'ALL'"
      :floor-key="selectedMapFloor === '2F' ? '2F東' : selectedMapFloor"
      :map-color-mode="mapColorMode"
      :mode-settings="modeSettings"
      :rules="rules"
      :report="report"
      @select-zone="selectMapZone"
    />

    <!-- 單區編輯器模式 -->
    <div v-else-if="!isStandaloneSummary" class="fp-workspace" :class="{ 'inspector-hidden': !showInspector, 'sandbox-wide': mapColorMode === 'PLANNING_SANDBOX' && showInspector }">
      <div class="fp-canvas-wrapper">
        <button v-if="!showInspector" type="button" class="reopen-inspector-btn" @click="showInspector = true">
          ◀ 展開右側面板
        </button>

        <div
          class="compass-widget"
          :style="{ right: !showInspector ? '145px' : '16px' }"
          :title="isEastRightOrientation ? '目前視角：東側碼頭朝右、北側(A區)朝上' : '目前視角：東側碼頭朝上、北側(A區)朝左'"
        >
          <div class="compass-ring">
            <span class="cmp-dir cmp-top" :class="{ 'cmp-east': !isEastRightOrientation }">{{ isEastRightOrientation ? '北 (A)' : '東 (碼頭)' }}</span>
            <span class="cmp-dir cmp-bottom">{{ isEastRightOrientation ? '南 (D)' : '西' }}</span>
            <span class="cmp-dir cmp-left">{{ isEastRightOrientation ? '西' : '北 (A)' }}</span>
            <span class="cmp-dir cmp-right" :class="{ 'cmp-east': isEastRightOrientation }">{{ isEastRightOrientation ? '東 (碼頭)' : '南 (D)' }}</span>
            <div class="compass-needle" :class="isEastRightOrientation ? 'needle-right' : 'needle-up'">▲</div>
          </div>
          <div class="compass-caption">{{ isEastRightOrientation ? '東側朝右（橫向）' : '東側朝上（夾層）' }}</div>
        </div>

        <div class="fp-canvas-scroll">
          <div class="fp-canvas" :style="{ width: `${currentFloorCanvas.width * mapZoom}px`, height: `${currentFloorCanvas.height * mapZoom}px` }">
            <div
              ref="fpScaleInner"
              class="fp-scale-inner"
              :class="{ 'is-lasso-active': dragSelect.isDraggingBox || mapToolMode !== 'SELECT' }"
              :style="{ width: `${currentFloorCanvas.width}px`, height: `${currentFloorCanvas.height}px`, transform: `scale(${mapZoom})`, transformOrigin: 'top left' }"
              @mousedown.left="onCanvasMouseDown"
            >
              <div class="edge-east-banner" :class="isEastRightOrientation ? 'edge-right' : 'edge-top'">
                ▶ 東側碼頭方向（{{ currentZoneObj?.label || '' }}｜柱心距 12m）
              </div>

              <svg
                v-if="currentFloorCanvas.outerFrame"
                class="fp-zone-svg-outline"
                :style="{ left: `${currentFloorCanvas.outerFrame.left}px`, top: `${currentFloorCanvas.outerFrame.top}px`, width: `${currentFloorCanvas.outerFrame.width}px`, height: `${currentFloorCanvas.outerFrame.height}px` }"
                :viewBox="`0 0 ${currentFloorCanvas.outerFrame.width} ${currentFloorCanvas.outerFrame.height}`"
              >
                <polygon :points="currentFloorCanvas.outerFrame.points" fill="rgba(15, 23, 42, 0.35)" stroke="#64748b" stroke-width="2" stroke-linejoin="round" />
                <g v-for="(dv, dIdx) in currentFloorCanvas.dividers" :key="`dv-${dIdx}`">
                  <line :x1="dv.x1" :y1="dv.y1" :x2="dv.x2" :y2="dv.y2" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6,4" />
                  <text :x="dv.x1" :y="14" fill="#38bdf8" font-size="11" font-weight="bold" text-anchor="middle">{{ dv.label }}</text>
                </g>
              </svg>

              <div v-for="(col, cIdx) in currentFloorCanvas.columns" :key="`col-${cIdx}`" class="fp-struct-col" :style="{ left: `${col.left}px`, top: `${col.top}px` }" :title="col.title"></div>

              <div
                v-for="(node, idx) in currentFloorCanvas.nodes"
                :key="node.uid || idx"
                class="fp-node"
                :class="[
                  node.isRack ? 'fp-rack-node' : 'fp-landmark-node',
                  !node.isRack && node.roomType === 'STAIR' ? 'fp-room-stair' : '',
                  !node.isRack && node.roomType === 'ELEVATOR' ? 'fp-room-elevator' : '',
                  node.statusClass,
                  node.isRack && (selectedRackUidSet.has(node.uid) || (dragSelect.isDraggingBox && isNodeInDragBox(node))) ? 'fp-selected' : ''
                ]"
                :style="{ left: `${node.left}px`, top: `${node.top}px`, width: `${node.width}px`, height: `${node.height}px`, background: node.customBg || undefined }"
                :title="node.tooltip"
                @click="node.isRack && mapToolMode === 'SELECT' && handleRackClick(node, $event)"
              >
                <svg
                  v-if="!node.isRack && node.roomType === 'ELEVATOR'"
                  class="fp-room-elev-svg"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  <line x1="6" y1="6" x2="94" y2="94" stroke="rgba(45, 212, 191, 0.45)" stroke-width="2" />
                  <line x1="94" y1="6" x2="6" y2="94" stroke="rgba(45, 212, 191, 0.45)" stroke-width="2" />
                  <line x1="94" y1="18" x2="94" y2="82" stroke="#2dd4bf" stroke-width="6" />
                </svg>

                <span class="fp-node-txt" :class="[{ 'fp-vertical-txt': node.isVertical }, !node.isRack && node.roomType ? 'fp-room-badge-txt' : '']">
                  <template v-if="!node.isRack && node.roomType === 'STAIR'">🪜 </template>
                  <template v-else-if="!node.isRack && node.roomType === 'ELEVATOR'">🛗 </template>
                  {{ node.shortLabel }}
                </span>

                <div v-if="node.isRack && mapColorMode === 'PLANNING_SANDBOX' && node.capPct !== null" class="rack-mini-cap-bar">
                  <div class="rack-mini-cap-fill" :style="{ width: `${Math.min(100, node.capPct)}%`, background: node.capPct > 100 ? '#f87171' : (node.capPct >= (modeSettings.health_tight_min ?? 85) ? '#facc15' : '#4ade80') }"></div>
                </div>
              </div>

              <!-- 本區手繪撿貨路線折線層 -->
              <svg
                v-if="(visibleLayers.includes('MAIN_ROUTE') || visibleLayers.includes('SHORTCUT') || visibleLayers.includes('PREVIEW_ROUTE') || mapToolMode === 'DRAW_ROUTE' || editingRouteId) && (currentZoneRoutes.length > 0 || drawingRouteDraft.points.length > 0 || selectedZonePreviewPaths.length > 0)"
                class="fp-route-svg-layer"
                :style="{ width: `${currentFloorCanvas.width}px`, height: `${currentFloorCanvas.height}px` }"
                :viewBox="`0 0 ${currentFloorCanvas.width} ${currentFloorCanvas.height}`"
              >
                <defs>
                  <marker id="fpRouteArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#38bdf8" /></marker>
                  <marker id="fpRouteArrowSmall" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#facc15" /></marker>
                  <marker id="fpRouteArrowLarge" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#fb923c" /></marker>
                </defs>

                <g v-for="rt in currentZoneRoutes" :key="rt.id" v-show="isRouteVisible(rt)">
                  <polyline
                    :points="formatRouteSvgPoints(rt.points)"
                    fill="none"
                    stroke="transparent"
                    stroke-width="14"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="fp-route-hit-area"
                    :style="{ pointerEvents: (editingRouteId && editingRouteId !== rt.id && !connectedEditingShortcutIds.has(rt.id)) ? 'none' : 'stroke' }"
                    @mousedown.left.stop="onRouteLineMouseDown(rt, $event)"
                    @dblclick.stop="onDblClickRouteLine(rt)"
                  >
                    <title>路線【{{ formatRouteDisplayLabel(rt) }}】｜點兩下進入調整轉角｜按住拖曳整條平移（改名請至統整表）</title>
                  </polyline>

                  <polyline
                    :points="formatRouteSvgPoints(rt.points)"
                    fill="none"
                    :stroke="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) ? '#facc15' : getRouteStrokeColor(rt.routeType)"
                    :stroke-width="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) ? 4.2 : (rt.routeType === 'SHORTCUT' ? 3.5 : 3.2)"
                    :stroke-dasharray="rt.routeType === 'SHORTCUT' ? '5,4' : undefined"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    :marker-end="shouldShowRouteEndArrow(rt) ? (rt.routeType === 'SMALL' ? 'url(#fpRouteArrowSmall)' : (rt.routeType === 'LARGE' ? 'url(#fpRouteArrowLarge)' : 'url(#fpRouteArrow)')) : undefined"
                  />

                  <g v-if="editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)">
                    <circle
                      v-for="mid in getRouteMidpoints(rt)"
                      :key="`${rt.id}-mid-${mid.insertIdx}`"
                      :cx="36 + mid.x * (currentZoneObj?.pxPerM || 20)"
                      :cy="36 + mid.y * (currentZoneObj?.pxPerM || 20)"
                      r="5.5"
                      fill="#0f172a"
                      stroke="#38bdf8"
                      stroke-width="1.8"
                      style="pointer-events: auto; cursor: copy;"
                      @mousedown.left.stop.prevent
                      @click.stop="insertRouteVertex(rt, mid.insertIdx, mid.x, mid.y)"
                    >
                      <title>點擊於此處新增一個轉角節點</title>
                    </circle>
                  </g>

                  <g v-if="editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id) || (draggingWaypoint && (draggingWaypoint.linkedRoutes || []).some(lr => lr.id === rt.id))">
                    <text
                      v-for="ang in getRouteSegmentAngles(rt)"
                      :key="`${rt.id}-ang-${ang.idx}`"
                      :x="36 + ang.x * (currentZoneObj?.pxPerM || 20) + ang.offsetX"
                      :y="36 + ang.y * (currentZoneObj?.pxPerM || 20) + ang.offsetY"
                      :fill="ang.isStraight ? '#4ade80' : '#fb923c'"
                      font-size="11.5"
                      font-weight="bold"
                      text-anchor="middle"
                      style="pointer-events: none; paint-order: stroke; stroke: #020617; stroke-width: 4px; stroke-linejoin: round;"
                    >
                      {{ ang.label }}
                    </text>
                  </g>

                  <circle
                    v-for="(pt, pIdx) in rt.points"
                    :key="`${rt.id}-p-${pIdx}`"
                    :cx="36 + pt.x * (currentZoneObj?.pxPerM || 20)"
                    :cy="36 + pt.y * (currentZoneObj?.pxPerM || 20)"
                    :r="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) ? (editingRouteId === rt.id && selectedVertexIdx === pIdx ? 9 : 7.5) : 3.5"
                    :fill="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) ? (editingRouteId === rt.id && selectedVertexIdx === pIdx ? '#38bdf8' : '#facc15') : getRouteStrokeColor(rt.routeType)"
                    stroke="#0f172a"
                    :stroke-width="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) ? 2 : 1.2"
                    :style="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) ? 'pointer-events: auto; cursor: grab;' : ''"
                    @mousedown.left.stop.prevent="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) && onRouteVertexMouseDown(rt, pIdx, $event)"
                    @contextmenu.prevent.stop="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) && removeRouteVertex(rt, pIdx)"
                    @click.stop="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) && (editingRouteId = rt.id, selectedVertexIdx = pIdx)"
                  >
                    <title v-if="editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)">
                      左鍵拖曳或方向鍵微調第 {{ pIdx + 1 }} 個轉角｜右鍵或 Delete 刪除此節點
                    </title>
                  </circle>

                  <text
                    v-if="rt.points.length >= 2"
                    :x="36 + ((rt.points[0].x + rt.points[1].x) / 2) * (currentZoneObj?.pxPerM || 20)"
                    :y="30 + ((rt.points[0].y + rt.points[1].y) / 2) * (currentZoneObj?.pxPerM || 20)"
                    :fill="(editingRouteId === rt.id || connectedEditingShortcutIds.has(rt.id)) ? '#facc15' : getRouteStrokeColor(rt.routeType)"
                    font-size="11"
                    font-weight="bold"
                    text-anchor="middle"
                    class="fp-route-hit-area"
                    :style="{ pointerEvents: (editingRouteId && editingRouteId !== rt.id && !connectedEditingShortcutIds.has(rt.id)) ? 'none' : 'auto' }"
                    @mousedown.left.stop="onRouteLineMouseDown(rt, $event)"
                    @dblclick.stop="onDblClickRouteLine(rt)"
                  >
                    {{ formatRouteDisplayLabel(rt) }}
                  </text>
                </g>

                <!-- 黃色動態預覽路徑 -->
                <g v-if="visibleLayers.includes('PREVIEW_ROUTE') && selectedZonePreviewPaths.length > 0" style="pointer-events: none;">
                  <g v-for="p in selectedZonePreviewPaths" :key="`pp-${p.segIdx}`">
                    <polyline
                      :points="p.pointsStr"
                      fill="none"
                      :stroke="p.isHighlighted ? 'rgba(250, 204, 21, 0.35)' : 'rgba(250, 204, 21, 0.14)'"
                      stroke-width="9"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <polyline
                      :points="p.pointsStr"
                      fill="none"
                      :stroke="p.isHighlighted ? '#facc15' : '#eab308'"
                      :stroke-width="p.isHighlighted ? 4.2 : 3.0"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <circle
                      :cx="36 + p.start.x * (currentZoneObj?.pxPerM || 20)"
                      :cy="36 + p.start.y * (currentZoneObj?.pxPerM || 20)"
                      r="5.5"
                      fill="#22c55e"
                      stroke="#ffffff"
                      stroke-width="1.8"
                    />
                    <circle
                      :cx="36 + p.end.x * (currentZoneObj?.pxPerM || 20)"
                      :cy="36 + p.end.y * (currentZoneObj?.pxPerM || 20)"
                      r="6"
                      fill="#facc15"
                      stroke="#0f172a"
                      stroke-width="2"
                    />
                  </g>
                  <text
                    v-for="lbl in previewZoneSegmentLabels"
                    :key="lbl.key"
                    :x="lbl.x"
                    :y="lbl.y"
                    fill="#fde047"
                    font-size="11"
                    font-weight="bold"
                    text-anchor="middle"
                    style="pointer-events: none; paint-order: stroke; stroke: #020617; stroke-width: 4px; stroke-linejoin: round;"
                  >
                    {{ lbl.text }}
                  </text>
                </g>

                <g v-if="drawingRouteDraft.points.length > 0">
                  <polyline :points="formatRouteSvgPoints(drawingPreviewPoints)" fill="none" :stroke="drawingRouteDraft.routeType === 'SHORTCUT' ? '#e879f9' : '#4ade80'" stroke-width="3" stroke-dasharray="6,4" :marker-end="drawingRouteDraft.routeType === 'SHORTCUT' ? undefined : 'url(#fpRouteArrow)'" />
                  <circle v-for="(pt, pIdx) in drawingRouteDraft.points" :key="`draft-p-${pIdx}`" :cx="36 + pt.x * (currentZoneObj?.pxPerM || 20)" :cy="36 + pt.y * (currentZoneObj?.pxPerM || 20)" r="4.5" :fill="drawingRouteDraft.routeType === 'SHORTCUT' ? '#e879f9' : '#4ade80'" stroke="#0f172a" stroke-width="1.5" />
                  <text
                    v-if="drawingHoverSegmentLabel && drawingHoverPoint"
                    :x="36 + drawingHoverPoint.x * (currentZoneObj?.pxPerM || 20) + 10"
                    :y="36 + drawingHoverPoint.y * (currentZoneObj?.pxPerM || 20) - 8"
                    :fill="drawingHoverSegmentInfo.isStraight ? '#4ade80' : '#fb923c'"
                    font-size="11.5"
                    font-weight="bold"
                    style="paint-order: stroke; stroke: #020617; stroke-width: 3px; stroke-linejoin: round;"
                  >
                    {{ drawingHoverSegmentLabel }}
                  </text>
                </g>
              </svg>

              <!-- 本區動線節點標記 -->
              <div
                v-for="wp in currentZoneWaypoints"
                v-show="isWaypointVisible(wp) || mapToolMode !== 'SELECT'"
                :key="wp.id"
                :data-wp-id="wp.id"
                class="fp-waypoint-pin"
                :class="[
                  `wp-type-${resolvePortalTarget(wp) ? 'CROSS_ZONE' : wp.type}`,
                  {
                    'is-dragging-wp': draggingWaypoint && draggingWaypoint.wp?.id === wp.id,
                    'is-portal-wp': Boolean(resolvePortalTarget(wp)),
                    'is-highlighted-wp': highlightedWaypointId === wp.id,
                    'is-selected-wp': selectedWaypointId === wp.id
                  }
                ]"
                :style="{ left: `${36 + wp.x * (currentZoneObj?.pxPerM || 20)}px`, top: `${36 + wp.y * (currentZoneObj?.pxPerM || 20)}px` }"
                :title="resolvePortalTarget(wp) ? `${getWaypointIcon('CROSS_ZONE')} ${wp.name}${isWaypointConnected(wp) ? ' [已連接路線]' : ''}｜單擊預覽路線、再點跳轉至【${resolvePortalTarget(wp).floor} - ${resolvePortalTarget(wp).zoneId}${resolvePortalTarget(wp).channelNo ? ' 通道 ' + resolvePortalTarget(wp).channelNo : ''}】｜拖曳移動(按住Shift解除連動)｜右鍵改名/移除` : `${getWaypointIcon(wp.type)} ${wp.name}${wp.type === 'ELEVATOR' && wp.targetFloors?.length ? ' → ' + wp.targetFloors.join('/') : ''}${isWaypointConnected(wp) ? ' [已連接路線]' : ''} (${wp.x}m, ${wp.y}m)｜單擊預覽路線、再點或右鍵編輯/移除`"
                @mousedown.left.stop="onWaypointMouseDown(wp, $event)"
                @click.stop="onClickWaypointPin(wp, $event)"
                @contextmenu.prevent.stop="openWaypointEditModal(wp)"
              >
                <span>
                  <i v-if="isWaypointConnected(wp)" class="wp-connected-dot" title="已連接路線"></i>
                  {{ getWaypointIcon(resolvePortalTarget(wp) ? 'CROSS_ZONE' : wp.type) }} {{ wp.name }}
                  <template v-if="wp.type === 'ELEVATOR' && Array.isArray(wp.targetFloors) && wp.targetFloors.length"> → {{ wp.targetFloors.join('/') }}</template>
                  <template v-if="resolvePortalTarget(wp)"> ↗</template>
                </span>
              </div>

              <div v-if="dragSelect.isDraggingBox" class="fp-lasso-box" :style="dragBoxStyle"></div>
            </div>
          </div>
        </div>

        <!-- 快捷鍵提示小卡片（可拖曳移動） -->
        <div
          v-if="isSysAdmin && showShortcutHelp"
          class="fp-shortcut-card"
          :style="shortcutCardStyle"
          @mousedown.stop
        >
          <div class="sc-title" style="cursor: move; user-select: none;" @mousedown.left.prevent="onShortcutMouseDown">
            <span>⌨️ 路線編輯快捷鍵</span>
            <button type="button" class="sc-close" @click="showShortcutHelp = false">×</button>
          </div>
          <div class="sc-row"><kbd>↑ ↓ ← →</kbd> 微調選取點位／轉角／路線 (<strong>0.1m</strong>)</div>
          <div class="sc-row"><kbd>Shift</kbd> + <kbd>↑ ↓ ← →</kbd> 大步微調 (<strong>1.0m</strong>)</div>
          <div class="sc-row"><kbd>Ctrl</kbd> + <kbd>D</kbd> 複製目前選取的路線</div>
          <div class="sc-row"><kbd>Shift</kbd> + 拖曳傳送門 解除虛線剛體連動</div>
          <div class="sc-row"><kbd>右鍵</kbd> / <kbd>Delete</kbd> 刪除選取之轉角點</div>
          <div class="sc-row"><kbd>Ctrl</kbd> + <kbd>Z</kbd> 退回上一個畫線點位</div>
          <div class="sc-row"><kbd>Esc</kbd> 退出目前編輯／畫線模式</div>
        </div>
      </div>

      <!-- 右側面板 -->
      <FloorplanInspector
        v-if="showInspector"
        :map-color-mode="mapColorMode"
        :is-sys-admin="isSysAdmin"
        :is-current-zone-locked="isCurrentZoneLocked"
        :can-edit-current-zone="canEditCurrentZone"
        :batch-saving="batchSaving"
        :selected-map-floor="selectedMapFloor"
        :current-rule-floor-key="currentRuleFloorKey"
        :current-zone-area-code="currentZoneAreaCode"
        :current-zone-obj="currentZoneObj"
        :selected-map-racks="selectedMapRacks"
        :selected-rack-stats="selectedRackStats"
        :selected-rack-health="selectedRackHealth"
        :selected-rack-motion="selectedRackMotion"
        :selected-rack-filtered-exceptions="selectedRackFilteredExceptions"
        :selected-multi-racks-summary="selectedMultiRacksSummary"
        :selected-racks-current-summary="selectedRacksCurrentSummary"
        :map-edit-rule="mapEditRule"
        :map-batch-form="mapBatchForm"
        :map-edit-main-unit-cf="mapEditMainUnitCf"
        :map-edit-sub-unit-cf="mapEditSubUnitCf"
        :mode-settings="modeSettings"
        :storage-type-options="storageTypeOptions"
        :volume-type-options="volumeTypeOptions"
        :target-type-label-map="targetTypeLabelMap"
        :zone-role-label-map="zoneRoleLabelMap"
        :active-cross-zone-route="activeCrossZoneRoute"
        :active-preview-segment-idx="activePreviewSegmentIdx"
        v-model:inspector-tab="inspectorTab"
        v-model:sandbox-level="sandboxLevel"
        v-model:sandbox-keyword="sandboxKeyword"
        v-model:sandbox-active-token="sandboxActiveToken"
        :sandbox-active-label="sandboxActiveLabel"
        :sandbox-demand-rows="sandboxDemandRows"
        :sandbox-draft-map="sandboxDraftMap"
        :selected-racks-total-cap-cf="selectedRacksTotalCapCf"
        :get-category-color="getCategoryColor"
        :get-sub-options-by-type="getSubOptionsByType"
        :format-target-token="formatTargetToken"
        @hide="showInspector = false"
        @jump-segment="jumpToPreviewSegment"
        @open-full-route="showFullRouteModal = true"
        @assign-sandbox="assignSandboxTargetToSelected"
        @replace-sandbox="replaceSandboxTargetOnSelected"
        @clear-sandbox="clearSandboxTargetOnSelected"
        @reset-sandbox="resetSandboxDraft"
        @commit-sandbox="commitSandboxToRules"
        @open-segment-items="openSegmentItemsModal"
        @open-rack-exceptions="openRackExceptionDialog"
        @toggle-sub-rack="onToggleMapEditSubRack"
        @recalc-cf="recalcMapEditCubicFeet"
        @save-single-rule="saveMapRackRule"
        @save-batch-rules="saveMapBatchRules"
      />
    </div>

    <!-- 📋 獨立視窗模式：全樓層全區路線與點位統整表 -->
    <div v-if="isStandaloneSummary" class="standalone-summary-page">
      <div class="standalone-summary-header">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <el-radio-group v-model="summaryActiveTab" size="small">
            <el-radio-button label="ROUTES">📋 路線清單 ({{ routeSummaryRows.length }})</el-radio-button>
            <el-radio-button label="WAYPOINTS">📍 點位與電梯清單 ({{ waypointSummaryRows.length }})</el-radio-button>
          </el-radio-group>

          <el-select v-model="routeSummaryFilterFloor" size="small" style="width: 108px;" @change="routeSummaryFilterZone = 'ALL'">
            <el-option label="全部樓層" value="ALL" />
            <el-option v-for="fl in routeSummaryFloorOptions" :key="fl" :label="fl" :value="fl" />
          </el-select>

          <el-select v-model="routeSummaryFilterZone" size="small" style="width: 132px;">
            <el-option label="全部區域" value="ALL" />
            <el-option v-for="z in routeSummaryZoneOptions" :key="z" :label="z" :value="z" />
          </el-select>

          <el-select v-if="summaryActiveTab === 'ROUTES'" v-model="routeSummaryFilterType" size="small" style="width: 112px;">
            <el-option label="全部類型" value="ALL" />
            <el-option label="主路線" value="MAIN" />
            <el-option label="虛路線" value="SHORTCUT" />
          </el-select>

          <el-select v-else v-model="waypointSummaryFilterType" size="small" style="width: 120px;">
            <el-option label="全部點位" value="ALL" />
            <el-option label="🛗 電梯" value="ELEVATOR" />
            <el-option label="🔀 傳送門" value="CROSS_ZONE" />
            <el-option label="🚩 出發地" value="START" />
            <el-option label="🏁/📦 出貨" value="PACK" />
          </el-select>

          <div
            v-if="isSysAdmin && routeSummaryFilterZone !== 'ALL'"
            class="zone-lock-box"
            :class="zoneLocks[routeSummaryFilterZone] ? 'is-locked' : 'is-unlocked'"
          >
            <span style="font-size: 11px; font-weight: bold;">
              {{ routeSummaryFilterZone }}：{{ zoneLocks[routeSummaryFilterZone] ? '🔒鎖定' : '🔓可編' }}
            </span>
            <el-switch
              :model-value="Boolean(zoneLocks[routeSummaryFilterZone])"
              active-color="#ef4444"
              inactive-color="#475569"
              @change="(val) => onToggleStandaloneZoneLock(routeSummaryFilterZone, val)"
            />
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 8px;">
          <template v-if="summaryActiveTab === 'ROUTES'">
            <input ref="routeCsvInput" type="file" accept=".csv" style="display: none;" @change="handleImportRouteCsv" />
            <el-button v-if="isSysAdmin" size="small" type="primary" plain @click="triggerImportRouteCsv">📤 匯入 CSV</el-button>
            <el-button size="small" type="success" plain @click="exportRouteSummaryCsv">📥 匯出 CSV</el-button>
            <el-button size="small" type="warning" plain :loading="batchSaving" @click="exportAllRackDistancesCsv">📏 匯出所有儲位距離 CSV</el-button>
          </template>
          <template v-else>
            <el-button v-if="isSysAdmin" size="small" type="warning" plain @click="alignAllPortalCoordinates">
              ⚡ 一鍵對齊傳送門座標
            </el-button>
          </template>
        </div>
      </div>

      <!-- 分頁 1：路線清單 -->
      <div v-if="summaryActiveTab === 'ROUTES'" style="flex: 1; min-height: 0; padding: 10px;">
        <el-table :data="routeSummaryRows" size="small" border stripe height="100%" style="width: 100%;">
          <el-table-column prop="floor" label="樓層" width="76" align="center" fixed />
          <el-table-column prop="zoneId" label="區域" width="108" align="center" fixed />
          <el-table-column label="順序" width="115" align="center" fixed>
            <template #default="{ row }">
              <el-input-number
                v-if="!row.isShortcut && isSysAdmin && !row.isLocked"
                :model-value="row.order"
                :min="1"
                :max="999"
                :controls="false"
                size="small"
                style="width: 82px;"
                placeholder="#"
                @change="(val) => onChangeRouteOrderInSummary(row.id, val)"
              />
              <span v-else>{{ row.order ? `#${row.order}` : '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="路線名稱" width="210" fixed>
            <template #default="{ row }">
              <el-input
                v-if="isSysAdmin && !row.isLocked"
                :model-value="row.rawName"
                size="small"
                @update:model-value="(val) => onTypingRouteName(row.id, val)"
                @change="(val) => onChangeRouteNameInSummary(row.id, val)"
              />
              <span v-else>{{ row.rawName || row.label }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="typeLabel" label="類型" width="84" align="center">
            <template #default="{ row }">
              <el-tag :type="row.isShortcut ? 'warning' : 'primary'" size="small">{{ row.typeLabel }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="lengthM" label="長度(m)" width="84" align="right" />
          <el-table-column prop="rackCount" label="儲位數" width="72" align="center" />
          <el-table-column label="經過儲位" min-width="280">
            <template #default="{ row }">
              <div
                v-if="!row.isShortcut && row.racks.length > 0"
                style="font-size: 12px; line-height: 1.5; max-height: 76px; overflow-y: auto; padding-right: 4px;"
              >
                {{ row.racksText }}
              </div>
              <span v-else-if="row.isShortcut" class="text-dim">（虛路線不歸屬儲位）</span>
              <span v-else class="text-dim">（此路線旁無貨架）</span>
            </template>
          </el-table-column>
          <el-table-column prop="id" label="路線ID" width="155" show-overflow-tooltip />
          <el-table-column label="操作" width="105" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="focusRouteFromSummary(row)">定位到圖</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <!-- 分頁 2：點位與電梯清單 -->
      <div v-else style="flex: 1; min-height: 0; padding: 10px;">
        <el-table :data="waypointSummaryRows" size="small" border stripe height="100%" style="width: 100%;">
          <el-table-column prop="floor" label="樓層" width="76" align="center" fixed />
          <el-table-column prop="zoneId" label="區域" width="108" align="center" fixed />
          <el-table-column prop="typeLabel" label="類型" width="105" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.tagType">{{ row.typeLabel }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="點位名稱" width="210">
            <template #default="{ row }">
              <el-input
                v-if="isSysAdmin && !row.isLocked"
                :model-value="row.name"
                size="small"
                @update:model-value="(val) => onTypingWaypointName(row.id, val)"
                @change="(val) => onSaveWaypointField(row.id, 'name', val)"
              />
              <span v-else>{{ row.name }}</span>
            </template>
          </el-table-column>
          <el-table-column label="X (m)" width="96" align="center">
            <template #default="{ row }">
              <el-input-number
                v-if="isSysAdmin && !row.isLocked"
                :model-value="row.x"
                :step="0.1"
                :precision="2"
                :controls="false"
                size="small"
                style="width: 74px;"
                @change="(val) => onSaveWaypointField(row.id, 'x', Number(val))"
              />
              <span v-else>{{ row.x }}</span>
            </template>
          </el-table-column>
          <el-table-column label="Y (m)" width="96" align="center">
            <template #default="{ row }">
              <el-input-number
                v-if="isSysAdmin && !row.isLocked"
                :model-value="row.y"
                :step="0.1"
                :precision="2"
                :controls="false"
                size="small"
                style="width: 74px;"
                @change="(val) => onSaveWaypointField(row.id, 'y', Number(val))"
              />
              <span v-else>{{ row.y }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="targetFloorsText" label="到達樓層" min-width="130" align="center" />
          <el-table-column label="連線" width="84" align="center">
            <template #default="{ row }">
              <span :style="{ color: row.connected ? '#4ade80' : '#fb923c', fontWeight: 'bold' }">
                {{ row.connected ? '✅ 已連' : '⚠️ 未連' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="135" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="focusWaypointFromSummary(row)">定位</el-button>
              <el-button v-if="isSysAdmin && !row.isLocked" link type="danger" size="small" @click="deleteWaypointFromSummary(row)">刪除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <!-- 編輯標示／電梯屬性專屬彈窗 -->
    <el-dialog
      v-model="waypointEditModal.visible"
      :title="`編輯標示【${waypointEditModal.origName}】`"
      width="460px"
      append-to-body
    >
      <div style="display: flex; flex-direction: column; gap: 12px; font-size: 13px;">
        <div>
          <div style="margin-bottom: 4px; font-weight: bold;">標示名稱：</div>
          <el-input v-model="waypointEditModal.name" size="small" placeholder="請輸入標示名稱..." />
          <div style="font-size: 11px; color: #94a3b8; margin-top: 4px;">
            若符合跨區格式（如「往C區3」、「C、D區通道」）將自動歸類為 🔀 跨區通道。
          </div>
        </div>

        <template v-if="waypointEditModal.type === 'ELEVATOR'">
          <div>
            <div style="margin-bottom: 4px; font-weight: bold;">側別：</div>
            <el-radio-group v-model="waypointEditModal.side" size="small">
              <el-radio-button label="EAST">東側</el-radio-button>
              <el-radio-button label="WEST">西側</el-radio-button>
            </el-radio-group>
          </div>

          <div>
            <div style="margin-bottom: 4px; font-weight: bold;">所屬區域：</div>
            <el-radio-group v-model="waypointEditModal.area" size="small">
              <el-radio-button v-for="ar in ['A', 'B', 'C', 'D']" :key="ar" :label="ar">{{ ar }}區</el-radio-button>
            </el-radio-group>
          </div>

          <div>
            <div style="margin-bottom: 4px; font-weight: bold;">可到達樓層（可複選）：</div>
            <el-checkbox-group v-model="waypointEditModal.targetFloors" size="small">
              <el-checkbox-button
                v-for="fl in ['1F', '2F東', '2F西', '3F', '4F', '6F', '7F', '8F']"
                :key="fl"
                :label="fl"
                :value="fl"
              >
                {{ fl }}
              </el-checkbox-button>
            </el-checkbox-group>
          </div>
        </template>
      </div>

      <template #footer>
        <div style="display: flex; justify-content: space-between; width: 100%;">
          <el-button size="small" type="danger" plain @click="deleteWaypointFromModal">🗑️ 刪除此點位</el-button>
          <div>
            <el-button size="small" @click="waypointEditModal.visible = false">取消</el-button>
            <el-button size="small" type="primary" @click="saveWaypointFromModal">💾 儲存設定</el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- 跨區／跨樓層完整路線步驟總覽彈窗 -->
    <el-dialog v-model="showFullRouteModal" title="🗺️ 完整行走路線與分段距離總覽" width="560px" append-to-body>
      <div v-if="activeCrossZoneRoute" style="display: flex; flex-direction: column; gap: 10px; font-size: 13px;">
        <div style="display: flex; justify-content: space-between; background: rgba(15,23,42,0.7); padding: 8px 12px; border-radius: 6px; border: 1px solid #334155;">
          <span>總單趟距離：<strong class="text-yellow">{{ activeCrossZoneRoute.totalOneWayM }} m</strong></span>
          <span>總往返距離：<strong class="text-blue">{{ activeCrossZoneRoute.totalRoundTripM }} m</strong></span>
          <span>共經過：<strong class="text-green">{{ activeCrossZoneRoute.segments.length }} 個區域</strong></span>
        </div>
        <el-steps direction="vertical" :active="activeCrossZoneRoute.segments.length" finish-status="success">
          <el-step
            v-for="(seg, idx) in activeCrossZoneRoute.segments"
            :key="`mseg-${idx}`"
            :title="`第 ${idx + 1} 段｜${seg.zoneId}（${seg.distanceM} m）`"
            :description="`${seg.fromLabel} ➔ ${seg.toLabel}`"
          />
        </el-steps>
      </div>
      <template #footer>
        <el-button size="small" type="primary" @click="showFullRouteModal = false">關閉</el-button>
      </template>
    </el-dialog>

    <!-- 拆出來的兩個大彈窗元件 -->
    <FloorplanModals
      :segment-items-modal="segmentItemsModal"
      v-model:show-rack-exception-modal="showRackExceptionModal"
      :rack-exception-title="rackExceptionTitle"
      :rack-exception-list="rackExceptionList"
      :active-exception-filter-hint="activeExceptionFilterHint"
      @copy-text="copyCellText"
    />
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import { FLOOR_MODULES } from '../../utils/floorLayoutData.js'
import {
  getWaypointIcon,
  getRouteStrokeColor,
  formatRouteDisplayLabel,
  formatRouteSvgPoints,
  isWaypointConnected,
  snapToNearbyWaypoint,
  snapToNearbyRouteSegment,
  snapOrthoPoint,
  resolvePortalTarget,
  calcNodeMotionMetrics,
  buildCrossZonePreviewRoute,
  buildWaypointPreviewRoute
} from '../../utils/floorplanRouteHelper.js'
import FloorplanInspector from './FloorplanInspector.vue'
import FloorplanModals from './FloorplanModals.vue'
import FloorplanOverviewMap from './FloorplanOverviewMap.vue'

const CAT_PALETTE = {
  DA: '#0284c7', DB: '#16a34a', DC: '#4f46e5', DD: '#db2777', DE: '#d97706',
  DF: '#0d9488', DG: '#2563eb', DH: '#7c3aed', DI: '#e11d48', DJ: '#059669',
  DM: '#ea580c', DN: '#9333ea', DP: '#dc2626', DQ: '#0891b2', DR: '#4338ca',
  DS: '#1d4ed8', DW: '#c026d3', DX: '#65a30d', DY: '#0369a1', KA: '#b45309'
}

export default {
  name: 'StorageFloorplanTab',
  components: { FloorplanInspector, FloorplanModals, FloorplanOverviewMap },
  props: {
    loading: Boolean,
    isSysAdmin: Boolean,
    rules: { type: Array, default: () => [] },
    report: { type: Object, required: true },
    modeSettings: { type: Object, required: true },
    lookupOptions: { type: Object, required: true },
    unitCfCatalog: { type: Object, default: () => ({ exactMap: {}, floorTypeMap: {}, globalTypeMap: {} }) },
    zoneLocks: { type: Object, default: () => ({}) },
    adminHeaders: { type: Object, required: true }
  },
  emits: ['refresh', 'toggle-zone-lock'],
  data() {
    return {
      batchSaving: false,
      sandboxLoading: false,
      selectedMapFloor: '2F',
      selectedZoneId: '2F-E-A',
      mapZoom: 1.15,
      autoWideAisle: true,
      _cachedCanvasNodes: null,
      showFullRouteModal: false,
      lockedPreviewRoute: null,
      activePreviewSegmentIdx: -1,
      previewedWaypoint: null,
      inspectorTab: 'MOTION',
      showRouteSummaryModal: false,
      summaryActiveTab: 'ROUTES',
      waypointSummaryFilterType: 'ALL',
      routeSummaryFilterFloor: 'ALL',
      routeSummaryFilterZone: 'ALL',
      routeSummaryFilterType: 'ALL',
      isStandaloneSummary: false,
      _routeChannel: null,
      nodeTypeButtons: [
        { value: 'START', label: '🚩 出發地' },
        { value: 'PACK_SMALL', label: '🏁 小線' },
        { value: 'PACK_LARGE', label: '📦 大線' },
        { value: 'STAGING', label: '📥 集貨' },
        { value: 'CROSS_ZONE', label: '🔀 傳送門' },
        { value: 'ELEVATOR', label: '🛗 電梯' }
      ],
      layerOptions: [
        { value: 'MAIN_ROUTE', label: '🔵 主撿貨路線' },
        { value: 'SHORTCUT', label: '🟣 虛路線' },
        { value: 'PREVIEW_ROUTE', label: '🟡 預覽黃色路線' },
        { value: 'PORTAL', label: '🌀 跨區傳送門' },
        { value: 'WAYPOINT', label: '🚩 出發／出貨／集貨點' },
        { value: 'ELEVATOR', label: '🛗 電梯點位' }
      ],
      visibleLayers: ['MAIN_ROUTE', 'SHORTCUT', 'PREVIEW_ROUTE', 'PORTAL', 'WAYPOINT', 'ELEVATOR'],
      showShortcutHelp: false,
      shortcutPos: null,
      draggingShortcut: null,
      selectedVertexIdx: -1,
      selectedWaypointId: null,
      _nudgeSaveTimer: null,
      mapColorMode: 'DEFAULT',
      mapMultiSelectMode: false,
      selectedMapRacks: [],
      showInspector: true,
      mapToolMode: 'SELECT',
      orthoSnapEnabled: true,
      drawingHoverPoint: null,
      draggingWaypoint: null,
      draggingWaypointMoved: false,
      highlightedWaypointId: null,
      editingRouteId: null,
      draggingRouteLine: null,
      draggingRouteVertex: null,
      newNodeDraft: { type: 'START', name: '', targetFloors: [], side: 'WEST', area: 'A' },
      drawingRouteDraft: { name: '', routeType: 'GENERAL', points: [] },
      waypointEditModal: {
        visible: false,
        wp: null,
        origName: '',
        type: '',
        name: '',
        side: 'EAST',
        area: 'A',
        targetFloors: []
      },
      sandboxLevel: 'CAT',
      sandboxKeyword: '',
      sandboxActiveToken: '',
      sandboxDemand: { categories: [], zones: [] },
      sandboxDraftMap: {},
      storageTypeOptions: ['AGV層架', 'AGV層架-紙抽', '重型層架', '重型層架-低', '落地儲位', '自動化板式', '鐵櫃', '中型層架(格)', '小藍格'],
      volumeTypeOptions: ['小材積', '大材積', '超大材'],
      targetTypeLabelMap: { GROUP: '商品ID**區', ZONE: '區編 - 區名', CAT: '大區編 - 大區名' },
      zoneRoleLabelMap: { STORAGE: '庫區', PICK: '撿貨區', BOTH: '庫區+撿貨區', CLOSED: '關閉中' },
      dragSelect: { active: false, isDraggingBox: false, startX: 0, startY: 0, currentX: 0, currentY: 0, appendMode: false },
      segmentItemsModal: {
        visible: false, loading: false, title: '', keyword: '', onlyFifoMixed: false,
        sortKey: 'total_cubic_feet', sortOrder: 'desc', page: 1, pageSize: 50,
        summary: { itemCount: 0, totalQty: 0, totalCf: 0, fifoMixedCount: 0 }, items: Object.freeze([])
      },
      showRackExceptionModal: false,
      rackExceptionTitle: '',
      rackExceptionList: [],
      mapEditRule: {
        id: null, zone_name: '', floor: '2F東', storage_type: '', area: 'A', x_start: '', x_end: '',
        y_start: '001', y_end: '999', layer_start: 'A', layer_end: 'Z', zone_role: 'PICK',
        rack_length_m: 20, walk_distance_m: 0, round_trip_sec: 0, max_cubic_feet: 0,
        rack_grid_count: 0, hasSubRack: false, sub_storage_type: 'AGV層架-紙抽', sub_rack_grid_count: 0,
        allowed_trade: 'ALL', target_type: 'NONE', allowed_targets: [], allowed_volumes: [], allowed_sales_tiers: []
      },
      mapBatchForm: {
        storage_type: 'KEEP', zone_role: 'KEEP', applyGridCounts: false, rack_grid_count: 0, hasSubRack: false,
        sub_storage_type: 'AGV層架-紙抽', sub_rack_grid_count: 0, applyMaxCubicFeet: false, max_cubic_feet: 60,
        applyLength: false, rack_length_m: 20, applyWalkDist: false, walk_distance_m: 0, applyRoundTripSec: false,
        round_trip_sec: 0, allowed_trade: 'KEEP', target_type: 'KEEP', allowed_targets: [],
        applyVolumes: false, allowed_volumes: [], applyTiers: false, allowed_sales_tiers: []
      }
    }
  },
  watch: {
    isCurrentZoneLocked(val) {
      if (val) {
        this.mapToolMode = 'SELECT'
        this.editingRouteId = null
        this.selectedVertexIdx = -1
        this.drawingHoverPoint = null
        this.drawingRouteDraft.points = []
      }
    }
  },
  computed: {
    shortcutCardStyle() {
      if (!this.shortcutPos) return {}
      return { left: `${this.shortcutPos.x}px`, top: `${this.shortcutPos.y}px`, bottom: 'auto', right: 'auto' }
    },
    rackThicknessFactor() {
      if (!this.autoWideAisle) return 1
      if (this.mapToolMode === 'DRAW_ROUTE') return 0.62
      if (this.mapZoom > 1.0) return Math.max(0.6, Number((1 - (this.mapZoom - 1.0) * 0.35).toFixed(2)))
      return 1
    },
    crossZonePreviewRoute() {
      if (this.mapToolMode !== 'SELECT' || this.editingRouteId || this.selectedZoneId === 'ALL') return null
      if (this.previewedWaypoint) {
        return buildWaypointPreviewRoute({
          wp: this.previewedWaypoint,
          targetZoneId: this.currentZoneObj?.id || '',
          targetFloor: this.currentRuleFloorKey || this.selectedMapFloor,
          modeSettings: this.modeSettings
        })
      }
      if (this.selectedMapRacks.length !== 1) return null
      const rk = this.selectedMapRacks[0]
      if (!rk || !rk.isRack) return null

      // 關閉區（如 7F-D S01~S05、8F-D 關閉段）不計算距離、不畫黃線
      const rule = this.findMatchedRuleForRack({ xCode: rk.xCode, label: rk.rawLabel || rk.label })
      if ((rule?.zone_role || this.currentZoneObj?.defaultRole) === 'CLOSED') {
        return null
      }

      const px = this.currentZoneObj?.pxPerM || 20
      const targetPt = {
        x: (rk.left + rk.width / 2 - 36) / px,
        y: (rk.top + rk.height / 2 - 36) / px
      }
      return buildCrossZonePreviewRoute({
        targetZoneId: this.currentZoneObj?.id || '',
        targetFloor: this.currentRuleFloorKey || this.selectedMapFloor,
        targetPt,
        targetLabel: rk.label || rk.xCode,
        modeSettings: this.modeSettings
      })
    },
    activeCrossZoneRoute() {
      return this.lockedPreviewRoute || this.crossZonePreviewRoute
    },
    selectedZonePreviewPaths() {
      const curZoneClean = (this.currentZoneObj?.id || '').replace(/-STORAGE$/, '')
      const px = this.currentZoneObj?.pxPerM || 20
      const activeRoute = this.lockedPreviewRoute || this.crossZonePreviewRoute
      if (activeRoute && Array.isArray(activeRoute.segments)) {
        const matched = activeRoute.segments
          .map((s, idx) => ({ ...s, segIdx: idx }))
          .filter(s => s.zoneId === curZoneClean && Array.isArray(s.points) && s.points.length >= 2)
        return matched.map(seg => ({
          ...seg,
          isHighlighted: this.activePreviewSegmentIdx === -1 || this.activePreviewSegmentIdx === seg.segIdx,
          pointsStr: seg.points.map(p => `${36 + p.x * px},${36 + p.y * px}`).join(' ')
        }))
      }
      return []
    },
    previewZoneSegmentLabels() {
      const px = this.currentZoneObj?.pxPerM || 20
      const labels = []
      const getDir = (a, b) => {
        const dx = b.x - a.x, dy = b.y - a.y
        const len = Math.hypot(dx, dy)
        return len < 1e-6 ? null : { ux: dx / len, uy: dy / len, len }
      }

      this.selectedZonePreviewPaths.forEach((path, pIdx) => {
        if (!Array.isArray(path.points) || path.points.length < 2) return
        const merged = []
        for (let i = 0; i < path.points.length - 1; i++) {
          const d = getDir(path.points[i], path.points[i + 1])
          if (!d) continue
          const prev = merged[merged.length - 1]
          if (prev && (prev.ux * d.ux + prev.uy * d.uy) > 0.995) {
            prev.end = path.points[i + 1]
            prev.dist += d.len
          } else {
            merged.push({ start: path.points[i], end: path.points[i + 1], ux: d.ux, uy: d.uy, dist: d.len })
          }
        }
        merged.filter(s => s.dist >= 1.0).forEach((seg, sIdx) => {
          const isVert = Math.abs(seg.end.y - seg.start.y) > Math.abs(seg.end.x - seg.start.x)
          labels.push({
            key: `pseg-${pIdx}-${sIdx}`,
            x: 36 + ((seg.start.x + seg.end.x) / 2) * px + (isVert ? 20 : 0),
            y: 36 + ((seg.start.y + seg.end.y) / 2) * px + (isVert ? 3 : -8),
            text: `${seg.dist.toFixed(1)}m`
          })
        })
      })
      return labels
    },
    drawingPreviewPoints() {
      const pts = this.drawingRouteDraft.points || []
      return pts.length === 0 ? [] : (this.drawingHoverPoint ? [...pts, this.drawingHoverPoint] : pts)
    },
    drawingHoverSegmentInfo() {
      const pts = this.drawingRouteDraft.points || []
      if (pts.length === 0 || !this.drawingHoverPoint) return { label: '', isStraight: true }
      const last = pts[pts.length - 1]
      const dx = this.drawingHoverPoint.x - last.x
      const dy = this.drawingHoverPoint.y - last.y
      const dist = Math.hypot(dx, dy)
      if (dist <= 0.1) return { label: '', isStraight: true }
      let deg = Math.atan2(dy, dx) * (180 / Math.PI)
      if (deg < 0) deg += 180
      const rounded = Number(deg.toFixed(1))
      const isStraight = rounded <= 0.3 || rounded >= 179.7 || Math.abs(rounded - 90) <= 0.3
      return { label: `${dist.toFixed(1)} m / ${rounded}°`, isStraight }
    },
    drawingHoverSegmentLabel() {
      return this.drawingHoverSegmentInfo.label
    },
    currentZoneWaypoints() {
      const zId = this.currentZoneObj?.id || ''
      const baseZId = zId.replace(/-STORAGE$/, '')
      return (this.modeSettings.waypoint_nodes || []).filter(w => w.zoneId === baseZId || w.zoneId === zId)
    },
    currentZoneRoutes() {
      const zId = this.currentZoneObj?.id || ''
      const baseZId = zId.replace(/-STORAGE$/, '')
      return (this.modeSettings.picking_routes || []).filter(rt => rt.zoneId === baseZId || rt.zoneId === zId)
    },
    connectedEditingShortcutIds() {
      const ids = new Set()
      if (!this.editingRouteId) return ids
      const target = this.currentZoneRoutes.find(r => r.id === this.editingRouteId)
      if (!target || target.routeType !== 'SHORTCUT') return ids

      const shortcuts = this.currentZoneRoutes.filter(r => r.routeType === 'SHORTCUT')
      const queue = [target]
      ids.add(target.id)

      const TOL = 0.35
      const distPointToSeg = (px, py, x1, y1, x2, y2) => {
        const dx = x2 - x1, dy = y2 - y1
        const lenSq = dx * dx + dy * dy
        if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1)
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
      }

      const isSegsTouch = (a1, a2, b1, b2) => {
        if (
          distPointToSeg(a1.x, a1.y, b1.x, b1.y, b2.x, b2.y) < TOL ||
          distPointToSeg(a2.x, a2.y, b1.x, b1.y, b2.x, b2.y) < TOL ||
          distPointToSeg(b1.x, b1.y, a1.x, a1.y, a2.x, a2.y) < TOL ||
          distPointToSeg(b2.x, b2.y, a1.x, a1.y, a2.x, a2.y) < TOL
        ) {
          return true
        }
        const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x)
        const d1 = cross(a1, a2, b1), d2 = cross(a1, a2, b2), d3 = cross(b1, b2, a1), d4 = cross(b1, b2, a2)
        return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
      }

      const isRoutesTouch = (a, b) => {
        const ptsA = (a.points || []).map(p => ({ x: Number(p.x), y: Number(p.y) }))
        const ptsB = (b.points || []).map(p => ({ x: Number(p.x), y: Number(p.y) }))
        for (let i = 0; i < ptsA.length - 1; i++) {
          for (let j = 0; j < ptsB.length - 1; j++) {
            if (isSegsTouch(ptsA[i], ptsA[i + 1], ptsB[j], ptsB[j + 1])) return true
          }
        }
        return false
      }

      while (queue.length > 0) {
        const cur = queue.shift()
        shortcuts.forEach(other => {
          if (ids.has(other.id)) return
          if (isRoutesTouch(cur, other)) {
            ids.add(other.id)
            queue.push(other)
          }
        })
      }
      return ids
    },
    routeSummaryFloorOptions() {
      const set = new Set([
        ...(this.modeSettings.picking_routes || []).map(r => r.floor),
        ...(this.modeSettings.waypoint_nodes || []).map(w => w.floor)
      ].filter(Boolean))
      return Array.from(set).sort()
    },
    routeSummaryZoneOptions() {
      const allZones = [
        ...(this.modeSettings.picking_routes || []).filter(r => this.routeSummaryFilterFloor === 'ALL' || r.floor === this.routeSummaryFilterFloor).map(r => r.zoneId),
        ...(this.modeSettings.waypoint_nodes || []).filter(w => this.routeSummaryFilterFloor === 'ALL' || w.floor === this.routeSummaryFilterFloor).map(w => w.zoneId)
      ]
      return Array.from(new Set(allZones.filter(Boolean))).sort()
    },
    waypointSummaryRows() {
      const wps = [...(this.modeSettings.waypoint_nodes || [])]
      const routes = this.modeSettings.picking_routes || []
      const typeNameMap = {
        START: '🚩 出發地',
        PACK_SMALL: '🏁 小線出貨',
        PACK_LARGE: '📦 大線出貨',
        STAGING: '📥 集貨區',
        CROSS_ZONE: '🔀 傳送門',
        ELEVATOR: '🛗 電梯'
      }
      const tagMap = {
        ELEVATOR: 'success',
        CROSS_ZONE: 'info',
        START: 'warning',
        PACK_SMALL: 'warning',
        PACK_LARGE: 'danger'
      }

      return wps
        .filter(w => {
          if (this.routeSummaryFilterFloor !== 'ALL' && w.floor !== this.routeSummaryFilterFloor) return false
          if (this.routeSummaryFilterZone !== 'ALL' && w.zoneId !== this.routeSummaryFilterZone) return false
          if (this.waypointSummaryFilterType === 'PACK') {
            if (!['PACK_SMALL', 'PACK_LARGE'].includes(w.type)) return false
          } else if (this.waypointSummaryFilterType !== 'ALL' && w.type !== this.waypointSummaryFilterType) {
            return false
          }
          return true
        })
        .sort((a, b) => String(a.floor || '').localeCompare(String(b.floor || '')) || String(a.zoneId || '').localeCompare(String(b.zoneId || '')) || String(a.type || '').localeCompare(String(b.type || '')))
        .map(w => {
          const zRoutes = routes.filter(rt => rt.zoneId === w.zoneId || rt.zoneId === `${w.zoneId}-STORAGE`)
          const connected = isWaypointConnected(w, zRoutes)
          return {
            id: w.id,
            floor: w.floor || '',
            zoneId: w.zoneId || '',
            type: w.type,
            typeLabel: typeNameMap[w.type] || w.type,
            tagType: tagMap[w.type] || 'info',
            name: w.name || '',
            x: Number(w.x || 0),
            y: Number(w.y || 0),
            isLocked: Boolean(this.zoneLocks?.[w.zoneId]),
            connected,
            targetFloorsText: Array.isArray(w.targetFloors) && w.targetFloors.length ? w.targetFloors.join(' / ') : '-'
          }
        })
    },
    routeSummaryRows() {
      const getZoneRackCenters = (floorKey, zoneId) => {
        const baseFl = String(floorKey || '').startsWith('2F') ? '2F' : String(floorKey || '')
        const floorMod = FLOOR_MODULES[baseFl] || Object.values(FLOOR_MODULES).find(m => (m.zones || []).some(z => z.id === zoneId))
        if (!floorMod) return []
        const zoneObj = (floorMod.zones || []).find(z => z.id === zoneId) || null
        if (!zoneObj) return []

        if (zoneObj.meterMode && zoneObj.shell) {
          const racks = floorMod.zoneRacks?.[zoneObj.id] || []
          return racks.map(rk => ({
            cx: Number(rk.x) + Number(rk.w) / 2,
            cy: Number(rk.y) + Number(rk.h) / 2,
            label: rk.label || rk.xCode
          }))
        }

        if (Array.isArray(zoneObj.crop) && Array.isArray(floorMod.i)) {
          const [rMin, rMax, cMin, cMax] = zoneObj.crop
          const isEastRight = floorMod.orientation === 'east-right'
          const cellW = zoneObj.cellW || (isEastRight ? 9 : 14)
          const cellH = zoneObj.cellH || (isEastRight ? 11 : 14)
          const px = zoneObj.pxPerM || 20
          return floorMod.i
            .filter(([r, c, sr, sc, , xCode]) => xCode && (r + sr) >= rMin && r <= rMax && (c + sc) >= cMin && c <= cMax)
            .map(([r, c, sr, sc, label, xCode]) => {
              const left = isEastRight ? (rMax - (r + sr)) * cellW : (c - cMin) * cellW
              const top = isEastRight ? (c - cMin) * cellH : (r - rMin) * cellH
              const w = Math.max(isEastRight ? 14 : 16, (isEastRight ? sr : sc) * cellW - 1)
              const h = Math.max(isEastRight ? 14 : 18, (isEastRight ? sc : sr) * cellH - 1)
              return { cx: (left + w / 2) / px, cy: (top + h / 2) / px, label: label || xCode }
            })
        }
        return []
      }

      const allRoutes = [...(this.modeSettings.picking_routes || [])]

      const zoneMainRoutesMap = new Map()
      allRoutes.forEach(rt => {
        if (rt.routeType === 'SHORTCUT') return
        const key = `${rt.floor || ''}|${rt.zoneId || ''}`
        if (!zoneMainRoutesMap.has(key)) zoneMainRoutesMap.set(key, [])
        zoneMainRoutesMap.get(key).push(rt)
      })

      const routeRacksMap = new Map()
      zoneMainRoutesMap.forEach((mainRoutes, key) => {
        const [fl, zId] = key.split('|')
        const racks = getZoneRackCenters(fl, zId)
        mainRoutes.forEach(rt => routeRacksMap.set(rt.id, []))
        if (racks.length === 0) return

        racks.forEach(rk => {
          let bestId = null, bestDist = Infinity, bestAlong = 0
          mainRoutes.forEach(rt => {
            const pts = (rt.points || []).map(p => ({ x: Number(p.x), y: Number(p.y) }))
            if (pts.length < 2) return
            let accLen = 0
            for (let i = 0; i < pts.length - 1; i++) {
              const x1 = pts[i].x, y1 = pts[i].y
              const x2 = pts[i + 1].x, y2 = pts[i + 1].y
              const dx = x2 - x1, dy = y2 - y1
              const segLenSq = dx * dx + dy * dy
              const segLen = Math.sqrt(segLenSq)
              const t = segLenSq < 1e-6 ? 0 : Math.max(0, Math.min(1, ((rk.cx - x1) * dx + (rk.cy - y1) * dy) / segLenSq))
              const d = Math.hypot(rk.cx - (x1 + t * dx), rk.cy - (y1 + t * dy))
              if (d < bestDist) {
                bestDist = d
                bestId = rt.id
                bestAlong = accLen + t * segLen
              }
              accLen += segLen
            }
          })
          if (bestId && bestDist <= 12) {
            routeRacksMap.get(bestId).push({ label: rk.label, along: bestAlong })
          }
        })
      })

      const filtered = allRoutes.filter(rt => {
        if (this.routeSummaryFilterFloor !== 'ALL' && rt.floor !== this.routeSummaryFilterFloor) return false
        if (this.routeSummaryFilterZone !== 'ALL' && rt.zoneId !== this.routeSummaryFilterZone) return false
        if (this.routeSummaryFilterType === 'MAIN' && rt.routeType === 'SHORTCUT') return false
        if (this.routeSummaryFilterType === 'SHORTCUT' && rt.routeType !== 'SHORTCUT') return false
        return true
      })

      filtered.sort((a, b) => {
        if (a.floor !== b.floor) return String(a.floor).localeCompare(String(b.floor))
        if (a.zoneId !== b.zoneId) return String(a.zoneId).localeCompare(String(b.zoneId))
        const aIsSc = a.routeType === 'SHORTCUT' ? 1 : 0
        const bIsSc = b.routeType === 'SHORTCUT' ? 1 : 0
        if (aIsSc !== bIsSc) return aIsSc - bIsSc
        return Number(a.order || 999) - Number(b.order || 999)
      })

      return filtered.map(rt => {
        const pts = (rt.points || []).map(p => ({ x: Number(p.x), y: Number(p.y) }))
        let lengthM = 0
        for (let i = 0; i < pts.length - 1; i++) {
          lengthM += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y)
        }
        const isLocked = Boolean(this.zoneLocks?.[rt.zoneId])
        const sortedLabels = (routeRacksMap.get(rt.id) || [])
          .sort((a, b) => a.along - b.along)
          .map(item => item.label)
        const uniqRacks = rt.routeType !== 'SHORTCUT'
          ? Array.from(new Set(sortedLabels))
          : []

        return {
          id: rt.id,
          floor: rt.floor || '',
          zoneId: rt.zoneId || '',
          order: rt.order || null,
          rawName: rt.name || '',
          label: this.formatRouteDisplayLabel(rt),
          isShortcut: rt.routeType === 'SHORTCUT',
          typeLabel: rt.routeType === 'SHORTCUT' ? '虛路線' : '主路線',
          lengthM: Number(lengthM.toFixed(1)),
          isLocked,
          rackCount: uniqRacks.length,
          racks: uniqRacks,
          racksText: uniqRacks.join('、')
        }
      })
    },
    currentZoneReconcileStats() {
      const role = this.currentZoneObj?.defaultRole
      const roleShort = role === 'STORAGE' ? '庫區' : (role === 'PICK' ? '撿貨區' : '全區')
      const roleHint = role === 'STORAGE' ? '僅計算庫區層別 (C~E層)' : (role === 'PICK' && this.currentRuleFloorKey !== '4F' ? '僅計算撿貨區層別 (A~B層)' : '計算該區全部有效層別')
      const nodes = (this.currentFloorCanvas?.nodes || []).filter(n => n.isRack && n.xCode)
      return this.aggregateRacksReconcile(nodes, roleShort, roleHint)
    },
    selectedMultiRacksSummary() { return this.aggregateRacksReconcile(this.selectedMapRacks, '', '') },
    isCurrentZoneLocked() { return Boolean(this.currentZoneObj?.id && this.zoneLocks?.[this.currentZoneObj.id]) },
    canEditCurrentZone() { return Boolean(this.isSysAdmin && !this.isCurrentZoneLocked) },
    activeExceptionFilterHint() {
      const map = { TRADE_TYPE: '借/採異常', FIFO_MIXED: 'FIFO混放異常', CATEGORY: '專區/區名/大區異常', VOLUME_TYPE: '材積判斷異常', SALES_TIER: '月銷級距異常', ZONE_ROLE: '關閉區違規異常', WALK_DISTANCE: '動線距離分級' }
      return map[this.mapColorMode] || '全部異常'
    },
    selectedRacksCurrentSummary() {
      const summarize = (vals) => {
        const uniq = Array.from(new Set(vals.map(v => String(v || '').trim()).filter(Boolean)))
        if (uniq.length === 0) return '未設定'
        if (uniq.length === 1) return uniq[0]
        return uniq.length <= 3 ? `混有 ${uniq.join(' / ')}` : `混有 ${uniq.slice(0, 3).join(' / ')} 等${uniq.length}種`
      }
      const payloads = this.selectedMapRacks.map(rk => this.buildRulePayloadForX(rk))
      return {
        storage_type: summarize(payloads.map(p => p.storage_type || '未設定')),
        zone_role: summarize(payloads.map(p => this.zoneRoleLabelMap[p.zone_role || 'PICK'] || '撿貨區')),
        allowed_trade: summarize(payloads.map(p => p.allowed_trade === 'ALL' ? '借採皆可' : `僅限「${p.allowed_trade}」`)),
        targets: summarize(payloads.map(p => (p.allowed_targets && p.allowed_targets.length > 0) ? p.allowed_targets.map(this.formatTargetToken).join('、') : '不限')),
        volumes: summarize(payloads.map(p => (p.allowed_volumes && p.allowed_volumes.length > 0) ? p.allowed_volumes.join('、') : '不限')),
        tiers: summarize(payloads.map(p => (p.allowed_sales_tiers && p.allowed_sales_tiers.length > 0) ? p.allowed_sales_tiers.join('、') + '級' : '不限'))
      }
    },
    sandboxActiveLabel() { return this.sandboxActiveToken ? this.formatTargetToken(this.sandboxActiveToken) : '' },
    sandboxDemandRows() {
      const list = this.sandboxLevel === 'ZONE' ? (this.sandboxDemand.zones || []) : (this.sandboxDemand.categories || [])
      const kw = (this.sandboxKeyword || '').trim().toLowerCase()
      const filtered = !kw ? list : list.filter(x => x.label.toLowerCase().includes(kw) || x.code.toLowerCase().includes(kw))
      const capByToken = new Map()
      const addCap = (tok, cf) => {
        if (!tok) return
        capByToken.set(tok, (capByToken.get(tok) || 0) + cf)
        if (tok.startsWith('ZONE:')) {
          const cCode = (tok.slice(5).split('|')[0] || '').slice(0, 2)
          const catItem = cCode ? (this.sandboxDemand.categories || []).find(c => c.code === cCode) : null
          if (catItem) capByToken.set(catItem.token, (capByToken.get(catItem.token) || 0) + cf)
        }
      }
      this.rules.forEach(r => {
        if (!r.enabled || r.zone_role === 'CLOSED') return
        const draft = this.sandboxDraftMap[`${r.floor}|${r.x_start}|${r.y_start || '001'}~${r.y_end || '999'}`]
        const targets = draft ? draft.targets : (r.allowed_targets || [])
        const cap = Number(r.max_cubic_feet || 0)
        if (cap > 0 && targets.length > 0) targets.forEach(t => addCap(t, cap / targets.length))
      })
      Object.values(this.sandboxDraftMap).forEach(draft => {
        if (draft.isNewRule && Number(draft.max_cubic_feet || 0) > 0 && (draft.targets || []).length > 0) {
          draft.targets.forEach(t => addCap(t, Number(draft.max_cubic_feet) / draft.targets.length))
        }
      })
      return filtered.map(item => {
        const allocated = Number((capByToken.get(item.token) || 0).toFixed(1))
        return { ...item, allocatedCapCf: allocated, unassignedCf: Number(Math.max(0, item.fifoRequiredCf - allocated).toFixed(1)) }
      })
    },
    selectedRacksTotalCapCf() {
      return Number(this.selectedMapRacks.reduce((s, rk) => s + Number(this.buildRulePayloadForX(rk).max_cubic_feet || 0), 0).toFixed(1))
    },
    mapEditMainUnitCf() { return this.lookupUnitCf(this.mapEditRule.floor, this.mapEditRule.area, this.mapEditRule.storage_type) },
    mapEditSubUnitCf() { return this.mapEditRule.hasSubRack ? this.lookupUnitCf(this.mapEditRule.floor, this.mapEditRule.area, this.mapEditRule.sub_storage_type) : 0 },
    selectedRackUidSet() { return new Set(this.selectedMapRacks.map(r => r.uid)) },
    hasSlotReport() { return Boolean(this.report?.bySlot && Object.keys(this.report.bySlot).length > 0) },
    indexedExceptions() {
      return (this.report?.exceptions || []).map(item => {
        const m = String(item.bin_code || '').trim().toUpperCase().match(/^80([A-Z0-9]{3})(\d{2,3})([A-Z]?)$/)
        return {
          raw: item, floor: String(item.floor || '').trim(), xCode: item.x_code || (m ? m[1] : ''),
          subXCode: item.sub_x_code || (m ? `${m[1]}${String(parseInt(m[2], 10)).padStart(3, '0')}` : ''),
          yCode: Number(item.y_code || (m ? parseInt(m[2], 10) : 0)), layerCode: String(item.layer_code || (m ? m[3] : '')).trim().toUpperCase(),
          reason: String(item.reason || ''), fifoMixed: Boolean(item.fifo_mixed)
        }
      })
    },
    dragBoxRect() {
      const left = Math.min(this.dragSelect.startX, this.dragSelect.currentX), top = Math.min(this.dragSelect.startY, this.dragSelect.currentY)
      const width = Math.abs(this.dragSelect.currentX - this.dragSelect.startX), height = Math.abs(this.dragSelect.currentY - this.dragSelect.startY)
      return { left, top, right: left + width, bottom: top + height, width, height }
    },
    dragBoxStyle() { const r = this.dragBoxRect; return { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` } },
    currentFloorModule() { return FLOOR_MODULES[this.selectedMapFloor] || null },
    currentFloorZones() { return this.currentFloorModule?.zones || [] },
    formattedFloorZones() {
      const fl = this.selectedMapFloor
      return this.currentFloorZones.map(z => ({ ...z, shortBtnLabel: `${fl}-${String(z.label || '').replace(/\s*\(([^()|]+?)\s*[｜|][^()]*\)/g, '($1)').replace(/\s+\(/g, '(').trim()}` }))
    },
    currentZoneObj() { return this.currentFloorZones.find(z => z.id === this.selectedZoneId) || this.currentFloorZones[0] || null },
    currentRuleFloorKey() { return this.currentZoneObj?.ruleFloor || this.selectedMapFloor },
    currentZoneAreaCode() { return String(this.currentZoneObj?.id || '').split('-').find(p => ['A', 'B', 'C', 'D'].includes(p)) || '' },
    isEastRightOrientation() { return this.currentFloorModule?.orientation === 'east-right' },
    currentFloorCanvas() {
      const isDraggingOverlay = Boolean(this.draggingRouteVertex || this.draggingRouteLine || this.draggingWaypoint)
      if (isDraggingOverlay && this._cachedCanvasNodes) {
        return this._cachedCanvasNodes
      }

      const floorData = this.currentFloorModule, zoneObj = this.currentZoneObj
      if (!floorData || !zoneObj) return { width: 900, height: 550, nodes: [], outerFrame: null, dividers: [], columns: [] }
      const isEastRight = floorData.orientation === 'east-right', hasSlot = this.hasSlotReport, slimFactor = this.rackThicknessFactor
      const t1Max = Number(this.modeSettings.tier_t1_max ?? 60)
      const t2Max = Number(this.modeSettings.tier_t2_max ?? 120)
      const t3Max = Number(this.modeSettings.tier_t3_max ?? 180)
      const detectRoomType = (rm) => {
        if (rm.roomType) return rm.roomType
        const lbl = String(rm.label || '')
        if (lbl.includes('樓梯') || lbl.includes('梯間')) return 'STAIR'
        if (lbl.includes('電梯') || lbl.includes('客梯')) return 'ELEVATOR'
        return ''
      }
      const applySlimRackGeom = (left, top, w, h) => {
        if (slimFactor >= 0.99) return { left, top, w, h }
        if (h > w * 1.4) { const nw = Math.max(8, w * slimFactor); return { left: left + (w - nw) / 2, top, w: nw, h } }
        const nh = Math.max(8, h * slimFactor); return { left, top: top + (h - nh) / 2, w, h: nh }
      }
      const resolveEffectiveLabel = (xCode, rawLabel) => {
        const matched = this.findMatchedRuleForRack({ xCode, label: rawLabel })
        if (matched && matched.x_start === xCode && matched.x_end === xCode) {
          const cleanName = String(matched.zone_name || '').replace(/\s*\((撿貨區|庫區)\)$/, '').trim()
          if (cleanName && cleanName !== `${xCode} 排` && !/^80[A-Z]、/.test(cleanName)) return cleanName
        }
        return rawLabel
      }
      const decorateRack = (xCode, rawLabel, effectiveLabel, widthPx = 0, rawGeom = null) => {
        const rule = this.findMatchedRuleForRack({ xCode, label: rawLabel })
        const xStat = this.computeSegmentStats(xCode, rawLabel, hasSlot)
        const zRole = rule?.zone_role || zoneObj.defaultRole || 'PICK'
        const motion = this.calcNodeMotionMetrics(rawGeom, rule)
        const modeErrCnt = this.filterRackExceptions({ xCode, label: rawLabel }, this.mapColorMode).length
        const draft = this.sandboxDraftMap[this.getSandboxKeyForRack({ xCode, label: rawLabel })]
        const targets = draft ? draft.targets : (rule?.allowed_targets || []), vols = rule?.allowed_volumes || []
        const maxCf = Number(rule?.max_cubic_feet || 0), usedCf = Number(xStat?.usedCf || 0)
        const health = this.evaluateCubicHealth(usedCf, maxCf)
        let statusClass = 'fp-status-unset', customBg = '', capPct = maxCf > 0 ? Number(((usedCf / maxCf) * 100).toFixed(1)) : null
        if (this.mapColorMode === 'WALK_DISTANCE') {
          statusClass = zRole === 'CLOSED'
            ? 'fp-status-closed'
            : (motion.roundTripSec < t1Max ? 'fp-status-cat' : (motion.roundTripSec < t2Max ? 'fp-status-buy' : (motion.roundTripSec < t3Max ? 'fp-status-borrow' : 'fp-status-err')))
        } else if (this.mapColorMode === 'PLANNING_SANDBOX') {
          if (zRole === 'CLOSED') statusClass = 'fp-status-closed'
          else if (targets.length > 0) {
            const firstTok = String(targets[0] || '')
            const cCode = firstTok.startsWith('CAT:') ? firstTok.slice(4).split('|')[0] : (firstTok.startsWith('ZONE:') ? firstTok.slice(5).split('|')[0].slice(0, 2) : '')
            customBg = this.getCategoryColor(cCode); statusClass = draft ? 'fp-status-borrow' : 'fp-status-cat'
          }
        } else if (this.mapColorMode === 'CUBIC_HEALTH') statusClass = health.mapClass
        else if (this.mapColorMode === 'TRADE_TYPE') statusClass = modeErrCnt > 0 ? 'fp-status-err' : (rule?.allowed_trade === '借' ? 'fp-status-borrow' : (rule?.allowed_trade === '採' ? 'fp-status-buy' : 'fp-status-unset'))
        else if (this.mapColorMode === 'FIFO_MIXED') statusClass = modeErrCnt > 0 ? 'fp-status-err' : (xStat?.total > 0 ? 'fp-status-cat' : 'fp-status-unset')
        else if (this.mapColorMode === 'ZONE_ROLE') statusClass = modeErrCnt > 0 ? 'fp-status-err' : (zRole === 'CLOSED' ? 'fp-status-closed' : (zRole === 'STORAGE' ? 'fp-status-buy' : (zRole === 'BOTH' ? 'fp-status-borrow' : 'fp-status-cat')))
        else if (this.mapColorMode === 'CATEGORY') statusClass = modeErrCnt > 0 ? 'fp-status-err' : (zRole === 'CLOSED' ? 'fp-status-closed' : (targets.length > 0 ? 'fp-status-cat' : 'fp-status-unset'))
        else if (this.mapColorMode === 'VOLUME_TYPE') statusClass = modeErrCnt > 0 ? 'fp-status-err' : (vols.includes('超大材') ? 'fp-status-borrow' : (vols.includes('大材積') ? 'fp-status-buy' : (vols.includes('小材積') ? 'fp-status-cat' : 'fp-status-unset')))
        else if (this.mapColorMode === 'SALES_TIER') statusClass = modeErrCnt > 0 ? 'fp-status-err' : (rule?.allowed_sales_tiers?.length > 0 ? 'fp-status-borrow' : 'fp-status-unset')
        else statusClass = modeErrCnt > 0 ? 'fp-status-err' : (zRole === 'CLOSED' ? 'fp-status-closed' : (rule?.allowed_trade === '借' ? 'fp-status-borrow' : (rule?.allowed_trade === '採' ? 'fp-status-buy' : 'fp-status-unset')))

        const roleLabel = this.zoneRoleLabelMap[zRole] || '撿貨區'
        const oneWayM = Number((motion.roundTripM / 2).toFixed(1))
        const motionText = `\n🚶 動線預估：往返 ${motion.roundTripM}m（單趟 ${oneWayM}m）/ ${motion.roundTripSec}秒（${motion.tier}）`
        const cfText = `\n存放才數：${usedCf} / ${maxCf > 0 ? maxCf + ' 才' : '未設定'}（${health.label}）`
        const ruleText = rule ? `用途：【${roleLabel}】｜借採：${rule.allowed_trade === 'ALL' ? '皆可' : '僅限' + rule.allowed_trade}` : `預設用途：【${roleLabel}】`
        const statText = xStat ? `\n現況：${xStat.skuCount || 0} 品項 / ${(xStat.pcs || 0).toLocaleString()} PCS（${this.activeExceptionFilterHint}：${modeErrCnt} 筆）${cfText}${motionText}` : `${cfText}${motionText}`
        const m = String(effectiveLabel).match(/80([A-Z0-9]{2,4}\d{2,3})/)
        const baseShort = (widthPx >= 110 || effectiveLabel !== rawLabel) ? effectiveLabel : (m ? m[1] : xCode)
        let displayShort = baseShort
        if (this.mapColorMode === 'WALK_DISTANCE' && widthPx >= 75) displayShort = `${baseShort} (${motion.roundTripSec}s)`
        else if (this.mapColorMode === 'PLANNING_SANDBOX' && targets.length > 0 && widthPx >= 85) displayShort = `${baseShort}｜${this.formatTargetToken(targets[0]).replace(/^(大區|區):/, '')}`
        return { statusClass, customBg, capPct, hasError: modeErrCnt > 0, tooltip: `${effectiveLabel}（排號 ${xCode}）\n${ruleText}${statText}`, shortLabel: displayShort }
      }
      if (zoneObj.meterMode && zoneObj.shell) {
        const px = zoneObj.pxPerM || 20, padLeft = 36, padTop = 36
        const { widthM, depthM, rooms = [], columns = [], cutouts = [], dividers = [] } = zoneObj.shell
        const racks = floorData.zoneRacks?.[zoneObj.id] || []
        const nodes = []
        rooms.forEach((rm, i) => nodes.push({
          uid: `${zoneObj.id}-rm-${i}`,
          left: padLeft + rm.x * px, top: padTop + rm.y * px, width: rm.w * px, height: rm.h * px,
          label: rm.label, rawLabel: rm.label, shortLabel: rm.label, roomType: detectRoomType(rm),
          xCode: '', isRack: false, isVertical: false, statusClass: '', customBg: '', capPct: null, hasError: false,
          tooltip: `${rm.label} (${rm.w}m × ${rm.h}m)`
        }))
        racks.forEach((rk, i) => {
          const rawW = rk.w * px - 1, rawH = rk.h * px - 1
          const g = applySlimRackGeom(padLeft + rk.x * px, padTop + rk.y * px, rawW, rawH)
          const effectiveLabel = resolveEffectiveLabel(rk.xCode, rk.label)
          const dec = decorateRack(rk.xCode, rk.label, effectiveLabel, rawW, rk)
          nodes.push({ uid: `${zoneObj.id}-rk-${i}`, left: g.left, top: g.top, width: g.w, height: g.h, rawGeom: rk, label: effectiveLabel, rawLabel: rk.label, shortLabel: dec.shortLabel, xCode: rk.xCode, isRack: true, isVertical: rawH > rawW * 1.4, statusClass: dec.statusClass, customBg: dec.customBg, capPct: dec.capPct, hasError: dec.hasError, tooltip: dec.tooltip })
        })
        const nwCut = cutouts.find(ct => ct.x === 0 && ct.y === 0), swCut = cutouts.find(ct => ct.x === 0 && ct.y > 0)
        const pts = [nwCut ? `${nwCut.w * px},0` : '0,0', `${widthM * px},0`, `${widthM * px},${depthM * px}`]
        if (swCut) pts.push(`${swCut.w * px},${depthM * px}`, `${swCut.w * px},${swCut.y * px}`, `0,${swCut.y * px}`)
        else pts.push(`0,${depthM * px}`)
        if (nwCut) pts.push(`0,${nwCut.h * px}`, `${nwCut.w * px},${nwCut.h * px}`)
        const res = {
          width: padLeft * 2 + widthM * px, height: padTop + depthM * px + 24,
          outerFrame: { left: padLeft, top: padTop, width: widthM * px, height: depthM * px, points: pts.join(' ') },
          dividers: dividers.map(dv => ({ x1: dv.x1 * px, y1: dv.y1 * px, x2: dv.x2 * px, y2: dv.y2 * px, label: dv.label || '' })),
          columns: columns.map(c => ({ left: padLeft + c.x * px - 5, top: padTop + c.y * px - 5, title: `結構柱位 (${c.x}m, ${c.y}m)` })),
          nodes
        }
        this._cachedCanvasNodes = res
        return res
      }
      const [rMin, rMax, cMin, cMax] = zoneObj.crop
      const cellW = zoneObj.cellW || (isEastRight ? 9 : 14), cellH = zoneObj.cellH || (isEastRight ? 11 : 14), pad = 36
      const croppedItems = floorData.i.filter(([r, c, sr, sc]) => (r + sr) >= rMin && r <= rMax && (c + sc) >= cMin && c <= cMax)
      const nodes = croppedItems.map(([r, c, sr, sc, label, xCode], i) => {
        const isRack = Boolean(xCode)
        const left = isEastRight ? (rMax - (r + sr)) * cellW + pad : (c - cMin) * cellW + pad
        const top = isEastRight ? (c - cMin) * cellH + pad : (r - rMin) * cellH + pad
        const w = Math.max(isEastRight ? 14 : 16, (isEastRight ? sr : sc) * cellW - (isRack ? 1 : 0))
        const h = Math.max(isEastRight ? 14 : 18, (isEastRight ? sc : sr) * cellH - (isRack ? 1 : 0))
        const g = isRack ? applySlimRackGeom(left, top, w, h) : { left, top, w, h }
        const effectiveLabel = isRack ? resolveEffectiveLabel(xCode, label) : label
        const dec = isRack ? decorateRack(xCode, label, effectiveLabel, w, null) : { statusClass: '', customBg: '', capPct: null, hasError: false, tooltip: label, shortLabel: label }
        return { uid: `${zoneObj.id}-c-${i}`, left: g.left, top: g.top, width: g.w, height: g.h, rawGeom: null, label: effectiveLabel, rawLabel: label, shortLabel: dec.shortLabel, roomType: !isRack ? detectRoomType({ label }) : '', xCode, isRack, isVertical: h > w * 1.4 && isRack, statusClass: dec.statusClass, customBg: dec.customBg, capPct: dec.capPct, hasError: dec.hasError, tooltip: dec.tooltip }
      })
      const res = {
        width: Math.max(640, (isEastRight ? (rMax - rMin + 4) * cellW : (cMax - cMin + 4) * cellW) + pad * 2),
        height: Math.max(460, (isEastRight ? (cMax - cMin + 4) * cellH : (rMax - rMin + 4) * cellH) + pad * 2),
        outerFrame: null, dividers: [], columns: [], nodes
      }
      this._cachedCanvasNodes = res
      return res
    },
    selectedRackFilteredExceptions() { return this.selectedMapRacks.length === 1 ? this.filterRackExceptions(this.selectedMapRacks[0], this.mapColorMode) : [] },
    selectedRackMotion() {
      if (this.selectedMapRacks.length !== 1) return { roundTripM: 0, roundTripSec: 0, tier: '-' }
      return this.calcNodeMotionMetrics(this.selectedMapRacks[0].rawGeom, {
        walk_distance_m: Number(this.mapEditRule.walk_distance_m || 0),
        round_trip_sec: Math.round(Number(this.mapEditRule.round_trip_sec || 0)),
        allowed_volumes: this.mapEditRule.allowed_volumes || []
      })
    },
    selectedRackStats() {
      if (this.selectedMapRacks.length !== 1) return { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, pcs: 0, skuCount: 0, usedCf: 0, accuracyPct: 100, topCatsText: '-', tiers: {} }
      const rk = this.selectedMapRacks[0]
      const st = this.computeSegmentStats(rk.xCode, rk.rawLabel || rk.label, this.hasSlotReport)
      if (!st || st.total === 0) return { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, pcs: 0, skuCount: 0, usedCf: 0, accuracyPct: 100, topCatsText: '-', tiers: {} }
      const modeErr = this.selectedRackFilteredExceptions.length
      const topCats = Object.entries(st.cats || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}(${v})`).join('、') || '-'
      return { ...st, failed: modeErr, passed: Math.max(0, st.total - modeErr), pcs: Math.round(st.pcs || 0), skuCount: Number(st.skuCount || 0), usedCf: Number((st.usedCf || 0).toFixed(2)), accuracyPct: st.total > 0 ? Number((((st.total - modeErr) / st.total) * 100).toFixed(1)) : 100, topCatsText: topCats }
    },
    selectedRackHealth() { return this.evaluateCubicHealth(this.selectedRackStats.usedCf, this.mapEditRule.max_cubic_feet) }
  },
  mounted() {
    const params = new URLSearchParams(window.location.search)
    if (params.get('routeSummary') === '1') {
      this.isStandaloneSummary = true
      this.showRouteSummaryModal = true
    }

    if (typeof BroadcastChannel !== 'undefined') {
      this._routeChannel = new BroadcastChannel('storage_route_sync')
      this._routeChannel.onmessage = (ev) => {
        const msg = ev.data || {}
        if (msg.type === 'FOCUS_ROUTE' && !this.isStandaloneSummary) {
          this.focusRouteOnCanvas(msg.row)
        } else if (msg.type === 'ROUTES_UPDATED') {
          this.$emit('refresh')
        }
      }
    }

    window.addEventListener('mousemove', this.onCanvasMouseMove)
    window.addEventListener('mouseup', this.onCanvasMouseUp)
    window.addEventListener('keydown', this.onGlobalKeyDown)
  },
  beforeUnmount() {
    if (this._routeChannel) {
      this._routeChannel.close()
      this._routeChannel = null
    }
    if (this._dragRaf) cancelAnimationFrame(this._dragRaf)
    if (this._nudgeSaveTimer) clearTimeout(this._nudgeSaveTimer)
    this.onShortcutMouseUp()
    window.removeEventListener('mousemove', this.onCanvasMouseMove)
    window.removeEventListener('mouseup', this.onCanvasMouseUp)
    window.removeEventListener('keydown', this.onGlobalKeyDown)
  },
  methods: {
    jumpToPreviewSegment(seg, segIdx = -1) {
      if (!seg) return
      if (!this.lockedPreviewRoute && this.crossZonePreviewRoute) {
        this.lockedPreviewRoute = this.crossZonePreviewRoute
      }
      this.activePreviewSegmentIdx = segIdx
      const baseFl = String(seg.floor || '').startsWith('2F') ? '2F' : String(seg.floor || '')
      if (baseFl && baseFl !== this.selectedMapFloor) {
        this.selectedMapFloor = baseFl
        this.selectedZoneId = FLOOR_MODULES[baseFl]?.zones?.[0]?.id || ''
      }
      if (seg.zoneId && seg.zoneId !== (this.currentZoneObj?.id || '').replace(/-STORAGE$/, '')) {
        this.selectedZoneId = seg.zoneId
      }
      ElMessage.info(`已切換至【${seg.zoneId}】檢視該段路線（${seg.distanceM} m）`)
    },
    async exportAllRackDistancesCsv() {
      const headers = ['樓層', '區域', '排號', '儲位標示', '區域用途', '出發地', '單趟距離(m)', '往返距離(m)', '預估時間(秒)', '黃金區分級', '完整經過路徑']
      const rows = []
      const speed = Math.max(0.2, Number(this.modeSettings.walk_speed_mps ?? 1.1))
      const getElevSec = (f) => {
        if (f.startsWith('7F')) return Number(this.modeSettings.elev_sec_7F ?? 0)
        if (f.startsWith('6F')) return Number(this.modeSettings.elev_sec_6F ?? 135)
        if (f.startsWith('8F')) return Number(this.modeSettings.elev_sec_8F ?? 135)
        if (f.startsWith('4F')) return Number(this.modeSettings.elev_sec_4F ?? 225)
        if (f.startsWith('3F')) return Number(this.modeSettings.elev_sec_3F ?? 270)
        if (f.startsWith('2F')) return Number(this.modeSettings.elev_sec_2F ?? 315)
        return Number(this.modeSettings.elev_sec_1F ?? 360)
      }
      const t1Max = Number(this.modeSettings.tier_t1_max ?? 60)
      const t2Max = Number(this.modeSettings.tier_t2_max ?? 120)
      const t3Max = Number(this.modeSettings.tier_t3_max ?? 180)

      const tasks = []
      Object.entries(FLOOR_MODULES).forEach(([flKey, flMod]) => {
        ;(flMod.zones || []).forEach(zObj => {
          const ruleFl = zObj.ruleFloor || flKey
          if (zObj.meterMode && zObj.shell) {
            ;(flMod.zoneRacks?.[zObj.id] || []).forEach(rk => {
              tasks.push({
                flKey, ruleFl, zObj,
                xCode: rk.xCode,
                label: rk.label || rk.xCode,
                cx: Number(rk.x) + Number(rk.w) / 2,
                cy: Number(rk.y) + Number(rk.h) / 2
              })
            })
          } else if (Array.isArray(zObj.crop) && Array.isArray(flMod.i)) {
            const [rMin, rMax, cMin, cMax] = zObj.crop
            const isEastRight = flMod.orientation === 'east-right'
            const cellW = zObj.cellW || (isEastRight ? 9 : 14)
            const cellH = zObj.cellH || (isEastRight ? 11 : 14)
            const px = zObj.pxPerM || 20
            flMod.i
              .filter(([r, c, sr, sc, , xCode]) => xCode && (r + sr) >= rMin && r <= rMax && (c + sc) >= cMin && c <= cMax)
              .forEach(([r, c, sr, sc, label, xCode]) => {
                const left = isEastRight ? (rMax - (r + sr)) * cellW : (c - cMin) * cellW
                const top = isEastRight ? (c - cMin) * cellH : (r - rMin) * cellH
                const w = Math.max(isEastRight ? 14 : 16, (isEastRight ? sr : sc) * cellW - 1)
                const h = Math.max(isEastRight ? 14 : 18, (isEastRight ? sc : sr) * cellH - 1)
                tasks.push({
                  flKey, ruleFl, zObj,
                  xCode,
                  label: label || xCode,
                  cx: (left + w / 2) / px,
                  cy: (top + h / 2) / px
                })
              })
          }
        })
      })

      this.batchSaving = true
      const toast = ElMessage.info({ message: `📏 正在計算 ${tasks.length} 段儲位動線距離，請稍候...`, duration: 0 })

      try {
        for (let i = 0; i < tasks.length; i++) {
          const t = tasks[i]
          const matchedRule = (this.rules || []).find(r =>
            r.enabled && (r.floor === t.ruleFl || r.floor === t.flKey) && r.x_start === t.xCode && r.x_end === t.xCode
          )
          const role = matchedRule?.zone_role || t.zObj.defaultRole || 'PICK'
          if (role === 'CLOSED') {
            rows.push([t.ruleFl, t.zObj.id, t.xCode, `"${String(t.label).replace(/"/g, '""')}"`, '關閉中', '-', 0, 0, 0, '關閉區', ''].join(','))
          } else {
            const res = buildCrossZonePreviewRoute({
              targetZoneId: t.zObj.id,
              targetFloor: t.ruleFl,
              targetPt: { x: t.cx, y: t.cy },
              targetLabel: t.label,
              modeSettings: this.modeSettings
            })
            if (!res || !Array.isArray(res.segments) || res.segments.length === 0) {
              rows.push([t.ruleFl, t.zObj.id, t.xCode, `"${String(t.label).replace(/"/g, '""')}"`, role, '無路線', '', '', '', '', ''].join(','))
            } else {
              const oneWay = res.totalOneWayM
              const roundTrip = res.totalRoundTripM
              const elevSec = t.ruleFl.startsWith('7F') ? 0 : getElevSec(t.ruleFl) * 2
              const roundTripSec = Math.round(roundTrip / speed + elevSec)
              const tier = roundTripSec < t1Max
                ? 'T1頂級黃金'
                : (roundTripSec < t2Max ? 'T2次級黃金' : (roundTripSec < t3Max ? 'T3一般區' : 'T4遠端區'))
              const origin = res.segments[0]?.fromLabel || ''
              const chain = res.segments.map(s => `${s.zoneId}:${s.fromLabel}->${s.toLabel}(${s.distanceM}m)`).join(' > ')

              rows.push([
                t.ruleFl, t.zObj.id, t.xCode,
                `"${String(t.label).replace(/"/g, '""')}"`,
                role,
                `"${String(origin).replace(/"/g, '""')}"`,
                oneWay, roundTrip, roundTripSec, tier,
                `"${String(chain).replace(/"/g, '""')}"`
              ].join(','))
            }
          }

          if (i > 0 && i % 15 === 0) {
            await new Promise(resolve => setTimeout(resolve, 0))
          }
        }

        const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n')
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `全樓層儲位動線距離總表_${new Date().toISOString().slice(0, 10)}.csv`
        a.click()
        URL.revokeObjectURL(url)
        ElMessage.success(`📏 已成功匯出 ${rows.length} 段儲位的動線距離 CSV！`)
      } finally {
        toast.close()
        this.batchSaving = false
      }
    },
    openStandaloneRouteSummary() {
      const url = new URL(window.location.href)
      url.searchParams.set('routeSummary', '1')
      window.open(url.toString(), 'RouteSummaryWindow', 'width=1280,height=760,menubar=no,toolbar=no,location=no')
    },
    focusRouteOnCanvas(row) {
      if (!row) return
      if (row.floor && row.floor !== this.selectedMapFloor) {
        this.selectMapFloor(row.floor.startsWith('2F') ? '2F' : row.floor)
      }
      if (row.zoneId && row.zoneId !== (this.currentZoneObj?.id || '').replace(/-STORAGE$/, '')) {
        this.selectMapZone(row.zoneId)
      }
      this.$nextTick(() => {
        if (row.id) {
          this.editingRouteId = row.id
          this.selectedVertexIdx = -1
        }
        ElMessage.info(`已於平面圖定位【${row.zoneId}】${row.rawName || row.label}`)
      })
    },
    focusRouteFromSummary(row) {
      if (this.isStandaloneSummary && this._routeChannel) {
        this._routeChannel.postMessage({
          type: 'FOCUS_ROUTE',
          row: { id: row.id, floor: row.floor, zoneId: row.zoneId, rawName: row.rawName, label: row.label }
        })
        ElMessage.success(`已通知平面圖視窗定位【${row.zoneId}】${row.rawName || row.label}`)
      } else {
        this.focusRouteOnCanvas(row)
      }
    },
    onTypingWaypointName(wpId, val) {
      const wp = (this.modeSettings.waypoint_nodes || []).find(w => w.id === wpId)
      if (wp) wp.name = val
    },
    async onSaveWaypointField(wpId, field, val) {
      const wp = (this.modeSettings.waypoint_nodes || []).find(w => w.id === wpId)
      if (!wp) return
      wp[field] = val
      await this.persistMotionSettings(`✏️ 已更新點位【${wp.name}】`)
      if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
    },
    async deleteWaypointFromSummary(row) {
      this.modeSettings.waypoint_nodes = (this.modeSettings.waypoint_nodes || []).filter(w => w.id !== row.id)
      await this.persistMotionSettings(`🗑️ 已刪除點位【${row.name}】`)
      if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
    },
    focusWaypointFromSummary(row) {
      if (this.isStandaloneSummary && this._routeChannel) {
        this._routeChannel.postMessage({
          type: 'FOCUS_ROUTE',
          row: { id: null, floor: row.floor, zoneId: row.zoneId, rawName: row.name, label: row.name }
        })
        ElMessage.success(`已通知平面圖視窗切換至【${row.zoneId}】`)
      } else {
        this.focusRouteOnCanvas({ id: null, floor: row.floor, zoneId: row.zoneId, rawName: row.name, label: row.name })
      }
    },
    async alignAllPortalCoordinates() {
      const wps = this.modeSettings.waypoint_nodes || []
      const groups = new Map()
      wps.forEach(wp => {
        const zId = String(wp.zoneId || '').replace(/-STORAGE$/, '')
        const area = zId.split('-').find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''
        const m = String(wp.name || '').match(/(?:往|->|➔|>)\s*([A-D])\s*區?\s*(\d+)?/)
        if (!m || !area) return
        const pair = [area, m[1]].sort().join('-')
        const key = `${wp.floor || ''}|${pair}#${m[2] || ''}`
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key).push(wp)
      })
      let alignedPairs = 0
      groups.forEach(list => {
        if (list.length < 2) return
        const avgX = Number((list.reduce((s, w) => s + Number(w.x || 0), 0) / list.length).toFixed(2))
        const avgY = Number((list.reduce((s, w) => s + Number(w.y || 0), 0) / list.length).toFixed(2))
        list.forEach(w => { w.x = avgX; w.y = avgY })
        alignedPairs++
      })
      if (alignedPairs === 0) return ElMessage.info('沒有找到需要對齊的配對傳送門')
      await this.persistMotionSettings(`⚡ 已自動對齊 ${alignedPairs} 組跨區傳送門座標！`)
      if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
    },
    onToggleStandaloneZoneLock(zoneId, val) {
      this.$emit('toggle-zone-lock', { zoneId, zoneLabel: zoneId, locked: Boolean(val) })
      setTimeout(() => {
        if (this._routeChannel) {
          this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
        }
      }, 300)
    },
    onTypingRouteName(routeId, val) {
      const rt = (this.modeSettings.picking_routes || []).find(r => r.id === routeId)
      if (rt) rt.name = val
    },
    onDblClickRouteLine(rt) {
      if (!this.isSysAdmin || this.mapToolMode === 'DRAW_ROUTE' || this._justDraggedRoute) return
      if (this.isCurrentZoneLocked) {
        return ElMessage.warning('🔒 本區已鎖定，無法編輯路線')
      }
      this.editingRouteId = rt.id
      this.selectedVertexIdx = -1
      ElMessage.info(`已開啟【${this.formatRouteDisplayLabel(rt)}】微調模式（改名稱／順序請至路線統整表）`)
    },
    async deleteEditingRoute() {
      if (!this.canEditCurrentZone || !this.editingRouteId) return
      const rt = this.currentZoneRoutes.find(r => r.id === this.editingRouteId)
      if (!rt) return
      this.modeSettings.picking_routes = (this.modeSettings.picking_routes || []).filter(item => item.id !== rt.id)
      this.editingRouteId = null
      this.selectedVertexIdx = -1
      await this.persistMotionSettings(`🗑️ 已刪除路線【${this.formatRouteDisplayLabel(rt)}】`)
      if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
    },
    shouldShowRouteEndArrow(rt) {
      if (!rt || rt.routeType === 'SHORTCUT' || !Array.isArray(rt.points) || rt.points.length < 2) return false
      const endPt = rt.points[rt.points.length - 1]
      const ex = Number(endPt.x), ey = Number(endPt.y)
      const TOL = 0.45

      const distPtToSeg = (px, py, x1, y1, x2, y2) => {
        const dx = x2 - x1, dy = y2 - y1
        const lenSq = dx * dx + dy * dy
        if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1)
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
      }

      const otherMainRoutes = this.currentZoneRoutes.filter(r => r.id !== rt.id && r.routeType !== 'SHORTCUT')
      return !otherMainRoutes.some(other => {
        const pts = other.points || []
        for (let i = 0; i < pts.length; i++) {
          if (Math.hypot(ex - Number(pts[i].x), ey - Number(pts[i].y)) < TOL) return true
          if (i < pts.length - 1) {
            if (distPtToSeg(ex, ey, Number(pts[i].x), Number(pts[i].y), Number(pts[i + 1].x), Number(pts[i + 1].y)) < TOL) {
              return true
            }
          }
        }
        return false
      })
    },
    async onChangeRouteOrderInSummary(routeId, newOrder) {
      const rt = (this.modeSettings.picking_routes || []).find(r => r.id === routeId)
      if (!rt || rt.routeType === 'SHORTCUT') return
      const cleanOrder = (Number.isFinite(Number(newOrder)) && Number(newOrder) > 0) ? Number(newOrder) : null
      if (rt.order === cleanOrder) return
      rt.order = cleanOrder
      await this.persistMotionSettings(`🔢 已更新【${rt.zoneId}】順序為 #${cleanOrder || '-'}`)
      if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
    },
    async onChangeRouteNameInSummary(routeId, newName) {
      const rt = (this.modeSettings.picking_routes || []).find(r => r.id === routeId)
      if (!rt) return
      const cleanName = String(newName || '').trim()
      if (!cleanName) return
      rt.name = cleanName
      await this.persistMotionSettings(`✏️ 已更新路線名稱為【${cleanName}】`)
      if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
    },
    exportRouteSummaryCsv() {
      const headers = ['路線ID', '樓層', '區域', '順序', '路線名稱', '類型', '長度(m)', '經過儲位數', '經過儲位清單']
      const rows = this.routeSummaryRows.map(r => [
        r.id, r.floor, r.zoneId, r.order || '',
        `"${String(r.rawName || r.label).replace(/"/g, '""')}"`,
        r.typeLabel, r.lengthM, r.isShortcut ? '' : r.rackCount,
        `"${String(r.racksText || '').replace(/"/g, '""')}"`
      ].join(','))
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n')
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `全區路線統整表_${this.routeSummaryFilterFloor}_${this.routeSummaryFilterZone}.csv`
      a.click()
      URL.revokeObjectURL(url)
    },
    triggerImportRouteCsv() {
      if (this.$refs.routeCsvInput) {
        this.$refs.routeCsvInput.value = ''
        this.$refs.routeCsvInput.click()
      }
    },
    async handleImportRouteCsv(e) {
      const file = e.target.files?.[0]
      if (!file) return
      try {
        const text = await file.text()
        const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0)
        if (lines.length < 2) return ElMessage.warning('CSV 內容為空')

        const parseLine = (line) => {
          const res = []
          let cur = '', inQ = false
          for (let i = 0; i < line.length; i++) {
            const ch = line[i]
            if (ch === '"') inQ = !inQ
            else if (ch === ',' && !inQ) { res.push(cur.trim()); cur = '' }
            else cur += ch
          }
          res.push(cur.trim())
          return res
        }

        const headers = parseLine(lines[0]).map(h => h.replace(/^\uFEFF/, ''))
        const idxId = headers.indexOf('路線ID')
        const idxOrder = headers.indexOf('順序')
        const idxName = headers.indexOf('路線名稱')
        if (idxId === -1 || (idxOrder === -1 && idxName === -1)) {
          return ElMessage.error('CSV 缺少必要欄位（路線ID、順序 或 路線名稱），請先匯出 CSV 再修改！')
        }

        const routeMap = new Map((this.modeSettings.picking_routes || []).map(r => [r.id, r]))
        let updated = 0
        for (let i = 1; i < lines.length; i++) {
          const cols = parseLine(lines[i])
          const id = cols[idxId]
          const rt = routeMap.get(id)
          if (!rt) continue
          let changed = false
          if (idxName !== -1 && cols[idxName] !== undefined) {
            const newName = String(cols[idxName]).trim()
            if (newName && rt.name !== newName) { rt.name = newName; changed = true }
          }
          if (idxOrder !== -1 && rt.routeType !== 'SHORTCUT') {
            const rawOrd = cols[idxOrder]
            const newOrd = rawOrd === '' ? null : (Number.isFinite(Number(rawOrd)) && Number(rawOrd) > 0 ? Number(rawOrd) : null)
            if (rt.order !== newOrd) { rt.order = newOrd; changed = true }
          }
          if (changed) updated++
        }

        if (updated === 0) return ElMessage.info('沒有偵測到任何變更')
        await this.persistMotionSettings(`🎉 已成功匯入並更新 ${updated} 條路線的順序與名稱！`)
        if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
      } catch (err) {
        ElMessage.error('匯入 CSV 失敗：' + err.message)
      }
    },
    switchToolMode(val) {
      if (val !== 'SELECT' && this.isCurrentZoneLocked) {
        return ElMessage.warning('🔒 本區已鎖定，無法編輯點位或路線')
      }
      this.mapToolMode = val
      this.drawingHoverPoint = null
      this.editingRouteId = null
      this.selectedVertexIdx = -1
      if (val === 'DRAW_ROUTE' || val === 'PLACE_NODE') this.selectAllLayers()
      if (val === 'DRAW_ROUTE') {
        this.selectRouteDrawType('GENERAL')
      } else if (val === 'PLACE_NODE') {
        this.selectNewNodeType(this.newNodeDraft.type || 'START')
      }
    },
    selectNewNodeType(type) {
      this.newNodeDraft.type = type
      const zPrefix = `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'A'}`
      const defaultNames = {
        START: `${zPrefix} 出發地`,
        PACK_SMALL: `${zPrefix} 小線`,
        PACK_LARGE: `${zPrefix} 大線`,
        STAGING: `${zPrefix} 集貨`,
        CROSS_ZONE: `往${this.currentZoneAreaCode === 'D' ? 'C' : 'D'}區1`,
        ELEVATOR: `${zPrefix} 電梯`
      }
      this.newNodeDraft.name = defaultNames[type] || '新點位'
      this.newNodeDraft.area = this.currentZoneAreaCode || 'A'
      if (type !== 'ELEVATOR') {
        this.newNodeDraft.targetFloors = []
      }
    },
    selectRouteDrawType(routeType) {
      this.drawingRouteDraft.routeType = routeType
      const zPrefix = `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'A'}`
      this.drawingRouteDraft.name = routeType === 'SHORTCUT' ? `${zPrefix} 虛路線` : `${zPrefix} 主路線`
    },
    selectAllLayers() {
      this.visibleLayers = this.layerOptions.map(o => o.value)
    },
    isRouteVisible(rt) {
      if (!rt) return false
      if (this.editingRouteId === rt.id) return true
      const isShortcut = rt.routeType === 'SHORTCUT'
      return isShortcut ? this.visibleLayers.includes('SHORTCUT') : this.visibleLayers.includes('MAIN_ROUTE')
    },
    isWaypointVisible(wp) {
      if (!wp) return false
      if (wp.type === 'CROSS_ZONE' || this.resolvePortalTarget(wp)) return this.visibleLayers.includes('PORTAL')
      if (wp.type === 'ELEVATOR') return this.visibleLayers.includes('ELEVATOR')
      return this.visibleLayers.includes('WAYPOINT')
    },
    onShortcutMouseDown(event) {
      if (event.target.closest('button')) return
      const card = event.currentTarget.closest('.fp-shortcut-card')
      if (!card) return
      const rect = card.getBoundingClientRect()
      this.draggingShortcut = { offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top }
      this.shortcutPos = { x: rect.left, y: rect.top }
      window.addEventListener('mousemove', this.onShortcutMouseMove)
      window.addEventListener('mouseup', this.onShortcutMouseUp)
    },
    onShortcutMouseMove(event) {
      if (!this.draggingShortcut) return
      const nextX = event.clientX - this.draggingShortcut.offsetX
      const nextY = event.clientY - this.draggingShortcut.offsetY
      this.shortcutPos = { x: Math.max(0, Math.min(window.innerWidth - 120, nextX)), y: Math.max(0, Math.min(window.innerHeight - 60, nextY)) }
    },
    onShortcutMouseUp() {
      this.draggingShortcut = null
      window.removeEventListener('mousemove', this.onShortcutMouseMove)
      window.removeEventListener('mouseup', this.onShortcutMouseUp)
    },
    getWaypointIcon,
    getRouteStrokeColor,
    formatRouteDisplayLabel,
    formatRouteSvgPoints(points) { return formatRouteSvgPoints(points, this.currentZoneObj?.pxPerM || 20) },
    isWaypointConnected(wp) { return isWaypointConnected(wp, this.currentZoneRoutes) },
    resolvePortalTarget(wp) { return resolvePortalTarget(wp, this.selectedMapFloor, this.currentZoneObj?.id || '', this.currentZoneAreaCode) },
    calcNodeMotionMetrics(rawGeom, rule) {
      return calcNodeMotionMetrics({
        rawGeom, rule, floorKey: this.currentRuleFloorKey || this.selectedMapFloor,
        zoneId: this.currentZoneObj?.id || '', modeSettings: this.modeSettings, zoneRoutes: this.currentZoneRoutes
      })
    },
    snapDrawingPoint(meterX, meterY, refPt, shiftKey, excludeRouteId = null) {
      const wpSnap = snapToNearbyWaypoint(meterX, meterY, this.currentZoneWaypoints)
      if (wpSnap) return wpSnap
      const otherRoutes = this.currentZoneRoutes.filter(r => r.id !== excludeRouteId)
      let bestNode = null, bestNodeDist = 0.85
      otherRoutes.forEach(rt => {
        (rt.points || []).forEach(p => {
          const d = Math.hypot(Number(p.x) - meterX, Number(p.y) - meterY)
          if (d < bestNodeDist) { bestNodeDist = d; bestNode = { x: Number(p.x), y: Number(p.y) } }
        })
      })
      if (bestNode) return bestNode
      const segSnap = snapToNearbyRouteSegment(meterX, meterY, otherRoutes, 0.85)
      if (segSnap) return segSnap
      return snapOrthoPoint(meterX, meterY, refPt, this.orthoSnapEnabled, shiftKey)
    },
    getRouteMidpoints(rt) {
      const pts = rt?.points || [], mids = []
      for (let i = 0; i < pts.length - 1; i++) {
        mids.push({ insertIdx: i + 1, x: Number(((Number(pts[i].x) + Number(pts[i + 1].x)) / 2).toFixed(2)), y: Number(((Number(pts[i].y) + Number(pts[i + 1].y)) / 2).toFixed(2)) })
      }
      return mids
    },
    getRouteSegmentAngles(rt) {
      const pts = rt?.points || []
      const segs = []
      for (let i = 0; i < pts.length - 1; i++) {
        const dx = Number(pts[i + 1].x) - Number(pts[i].x)
        const dy = Number(pts[i + 1].y) - Number(pts[i].y)
        const len = Math.hypot(dx, dy)
        if (len < 0.2) continue
        let deg = Math.atan2(dy, dx) * (180 / Math.PI)
        if (deg < 0) deg += 180
        const rounded = Number(deg.toFixed(1))
        const isStraight = rounded <= 0.3 || rounded >= 179.7 || Math.abs(rounded - 90) <= 0.3
        const isVertical = Math.abs(dy) >= Math.abs(dx)
        segs.push({
          idx: i,
          x: (Number(pts[i].x) + Number(pts[i + 1].x)) / 2,
          y: (Number(pts[i].y) + Number(pts[i + 1].y)) / 2,
          offsetX: isVertical ? 28 : 0,
          offsetY: isVertical ? 4 : -18,
          deg: rounded,
          isStraight,
          label: `${rounded}°`
        })
      }
      return segs
    },
    async insertRouteVertex(rt, insertIdx, x, y) {
      if (!this.canEditCurrentZone || !rt?.points) return
      rt.points.splice(insertIdx, 0, { x: Number(x), y: Number(y) })
      this.editingRouteId = rt.id
      this.selectedVertexIdx = insertIdx
      await this.persistMotionSettings(`➕ 已於【${this.formatRouteDisplayLabel(rt)}】插入新轉角節點`)
    },
    async removeRouteVertex(rt, pIdx) {
      if (!this.canEditCurrentZone || !rt?.points) return
      if (rt.points.length <= 2) return ElMessage.warning('路線至少需保留 2 個端點，若要移除整條請按上方「刪除此線」。')
      rt.points.splice(pIdx, 1)
      this.editingRouteId = rt.id
      this.selectedVertexIdx = -1
      await this.persistMotionSettings(`🗑️ 已移除【${this.formatRouteDisplayLabel(rt)}】的第 ${pIdx + 1} 個轉角節點`)
    },
    scheduleNudgeSave(msg) {
      if (this._nudgeSaveTimer) clearTimeout(this._nudgeSaveTimer)
      this._nudgeSaveTimer = setTimeout(() => { this._nudgeSaveTimer = null; this.persistMotionSettings(msg) }, 400)
    },
    onGlobalKeyDown(event) {
      if (this.isStandaloneSummary || !this.isSysAdmin || !this.canEditCurrentZone || this.selectedZoneId === 'ALL') return
      const tag = String(event.target?.tagName || '').toUpperCase()
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || event.target?.isContentEditable) return
      if (event.key === 'Escape') {
        this.editingRouteId = null; this.selectedVertexIdx = -1; this.selectedWaypointId = null
        if (this.mapToolMode !== 'SELECT') { this.mapToolMode = 'SELECT'; this.drawingRouteDraft.points = []; this.drawingHoverPoint = null }
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd' && this.editingRouteId) {
        event.preventDefault()
        this.duplicateEditingRoute()
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && this.mapToolMode === 'DRAW_ROUTE') { event.preventDefault(); this.undoLastRoutePoint(); return }
      if ((event.key === 'Delete' || event.key === 'Backspace') && this.editingRouteId && this.selectedVertexIdx >= 0) {
        const rt = this.currentZoneRoutes.find(r => r.id === this.editingRouteId)
        if (rt) { event.preventDefault(); this.removeRouteVertex(rt, this.selectedVertexIdx) }
        return
      }
      const dirMap = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
      if (!dirMap[event.key]) return
      const step = event.shiftKey ? 1.0 : 0.1, dx = dirMap[event.key][0] * step, dy = dirMap[event.key][1] * step
      if (this.editingRouteId) {
        const rt = this.currentZoneRoutes.find(r => r.id === this.editingRouteId)
        if (!rt || !Array.isArray(rt.points)) return
        event.preventDefault()
        if (this.selectedVertexIdx >= 0 && rt.points[this.selectedVertexIdx]) {
          const p = rt.points[this.selectedVertexIdx]
          p.x = Number(Math.max(0, Number(p.x) + dx).toFixed(2)); p.y = Number(Math.max(0, Number(p.y) + dy).toFixed(2))
          this.scheduleNudgeSave(`⌨️ 已微調轉角節點至 (${p.x}m, ${p.y}m)`)
        } else {
          rt.points.forEach(p => { p.x = Number(Math.max(0, Number(p.x) + dx).toFixed(2)); p.y = Number(Math.max(0, Number(p.y) + dy).toFixed(2)) })
          this.scheduleNudgeSave(`⌨️ 已整條平移路線【${this.formatRouteDisplayLabel(rt)}】`)
        }
        return
      }
      if (this.selectedWaypointId) {
        const wp = this.currentZoneWaypoints.find(w => w.id === this.selectedWaypointId)
        if (!wp) return
        event.preventDefault()
        wp.x = Number(Math.max(0, Number(wp.x) + dx).toFixed(2)); wp.y = Number(Math.max(0, Number(wp.y) + dy).toFixed(2))
        this.scheduleNudgeSave(`⌨️ 已微調【${wp.name}】至 (${wp.x}m, ${wp.y}m)`)
      }
    },
    queryCrossZoneWaypointSuggestions(queryString, cb) {
      const zId = (this.currentZoneObj?.id || '').replace(/-STORAGE$/, '')
      const names = Array.from(new Set((this.modeSettings.waypoint_nodes || []).filter(w => w.zoneId !== zId && w.name).map(w => String(w.name).trim())))
      cb((queryString ? names.filter(n => n.toLowerCase().includes(queryString.toLowerCase())) : names).map(n => ({ value: n })))
    },
    undoLastRoutePoint() { this.drawingRouteDraft.points.pop(); if (this.drawingRouteDraft.points.length === 0) this.drawingHoverPoint = null },
    async persistMotionSettings(successMsg) {
      try {
        await axios.post('/api/storage-accuracy/mode-settings/save', { settings: this.modeSettings }, this.adminHeaders)
        if (successMsg) ElMessage.success(successMsg)
      } catch (e) { ElMessage.error('儲存動線設定失敗：' + (e.response?.data?.message || e.message)) }
    },
    async duplicateEditingRoute() {
      if (!this.canEditCurrentZone || !this.editingRouteId) return
      const rt = this.currentZoneRoutes.find(r => r.id === this.editingRouteId)
      if (!rt || !Array.isArray(rt.points) || rt.points.length < 2) return

      const isShortcut = rt.routeType === 'SHORTCUT'
      const nextOrder = isShortcut ? null : (this.currentZoneRoutes.filter(r => r.routeType !== 'SHORTCUT').length + 1)
      const offsetX = -2.0
      const newPoints = rt.points.map(p => ({
        x: Number(Math.max(0, Number(p.x) + offsetX).toFixed(2)),
        y: Number(Math.max(0, Number(p.y)).toFixed(2))
      }))

      const newRoute = { ...rt, id: `rt_${Date.now()}`, order: nextOrder, points: newPoints }
      if (!Array.isArray(this.modeSettings.picking_routes)) this.modeSettings.picking_routes = []
      this.modeSettings.picking_routes.push(newRoute)
      this.editingRouteId = newRoute.id
      this.selectedVertexIdx = -1
      await this.persistMotionSettings(`📋 已複製路線【${this.formatRouteDisplayLabel(newRoute)}】，可直接拖曳或用方向鍵微調位置！`)
      if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
    },
    startBranchFromSelectedVertex() {
      if (!this.canEditCurrentZone || !this.editingRouteId || this.selectedVertexIdx < 0) {
        return ElMessage.warning('請先點擊路線上的任一個黃色圓點（轉角節點）')
      }
      const rt = this.currentZoneRoutes.find(r => r.id === this.editingRouteId)
      const pt = rt?.points?.[this.selectedVertexIdx]
      if (!rt || !pt) return

      const branchType = rt.routeType === 'SHORTCUT' ? 'SHORTCUT' : 'GENERAL'
      const startPt = { x: Number(pt.x), y: Number(pt.y) }

      this.editingRouteId = null
      this.selectedVertexIdx = -1
      this.mapToolMode = 'DRAW_ROUTE'
      this.selectAllLayers()
      this.selectRouteDrawType(branchType)
      this.drawingRouteDraft.points = [startPt]
      this.drawingHoverPoint = startPt
      ElMessage.success(`🌿 已從 (${startPt.x}m, ${startPt.y}m) 開始繪製分支，請直接點擊下一個轉角！`)
    },
    openWaypointEditModal(wp) {
      if (!this.isSysAdmin || !wp) return
      this.waypointEditModal = {
        visible: true, wp, origName: wp.name, type: wp.type, name: wp.name,
        side: wp.side || 'EAST', area: wp.area || this.currentZoneAreaCode || 'A',
        targetFloors: Array.isArray(wp.targetFloors) ? [...wp.targetFloors] : []
      }
    },
    async saveWaypointFromModal() {
      const m = this.waypointEditModal, wp = m.wp
      if (!wp) return
      const newName = String(m.name || '').trim()
      if (!newName) return ElMessage.warning('名稱不可為空白！')
      wp.name = newName
      if (wp.type === 'ELEVATOR') {
        wp.side = m.side || 'EAST'
        wp.area = m.area || 'A'
        wp.targetFloors = Array.isArray(m.targetFloors) ? [...m.targetFloors] : []
      } else if (this.resolvePortalTarget(wp)) {
        wp.type = 'CROSS_ZONE'
      }
      m.visible = false
      await this.persistMotionSettings(`✏️ 已更新標示【${newName}】`)
    },
    async deleteWaypointFromModal() {
      const wp = this.waypointEditModal.wp
      if (!wp) return
      this.modeSettings.waypoint_nodes = (this.modeSettings.waypoint_nodes || []).filter(item => item.id !== wp.id)
      if (this.selectedWaypointId === wp.id) this.selectedWaypointId = null
      this.waypointEditModal.visible = false
      await this.persistMotionSettings(`🗑️ 已移除點位【${wp.name}】`)
    },
    async onClickWaypointPin(wp, event) {
      if (this._justDraggedWp) return
      this.selectedWaypointId = wp.id
      if ((wp.type === 'ELEVATOR' || wp.type === 'CROSS_ZONE' || this.resolvePortalTarget(wp)) && this.previewedWaypoint?.id !== wp.id) {
        this.previewedWaypoint = wp
        this.lockedPreviewRoute = null
        this.activePreviewSegmentIdx = -1
        this.showInspector = true
        this.inspectorTab = 'MOTION'
        ElMessage.info(`已顯示前往【${wp.name}】的預覽路線，再點一次可跳轉／編輯`)
        return
      }
      const portal = this.resolvePortalTarget(wp)
      if (portal && !(event && (event.ctrlKey || event.metaKey))) {
        if (portal.floor !== this.selectedMapFloor) this.selectMapFloor(portal.floor)
        this.selectMapZone(portal.zoneId)
        if (!this.visibleLayers.includes('PORTAL')) this.visibleLayers.push('PORTAL')
        this.$nextTick(() => {
          const matchedWp = (this.currentZoneWaypoints || []).find(item => {
            const back = this.resolvePortalTarget(item)
            if (!back) return false
            return portal.channelNo ? (back.zoneId.includes(portal.fromArea) && back.channelNo === portal.channelNo) : back.zoneId.includes(portal.fromArea)
          })
          if (matchedWp) {
            this.highlightedWaypointId = matchedWp.id
            const el = this.$el?.querySelector?.(`[data-wp-id="${matchedWp.id}"]`)
            if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
            setTimeout(() => { if (this.highlightedWaypointId === matchedWp.id) this.highlightedWaypointId = null }, 2200)
            ElMessage.success(`↪ 已跳轉至【${portal.floor} - ${portal.zoneId}】並定位【${matchedWp.name}】`)
          } else {
            ElMessage.warning(`↪ 已跳轉至【${portal.floor} - ${portal.zoneId}】${portal.channelNo ? `（尚未建立對應的通道 ${portal.channelNo} 標示）` : ''}`)
          }
        })
        return
      }
      if (this.isSysAdmin) this.openWaypointEditModal(wp)
    },
    async finishDrawingRoute() {
      if (this.drawingRouteDraft.points.length < 2) return
      const zId = (this.currentZoneObj?.id || '7F-A').replace(/-STORAGE$/, '')
      if (!Array.isArray(this.modeSettings.picking_routes)) this.modeSettings.picking_routes = []
      const routeName = String(this.drawingRouteDraft.name || `${zId} 主路線`).trim()
      const isShortcut = this.drawingRouteDraft.routeType === 'SHORTCUT'
      const nextOrder = isShortcut ? null : (this.currentZoneRoutes.filter(r => r.routeType !== 'SHORTCUT').length + 1)
      this.modeSettings.picking_routes.push({
        id: `rt_${Date.now()}`, name: routeName, floor: this.currentRuleFloorKey, zoneId: zId,
        routeType: this.drawingRouteDraft.routeType, order: nextOrder,
        color: this.getRouteStrokeColor(this.drawingRouteDraft.routeType), oneWay: !isShortcut, points: [...this.drawingRouteDraft.points]
      })
      this.drawingRouteDraft.points = []
      this.drawingHoverPoint = null
      await this.persistMotionSettings(`🎉 已儲存【${nextOrder ? `#${nextOrder} ` : ''}${routeName}】並自動重算動線距離！`)
      if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
    },
    cancelDrawingRoute() { this.drawingRouteDraft.points = []; this.drawingHoverPoint = null; this.mapToolMode = 'SELECT' },
    async clearCurrentZoneRoutes() {
      const zId = (this.currentZoneObj?.id || '').replace(/-STORAGE$/, '')
      ElMessageBox.confirm('確定要清除本區所有手繪路線與虛路線嗎？', '清除路線確認', { confirmButtonText: '確定清除', cancelButtonText: '取消', type: 'warning' })
        .then(async () => {
          this.modeSettings.picking_routes = (this.modeSettings.picking_routes || []).filter(rt => rt.zoneId !== zId && rt.zoneId !== this.currentZoneObj?.id)
          this.editingRouteId = null; this.selectedVertexIdx = -1
          await this.persistMotionSettings('🧹 已清除本區手繪路線')
          if (this._routeChannel) this._routeChannel.postMessage({ type: 'ROUTES_UPDATED' })
        }).catch(() => {})
    },
    onRouteLineMouseDown(rt, event) {
      if (!this.isSysAdmin || this.mapToolMode === 'DRAW_ROUTE' || event.button !== 0) return
      if (this.editingRouteId && this.editingRouteId !== rt.id && !this.connectedEditingShortcutIds.has(rt.id)) return
      const pt = this.getCanvasUnscaledPoint(event), px = this.currentZoneObj?.pxPerM || 20
      this.draggingRouteLine = { route: rt, startMeterX: Math.max(0, (pt.x - 36) / px), startMeterY: Math.max(0, (pt.y - 36) / px), origPoints: rt.points.map(p => ({ x: Number(p.x), y: Number(p.y) })), moved: false }
    },
    onRouteVertexMouseDown(rt, pIdx, event) {
      if (!this.isSysAdmin || event.button !== 0) return
      this.editingRouteId = rt.id
      this.selectedVertexIdx = pIdx
      this.draggingRouteVertex = { route: rt, index: pIdx, moved: false }
    },
    getCanvasUnscaledPoint(event) {
      const el = this.$refs.fpScaleInner
      if (!el) return { x: 0, y: 0 }
      const rect = el.getBoundingClientRect(), zoom = this.mapZoom || 1
      return { x: (event.clientX - rect.left) / zoom, y: (event.clientY - rect.top) / zoom }
    },
    onWaypointMouseDown(wp, event) {
      if (!this.canEditCurrentZone || event.button !== 0) return
      this.selectedWaypointId = wp.id
      this.draggingWaypoint = { wp, startClientX: event.clientX, startClientY: event.clientY, active: false, lastX: Number(wp.x), lastY: Number(wp.y), linkedRoutes: [], linkedWaypoints: [] }
      this.draggingWaypointMoved = false
    },
    async onCanvasMouseDown(event) {
      if (!this.isSysAdmin || event.button !== 0 || this.selectedZoneId === 'ALL') return
      const pt = this.getCanvasUnscaledPoint(event), px = this.currentZoneObj?.pxPerM || 20
      const meterX = Number(Math.max(0, (pt.x - 36) / px).toFixed(2)), meterY = Number(Math.max(0, (pt.y - 36) / px).toFixed(2))
      if (this.mapToolMode === 'PLACE_NODE') {
        if (!this.canEditCurrentZone) return
        const zId = (this.currentZoneObj?.id || '7F-B').replace(/-STORAGE$/, '')
        if (!Array.isArray(this.modeSettings.waypoint_nodes)) this.modeSettings.waypoint_nodes = []
        const nodeName = String(this.newNodeDraft.name || '').trim() || `${zId} 新點位`
        const newWp = {
          id: `wp_${Date.now()}`, type: this.newNodeDraft.type, name: nodeName, floor: this.currentRuleFloorKey, zoneId: zId,
          side: this.newNodeDraft.type === 'ELEVATOR' ? (this.newNodeDraft.side || 'WEST') : '',
          area: this.newNodeDraft.type === 'ELEVATOR' ? (this.newNodeDraft.area || this.currentZoneAreaCode || 'A') : (this.currentZoneAreaCode || 'B'),
          x: meterX, y: meterY, targetFloors: this.newNodeDraft.type === 'ELEVATOR' ? [...(this.newNodeDraft.targetFloors || [])] : [],
          dwellSec: this.newNodeDraft.type === 'START' ? 0 : 10
        }
        this.modeSettings.waypoint_nodes.push(newWp)
        let mirrorMsg = ''
        const portal = this.resolvePortalTarget(newWp)
        if (portal && portal.zoneId && portal.zoneId !== zId) {
          const reverseName = `往${this.currentZoneAreaCode}區${portal.channelNo || ''}`
          if (!this.modeSettings.waypoint_nodes.some(w => w.zoneId === portal.zoneId && w.name === reverseName)) {
            this.modeSettings.waypoint_nodes.push({ id: `wp_${Date.now() + 1}`, type: 'CROSS_ZONE', name: reverseName, floor: portal.floor || this.currentRuleFloorKey, zoneId: portal.zoneId, x: meterX, y: meterY, targetFloors: [], dwellSec: 0 })
            mirrorMsg = `（並已自動於 ${portal.zoneId} 建立對應傳送門【${reverseName}】）`
          }
        }
        if (newWp.type === 'ELEVATOR' && newWp.targetFloors.length > 0) {
          const sideLabel = newWp.side === 'EAST' ? '東' : '西', areaCode = newWp.area
          let createdCount = 0
          newWp.targetFloors.forEach((tFl, idx) => {
            let targetZoneId = `${tFl}-${areaCode}`
            if (tFl === '2F東') targetZoneId = `2F-E-${areaCode}`
            if (tFl === '2F西') targetZoneId = `2F-W-${areaCode}`
            if (tFl === '3F') targetZoneId = '3F-BC-PICK'
            if (tFl === '4F') targetZoneId = '4F-B'
            if (!this.modeSettings.waypoint_nodes.some(w => w.type === 'ELEVATOR' && w.zoneId === targetZoneId && w.side === newWp.side && w.area === areaCode)) {
              this.modeSettings.waypoint_nodes.push({ id: `wp_${Date.now() + 10 + idx}`, type: 'ELEVATOR', name: `${sideLabel}${areaCode}電梯(往${this.selectedMapFloor})`, floor: tFl, zoneId: targetZoneId, side: newWp.side, area: areaCode, x: meterX, y: meterY, targetFloors: [this.selectedMapFloor], dwellSec: 10 })
              createdCount++
            }
          })
          if (createdCount > 0) mirrorMsg += `（已自動於 ${createdCount} 個目標樓層建立對應電梯）`
        }
        this.mapToolMode = 'SELECT'
        await this.persistMotionSettings(`📍 已於 (${meterX}m, ${meterY}m) 設定【${nodeName}】${mirrorMsg}！`)
        return
      }
      if (this.mapToolMode === 'DRAW_ROUTE') {
        if (!this.canEditCurrentZone) return
        const pts = this.drawingRouteDraft.points
        const snapped = this.snapDrawingPoint(meterX, meterY, pts.length > 0 ? pts[pts.length - 1] : null, event.shiftKey, null)
        pts.push(snapped); this.drawingHoverPoint = snapped
        return
      }
      this.editingRouteId = null; this.selectedVertexIdx = -1; this.selectedWaypointId = null
      this.dragSelect = { active: true, isDraggingBox: false, startX: pt.x, startY: pt.y, currentX: pt.x, currentY: pt.y, appendMode: Boolean(this.mapMultiSelectMode || event.ctrlKey || event.metaKey || event.shiftKey) }
    },
    onCanvasMouseMove(event) {
      if (this.mapToolMode === 'DRAW_ROUTE' && this.drawingRouteDraft.points.length > 0) {
        const pt = this.getCanvasUnscaledPoint(event), px = this.currentZoneObj?.pxPerM || 20
        const meterX = Math.max(0, (pt.x - 36) / px), meterY = Math.max(0, (pt.y - 36) / px)
        const pts = this.drawingRouteDraft.points
        this.drawingHoverPoint = this.snapDrawingPoint(meterX, meterY, pts[pts.length - 1], event.shiftKey, null)
        return
      }
      if (!this.draggingRouteVertex && !this.draggingRouteLine && !this.draggingWaypoint && !this.dragSelect.active) return
      const clientX = event.clientX, clientY = event.clientY, shiftKey = event.shiftKey
      if (this._dragRaf) return
      this._dragRaf = requestAnimationFrame(() => {
        this._dragRaf = null
        if (this.draggingRouteVertex) {
          if (!this.canEditCurrentZone) return
          const pt = this.getCanvasUnscaledPoint({ clientX, clientY }), px = this.currentZoneObj?.pxPerM || 20
          const meterX = Math.max(0, (pt.x - 36) / px), meterY = Math.max(0, (pt.y - 36) / px)
          const { route, index } = this.draggingRouteVertex
          const refPt = index > 0 ? route.points[index - 1] : (route.points[index + 1] || null)
          route.points[index] = this.snapDrawingPoint(meterX, meterY, refPt, shiftKey, route.id)
          this.draggingRouteVertex.moved = true
          return
        }
        if (this.draggingRouteLine) {
          if (!this.canEditCurrentZone) return
          const pt = this.getCanvasUnscaledPoint({ clientX, clientY }), px = this.currentZoneObj?.pxPerM || 20
          const dx = Math.max(0, (pt.x - 36) / px) - this.draggingRouteLine.startMeterX
          const dy = Math.max(0, (pt.y - 36) / px) - this.draggingRouteLine.startMeterY
          if (Math.hypot(dx, dy) > 0.12) {
            this.draggingRouteLine.moved = true
            this.draggingRouteLine.route.points = this.draggingRouteLine.origPoints.map(p => ({ x: Number(Math.max(0, p.x + dx).toFixed(2)), y: Number(Math.max(0, p.y + dy).toFixed(2)) }))
          }
          return
        }
        if (this.draggingWaypoint) {
          const dw = this.draggingWaypoint
          if (!dw.active) {
            if (Math.hypot(clientX - dw.startClientX, clientY - dw.startClientY) < 6) return
            dw.active = true
            const wp = dw.wp, linkedRoutes = [], linkedWpSet = new Set()
            if (!shiftKey) {
              this.currentZoneRoutes.forEach(rt => {
                if (rt.routeType !== 'SHORTCUT' || !rt.points || rt.points.length < 2) return
                if (!rt.points.some(p => Math.hypot(Number(p.x) - Number(wp.x), Number(p.y) - Number(wp.y)) < 0.3)) return
                const otherWps = this.currentZoneWaypoints.filter(other => other.id !== wp.id && rt.points.some(p => Math.hypot(Number(p.x) - Number(other.x), Number(p.y) - Number(other.y)) < 0.3))
                if (otherWps.length > 0) { linkedRoutes.push(rt); otherWps.forEach(ow => linkedWpSet.add(ow)) }
              })
            }
            dw.linkedRoutes = linkedRoutes; dw.linkedWaypoints = Array.from(linkedWpSet)
          }
          const pt = this.getCanvasUnscaledPoint({ clientX, clientY }), px = this.currentZoneObj?.pxPerM || 20
          const newX = Number(Math.max(0, (pt.x - 36) / px).toFixed(2)), newY = Number(Math.max(0, (pt.y - 36) / px).toFixed(2))
          const dx = newX - dw.lastX, dy = newY - dw.lastY
          dw.wp.x = newX; dw.wp.y = newY; dw.lastX = newX; dw.lastY = newY; this.draggingWaypointMoved = true
          dw.linkedWaypoints.forEach(ow => { ow.x = Number(Math.max(0, Number(ow.x) + dx).toFixed(2)); ow.y = Number(Math.max(0, Number(ow.y) + dy).toFixed(2)) })
          dw.linkedRoutes.forEach(rt => { (rt.points || []).forEach(p => { p.x = Number(Math.max(0, Number(p.x) + dx).toFixed(2)); p.y = Number(Math.max(0, Number(p.y) + dy).toFixed(2)) }) })
          const linkedRouteIds = new Set(dw.linkedRoutes.map(r => r.id))
          this.currentZoneRoutes.forEach(rt => {
            if (linkedRouteIds.has(rt.id)) return
            ;(rt.points || []).forEach(p => { if (Math.hypot(Number(p.x) - (newX - dx), Number(p.y) - (newY - dy)) < 0.25) { p.x = newX; p.y = newY } })
          })
          return
        }
        if (this.dragSelect.active) {
          const pt = this.getCanvasUnscaledPoint({ clientX, clientY })
          this.dragSelect.currentX = pt.x; this.dragSelect.currentY = pt.y
          if (!this.dragSelect.isDraggingBox && Math.hypot(pt.x - this.dragSelect.startX, pt.y - this.dragSelect.startY) > 6) this.dragSelect.isDraggingBox = true
        }
      })
    },
    onCanvasMouseUp() {
      if (this.draggingRouteVertex) {
        const { route, moved } = this.draggingRouteVertex; this.draggingRouteVertex = null
        if (moved) { this._justDraggedRoute = true; setTimeout(() => { this._justDraggedRoute = false }, 80); this.persistMotionSettings(`📍 已調整路線【${this.formatRouteDisplayLabel(route)}】長短/轉角`) }
        return
      }
      if (this.draggingRouteLine) {
        const { route, moved } = this.draggingRouteLine; this.draggingRouteLine = null
        if (moved) { this._justDraggedRoute = true; setTimeout(() => { this._justDraggedRoute = false }, 80); this.persistMotionSettings(`↔ 已移動整條路線【${this.formatRouteDisplayLabel(route)}】`) }
        return
      }
      if (this.draggingWaypoint) {
        const wp = this.draggingWaypoint.wp, moved = this.draggingWaypointMoved, linkedCnt = this.draggingWaypoint.linkedRoutes.length
        this.draggingWaypoint = null; this.draggingWaypointMoved = false
        if (moved) {
          this._justDraggedWp = true; setTimeout(() => { this._justDraggedWp = false }, 80)
          this.persistMotionSettings(linkedCnt > 0 ? `📍 已整組連動平移【${wp.name}】及相連的虛路線與傳送門` : `📍 已移動【${wp.name}】至 (${wp.x}m, ${wp.y}m)`)
        }
        return
      }
      if (!this.dragSelect.active) return
      const wasDraggingBox = this.dragSelect.isDraggingBox, box = this.dragBoxRect, appendMode = this.dragSelect.appendMode
      this.dragSelect.active = false; this.dragSelect.isDraggingBox = false
      if (wasDraggingBox) {
        this._justDraggedBox = true; setTimeout(() => { this._justDraggedBox = false }, 60)
        const hitNodes = (this.currentFloorCanvas.nodes || []).filter(n => n.isRack && n.left <= box.right && (n.left + n.width) >= box.left && n.top <= box.bottom && (n.top + n.height) >= box.top)
        this.selectedMapRacks = appendMode ? Array.from(new Map([...this.selectedMapRacks, ...hitNodes].map(r => [r.uid, r])).values()) : hitNodes
        if (this.selectedMapRacks.length > 0) {
          this.showInspector = true
          if (this.mapColorMode !== 'PLANNING_SANDBOX') this.selectedMapRacks.length === 1 ? this.loadSingleRackRule(this.selectedMapRacks[0]) : this.resetMapBatchForm()
        }
      }
    },
    isNodeInDragBox(node) { const box = this.dragBoxRect; return this.dragSelect.isDraggingBox && node.isRack && node.left <= box.right && (node.left + node.width) >= box.left && node.top <= box.bottom && (node.top + node.height) >= box.top },
    aggregateRacksReconcile(rackNodes, roleShort = '', roleHint = '') {
      const nodes = (rackNodes || []).filter(n => n && n.isRack && n.xCode)
      if (nodes.length === 0) return { skuCount: 0, totalPcs: 0, binRows: 0, usedCf: 0, roleShort, roleHint }
      const fl = this.selectedMapFloor, ruleFl = this.currentRuleFloorKey, bySlot = this.report.bySlot || {}, byXRow = this.report.byXRow || {}, hasSlot = this.hasSlotReport
      const skuSet = new Set(), countedBinLayers = new Set(), countedWholeSlots = new Set(), countedWholeXRows = new Set()
      let totalPcs = 0, binRows = 0, usedCf = 0
      nodes.forEach(rk => {
        const xCode = rk.xCode, rawLbl = rk.rawLabel || rk.label
        const bounds = this.getEffectiveYBounds({ xCode, label: rawLbl }), { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ xCode, label: rawLbl })
        if (bounds.hasEffectiveY && hasSlot) {
          for (let y = Math.max(1, bounds.effYStart); y <= Math.min(200, bounds.effYEnd); y++) {
            const st = bySlot[`${fl}|${xCode}|${y}`] || bySlot[`${ruleFl}|${xCode}|${y}`]
            if (!st) continue
            if (hasLayer && st.layerPcs) {
              new Set([...Object.keys(st.layerPcs || {}), ...Object.keys(st.layerCf || {}), ...Object.keys(st.layerSkus || {})]).forEach(lc => {
                if (lc < layerStart || lc > layerEnd || countedBinLayers.has(`${xCode}|${y}|${lc}`)) return
                countedBinLayers.add(`${xCode}|${y}|${lc}`); totalPcs += Number(st.layerPcs?.[lc] || 0); usedCf += Number(st.layerCf?.[lc] || 0)
                if (Array.isArray(st.layerSkus?.[lc])) st.layerSkus[lc].forEach(s => { if (s) skuSet.add(String(s)) })
              })
              const srk = `${xCode}|${y}|${layerStart}~${layerEnd}`; if (!countedWholeSlots.has(srk)) { countedWholeSlots.add(srk); binRows += st.total || 0 }
            } else if (!countedWholeSlots.has(`${xCode}|${y}|ALL`)) {
              countedWholeSlots.add(`${xCode}|${y}|ALL`); totalPcs += Number(st.pcs || 0); usedCf += Number(st.usedCf || 0); binRows += st.total || 0
              if (Array.isArray(st.skus)) st.skus.forEach(s => { if (s) skuSet.add(String(s)) })
            }
          }
        } else {
          const st = byXRow[`${fl}|${xCode}`] || byXRow[`${ruleFl}|${xCode}`]
          if (!st) return
          if (hasLayer && st.layerPcs) {
            new Set([...Object.keys(st.layerPcs || {}), ...Object.keys(st.layerCf || {}), ...Object.keys(st.layerSkus || {})]).forEach(lc => {
              if (lc < layerStart || lc > layerEnd || countedBinLayers.has(`${xCode}|ALL|${lc}`)) return
              countedBinLayers.add(`${xCode}|ALL|${lc}`); totalPcs += Number(st.layerPcs?.[lc] || 0); usedCf += Number(st.layerCf?.[lc] || 0)
              if (Array.isArray(st.layerSkus?.[lc])) st.layerSkus[lc].forEach(s => { if (s) skuSet.add(String(s)) })
            })
            const xrk = `${xCode}|${layerStart}~${layerEnd}`; if (!countedWholeXRows.has(xrk)) { countedWholeXRows.add(xrk); binRows += st.total || 0 }
          } else if (!countedWholeXRows.has(`${xCode}|ALL`)) {
            countedWholeXRows.add(`${xCode}|ALL`); totalPcs += Number(st.pcs || 0); usedCf += Number(st.usedCf || 0); binRows += st.total || 0
            if (Array.isArray(st.skus)) st.skus.forEach(s => { if (s) skuSet.add(String(s)) })
          }
        }
      })
      return { skuCount: skuSet.size, totalPcs: Math.round(totalPcs), binRows, usedCf: Number(usedCf.toFixed(2)), roleShort, roleHint }
    },
    onToggleCurrentZoneLock(val) { if (this.currentZoneObj) this.$emit('toggle-zone-lock', { zoneId: this.currentZoneObj.id, zoneLabel: `${this.selectedMapFloor} ${this.currentZoneObj.label}`, locked: Boolean(val) }) },
    matchesColorModeException(ex, mode = this.mapColorMode) {
      if (!mode || ['DEFAULT', 'CUBIC_HEALTH', 'PLANNING_SANDBOX', 'WALK_DISTANCE'].includes(mode)) return true
      const reason = ex.reason || ''
      if (mode === 'TRADE_TYPE') return reason.includes('借/採不符')
      if (mode === 'FIFO_MIXED') return ex.fifoMixed || reason.includes('FIFO 庫齡混放')
      if (mode === 'CATEGORY') return reason.includes('商品ID專區不符') || reason.includes('專區/區名/大區不符')
      if (mode === 'VOLUME_TYPE') return reason.includes('材積判斷不符')
      if (mode === 'SALES_TIER') return reason.includes('月銷量級距不符')
      if (mode === 'ZONE_ROLE') return reason.includes('關閉中')
      return true
    },
    copyCellText(text, label) {
      const val = String(text || '').trim(); if (!val) return
      if (label === '商品ID' && typeof this.$copySkuId === 'function') { this.$copySkuId(val); return }
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(val).then(() => ElMessage.success(`📋 已複製${label}：${val}`)).catch(() => ElMessage.warning('複製失敗'))
    },
    getCategoryColor(catCode) { return CAT_PALETTE[String(catCode || '').toUpperCase()] || '#047857' },
    async onColorModeChange(val) { if (val === 'PLANNING_SANDBOX') { this.showInspector = true; if ((this.sandboxDemand.categories || []).length === 0) await this.fetchPlanningDemand() } },
    async fetchPlanningDemand() {
      this.sandboxLoading = true
      try { const res = await axios.get('/api/storage-accuracy/planning-demand'); if (res.data?.success) this.sandboxDemand = { categories: res.data.categories || [], zones: res.data.zones || [] } }
      catch (e) { ElMessage.error('載入規劃需求才數失敗：' + (e.response?.data?.message || e.message)) }
      finally { this.sandboxLoading = false }
    },
    getSandboxKeyForRack(rk) {
      const b = this.getEffectiveYBounds({ xCode: rk.xCode, label: rk.rawLabel || rk.label })
      return `${this.currentRuleFloorKey}|${rk.xCode}|${b.hasEffectiveY ? String(b.effYStart).padStart(3, '0') : '001'}~${b.hasEffectiveY ? String(b.effYEnd).padStart(3, '0') : '999'}`
    },
    assignSandboxTargetToSelected() {
      if (!this.sandboxActiveToken || this.selectedMapRacks.length === 0) return
      const next = { ...this.sandboxDraftMap }
      this.selectedMapRacks.forEach(rk => { const base = this.buildRulePayloadForX(rk), key = this.getSandboxKeyForRack(rk); next[key] = { payload: base, isNewRule: !base.id, max_cubic_feet: Number(base.max_cubic_feet || 0), targets: Array.from(new Set([...(next[key]?.targets || base.allowed_targets || []), this.sandboxActiveToken])) } })
      this.sandboxDraftMap = next; ElMessage.success(`已於沙盤將【${this.sandboxActiveLabel}】加入 ${this.selectedMapRacks.length} 段貨架`)
    },
    replaceSandboxTargetOnSelected() {
      if (!this.sandboxActiveToken || this.selectedMapRacks.length === 0) return
      const next = { ...this.sandboxDraftMap }
      this.selectedMapRacks.forEach(rk => { const base = this.buildRulePayloadForX(rk); next[this.getSandboxKeyForRack(rk)] = { payload: base, isNewRule: !base.id, max_cubic_feet: Number(base.max_cubic_feet || 0), targets: [this.sandboxActiveToken] } })
      this.sandboxDraftMap = next; ElMessage.success(`已於沙盤設為僅限【${this.sandboxActiveLabel}】`)
    },
    clearSandboxTargetOnSelected() {
      const next = { ...this.sandboxDraftMap }
      this.selectedMapRacks.forEach(rk => { const base = this.buildRulePayloadForX(rk); next[this.getSandboxKeyForRack(rk)] = { payload: base, isNewRule: !base.id, max_cubic_feet: Number(base.max_cubic_feet || 0), targets: [] } })
      this.sandboxDraftMap = next
    },
    resetSandboxDraft() { this.sandboxDraftMap = {}; ElMessage.info('已重置沙盤推演草稿') },
    commitSandboxToRules() {
      if (this.isCurrentZoneLocked) return ElMessage.warning('🔒 本區已開啟防異動鎖定！')
      const entries = Object.values(this.sandboxDraftMap); if (entries.length === 0) return
      ElMessageBox.confirm(`確定要將沙盤調整的 ${entries.length} 段寫入正式規則嗎？`, '套用沙盤規劃確認', { confirmButtonText: '確定套用', cancelButtonText: '取消', type: 'warning' })
        .then(async () => {
          this.batchSaving = true
          try {
            const payloads = entries.map(ent => ({ ...ent.payload, allowed_targets: [...ent.targets] }))
            for (let i = 0; i < payloads.length; i += 10) await Promise.all(payloads.slice(i, i + 10).map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.adminHeaders)))
            this.sandboxDraftMap = {}; this.$emit('refresh'); ElMessage.success(`🎉 已套用 ${payloads.length} 段！`)
          } catch (e) { ElMessage.error('套用失敗：' + (e.response?.data?.message || e.message)) }
          finally { this.batchSaving = false }
        }).catch(() => {})
    },
    async openSegmentItemsModal(rackObj) {
      const rawLbl = rackObj.rawLabel || rackObj.label, bounds = this.getEffectiveYBounds({ xCode: rackObj.xCode, label: rawLbl })
      const { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ ...rackObj, label: rawLbl }), matchedRule = this.findMatchedRuleForRack(rackObj)
      const y1 = bounds.hasEffectiveY ? String(bounds.effYStart).padStart(3, '0') : '001', y2 = bounds.hasEffectiveY ? String(bounds.effYEnd).padStart(3, '0') : '999'
      const l1 = hasLayer ? layerStart : (matchedRule?.layer_start || 'A'), l2 = hasLayer ? layerEnd : (matchedRule?.layer_end || 'Z')
      this.segmentItemsModal = { visible: true, loading: true, title: `${this.currentRuleFloorKey} - ${rackObj.label || rackObj.xCode} (${y1}~${y2}座 ${l1}~${l2}層)`, keyword: '', onlyFifoMixed: this.mapColorMode === 'FIFO_MIXED', sortKey: 'total_cubic_feet', sortOrder: 'desc', page: 1, pageSize: 50, summary: { itemCount: 0, totalQty: 0, totalCf: 0, fifoMixedCount: 0 }, items: Object.freeze([]) }
      try {
        const res = await axios.get('/api/storage-accuracy/segment-items', { params: { floor: this.currentRuleFloorKey, x_start: rackObj.xCode, x_end: rackObj.xCode, y_start: y1, y_end: y2, layer_start: l1, layer_end: l2 } })
        if (res.data?.success) { this.segmentItemsModal.summary = res.data.summary || { itemCount: 0, totalQty: 0, totalCf: 0, fifoMixedCount: 0 }; this.segmentItemsModal.items = Object.freeze(res.data.items || []) }
      } catch (e) { ElMessage.error('載入商品明細失敗：' + (e.response?.data?.message || e.message)) }
      finally { this.segmentItemsModal.loading = false }
    },
    lookupUnitCf(floor, area, storageType) {
      const st = String(storageType || '').trim(), cat = this.unitCfCatalog; if (!st || !cat) return 0
      const fl = String(floor || '').trim(), ar = String(area || '').trim().toUpperCase(), baseFl = fl.startsWith('2F') ? '2F' : fl
      return cat.exactMap?.[`${fl}|${ar}|${st}`] || cat.exactMap?.[`${baseFl}|${ar}|${st}`] || cat.floorTypeMap?.[`${fl}|${st}`] || cat.floorTypeMap?.[`${baseFl}|${st}`] || cat.globalTypeMap?.[st] || 0
    },
    recalcMapEditCubicFeet() {
      const mG = Math.max(0, Number(this.mapEditRule.rack_grid_count || 0)), sG = this.mapEditRule.hasSubRack ? Math.max(0, Number(this.mapEditRule.sub_rack_grid_count || 0)) : 0
      if (mG > 0 || sG > 0) { const t = Number((mG * this.mapEditMainUnitCf + sG * this.mapEditSubUnitCf).toFixed(1)); if (t > 0) this.mapEditRule.max_cubic_feet = t }
    },
    onToggleMapEditSubRack(val) { if (val && !this.mapEditRule.sub_storage_type) this.mapEditRule.sub_storage_type = 'AGV層架-紙抽'; this.recalcMapEditCubicFeet() },
    evaluateCubicHealth(usedCf, maxCf) {
      const cap = Number(maxCf || 0); if (cap <= 0) return { pct: 0, label: '⚪ 未設定才數上限', badgeClass: 'health-unset', barClass: 'bg-amber', mapClass: 'fp-status-unset' }
      const pct = Number(((Number(usedCf || 0) / cap) * 100).toFixed(1))
      if (pct > Number(this.modeSettings.health_overload_min ?? 100)) return { pct, label: `🔴 超載 (${pct}%)`, badgeClass: 'health-overload', barClass: 'bg-red', mapClass: 'fp-status-err' }
      if (pct >= Number(this.modeSettings.health_tight_min ?? 85)) return { pct, label: `🟠 緊繃 (${pct}%)`, badgeClass: 'health-tight', barClass: 'bg-amber', mapClass: 'fp-status-borrow' }
      if (pct >= Number(this.modeSettings.health_low_max ?? 40)) return { pct, label: `🟢 健康 (${pct}%)`, badgeClass: 'health-ok', barClass: 'bg-green', mapClass: 'fp-status-cat' }
      return { pct, label: `🟡 偏低 (${pct}%)`, badgeClass: 'health-low', barClass: 'bg-amber', mapClass: 'fp-status-buy' }
    },
    getSegmentCountForXCode(xCode) {
      const z = this.currentZoneObj, f = this.currentFloorModule; if (!z || !f || !xCode) return 1
      if (z.meterMode && z.shell) return (f.zoneRacks?.[z.id] || []).filter(r => r.xCode === xCode).length || 1
      if (Array.isArray(z.crop) && Array.isArray(f.i)) { const [rMin, rMax, cMin, cMax] = z.crop; return f.i.filter(([r, c, sr, sc, , code]) => code === xCode && (r + sr) >= rMin && r <= rMax && (c + sc) >= cMin && c <= cMax).length || 1 }
      return 1
    },
    getEffectiveYBounds(rackObj) {
      const xCode = rackObj.xCode, range = this.parseRackYRange(rackObj.rawLabel || rackObj.label, xCode), mRule = this.findMatchedRuleForRack({ xCode, label: rackObj.rawLabel || rackObj.label })
      const rY1 = mRule ? Math.min(parseInt(mRule.y_start || '0', 10), parseInt(mRule.y_end || '999', 10)) : 0, rY2 = mRule ? Math.max(parseInt(mRule.y_start || '0', 10), parseInt(mRule.y_end || '999', 10)) : 999
      const spec = Boolean(mRule && mRule.x_start === mRule.x_end && (rY2 - rY1 < 900)), segCnt = this.getSegmentCountForXCode(xCode)
      if (segCnt <= 1 && spec) return { hasEffectiveY: true, effYStart: rY1, effYEnd: rY2 }
      if (segCnt > 1 && range.hasYRange) return (spec && Math.max(range.yStart, rY1) <= Math.min(range.yEnd, rY2) && Math.abs((rY2 - rY1) - (range.yEnd - range.yStart)) <= 12) ? { hasEffectiveY: true, effYStart: rY1, effYEnd: rY2 } : { hasEffectiveY: true, effYStart: range.yStart, effYEnd: range.yEnd }
      return range.hasYRange ? { hasEffectiveY: true, effYStart: range.yStart, effYEnd: range.yEnd } : (spec ? { hasEffectiveY: true, effYStart: rY1, effYEnd: rY2 } : { hasEffectiveY: false, effYStart: 0, effYEnd: 999 })
    },
    findMatchedRuleForRack(rackObj) {
      const xCode = rackObj.xCode; if (!xCode) return null
      const range = this.parseRackYRange(rackObj.rawLabel || rackObj.label, xCode), ruleFl = this.currentRuleFloorKey, role = this.currentZoneObj?.defaultRole
      const rules = this.rules.filter(r => r.enabled && (r.floor === ruleFl || r.floor === this.selectedMapFloor)).sort((a, b) => ((b.x_start === b.x_end ? 1 : 0) - (a.x_start === a.x_end ? 1 : 0)) || ((b.id || 0) - (a.id || 0)))
      const matchX = (r) => r.x_start === r.x_end ? (r.x_start === xCode || xCode.startsWith(r.x_start)) : (xCode >= r.x_start && xCode <= r.x_end)
      const matchY = (r) => !range.hasYRange || (Math.max(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10)) - Math.min(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10)) >= 900) || (range.yStart <= Math.max(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10)) && range.yEnd >= Math.min(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10)))
      return (role === 'PICK' || role === 'STORAGE') ? (rules.find(r => matchX(r) && matchY(r) && r.zone_role === role) || rules.find(r => matchX(r) && matchY(r) && r.zone_role === 'BOTH') || null) : (rules.find(r => matchX(r) && matchY(r)) || null)
    },
    parseRackYRange(label, xCode) {
      const str = String(label || '').trim().toUpperCase(), cleanX = String(xCode || '').trim().toUpperCase()
      if (cleanX && (str === cleanX || str === `80${cleanX}` || str.startsWith(`80${cleanX} `) || str.startsWith(`${cleanX} `))) return { hasYRange: false, yStart: 0, yEnd: 999, hasLayerRange: false, layerStart: '', layerEnd: '' }
      const mSL = str.match(/^80([A-Z0-9]{3})(\d{3})([A-Z])~([A-Z])$/)
      if (mSL) { const yVal = parseInt(mSL[2], 10); return { hasYRange: true, yStart: yVal, yEnd: yVal, hasLayerRange: true, layerStart: mSL[3] <= mSL[4] ? mSL[3] : mSL[4], layerEnd: mSL[3] <= mSL[4] ? mSL[4] : mSL[3] } }
      const mR = str.match(/80([A-Z0-9]{2,5}?)(\d{2,3})([A-Z])?~(\d{2,3})(?:([A-Z])(?:~([A-Z]))?)?/)
      if (mR) { const n1 = parseInt(mR[2], 10), n2 = parseInt(mR[4], 10), l1 = mR[3] && mR[5] && !mR[6] ? mR[3] : (mR[5] || mR[3] || ''), l2 = mR[3] && mR[5] && !mR[6] ? mR[5] : (mR[6] || l1); return { hasYRange: true, yStart: Math.min(n1, n2), yEnd: Math.max(n1, n2), hasLayerRange: Boolean(l1), layerStart: l1 && l2 ? (l1 <= l2 ? l1 : l2) : '', layerEnd: l1 && l2 ? (l1 <= l2 ? l2 : l1) : '' } }
      const mL = str.match(/80([A-Z0-9]{2,5})([A-Z])~([A-Z])/)
      if (mL) return { hasYRange: false, yStart: 0, yEnd: 999, hasLayerRange: true, layerStart: mL[2] <= mL[3] ? mL[2] : mL[3], layerEnd: mL[2] <= mL[3] ? mL[3] : mL[2] }
      if (cleanX.length <= 3) { const mS = str.match(/^80([A-Z0-9]{3})(\d{2,3})([A-Z])?(?:$|[^A-Z0-9~])/); if (mS) { const yV = parseInt(mS[2], 10); return { hasYRange: true, yStart: yV, yEnd: yV, hasLayerRange: Boolean(mS[3]), layerStart: mS[3] || '', layerEnd: mS[3] || '' } } }
      return { hasYRange: false, yStart: 0, yEnd: 999, hasLayerRange: false, layerStart: '', layerEnd: '' }
    },
    getEffectiveLayerBounds(rackObj) {
      const range = this.parseRackYRange(rackObj.rawLabel || rackObj.label, rackObj.xCode), mRule = this.findMatchedRuleForRack(rackObj)
      if (mRule && (mRule.layer_start || mRule.layer_end)) { const l1 = String(mRule.layer_start || 'A').trim().toUpperCase(), l2 = String(mRule.layer_end || 'Z').trim().toUpperCase(); if (!(l1 === 'A' && l2 === 'Z')) return { hasLayer: true, layerStart: l1 <= l2 ? l1 : l2, layerEnd: l1 <= l2 ? l2 : l1 } }
      if (range.hasLayerRange) return { hasLayer: true, layerStart: range.layerStart, layerEnd: range.layerEnd }
      const role = this.currentZoneObj?.defaultRole
      return (this.currentRuleFloorKey === '4F') ? { hasLayer: false, layerStart: 'A', layerEnd: 'Z' } : (role === 'PICK' ? { hasLayer: true, layerStart: 'A', layerEnd: 'B' } : (role === 'STORAGE' ? { hasLayer: true, layerStart: 'C', layerEnd: this.currentRuleFloorKey === '6F' ? 'C' : 'E' } : { hasLayer: false, layerStart: 'A', layerEnd: 'Z' }))
    },
    filterRackExceptions(rackObj, mode = this.mapColorMode) {
      const xCode = rackObj.xCode, bounds = this.getEffectiveYBounds({ xCode, label: rackObj.rawLabel || rackObj.label }), { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ ...rackObj, label: rackObj.rawLabel || rackObj.label })
      return this.indexedExceptions.filter(ex => (ex.floor === this.selectedMapFloor || ex.floor === this.currentRuleFloorKey || (this.selectedMapFloor === '2F' && ex.floor.startsWith('2F'))) && (ex.xCode === xCode || ex.subXCode === xCode) && (!bounds.hasEffectiveY || ex.yCode <= 0 || (ex.yCode >= bounds.effYStart && ex.yCode <= bounds.effYEnd)) && (!hasLayer || !ex.layerCode || (ex.layerCode >= layerStart && ex.layerCode <= layerEnd)) && this.matchesColorModeException(ex, mode)).map(ex => ex.raw)
    },
    computeSegmentStats(xCode, label, hasSlot = this.hasSlotReport) {
      const fl = this.selectedMapFloor, ruleFl = this.currentRuleFloorKey, bounds = this.getEffectiveYBounds({ xCode, label }), { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ xCode, label }), bySlot = this.report.bySlot || {}
      if (bounds.hasEffectiveY && hasSlot) {
        const skuSet = new Set(), agg = { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, pcs: 0, skuCount: 0, usedCf: 0, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } }
        for (let y = Math.max(1, bounds.effYStart); y <= Math.min(200, bounds.effYEnd); y++) {
          const st = bySlot[`${fl}|${xCode}|${y}`] || bySlot[`${ruleFl}|${xCode}|${y}`]; if (!st) continue
          agg.total += st.total; agg.passed += st.passed; agg.failed += st.failed; agg.borrowCnt += st.borrowCnt; agg.buyCnt += st.buyCnt
          if (hasLayer && st.layerCf) Object.entries(st.layerCf).forEach(([lc, v]) => { if (lc >= layerStart && lc <= layerEnd) agg.usedCf += Number(v || 0) })
          else agg.usedCf += Number(st.usedCf || 0)
          if (hasLayer && st.layerPcs) { Object.entries(st.layerPcs).forEach(([lc, v]) => { if (lc >= layerStart && lc <= layerEnd) agg.pcs += Number(v || 0) }); if (st.layerSkus) Object.entries(st.layerSkus).forEach(([lc, arr]) => { if (lc >= layerStart && lc <= layerEnd && Array.isArray(arr)) arr.forEach(s => skuSet.add(s)) }) }
          else { agg.pcs += Number(st.pcs || 0); if (Array.isArray(st.skus)) st.skus.forEach(s => skuSet.add(s)) }
          Object.entries(st.cats || {}).forEach(([k, v]) => { agg.cats[k] = (agg.cats[k] || 0) + v })
          ;['A', 'B', 'C', 'D'].forEach(t => { agg.tiers[t] += st.tiers?.[t] || 0 })
        }
        agg.usedCf = Number(agg.usedCf.toFixed(2)); agg.pcs = Math.round(agg.pcs); agg.skuCount = skuSet.size
        if (hasLayer) { agg.failed = this.filterRackExceptions({ xCode, label }, 'DEFAULT').length; agg.passed = Math.max(0, agg.total - agg.failed) }
        return agg
      }
      const base = this.report.byXRow?.[`${fl}|${xCode}`] || this.report.byXRow?.[`${ruleFl}|${xCode}`] || null
      if (!base) return null
      let pcs = Number(base.pcs || 0); const skuSet = new Set()
      if (hasLayer && base.layerPcs) { pcs = 0; Object.entries(base.layerPcs).forEach(([lc, v]) => { if (lc >= layerStart && lc <= layerEnd) pcs += Number(v || 0) }); if (base.layerSkus) Object.entries(base.layerSkus).forEach(([lc, arr]) => { if (lc >= layerStart && lc <= layerEnd && Array.isArray(arr)) arr.forEach(s => skuSet.add(s)) }) }
      else if (Array.isArray(base.skus)) base.skus.forEach(s => skuSet.add(s))
      const failed = hasLayer ? this.filterRackExceptions({ xCode, label }, 'DEFAULT').length : base.failed
      return { ...base, pcs: Math.round(pcs), skuCount: skuSet.size, failed, passed: Math.max(0, base.total - failed) }
    },
    getSubOptionsByType(t) { return t === 'GROUP' ? (this.modeSettings.sku_groups || []).filter(g => g?.name).map(g => ({ value: `GROUP:${g.name}`, label: `${g.name} (${(g.skus || []).length}品)` })) : (t === 'ZONE' ? (this.lookupOptions.zones || []).map(z => ({ value: z.token, label: z.label })) : (t === 'CAT' ? (this.lookupOptions.categories || []).map(c => ({ value: c.token, label: c.label })) : [])) },
    detectTargetType(targets) { const f = String((Array.isArray(targets) && targets[0]) || ''); return f.startsWith('GROUP:') ? 'GROUP' : (f.startsWith('ZONE:') ? 'ZONE' : (f.startsWith('CAT:') ? 'CAT' : 'NONE')) },
    formatTargetToken(tok) { const s = String(tok || ''); if (s.startsWith('GROUP:')) return `🏷️ ${s.slice(6)}`; if (s.startsWith('ZONE:')) { const [c, n] = s.slice(5).split('|'); return c && n ? `區:${c}-${n}` : `區:${c || n}` } if (s.startsWith('CAT:')) { const [c, n] = s.slice(4).split('|'); return c && n ? `大區:${c}-${n}` : `大區:${c || n}` } return s },
    selectMapFloor(fl) { this.lockedPreviewRoute = null; this.activePreviewSegmentIdx = -1; this.previewedWaypoint = null; this.selectedMapFloor = fl; this.selectedMapRacks = []; this.selectedZoneId = FLOOR_MODULES[fl]?.zones?.[0]?.id || ''; this.mapZoom = 1.15; this.mapToolMode = 'SELECT'; this.drawingHoverPoint = null; this.editingRouteId = null; this.selectedVertexIdx = -1; this.selectedWaypointId = null },
    selectMapZone(zId) { this.lockedPreviewRoute = null; this.activePreviewSegmentIdx = -1; this.previewedWaypoint = null; this.selectedZoneId = zId; this.selectedMapRacks = []; this.mapToolMode = 'SELECT'; this.drawingHoverPoint = null; this.editingRouteId = null; this.selectedVertexIdx = -1; this.selectedWaypointId = null },
    clearMapSelection() { this.lockedPreviewRoute = null; this.activePreviewSegmentIdx = -1; this.previewedWaypoint = null; this.selectedMapRacks = [] },
    selectAllRacksInZone() { if (!this.isSysAdmin) return; this.selectedMapRacks = Array.from(new Map((this.currentFloorCanvas.nodes || []).filter(n => n.isRack).map(r => [r.uid || `${r.xCode}|${r.label}`, r])).values()); if (this.selectedMapRacks.length > 0) this.showInspector = true; if (this.mapColorMode !== 'PLANNING_SANDBOX') this.selectedMapRacks.length === 1 ? this.loadSingleRackRule(this.selectedMapRacks[0]) : this.resetMapBatchForm() },
    openRackExceptionDialog(target) { const rk = typeof target === 'object' ? target : { xCode: target, label: target }; this.rackExceptionTitle = `${this.currentRuleFloorKey} - ${rk.label || rk.xCode}`; this.rackExceptionList = this.filterRackExceptions(rk, this.mapColorMode); this.showRackExceptionModal = true },
    handleRackClick(node, event) {
      if (this._justDraggedBox) return
      this.lockedPreviewRoute = null
      this.activePreviewSegmentIdx = -1
      this.previewedWaypoint = null
      this.showInspector = true
      if (this.isSysAdmin && (this.mapMultiSelectMode || event.ctrlKey || event.metaKey || event.shiftKey)) { const idx = this.selectedMapRacks.findIndex(r => r.uid === node.uid); idx !== -1 ? this.selectedMapRacks.splice(idx, 1) : this.selectedMapRacks.push(node) }
      else this.selectedMapRacks = [node]
      if (this.mapColorMode !== 'PLANNING_SANDBOX') this.selectedMapRacks.length === 1 ? this.loadSingleRackRule(this.selectedMapRacks[0]) : this.resetMapBatchForm()
    },
    resetMapBatchForm() { this.mapBatchForm = { storage_type: 'KEEP', zone_role: 'KEEP', applyGridCounts: false, rack_grid_count: 0, hasSubRack: false, sub_storage_type: 'AGV層架-紙抽', sub_rack_grid_count: 0, applyMaxCubicFeet: false, max_cubic_feet: 60, applyLength: false, rack_length_m: 20, applyWalkDist: false, walk_distance_m: 0, applyRoundTripSec: false, round_trip_sec: 0, allowed_trade: 'KEEP', target_type: 'KEEP', allowed_targets: [], applyVolumes: false, allowed_volumes: [], applyTiers: false, allowed_sales_tiers: [] } },
    buildRulePayloadForX(rackNode) {
      const node = typeof rackNode === 'object' ? rackNode : { xCode: rackNode, label: rackNode }, xCode = node.xCode, range = this.parseRackYRange(node.rawLabel || node.label, xCode)
      const ruleFl = this.currentRuleFloorKey, role = this.currentZoneObj?.defaultRole, defaultRole = role || 'PICK', isSplit = role === 'PICK' || role === 'STORAGE'
      const exactRule = this.rules.filter(r => (r.floor === ruleFl || r.floor === this.selectedMapFloor) && r.x_start === xCode && r.x_end === xCode && (!isSplit || r.zone_role === role || r.zone_role === 'BOTH')).find(r => !range.hasYRange || (Math.min(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10)) === range.yStart && Math.max(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10)) === range.yEnd))
      if (exactRule) return { ...exactRule, area: exactRule.area || this.currentZoneAreaCode, storage_type: exactRule.storage_type || '', zone_role: exactRule.zone_role || defaultRole, rack_length_m: Number(exactRule.rack_length_m || 20), walk_distance_m: Number(exactRule.walk_distance_m || 0), round_trip_sec: Math.round(Number(exactRule.round_trip_sec || 0)), max_cubic_feet: Number(exactRule.max_cubic_feet || 0), rack_grid_count: Number(exactRule.rack_grid_count || 0), hasSubRack: Boolean(exactRule.sub_storage_type && Number(exactRule.sub_rack_grid_count || 0) > 0), sub_storage_type: exactRule.sub_storage_type || 'AGV層架-紙抽', sub_rack_grid_count: Number(exactRule.sub_rack_grid_count || 0), target_type: this.detectTargetType(exactRule.allowed_targets), allowed_targets: [...(exactRule.allowed_targets || [])], allowed_volumes: [...(exactRule.allowed_volumes || [])], allowed_sales_tiers: [...(exactRule.allowed_sales_tiers || [])] }
      return { id: null, zone_name: `${node.label || xCode + ' 排'}`, floor: ruleFl, storage_type: '', area: this.currentZoneAreaCode, x_start: xCode, x_end: xCode, y_start: range.hasYRange ? String(range.yStart).padStart(3, '0') : '001', y_end: range.hasYRange ? String(range.yEnd).padStart(3, '0') : '999', layer_start: 'A', layer_end: 'Z', zone_role: defaultRole, rack_length_m: 20, walk_distance_m: 0, round_trip_sec: 0, max_cubic_feet: 0, rack_grid_count: 0, hasSubRack: false, sub_storage_type: 'AGV層架-紙抽', sub_rack_grid_count: 0, allowed_trade: 'ALL', target_type: 'NONE', allowed_targets: [], allowed_volumes: [], allowed_sales_tiers: [], enabled: true }
    },
    loadSingleRackRule(node) { this.mapEditRule = this.buildRulePayloadForX(node) },
    async saveMapRackRule() {
      if (!this.canEditCurrentZone) return ElMessage.warning('🔒 本區已鎖定或無權限')
      this.batchSaving = true
      try {
        const payload = { ...this.mapEditRule, walk_distance_m: Number(this.mapEditRule.walk_distance_m || 0), round_trip_sec: Math.round(Number(this.mapEditRule.round_trip_sec || 0)), sub_storage_type: this.mapEditRule.hasSubRack ? (this.mapEditRule.sub_storage_type || '') : '', sub_rack_grid_count: this.mapEditRule.hasSubRack ? Number(this.mapEditRule.sub_rack_grid_count || 0) : 0, allowed_targets: this.mapEditRule.target_type === 'NONE' ? [] : [...(this.mapEditRule.allowed_targets || [])] }
        await axios.post('/api/storage-accuracy/rules/save', { rule: payload }, this.adminHeaders)
        ElMessage.success(`🎉 已儲存【${payload.floor} - ${payload.zone_name || payload.x_start}】設定！`); this.$emit('refresh')
      } catch (e) { ElMessage.error('儲存規則失敗：' + (e.response?.data?.message || e.message)) }
      finally { this.batchSaving = false }
    },
    async saveMapBatchRules() {
      if (!this.canEditCurrentZone) return ElMessage.warning('🔒 本區已鎖定或無權限')
      const f = this.mapBatchForm; this.batchSaving = true
      try {
        const payloads = this.selectedMapRacks.map(rk => {
          const base = this.buildRulePayloadForX(rk)
          if (f.storage_type !== 'KEEP') base.storage_type = f.storage_type
          if (f.zone_role !== 'KEEP') base.zone_role = f.zone_role
          if (f.applyGridCounts) { base.rack_grid_count = Number(f.rack_grid_count || 0); base.sub_storage_type = f.hasSubRack ? (f.sub_storage_type || '') : ''; base.sub_rack_grid_count = f.hasSubRack ? Number(f.sub_rack_grid_count || 0) : 0 }
          else if (f.applyMaxCubicFeet) { base.rack_grid_count = 0; base.sub_storage_type = ''; base.sub_rack_grid_count = 0; base.max_cubic_feet = f.max_cubic_feet }
          if (f.applyLength) base.rack_length_m = f.rack_length_m
          if (f.applyWalkDist) base.walk_distance_m = Number(f.walk_distance_m || 0)
          if (f.applyRoundTripSec) base.round_trip_sec = Math.round(Number(f.round_trip_sec || 0))
          if (f.allowed_trade !== 'KEEP') base.allowed_trade = f.allowed_trade
          if (f.target_type === 'NONE') base.allowed_targets = []; else if (['GROUP', 'ZONE', 'CAT'].includes(f.target_type)) base.allowed_targets = [...f.allowed_targets]
          if (f.applyVolumes) base.allowed_volumes = [...f.allowed_volumes]
          if (f.applyTiers) base.allowed_sales_tiers = [...f.allowed_sales_tiers]
          return base
        })
        for (let i = 0; i < payloads.length; i += 10) await Promise.all(payloads.slice(i, i + 10).map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.adminHeaders)))
        ElMessage.success(`🎉 已成功批次套用至 ${payloads.length} 段貨架！`); this.$emit('refresh')
      } catch (e) { ElMessage.error('批次套用失敗：' + (e.response?.data?.message || e.message)) }
      finally { this.batchSaving = false }
    }
  }
}
</script>

<style scoped>
.tab-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
.standalone-summary-page { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #0f172a; border: 1px solid #334155; border-radius: 8px; overflow: hidden; }
.standalone-summary-header { padding: 10px 14px; background: #1e293b; border-bottom: 1px solid #334155; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.compact-fp-toolbar { padding: 6px 10px !important; gap: 6px !important; flex-shrink: 0; }
.fp-single-bar, .fp-bar-group { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.fp-route-tool-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; background: rgba(15, 23, 42, 0.92); padding: 5px 10px; border-radius: 6px; border: 1px dashed #38bdf8; }
.fp-route-svg-layer { position: absolute; left: 0; top: 0; pointer-events: none; z-index: 15; }
.fp-route-hit-area { pointer-events: stroke; cursor: pointer; }
text.fp-route-hit-area { pointer-events: auto; }
.fp-waypoint-pin { position: absolute; transform: translate(-50%, -50%); z-index: 30; padding: 3px 8px; border-radius: 12px; font-size: 11px; font-weight: bold; white-space: nowrap; cursor: grab; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.65); transition: transform 0.12s ease; }
.fp-waypoint-pin:hover { transform: translate(-50%, -50%) scale(1.1); z-index: 35; }
.fp-waypoint-pin.is-dragging-wp { transition: none !important; cursor: grabbing !important; z-index: 45; box-shadow: 0 0 12px rgba(250, 204, 21, 0.9); }
.fp-waypoint-pin.is-selected-wp { outline: 2px solid #38bdf8; box-shadow: 0 0 12px rgba(56, 189, 248, 0.85); z-index: 40; }
.fp-waypoint-pin.is-highlighted-wp { z-index: 50; outline: 3px solid #facc15; animation: wpPulseGlow 0.55s ease-in-out 4; }
@keyframes wpPulseGlow {
  0%, 100% { transform: translate(-50%, -50%) scale(1); box-shadow: 0 0 8px rgba(250, 204, 21, 0.7); }
  50% { transform: translate(-50%, -50%) scale(1.22); box-shadow: 0 0 22px rgba(250, 204, 21, 1); }
}
.wp-connected-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 6px #4ade80; margin-right: 4px; vertical-align: middle; }
.wp-type-START { background: #15803d; border: 1.5px solid #4ade80; color: #ffffff; }
.wp-type-PACK_SMALL { background: #b45309; border: 1.5px solid #facc15; color: #ffffff; }
.wp-type-PACK_LARGE { background: #c2410c; border: 1.5px solid #fb923c; color: #ffffff; }
.wp-type-STAGING { background: #0369a1; border: 1.5px solid #38bdf8; color: #ffffff; }
.wp-type-CROSS_ZONE { background: #7c3aed; border: 1.5px solid #c4b5fd; color: #ffffff; }
.wp-type-ELEVATOR { background: #0f766e; border: 1.5px solid #2dd4bf; color: #ffffff; }
.fp-shortcut-card { position: fixed; left: 14px; bottom: 14px; z-index: 999; background: rgba(15, 23, 42, 0.92); border: 1px solid #38bdf8; border-radius: 8px; padding: 8px 12px; font-size: 11.5px; color: #e2e8f0; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55); min-width: 245px; }
.sc-title { display: flex; justify-content: space-between; align-items: center; font-weight: bold; color: #38bdf8; margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px solid #334155; }
.sc-close { background: transparent; border: none; color: #94a3b8; font-size: 15px; cursor: pointer; line-height: 1; }
.sc-close:hover { color: #f87171; }
.sc-row { display: flex; align-items: center; gap: 5px; line-height: 1.85; }
.fp-shortcut-card kbd { background: #1e293b; border: 1px solid #475569; border-radius: 4px; padding: 0 5px; font-size: 10.5px; color: #fde047; font-family: monospace; }
.zone-reconcile-pill { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 6px; background: rgba(14, 165, 233, 0.14); border: 1px solid rgba(56, 189, 248, 0.45); color: #e2e8f0; font-size: 11.5px; font-weight: bold; white-space: nowrap; }
.pill-sep { color: #475569; font-weight: normal; }
.zone-lock-box { display: inline-flex; align-items: center; gap: 6px; padding: 2px 8px; border-radius: 6px; border: 1px solid #475569; background: #1e293b; color: #cbd5e1; }
.zone-lock-box.is-locked { background: rgba(239, 68, 68, 0.16); border-color: rgba(239, 68, 68, 0.55); color: #fca5a5; }
.rack-mini-cap-bar { position: absolute; left: 1px; right: 1px; bottom: 1px; height: 3px; background: rgba(15, 23, 42, 0.75); border-radius: 2px; overflow: hidden; pointer-events: none; }
.rack-mini-cap-fill { height: 100%; }
.fp-legend { display: flex; align-items: center; gap: 10px; font-size: 12px; color: #1e293b; font-weight: 500; flex-wrap: wrap; }
.leg-item { display: inline-flex; align-items: center; gap: 5px; }
.leg-dot { width: 11px; height: 11px; border-radius: 3px; display: inline-block; }
.dot-buy { background: #2563eb; border: 1px solid #60a5fa; }
.dot-borrow { background: #d97706; border: 1px solid #fbbf24; }
.dot-cat { background: #059669; border: 1px solid #34d399; }
.dot-closed { background: #334155; border: 1px dashed #94a3b8; }
.dot-err { background: #dc2626; border: 1px solid #f87171; }
.dot-stair { background: repeating-linear-gradient(180deg, rgba(245, 158, 11, 0.38) 0px, rgba(245, 158, 11, 0.38) 2px, transparent 2px, transparent 4px); border: 1px solid #f59e0b; }
.dot-elev { background: rgba(20, 184, 166, 0.28); border: 1px solid #2dd4bf; }
.fp-zoom-controls { display: flex; align-items: center; gap: 4px; }
.fp-workspace { flex: 1; min-height: 0; overflow: hidden; display: grid; grid-template-columns: 1fr 340px; gap: 10px; }
.fp-workspace.sandbox-wide { grid-template-columns: 1fr 375px; }
.fp-workspace.inspector-hidden { grid-template-columns: 1fr; }
.reopen-inspector-btn { position: absolute; top: 12px; right: 16px; z-index: 45; background: rgba(30, 41, 59, 0.95); border: 1px solid #38bdf8; color: #38bdf8; font-size: 12px; font-weight: bold; padding: 7px 12px; border-radius: 8px; cursor: pointer; }
.fp-canvas-wrapper { position: relative; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.fp-canvas-scroll { flex: 1; background: #090e1a; border: 1px solid #334155; border-radius: 8px; overflow: auto; position: relative; }
.fp-canvas, .fp-scale-inner { position: relative; user-select: none; }
.fp-scale-inner.is-lasso-active { cursor: crosshair; }
.fp-lasso-box { position: absolute; background: rgba(250, 204, 21, 0.16); border: 2px dashed #facc15; pointer-events: none; z-index: 50; }
.compass-widget { position: absolute; top: 12px; right: 16px; z-index: 40; background: rgba(15, 23, 42, 0.9); border: 1px solid #38bdf8; border-radius: 10px; padding: 6px 10px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.compass-ring { position: relative; width: 82px; height: 64px; display: flex; align-items: center; justify-content: center; }
.cmp-dir { position: absolute; font-size: 10px; font-weight: bold; color: #94a3b8; white-space: nowrap; }
.cmp-east { color: #facc15; }
.cmp-top { top: 0; left: 50%; transform: translateX(-50%); }
.cmp-bottom { bottom: 0; left: 50%; transform: translateX(-50%); }
.cmp-left { left: 0; top: 50%; transform: translateY(-50%); }
.cmp-right { right: 0; top: 50%; transform: translateY(-50%); }
.compass-needle { font-size: 16px; color: #facc15; font-weight: bold; line-height: 1; transition: transform 0.25s ease; }
.needle-up { transform: rotate(0deg); }
.needle-right { transform: rotate(90deg); }
.compass-caption { font-size: 10px; color: #38bdf8; font-weight: bold; }
.edge-east-banner { position: absolute; background: rgba(250, 204, 21, 0.14); border: 1px dashed rgba(250, 204, 21, 0.6); color: #fde047; font-size: 11px; font-weight: bold; display: flex; align-items: center; justify-content: center; border-radius: 4px; pointer-events: none; }
.edge-top { top: 4px; left: 34px; right: 34px; height: 22px; }
.edge-right { top: 34px; bottom: 34px; right: 4px; width: 24px; writing-mode: vertical-rl; }
.fp-zone-svg-outline { position: absolute; overflow: visible; pointer-events: none; z-index: 1; }
.fp-struct-col { position: absolute; width: 10px; height: 10px; background: #020617; border: 1.5px solid #94a3b8; z-index: 6; pointer-events: none; }
.fp-node { position: absolute; box-sizing: border-box; border-radius: 3px; display: flex; align-items: center; justify-content: center; overflow: hidden; user-select: none; z-index: 2; }
.fp-landmark-node { background: rgba(51, 65, 85, 0.35); border: 1px dashed #475569; color: #94a3b8; font-size: 11px; font-weight: bold; pointer-events: none; }
.fp-room-stair {
  background: repeating-linear-gradient(
    180deg,
    rgba(245, 158, 11, 0.24) 0px,
    rgba(245, 158, 11, 0.24) 2px,
    rgba(120, 53, 15, 0.22) 2px,
    rgba(120, 53, 15, 0.22) 10px
  ) !important;
  border: 1.5px solid #f59e0b !important;
  color: #fde68a !important;
}
.fp-room-elevator {
  background: rgba(15, 118, 110, 0.22) !important;
  border: 1.5px solid #2dd4bf !important;
  color: #99f6e4 !important;
}
.fp-room-elev-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0; }
.fp-room-badge-txt { position: relative; z-index: 1; background: rgba(15, 23, 42, 0.78); padding: 2px 6px; border-radius: 4px; font-size: 10.5px; }
.fp-rack-node { cursor: pointer; font-size: 10px; font-weight: bold; color: #ffffff; transition: left 0.18s ease, top 0.18s ease, width 0.18s ease, height 0.18s ease; }
.fp-rack-node:hover { z-index: 20; transform: scale(1.12); box-shadow: 0 0 10px rgba(56, 189, 248, 0.85); }
.fp-selected { outline: 2px solid #facc15 !important; box-shadow: 0 0 10px rgba(250, 204, 21, 0.8); z-index: 25; }
.fp-status-unset { background: #1e293b; border: 1px solid #64748b; color: #cbd5e1; }
.fp-status-buy { background: #1d4ed8; border: 1px solid #60a5fa; }
.fp-status-borrow { background: #b45309; border: 1px solid #fbbf24; }
.fp-status-cat { background: #047857; border: 1px solid #34d399; }
.fp-status-closed { background: repeating-linear-gradient(45deg, #1e293b, #1e293b 4px, #334155 4px, #334155 8px); border: 1px dashed #94a3b8; color: #94a3b8; }
.fp-status-err { background: #b91c1c; border: 1px solid #f87171; }
.fp-node-txt { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; padding: 0 2px; }
.fp-vertical-txt { writing-mode: vertical-rl; text-orientation: mixed; }
.text-blue { color: #38bdf8; } .text-green { color: #4ade80; } .text-yellow { color: #facc15; } .text-dim { color: #94a3b8; } .font-bold { font-weight: bold; }
</style>