<!-- frontend/src/components/storage/StorageFloorplanTab.vue -->
<template>
  <div class="tab-content" v-loading="loading || batchSaving || sandboxLoading">
    <div class="panel-card fp-toolbar compact-fp-toolbar">
      <!-- 單行緊湊主工具列 -->
      <div class="fp-single-bar">
        <div class="fp-bar-group">
          <el-select v-model="selectedMapFloor" size="mini" style="width: 82px;" @change="selectMapFloor">
            <el-option v-for="fl in ['2F', '3F', '4F', '6F', '7F', '8F']" :key="fl" :label="`🏢 ${fl}`" :value="fl" />
          </el-select>

          <el-select v-model="selectedZoneId" size="mini" style="width: 175px;" @change="selectMapZone">
            <el-option
              v-for="z in formattedFloorZones"
              :key="z.id"
              :label="`${zoneLocks[z.id] ? '🔒 ' : ''}${z.shortBtnLabel}`"
              :value="z.id"
            />
          </el-select>

          <div
            v-if="currentZoneObj"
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

          <el-select v-if="isSysAdmin" v-model="mapToolMode" size="mini" style="width: 165px;" @change="onMapToolModeChange">
            <el-option label="🖱️ 選取／框選貨架" value="SELECT" />
            <el-option label="📍 放置出發/出貨/集貨" value="PLACE_NODE" />
            <el-option label="✏️ 繪製撿貨路線" value="DRAW_ROUTE" />
          </el-select>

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
                <span class="leg-item"><i class="leg-dot dot-cat"></i> 撿貨區 / 健康 / T1黃金(&lt;60s)</span>
                <span class="leg-item"><i class="leg-dot dot-buy"></i> 僅限「採」/ 庫區 / T2黃金(60~119s)</span>
                <span class="leg-item"><i class="leg-dot dot-borrow"></i> 僅限「借」/ 緊繃 / T3一般(120~179s)</span>
                <span class="leg-item"><i class="leg-dot dot-err"></i> 異常 / 超載 / T4遠端(≥180s)</span>
                <span class="leg-item"><i class="leg-dot dot-closed"></i> 🚫 關閉中</span>
              </div>
            </div>
          </el-popover>
        </div>

        <div class="fp-bar-group">
          <div v-if="currentZoneObj" class="zone-reconcile-pill" :title="currentZoneReconcileStats.roleHint">
            <span>📊 <strong class="text-blue">{{ currentZoneReconcileStats.skuCount.toLocaleString() }}</strong>項</span>
            <span class="pill-sep">/</span>
            <span><strong class="text-yellow">{{ currentZoneReconcileStats.totalPcs.toLocaleString() }}</strong>PCS</span>
          </div>

          <div class="fp-zoom-controls">
            <el-button size="mini" @click="mapZoom = Math.max(0.5, Number((mapZoom - 0.15).toFixed(2)))">－</el-button>
            <span class="font-bold" style="font-size: 11.5px; min-width: 38px; text-align: center;">{{ Math.round(mapZoom * 100) }}%</span>
            <el-button size="mini" @click="mapZoom = Math.min(2.2, Number((mapZoom + 0.15).toFixed(2)))">＋</el-button>
          </div>
        </div>
      </div>

      <!-- 動線編輯工具列 -->
      <div v-if="isSysAdmin && mapToolMode !== 'SELECT'" class="fp-route-tool-bar">
        <template v-if="mapToolMode === 'PLACE_NODE'">
          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
            <el-select v-model="newNodeDraft.type" size="mini" style="width: 132px;" @change="onMapToolModeChange('PLACE_NODE')">
              <el-option label="🚩 撿貨出發地" value="START" />
              <el-option label="🏁 小線出貨區" value="PACK_SMALL" />
              <el-option label="📦 大線出貨區" value="PACK_LARGE" />
              <el-option label="📥 集貨場地" value="STAGING" />
              <el-option label="🛗 電梯接駁點" value="ELEVATOR" />
            </el-select>
            <el-autocomplete
              v-model="newNodeDraft.name"
              :fetch-suggestions="queryCrossZoneWaypointSuggestions"
              size="mini"
              placeholder="點位名稱（如：往C區3 或選其他區同名接駁點）..."
              style="width: 245px;"
              clearable
            />
            <span class="text-yellow" style="font-size: 11.5px; font-weight: bold;">👆 點擊平面圖放置標記（放好後可拖曳調整）</span>
            <el-button size="mini" plain @click="mapToolMode = 'SELECT'">完成返回</el-button>
          </div>
        </template>

        <template v-else-if="mapToolMode === 'DRAW_ROUTE'">
          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
            <el-select v-model="drawingRouteDraft.routeType" size="mini" style="width: 138px;" @change="onDrawingRouteTypeChange">
              <el-option label="小線撿貨主路線" value="SMALL" />
              <el-option label="大線撿貨主路線" value="LARGE" />
              <el-option label="✂️ 橫向穿越通道" value="SHORTCUT" />
              <el-option label="補貨上架路線" value="REPLENISH" />
              <el-option label="通用主路線" value="GENERAL" />
            </el-select>
            <el-input v-model="drawingRouteDraft.name" size="mini" placeholder="路線或通道名稱..." style="width: 155px;" />
            <el-checkbox v-model="orthoSnapEnabled" size="mini" border title="開啟後自動對齊水平與垂直，畫出90度筆直線段（按住Shift可畫斜線）">
              📐 正交拉直
            </el-checkbox>
            <el-checkbox v-model="autoWideAisle" size="mini" border title="讓所有貨架自動瘦身，把空間讓給走道方便畫線">
              🔍 寬走道
            </el-checkbox>
            <span class="text-yellow" style="font-size: 11.5px; font-weight: bold;">
              👆 點擊轉角（靠近接駁點自動吸附｜已點 {{ drawingRouteDraft.points.length }} 點）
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
      <div v-if="isSysAdmin && editingRouteId" class="fp-route-tool-bar" style="border-color: #facc15; background: rgba(113, 63, 18, 0.35);">
        <span class="text-yellow" style="font-size: 12px; font-weight: bold;">
          ✏️ 正在調整路線轉角：請拖曳黃色圓點微調單一轉角（靠近接駁點自動吸附），或按住線段整條平移
        </span>
        <el-button size="mini" type="success" @click="editingRouteId = null">✔ 完成調整</el-button>
      </div>
    </div>

    <div class="fp-workspace" :class="{ 'inspector-hidden': !showInspector, 'sandbox-wide': mapColorMode === 'PLANNING_SANDBOX' && showInspector }">
      <div class="fp-canvas-wrapper">
        <button
          v-if="!showInspector"
          type="button"
          class="reopen-inspector-btn"
          @click="showInspector = true"
        >
          ◀ 展開右側面板
        </button>

        <div
          class="compass-widget"
          :style="{ right: !showInspector ? '145px' : '16px' }"
          :title="isEastRightOrientation ? '目前視角：東側碼頭朝右、北側(A區)朝上' : '目前視角：東側碼頭朝上、北側(A區)朝左'"
        >
          <div class="compass-ring">
            <span class="cmp-dir cmp-top" :class="{ 'cmp-east': !isEastRightOrientation }">
              {{ isEastRightOrientation ? '北 (A)' : '東 (碼頭)' }}
            </span>
            <span class="cmp-dir cmp-bottom">
              {{ isEastRightOrientation ? '南 (D)' : '西' }}
            </span>
            <span class="cmp-dir cmp-left">
              {{ isEastRightOrientation ? '西' : '北 (A)' }}
            </span>
            <span class="cmp-dir cmp-right" :class="{ 'cmp-east': isEastRightOrientation }">
              {{ isEastRightOrientation ? '東 (碼頭)' : '南 (D)' }}
            </span>
            <div class="compass-needle" :class="isEastRightOrientation ? 'needle-right' : 'needle-up'">
              ▲
            </div>
          </div>
          <div class="compass-caption">
            {{ isEastRightOrientation ? '東側朝右（橫向）' : '東側朝上（夾層）' }}
          </div>
        </div>

        <div class="fp-canvas-scroll">
          <div
            class="fp-canvas"
            :style="{
              width: `${currentFloorCanvas.width * mapZoom}px`,
              height: `${currentFloorCanvas.height * mapZoom}px`
            }"
          >
            <div
              ref="fpScaleInner"
              class="fp-scale-inner"
              :class="{ 'is-lasso-active': dragSelect.isDraggingBox || mapToolMode !== 'SELECT' }"
              :style="{
                width: `${currentFloorCanvas.width}px`,
                height: `${currentFloorCanvas.height}px`,
                transform: `scale(${mapZoom})`,
                transformOrigin: 'top left'
              }"
              @mousedown.left="onCanvasMouseDown"
            >
              <div
                class="edge-east-banner"
                :class="isEastRightOrientation ? 'edge-right' : 'edge-top'"
              >
                ▶ 東側碼頭方向（{{ currentZoneObj?.label || '' }}｜柱心距 12m）
              </div>

              <svg
                v-if="currentFloorCanvas.outerFrame"
                class="fp-zone-svg-outline"
                :style="{
                  left: `${currentFloorCanvas.outerFrame.left}px`,
                  top: `${currentFloorCanvas.outerFrame.top}px`,
                  width: `${currentFloorCanvas.outerFrame.width}px`,
                  height: `${currentFloorCanvas.outerFrame.height}px`
                }"
                :viewBox="`0 0 ${currentFloorCanvas.outerFrame.width} ${currentFloorCanvas.outerFrame.height}`"
              >
                <polygon
                  :points="currentFloorCanvas.outerFrame.points"
                  fill="rgba(15, 23, 42, 0.35)"
                  stroke="#64748b"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
                <g v-for="(dv, dIdx) in currentFloorCanvas.dividers" :key="`dv-${dIdx}`">
                  <line
                    :x1="dv.x1"
                    :y1="dv.y1"
                    :x2="dv.x2"
                    :y2="dv.y2"
                    stroke="#38bdf8"
                    stroke-width="2"
                    stroke-dasharray="6,4"
                  />
                  <text
                    :x="dv.x1"
                    :y="14"
                    fill="#38bdf8"
                    font-size="11"
                    font-weight="bold"
                    text-anchor="middle"
                  >
                    {{ dv.label }}
                  </text>
                </g>
              </svg>

              <div
                v-for="(col, cIdx) in currentFloorCanvas.columns"
                :key="`col-${cIdx}`"
                class="fp-struct-col"
                :style="{ left: `${col.left}px`, top: `${col.top}px` }"
                :title="col.title"
              ></div>

              <div
                v-for="(node, idx) in currentFloorCanvas.nodes"
                :key="node.uid || idx"
                class="fp-node"
                :class="[
                  node.isRack ? 'fp-rack-node' : 'fp-landmark-node',
                  node.statusClass,
                  node.isRack && (selectedRackUidSet.has(node.uid) || (dragSelect.isDraggingBox && isNodeInDragBox(node))) ? 'fp-selected' : ''
                ]"
                :style="{
                  left: `${node.left}px`,
                  top: `${node.top}px`,
                  width: `${node.width}px`,
                  height: `${node.height}px`,
                  background: node.customBg || undefined
                }"
                :title="node.tooltip"
                @click="node.isRack && mapToolMode === 'SELECT' && handleRackClick(node, $event)"
              >
                <span class="fp-node-txt" :class="{ 'fp-vertical-txt': node.isVertical }">
                  {{ node.shortLabel }}
                </span>
                <div
                  v-if="node.isRack && mapColorMode === 'PLANNING_SANDBOX' && node.capPct !== null"
                  class="rack-mini-cap-bar"
                >
                  <div
                    class="rack-mini-cap-fill"
                    :style="{
                      width: `${Math.min(100, node.capPct)}%`,
                      background: node.capPct > 100 ? '#f87171' : (node.capPct >= (modeSettings.health_tight_min ?? 85) ? '#facc15' : '#4ade80')
                    }"
                  ></div>
                </div>
              </div>

              <!-- ✏️ 本區手繪撿貨路線折線層（點擊改名/調順序/調轉角/刪除、拖曳整條平移、單獨拉轉角） -->
              <svg
                v-if="currentZoneRoutes.length > 0 || drawingRouteDraft.points.length > 0"
                class="fp-route-svg-layer"
                :style="{ width: `${currentFloorCanvas.width}px`, height: `${currentFloorCanvas.height}px` }"
                :viewBox="`0 0 ${currentFloorCanvas.width} ${currentFloorCanvas.height}`"
              >
                <defs>
                  <marker id="fpRouteArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#38bdf8" />
                  </marker>
                  <marker id="fpRouteArrowSmall" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#facc15" />
                  </marker>
                  <marker id="fpRouteArrowLarge" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#fb923c" />
                  </marker>
                </defs>

                <!-- 已儲存的撿貨路線與橫向穿越通道 -->
                <g v-for="rt in currentZoneRoutes" :key="rt.id">
                  <!-- 透明加粗感應線：點擊編輯、按住左鍵整條平移 -->
                  <polyline
                    :points="formatRouteSvgPoints(rt.points)"
                    fill="none"
                    stroke="transparent"
                    stroke-width="14"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="fp-route-hit-area"
                    @mousedown.left.stop="onRouteLineMouseDown(rt, $event)"
                    @click.stop="onClickRouteLine(rt)"
                  >
                    <title>路線【{{ formatRouteDisplayLabel(rt) }}】｜點擊改名/調順序/調轉角/刪除｜按住拖曳整條平移</title>
                  </polyline>

                  <polyline
                    :points="formatRouteSvgPoints(rt.points)"
                    fill="none"
                    :stroke="editingRouteId === rt.id ? '#facc15' : getRouteStrokeColor(rt.routeType)"
                    :stroke-width="editingRouteId === rt.id ? 4.2 : (rt.routeType === 'SHORTCUT' ? 3.5 : 3.2)"
                    :stroke-dasharray="rt.routeType === 'SHORTCUT' ? '5,4' : undefined"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    :marker-end="rt.routeType === 'SHORTCUT' ? undefined : (rt.routeType === 'SMALL' ? 'url(#fpRouteArrowSmall)' : (rt.routeType === 'LARGE' ? 'url(#fpRouteArrowLarge)' : 'url(#fpRouteArrow)'))"
                  />

                  <!-- 轉角節點：編輯模式下放大變黃色並可單獨拖曳微調 -->
                  <circle
                    v-for="(pt, pIdx) in rt.points"
                    :key="`${rt.id}-p-${pIdx}`"
                    :cx="36 + pt.x * (currentZoneObj?.pxPerM || 20)"
                    :cy="36 + pt.y * (currentZoneObj?.pxPerM || 20)"
                    :r="editingRouteId === rt.id ? 6.5 : 3.5"
                    :fill="editingRouteId === rt.id ? '#facc15' : getRouteStrokeColor(rt.routeType)"
                    stroke="#0f172a"
                    :stroke-width="editingRouteId === rt.id ? 2 : 1.2"
                    :class="editingRouteId === rt.id ? 'fp-route-vertex-handle' : ''"
                    @mousedown.left.stop="editingRouteId === rt.id && onRouteVertexMouseDown(rt, pIdx, $event)"
                  >
                    <title v-if="editingRouteId === rt.id">按住拖曳調整第 {{ pIdx + 1 }} 個轉角（靠近接駁點自動吸附）</title>
                  </circle>

                  <text
                    v-if="rt.points.length >= 2"
                    :x="36 + ((rt.points[0].x + rt.points[1].x) / 2) * (currentZoneObj?.pxPerM || 20)"
                    :y="30 + ((rt.points[0].y + rt.points[1].y) / 2) * (currentZoneObj?.pxPerM || 20)"
                    :fill="editingRouteId === rt.id ? '#facc15' : getRouteStrokeColor(rt.routeType)"
                    font-size="11"
                    font-weight="bold"
                    text-anchor="middle"
                    class="fp-route-hit-area"
                    @mousedown.left.stop="onRouteLineMouseDown(rt, $event)"
                    @click.stop="onClickRouteLine(rt)"
                  >
                    {{ formatRouteDisplayLabel(rt) }}
                  </text>
                </g>

                <!-- 正在繪製中的路線預覽 -->
                <g v-if="drawingRouteDraft.points.length > 0">
                  <polyline
                    :points="formatRouteSvgPoints(drawingPreviewPoints)"
                    fill="none"
                    :stroke="drawingRouteDraft.routeType === 'SHORTCUT' ? '#e879f9' : '#4ade80'"
                    stroke-width="3"
                    stroke-dasharray="6,4"
                    :marker-end="drawingRouteDraft.routeType === 'SHORTCUT' ? undefined : 'url(#fpRouteArrow)'"
                  />
                  <circle
                    v-for="(pt, pIdx) in drawingRouteDraft.points"
                    :key="`draft-p-${pIdx}`"
                    :cx="36 + pt.x * (currentZoneObj?.pxPerM || 20)"
                    :cy="36 + pt.y * (currentZoneObj?.pxPerM || 20)"
                    r="4.5"
                    :fill="drawingRouteDraft.routeType === 'SHORTCUT' ? '#e879f9' : '#4ade80'"
                    stroke="#0f172a"
                    stroke-width="1.5"
                  />
                  <text
                    v-if="drawingHoverSegmentLabel && drawingHoverPoint"
                    :x="36 + drawingHoverPoint.x * (currentZoneObj?.pxPerM || 20) + 10"
                    :y="36 + drawingHoverPoint.y * (currentZoneObj?.pxPerM || 20) - 8"
                    fill="#fde047"
                    font-size="11"
                    font-weight="bold"
                  >
                    {{ drawingHoverSegmentLabel }}
                  </text>
                </g>
              </svg>

              <!-- 📍 本區動線節點標記（拖曳移動連動路線端點、左鍵傳送定位＋高亮、右鍵改名/刪除） -->
              <div
                v-for="wp in currentZoneWaypoints"
                :key="wp.id"
                :data-wp-id="wp.id"
                class="fp-waypoint-pin"
                :class="[
                  `wp-type-${wp.type}`,
                  {
                    'is-dragging-wp': draggingWaypoint && draggingWaypoint.id === wp.id,
                    'is-portal-wp': Boolean(resolvePortalTarget(wp)),
                    'is-highlighted-wp': highlightedWaypointId === wp.id
                  }
                ]"
                :style="{
                  left: `${36 + wp.x * (currentZoneObj?.pxPerM || 20)}px`,
                  top: `${36 + wp.y * (currentZoneObj?.pxPerM || 20)}px`
                }"
                :title="resolvePortalTarget(wp)
                  ? `${getWaypointIcon(wp.type)} ${wp.name}${isWaypointConnected(wp) ? ' [已連接路線]' : ''}｜點擊直接跳轉至【${resolvePortalTarget(wp).floor} - ${resolvePortalTarget(wp).zoneId}${resolvePortalTarget(wp).channelNo ? ' 通道 ' + resolvePortalTarget(wp).channelNo : ''}】｜拖曳移動｜右鍵改名/移除`
                  : `${getWaypointIcon(wp.type)} ${wp.name}${isWaypointConnected(wp) ? ' [已連接路線]' : ''} (${wp.x}m, ${wp.y}m)｜按住拖曳移動、輕點或右鍵改名/移除`"
                @mousedown.left.stop="onWaypointMouseDown(wp, $event)"
                @click.stop="onClickWaypointPin(wp, $event)"
                @contextmenu.prevent.stop="confirmDeleteWaypoint(wp)"
              >
                <span>
                  <template v-if="isWaypointConnected(wp)">🔗 </template>
                  {{ getWaypointIcon(wp.type) }} {{ wp.name }}
                  <template v-if="resolvePortalTarget(wp)"> ↗</template>
                </span>
              </div>

              <div
                v-if="dragSelect.isDraggingBox"
                class="fp-lasso-box"
                :style="dragBoxStyle"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- 右側面板 -->
      <div v-if="showInspector" class="panel-card fp-inspector">
        <div class="panel-head row-between">
          <span>
            <template v-if="mapColorMode === 'PLANNING_SANDBOX'">📐 規劃模擬沙盤（大區＋FIFO才數）</template>
            <template v-else>{{ selectedMapRacks.length > 1 ? `⚡ 批次設定已選取 (${selectedMapRacks.length} 段)` : (canEditCurrentZone ? '🔎 儲位屬性與規則設定' : '🔒 儲位屬性與規則檢視（已鎖定）') }}</template>
          </span>
          <button
            type="button"
            class="hide-inspector-btn"
            title="隱藏右側面板以放大平面圖"
            @click="showInspector = false"
          >
            收合 ▶
          </button>
        </div>

        <!-- ==================== A. 規劃模擬模式專屬沙盤面板 ==================== -->
        <div v-if="mapColorMode === 'PLANNING_SANDBOX'" class="fp-inspector-body">
          <div v-if="isCurrentZoneLocked" class="locked-banner-tip">
            🔒 本區目前處於「防異動鎖定」狀態，僅供沙盤試算，若要「套用為正式規則」請先於上方解除鎖定。
          </div>
          <div class="insp-stat-card" style="border-color: #38bdf8;">
            <div class="row-between" style="margin-bottom: 6px;">
              <span class="insp-sub-title" style="margin: 0;">1️⃣ 選擇要規劃的大區／小區</span>
              <el-radio-group v-model="sandboxLevel" size="mini">
                <el-radio-button label="CAT">大區</el-radio-button>
                <el-radio-button label="ZONE">小區</el-radio-button>
              </el-radio-group>
            </div>
            <el-input
              v-model="sandboxKeyword"
              size="mini"
              placeholder="搜尋大區或小區代碼/名稱..."
              clearable
              style="margin-bottom: 6px;"
            />
            <div class="sandbox-demand-list">
              <div
                v-for="item in sandboxDemandRows"
                :key="item.token"
                class="sandbox-demand-item"
                :class="{ active: sandboxActiveToken === item.token }"
                @click="sandboxActiveToken = (sandboxActiveToken === item.token ? '' : item.token)"
              >
                <div class="row-between">
                  <span style="display: inline-flex; align-items: center; gap: 5px; font-weight: bold; font-size: 12px;">
                    <i class="cat-color-dot" :style="{ background: getCategoryColor(item.catCode) }"></i>
                    {{ item.label }}
                  </span>
                  <span style="font-size: 11px;" :class="item.unassignedCf > 0 ? 'text-yellow' : 'text-green'">
                    {{ item.unassignedCf > 0 ? `尚缺 ${item.unassignedCf} 才` : '✔ 已足額' }}
                  </span>
                </div>
                <div style="font-size: 11px; color: #94a3b8; margin-top: 3px; display: flex; justify-content: space-between;">
                  <span>FIFO需求：<strong>{{ item.fifoRequiredCf }}</strong> 才 ({{ item.requiredSlots }}格)</span>
                  <span>已配：<strong class="text-blue">{{ item.allocatedCapCf }}</strong> 才</span>
                </div>
              </div>
            </div>
          </div>

          <div class="insp-rule-form">
            <div class="insp-sub-title">2️⃣ 指派至平面圖選取貨架（已選 {{ selectedMapRacks.length }} 段）</div>
            <div v-if="selectedMapRacks.length === 0" class="text-dim" style="font-size: 11.5px; line-height: 1.5;">
              請在左側平面圖<strong>點擊或左鍵拖曳框選</strong>目標貨架，即可將上方選取的大區／小區指派進來並試算才數。
            </div>
            <div v-else style="display: flex; flex-direction: column; gap: 6px;">
              <div style="font-size: 11.5px; color: #cbd5e1;">
                已選貨架總上限才數：<strong class="text-blue">{{ selectedRacksTotalCapCf }} 才</strong>
              </div>
              <el-button
                size="mini"
                type="primary"
                :disabled="!sandboxActiveToken"
                @click="assignSandboxTargetToSelected"
              >
                ➕ 將【{{ sandboxActiveLabel || '請先在上方選大區' }}】加入這 {{ selectedMapRacks.length }} 段
              </el-button>
              <el-button
                size="mini"
                type="warning"
                plain
                :disabled="!sandboxActiveToken"
                @click="replaceSandboxTargetOnSelected"
              >
                🔄 僅限放【{{ sandboxActiveLabel || '請先選大區' }}】（覆蓋原條件）
              </el-button>
              <el-button
                size="mini"
                type="danger"
                plain
                @click="clearSandboxTargetOnSelected"
              >
                🧹 清空這 {{ selectedMapRacks.length }} 段的沙盤指派
              </el-button>
            </div>
          </div>

          <div class="insp-stat-card" style="background: rgba(15, 23, 42, 0.9);">
            <div class="insp-sub-title">3️⃣ 沙盤推演操作</div>
            <div style="font-size: 11.5px; color: #cbd5e1; margin-bottom: 8px;">
              目前沙盤已調整段數：<strong class="text-yellow">{{ Object.keys(sandboxDraftMap).length }}</strong> 段
            </div>
            <div style="display: flex; gap: 6px;">
              <el-button
                size="mini"
                plain
                style="flex: 1;"
                :disabled="Object.keys(sandboxDraftMap).length === 0"
                @click="resetSandboxDraft"
              >
                ↩️ 重置沙盤
              </el-button>
              <el-button
                v-if="isSysAdmin"
                size="mini"
                type="success"
                style="flex: 1;"
                :disabled="Object.keys(sandboxDraftMap).length === 0 || isCurrentZoneLocked"
                :loading="batchSaving"
                @click="commitSandboxToRules"
              >
                💾 套用為正式規則
              </el-button>
            </div>
          </div>
        </div>

        <!-- ==================== B. 一般模式右側面板 ==================== -->
        <template v-else>
          <div v-if="selectedMapRacks.length === 0" class="fp-inspector-empty">
            <div style="font-size: 28px; margin-bottom: 8px;">👆</div>
            <div>目前檢視：<strong>{{ selectedMapFloor }} {{ currentZoneObj?.label }}</strong></div>
            <div v-if="isCurrentZoneLocked" class="locked-banner-tip" style="margin-top: 10px; text-align: left;">
              🔒 本區已開啟「防異動鎖定」，平面圖與規則總表皆鎖定保護中；若需修改請先於上方工具列關閉鎖定。
            </div>
            <div class="text-dim" style="font-size: 12px; margin-top: 8px; line-height: 1.6;">
              • <strong>單段設定 / 存放健康度 / 動線時間</strong>：點擊任一貨架，於右側檢視或微調<br />
              <template v-if="canEditCurrentZone">
                • <strong>拖曳框選多排</strong>：直接在平面圖上<strong>按住滑鼠左鍵圈選</strong>多段貨架，即可一次批次設定格數、行走距離與規則！
              </template>
            </div>
          </div>

          <!-- 單段檢視 / 設定 -->
          <div v-else-if="selectedMapRacks.length === 1" class="fp-inspector-body">
            <div class="insp-title-box">
              <div class="text-blue font-bold" style="font-size: 15px;">
                {{ currentRuleFloorKey }}<span v-if="currentZoneAreaCode"> ({{ currentZoneAreaCode }}區)</span> - {{ selectedMapRacks[0].xCode }} 排
              </div>
              <div class="text-dim" style="font-size: 11px;">完整標示：{{ selectedMapRacks[0].label }}</div>
              <div style="font-size: 11.5px; color: #fde047; margin-top: 3px; font-weight: bold;">
                🚶 動線距離：{{ selectedRackMotion.roundTripM }} m ｜ ⏱️ 預估時間：{{ selectedRackMotion.roundTripSec }} 秒（{{ selectedRackMotion.tier }}）
              </div>
            </div>

            <div class="insp-stat-card">
              <div class="row-between" style="margin-bottom: 6px; gap: 4px;">
                <div class="insp-sub-title" style="margin: 0;">📦 目前該段庫存與才數</div>
                <div style="display: flex; align-items: center; gap: 4px; flex-wrap: wrap;">
                  <el-button
                    size="mini"
                    type="primary"
                    plain
                    @click="openSegmentItemsModal(selectedMapRacks[0])"
                  >
                    📦 檢視商品
                  </el-button>
                  <el-button
                    v-if="selectedRackFilteredExceptions.length > 0"
                    size="mini"
                    type="danger"
                    @click="openRackExceptionDialog(selectedMapRacks[0])"
                  >
                    🚨 異常商品 ({{ selectedRackFilteredExceptions.length }})
                  </el-button>
                </div>
              </div>
              <div v-if="selectedRackStats.total === 0 && Number(mapEditRule.max_cubic_feet || 0) <= 0" class="text-dim" style="font-size: 12px;">
                尚無庫存資料
              </div>
              <div v-else class="insp-stat-grid">
                <div>總儲位數：<strong>{{ selectedRackStats.total }}</strong></div>
                <div>準確率：<strong :class="selectedRackFilteredExceptions.length > 0 ? 'text-red' : 'text-green'">{{ selectedRackStats.accuracyPct }}%</strong></div>
                <div>「借」筆數：<strong class="text-yellow">{{ selectedRackStats.borrowCnt }}</strong></div>
                <div>「採」筆數：<strong class="text-blue">{{ selectedRackStats.buyCnt }}</strong></div>
                <div>品項數：<strong class="text-blue">{{ selectedRackStats.skuCount }} 項</strong></div>
                <div>總庫存：<strong class="text-yellow">{{ selectedRackStats.pcs.toLocaleString() }} PCS</strong></div>

                <div style="grid-column: span 2; background: #1e293b; border: 1px solid #334155; border-radius: 5px; padding: 6px 8px; margin: 2px 0;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                    <span style="font-size: 11.5px; color: #cbd5e1; font-weight: bold;">📐 存放才數：</span>
                    <span style="font-size: 12px; font-weight: bold; color: #38bdf8;">
                      {{ selectedRackStats.usedCf }} / {{ Number(mapEditRule.max_cubic_feet || 0) > 0 ? `${mapEditRule.max_cubic_feet} 才` : '未設定上限' }}
                    </span>
                  </div>
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 11.5px; color: #cbd5e1; font-weight: bold;">🩺 存放健康度：</span>
                    <span class="health-pill" :class="selectedRackHealth.badgeClass">
                      {{ selectedRackHealth.label }}
                    </span>
                  </div>
                  <div v-if="Number(mapEditRule.max_cubic_feet || 0) > 0" class="st-bar-wrap" style="margin-top: 5px; height: 6px;">
                    <div
                      class="st-bar"
                      :class="selectedRackHealth.barClass"
                      :style="{ width: `${Math.min(100, selectedRackHealth.pct)}%` }"
                    ></div>
                  </div>
                </div>

                <div style="grid-column: span 2; font-size: 11px; color: #cbd5e1;">
                  主要大區：{{ selectedRackStats.topCatsText }}
                </div>
                <div style="grid-column: span 2; font-size: 11px; color: #fde047;">
                  月銷分佈：A級({{ selectedRackStats.tiers?.A || 0 }}) / B級({{ selectedRackStats.tiers?.B || 0 }}) / C級({{ selectedRackStats.tiers?.C || 0 }}) / D級({{ selectedRackStats.tiers?.D || 0 }})
                </div>
              </div>
            </div>

            <div v-if="canEditCurrentZone" class="insp-rule-form">
              <div class="insp-sub-title">⚙️ 設定【{{ selectedMapRacks[0].label }}】屬性與規則</div>

              <div style="margin-bottom: 8px;">
                <label class="m-lbl">🏷️ 儲位標示（同步顯示於平面圖）：</label>
                <el-input v-model="mapEditRule.zone_name" size="mini" placeholder="例如：80E08排-B區" />
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
                <div>
                  <label class="m-lbl">Y軸起點 (座)：</label>
                  <el-input v-model="mapEditRule.y_start" size="mini" placeholder="001" />
                </div>
                <div>
                  <label class="m-lbl">Y軸終點 (座)：</label>
                  <el-input v-model="mapEditRule.y_end" size="mini" placeholder="999" />
                </div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
                <div>
                  <label class="m-lbl">層別起點：</label>
                  <el-input v-model="mapEditRule.layer_start" size="mini" placeholder="A" />
                </div>
                <div>
                  <label class="m-lbl">層別終點：</label>
                  <el-input v-model="mapEditRule.layer_end" size="mini" placeholder="Z" />
                </div>
              </div>

              <div class="rack-calc-box" style="margin-bottom: 8px;">
                <div class="row-between" style="margin-bottom: 6px;">
                  <span style="font-size: 11.5px; font-weight: bold; color: #38bdf8;">🗄️ 層架規格與格數換算</span>
                  <el-checkbox v-model="mapEditRule.hasSubRack" size="mini" @change="onToggleMapEditSubRack">
                    ＋混合層架
                  </el-checkbox>
                </div>

                <label class="m-lbl">主儲位類型：</label>
                <el-select
                  v-model="mapEditRule.storage_type"
                  filterable
                  allow-create
                  clearable
                  size="mini"
                  placeholder="選擇儲位類型..."
                  style="width: 100%; margin-bottom: 6px;"
                  @change="recalcMapEditCubicFeet"
                >
                  <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
                </el-select>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; align-items: center;">
                  <div>
                    <label class="m-lbl">主格數 (板)：</label>
                    <el-input-number
                      v-model="mapEditRule.rack_grid_count"
                      :min="0"
                      :max="9999"
                      size="mini"
                      style="width: 100%;"
                      @change="recalcMapEditCubicFeet"
                    />
                  </div>
                  <div class="unit-cf-hint">
                    單格：<strong>{{ mapEditMainUnitCf > 0 ? `${mapEditMainUnitCf}才` : '未定義' }}</strong>
                  </div>
                </div>

                <div v-if="mapEditRule.hasSubRack" style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #334155;">
                  <label class="m-lbl">混合副儲位類型（如紙抽）：</label>
                  <el-select
                    v-model="mapEditRule.sub_storage_type"
                    filterable
                    allow-create
                    clearable
                    size="mini"
                    placeholder="選擇副儲位類型..."
                    style="width: 100%; margin-bottom: 6px;"
                    @change="recalcMapEditCubicFeet"
                  >
                    <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
                  </el-select>

                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; align-items: center;">
                    <div>
                      <label class="m-lbl">副格數 (板)：</label>
                      <el-input-number
                        v-model="mapEditRule.sub_rack_grid_count"
                        :min="0"
                        :max="9999"
                        size="mini"
                        style="width: 100%;"
                        @change="recalcMapEditCubicFeet"
                      />
                    </div>
                    <div class="unit-cf-hint">
                      單格：<strong>{{ mapEditSubUnitCf > 0 ? `${mapEditSubUnitCf}才` : '未定義' }}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <label class="m-lbl">🏷️ 區域用途屬性：</label>
              <el-select v-model="mapEditRule.zone_role" size="mini" style="width: 100%; margin-bottom: 8px;">
                <el-option label="🛒 撿貨區" value="PICK" />
                <el-option label="📦 庫區" value="STORAGE" />
                <el-option label="🔄 庫區+撿貨區" value="BOTH" />
                <el-option label="🚫 關閉中" value="CLOSED" />
              </el-select>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
                <div>
                  <label class="m-lbl">📐 才數上限 (才)：</label>
                  <el-input-number
                    v-model="mapEditRule.max_cubic_feet"
                    :min="0"
                    :max="99999"
                    :step="5"
                    :precision="1"
                    size="mini"
                    style="width: 100%;"
                  />
                </div>
                <div>
                  <label class="m-lbl">📏 層架長度 (公尺)：</label>
                  <el-input-number
                    v-model="mapEditRule.rack_length_m"
                    :min="0.5"
                    :max="200"
                    :step="0.5"
                    size="mini"
                    style="width: 100%;"
                  />
                </div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
                <div>
                  <label class="m-lbl" title="填 0 代表依出發地/出貨區/手繪路線自動計算">🚶 動線距離 (m｜0=自動)：</label>
                  <el-input-number
                    v-model="mapEditRule.walk_distance_m"
                    :min="0"
                    :max="2000"
                    :step="5"
                    :precision="1"
                    size="mini"
                    style="width: 100%;"
                  />
                </div>
                <div>
                  <label class="m-lbl" title="填 0 代表依距離÷步速＋電梯秒數自動計算">⏱️ 預估時間 (秒｜0=自動)：</label>
                  <el-input-number
                    v-model="mapEditRule.round_trip_sec"
                    :min="0"
                    :max="3600"
                    :step="5"
                    size="mini"
                    style="width: 100%;"
                  />
                </div>
              </div>

              <label class="m-lbl">① 第一順位｜允許借 / 採：</label>
              <el-select v-model="mapEditRule.allowed_trade" size="mini" style="width: 100%; margin-bottom: 8px;">
                <el-option label="借採皆可" value="ALL" />
                <el-option label="僅限「借」" value="借" />
                <el-option label="僅限「採」" value="採" />
              </el-select>

              <label class="m-lbl">② 第二順位｜主條件類別：</label>
              <el-select
                v-model="mapEditRule.target_type"
                size="mini"
                style="width: 100%; margin-bottom: 6px;"
                @change="mapEditRule.allowed_targets = []"
              >
                <el-option label="不限（跳過第二順位）" value="NONE" />
                <el-option label="① 商品ID**區（專區優先）" value="GROUP" />
                <el-option label="② 區名（帶區編）" value="ZONE" />
                <el-option label="③ 大區名（帶大區編）" value="CAT" />
              </el-select>

              <template v-if="mapEditRule.target_type !== 'NONE'">
                <label class="m-lbl">② 第二順位｜子條件明細（可多選）：</label>
                <el-select
                  v-model="mapEditRule.allowed_targets"
                  multiple
                  collapse-tags
                  filterable
                  size="mini"
                  :placeholder="`請搜尋並多選${targetTypeLabelMap[mapEditRule.target_type]}...`"
                  style="width: 100%; margin-bottom: 8px;"
                >
                  <el-option
                    v-for="opt in getSubOptionsByType(mapEditRule.target_type)"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  />
                </el-select>
              </template>

              <label class="m-lbl">③ 第三順位｜允許材積判斷（可多選）：</label>
              <el-select
                v-model="mapEditRule.allowed_volumes"
                multiple
                collapse-tags
                size="mini"
                placeholder="暫不設定（不限材積）"
                style="width: 100%; margin-bottom: 8px;"
              >
                <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
              </el-select>

              <label class="m-lbl">④ 第四順位｜允許月銷量級距（可多選）：</label>
              <el-select
                v-model="mapEditRule.allowed_sales_tiers"
                multiple
                collapse-tags
                size="mini"
                placeholder="暫不設定（不限月銷級距）"
                style="width: 100%; margin-bottom: 10px;"
              >
                <el-option :label="`A級爆品 (≥${modeSettings.tierA_min})`" value="A" />
                <el-option :label="`B級常銷 (${modeSettings.tierB_min}~${modeSettings.tierA_min - 1})`" value="B" />
                <el-option :label="`C級慢銷 (${modeSettings.tierC_min}~${modeSettings.tierB_min - 1})`" value="C" />
                <el-option label="D級滯銷 (0)" value="D" />
              </el-select>

              <el-button type="primary" size="mini" style="width: 100%;" :loading="batchSaving" @click="saveMapRackRule">
                💾 儲存【{{ selectedMapRacks[0].shortLabel || selectedMapRacks[0].xCode }}】設定並重算
              </el-button>
            </div>

            <div v-else class="insp-rule-form">
              <div class="insp-sub-title">
                {{ isCurrentZoneLocked ? '🔒 目前排號規則（已防異動鎖定）' : '🔒 目前排號規則（唯讀檢視）' }}
              </div>
              <div style="font-size: 12px; color: #cbd5e1; line-height: 1.8;">
                <div>
                  • 儲位類型：
                  <strong>
                    {{ mapEditRule.storage_type || '未設定' }}
                    <template v-if="mapEditRule.rack_grid_count > 0"> ×{{ mapEditRule.rack_grid_count }}格</template>
                    <template v-if="mapEditRule.hasSubRack && mapEditRule.sub_rack_grid_count > 0"> ＋ {{ mapEditRule.sub_storage_type }} ×{{ mapEditRule.sub_rack_grid_count }}格</template>
                  </strong>
                </div>
                <div>• 設定存放才數：<strong>{{ Number(mapEditRule.max_cubic_feet || 0) > 0 ? `${mapEditRule.max_cubic_feet} 才` : '未設定' }}</strong></div>
                <div>• 動線距離預估：<strong>{{ selectedRackMotion.roundTripM }}m / {{ selectedRackMotion.roundTripSec }}秒（{{ selectedRackMotion.tier }}）</strong></div>
                <div>• 格號範圍：<strong>{{ mapEditRule.y_start }} ~ {{ mapEditRule.y_end }}</strong></div>
                <div>• 層別範圍：<strong>{{ mapEditRule.layer_start }} ~ {{ mapEditRule.layer_end }}</strong></div>
                <div>• 區域用途：<strong>{{ zoneRoleLabelMap[mapEditRule.zone_role] || '撿貨區' }}</strong></div>
                <div>• ① 允許借/採：<strong>{{ mapEditRule.allowed_trade === 'ALL' ? '借採皆可' : '僅限「' + mapEditRule.allowed_trade + '」' }}</strong></div>
                <div>
                  • ② 專區/區名/大區：
                  <strong>{{ mapEditRule.allowed_targets?.length ? mapEditRule.allowed_targets.map(formatTargetToken).join('、') : '不限' }}</strong>
                </div>
                <div>
                  • ③ 材積判斷：
                  <strong>{{ mapEditRule.allowed_volumes?.length ? mapEditRule.allowed_volumes.join('、') : '不限' }}</strong>
                </div>
                <div>
                  • ④ 月銷級距：
                  <strong>{{ mapEditRule.allowed_sales_tiers?.length ? mapEditRule.allowed_sales_tiers.join('、') + '級' : '不限' }}</strong>
                </div>
              </div>
              <div class="text-yellow" style="font-size: 11px; margin-top: 8px;">
                {{ isCurrentZoneLocked ? '※ 本區已開啟「防異動鎖定」，若需修改請先至上方工具列關閉鎖定開關。' : '※ 僅限系統管理員 (admin) 可修改儲位規則。' }}
              </div>
            </div>
          </div>

          <!-- 多段批次設定 -->
          <div v-else class="fp-inspector-body">
            <div class="insp-title-box">
              <div class="text-yellow font-bold" style="font-size: 14px;">
                已選取 {{ selectedMapRacks.length }} 段貨架
              </div>
              <div class="selected-tags-box">
                <span v-for="(rk, idx) in selectedMapRacks" :key="rk.uid || idx" class="mini-rack-tag">
                  {{ rk.shortLabel || rk.xCode }}
                </span>
              </div>
            </div>

            <div class="insp-stat-card" style="border-color: #38bdf8;">
              <div class="insp-sub-title" style="margin-bottom: 6px;">📊 已選 {{ selectedMapRacks.length }} 段庫存加總（去重統計）</div>
              <div class="insp-stat-grid">
                <div>品項數：<strong class="text-blue" style="font-size: 13px;">{{ selectedMultiRacksSummary.skuCount.toLocaleString() }} 項</strong></div>
                <div>總庫存：<strong class="text-yellow" style="font-size: 13px;">{{ selectedMultiRacksSummary.totalPcs.toLocaleString() }} PCS</strong></div>
                <div>儲位筆數：<strong>{{ selectedMultiRacksSummary.binRows.toLocaleString() }} 筆</strong></div>
                <div>總佔用才數：<strong class="text-green">{{ selectedMultiRacksSummary.usedCf }} 才</strong></div>
              </div>
            </div>

            <template v-if="isSysAdmin">
              <div v-if="isCurrentZoneLocked" class="locked-banner-tip">
                🔒 本區目前處於「防異動鎖定」狀態，無法批次套用修改；請先於上方工具列關閉防異動開關。
              </div>

              <div v-else class="insp-rule-form">
                <div class="insp-sub-title">⚡ 批次套用設定（僅更新有調整的欄位）</div>

                <label class="m-lbl">🗄️ 主儲位類型（實際層架規格）：</label>
                <el-select
                  v-model="mapBatchForm.storage_type"
                  filterable
                  allow-create
                  size="mini"
                  style="width: 100%; margin-bottom: 8px;"
                >
                  <el-option :label="`（維持原設定：${selectedRacksCurrentSummary.storage_type}）`" value="KEEP" />
                  <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
                </el-select>

                <div class="rack-calc-box" style="margin-bottom: 8px;">
                  <div class="row-between" style="margin-bottom: 6px;">
                    <el-checkbox v-model="mapBatchForm.applyGridCounts" size="mini">
                      <strong>📐 依格數自動換算才數</strong>
                    </el-checkbox>
                    <el-checkbox v-if="mapBatchForm.applyGridCounts" v-model="mapBatchForm.hasSubRack" size="mini">
                      ＋混合副層架
                    </el-checkbox>
                  </div>
                  <div v-if="mapBatchForm.applyGridCounts">
                    <label class="m-lbl">主層架格數 (板)：</label>
                    <el-input-number v-model="mapBatchForm.rack_grid_count" :min="0" :max="9999" size="mini" style="width: 100%; margin-bottom: 6px;" />
                    <template v-if="mapBatchForm.hasSubRack">
                      <label class="m-lbl">副儲位類型（如紙抽）：</label>
                      <el-select v-model="mapBatchForm.sub_storage_type" filterable allow-create size="mini" style="width: 100%; margin-bottom: 6px;">
                        <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
                      </el-select>
                      <label class="m-lbl">副層架格數 (板)：</label>
                      <el-input-number v-model="mapBatchForm.sub_rack_grid_count" :min="0" :max="9999" size="mini" style="width: 100%;" />
                    </template>
                  </div>
                </div>

                <label class="m-lbl">🏷️ 區域用途屬性：</label>
                <el-select v-model="mapBatchForm.zone_role" size="mini" style="width: 100%; margin-bottom: 8px;">
                  <el-option :label="`（維持原設定：${selectedRacksCurrentSummary.zone_role}）`" value="KEEP" />
                  <el-option label="🛒 撿貨區" value="PICK" />
                  <el-option label="📦 庫區" value="STORAGE" />
                  <el-option label="🔄 庫區+撿貨區" value="BOTH" />
                  <el-option label="🚫 關閉中" value="CLOSED" />
                </el-select>

                <div v-if="!mapBatchForm.applyGridCounts">
                  <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                    <label class="m-lbl" style="margin: 0;">📐 手動才數上限（才）：</label>
                    <el-checkbox v-model="mapBatchForm.applyMaxCubicFeet" size="mini">套用此才數</el-checkbox>
                  </div>
                  <el-input-number
                    v-model="mapBatchForm.max_cubic_feet"
                    :disabled="!mapBatchForm.applyMaxCubicFeet"
                    :min="0"
                    :max="99999"
                    :step="5"
                    :precision="1"
                    size="mini"
                    style="width: 100%; margin-bottom: 8px;"
                  />
                </div>

                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                  <label class="m-lbl" style="margin: 0;">📏 層架長度（公尺）：</label>
                  <el-checkbox v-model="mapBatchForm.applyLength" size="mini">套用此長度</el-checkbox>
                </div>
                <el-input-number
                  v-model="mapBatchForm.rack_length_m"
                  :disabled="!mapBatchForm.applyLength"
                  :min="0.5"
                  :max="200"
                  :step="0.5"
                  size="mini"
                  style="width: 100%; margin-bottom: 8px;"
                />

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
                  <div>
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                      <label class="m-lbl" style="margin: 0;">🚶 動線距離(m)：</label>
                      <el-checkbox v-model="mapBatchForm.applyWalkDist" size="mini">套用</el-checkbox>
                    </div>
                    <el-input-number
                      v-model="mapBatchForm.walk_distance_m"
                      :disabled="!mapBatchForm.applyWalkDist"
                      :min="0"
                      :max="2000"
                      :step="5"
                      :precision="1"
                      size="mini"
                      style="width: 100%;"
                    />
                  </div>
                  <div>
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                      <label class="m-lbl" style="margin: 0;">⏱️ 預估秒數：</label>
                      <el-checkbox v-model="mapBatchForm.applyRoundTripSec" size="mini">套用</el-checkbox>
                    </div>
                    <el-input-number
                      v-model="mapBatchForm.round_trip_sec"
                      :disabled="!mapBatchForm.applyRoundTripSec"
                      :min="0"
                      :max="3600"
                      :step="5"
                      size="mini"
                      style="width: 100%;"
                    />
                  </div>
                </div>

                <label class="m-lbl">① 第一順位｜允許借 / 採：</label>
                <el-select v-model="mapBatchForm.allowed_trade" size="mini" style="width: 100%; margin-bottom: 8px;">
                  <el-option :label="`（維持原設定：${selectedRacksCurrentSummary.allowed_trade}）`" value="KEEP" />
                  <el-option label="借採皆可" value="ALL" />
                  <el-option label="僅限「借」" value="借" />
                  <el-option label="僅限「採」" value="採" />
                </el-select>

                <label class="m-lbl">② 第二順位｜主條件類別：</label>
                <el-select
                  v-model="mapBatchForm.target_type"
                  size="mini"
                  style="width: 100%; margin-bottom: 6px;"
                  @change="mapBatchForm.allowed_targets = []"
                >
                  <el-option :label="`（維持原設定：${selectedRacksCurrentSummary.targets}）`" value="KEEP" />
                  <el-option label="清除為不限" value="NONE" />
                  <el-option label="① 商品ID**區（專區優先）" value="GROUP" />
                  <el-option label="② 區名（帶區編）" value="ZONE" />
                  <el-option label="③ 大區名（帶大區編）" value="CAT" />
                </el-select>

                <template v-if="['GROUP', 'ZONE', 'CAT'].includes(mapBatchForm.target_type)">
                  <label class="m-lbl">② 第二順位｜子條件明細（可多選）：</label>
                  <el-select
                    v-model="mapBatchForm.allowed_targets"
                    multiple
                    collapse-tags
                    filterable
                    size="mini"
                    :placeholder="`請搜尋並多選${targetTypeLabelMap[mapBatchForm.target_type]}...`"
                    style="width: 100%; margin-bottom: 8px;"
                  >
                    <el-option
                      v-for="opt in getSubOptionsByType(mapBatchForm.target_type)"
                      :key="opt.value"
                      :label="opt.label"
                      :value="opt.value"
                    />
                  </el-select>
                </template>

                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                  <label class="m-lbl" style="margin: 0;">③ 允許材積判斷（目前：{{ selectedRacksCurrentSummary.volumes }}）：</label>
                  <el-checkbox v-model="mapBatchForm.applyVolumes" size="mini">覆蓋材積</el-checkbox>
                </div>
                <el-select
                  v-model="mapBatchForm.allowed_volumes"
                  :disabled="!mapBatchForm.applyVolumes"
                  multiple
                  collapse-tags
                  size="mini"
                  placeholder="勾選右側後選擇材積（留空=不限）"
                  style="width: 100%; margin-bottom: 8px;"
                >
                  <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
                </el-select>

                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                  <label class="m-lbl" style="margin: 0;">④ 允許月銷量級距（目前：{{ selectedRacksCurrentSummary.tiers }}）：</label>
                  <el-checkbox v-model="mapBatchForm.applyTiers" size="mini">覆蓋月銷</el-checkbox>
                </div>
                <el-select
                  v-model="mapBatchForm.allowed_sales_tiers"
                  :disabled="!mapBatchForm.applyTiers"
                  multiple
                  collapse-tags
                  size="mini"
                  placeholder="勾選右側後選擇級距（留空=不限）"
                  style="width: 100%; margin-bottom: 10px;"
                >
                  <el-option :label="`A級爆品 (≥${modeSettings.tierA_min})`" value="A" />
                  <el-option :label="`B級常銷 (${modeSettings.tierB_min}~${modeSettings.tierA_min - 1})`" value="B" />
                  <el-option :label="`C級慢銷 (${modeSettings.tierC_min}~${modeSettings.tierB_min - 1})`" value="C" />
                  <el-option label="D級滯銷 (0)" value="D" />
                </el-select>

                <el-button type="success" size="mini" style="width: 100%;" :loading="batchSaving" @click="saveMapBatchRules">
                  ⚡ 批次套用至這 {{ selectedMapRacks.length }} 段並重算
                </el-button>
              </div>
            </template>
          </div>
        </template>
      </div>
    </div>

    <!-- Modal S: 該段存放商品明細視窗 -->
    <el-dialog
      v-model="segmentItemsModal.visible"
      :title="`📦 儲位存放商品明細（${segmentItemsModal.title}｜共 ${segmentItemsModal.summary.itemCount} 筆）`"
      width="94%"
      top="4vh"
      append-to-body
      class="dark-dialog"
    >
      <div v-loading="segmentItemsModal.loading">
        <div class="row-between" style="margin-bottom: 10px; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <el-input
              v-model="segmentItemsModal.keyword"
              size="mini"
              placeholder="搜尋商品ID、商品名稱、儲位或大區..."
              clearable
              style="width: 250px;"
              @input="segmentItemsModal.page = 1"
            />
            <el-checkbox v-model="segmentItemsModal.onlyFifoMixed" size="mini" border @change="segmentItemsModal.page = 1">
              ⚠️ 僅看 FIFO 混放異常 ({{ segmentItemsModal.summary.fifoMixedCount || 0 }})
            </el-checkbox>
            <span class="seg-stat-pill">
              品項筆數：<strong>{{ filteredSegmentItems.length }}</strong> 筆
            </span>
            <span class="seg-stat-pill">
              總庫存數：<strong>{{ segmentItemsModal.summary.totalQty.toLocaleString() }}</strong> PCS
            </span>
            <span class="seg-stat-pill">
              總佔用才數：<strong class="text-yellow">{{ segmentItemsModal.summary.totalCf }}</strong> 才
            </span>
          </div>
          <el-button
            size="mini"
            type="success"
            icon="el-icon-download"
            :disabled="segmentItemsModal.items.length === 0"
            @click="exportSegmentItemsExcel"
          >
            匯出本段商品明細 Excel
          </el-button>
        </div>

        <div style="max-height: 60vh; overflow: auto; border: 1px solid #334155; border-radius: 6px;">
          <table class="dark-table">
            <thead>
              <tr>
                <th style="width: 48px;">#</th>
                <th class="sortable-th" @click="toggleSegmentSort('bin_code')">儲位 <span class="sort-ind">{{ getSegmentSortIcon('bin_code') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('sku_id')">商品ID <span class="sort-ind">{{ getSegmentSortIcon('sku_id') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('sku_name')">商品名稱 <span class="sort-ind">{{ getSegmentSortIcon('sku_name') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('trade_type')">借/採 <span class="sort-ind">{{ getSegmentSortIcon('trade_type') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('qty')">庫存數(PCS) <span class="sort-ind">{{ getSegmentSortIcon('qty') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('age')">庫齡(天) <span class="sort-ind">{{ getSegmentSortIcon('age') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('fifo_mixed')">FIFO狀態 <span class="sort-ind">{{ getSegmentSortIcon('fifo_mixed') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('unit_cubic_feet')">單品才數 <span class="sort-ind">{{ getSegmentSortIcon('unit_cubic_feet') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('total_cubic_feet')">總才數 <span class="sort-ind">{{ getSegmentSortIcon('total_cubic_feet') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('cat_display')">大區 <span class="sort-ind">{{ getSegmentSortIcon('cat_display') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('zone_display')">小區 <span class="sort-ind">{{ getSegmentSortIcon('zone_display') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('volume_type')">材積判斷 <span class="sort-ind">{{ getSegmentSortIcon('volume_type') }}</span></th>
                <th class="sortable-th" @click="toggleSegmentSort('monthly_sales')">月銷量 <span class="sort-ind">{{ getSegmentSortIcon('monthly_sales') }}</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="paginatedSegmentItems.length === 0">
                <td colspan="14" class="empty-td">此段目前無符合條件的商品資料</td>
              </tr>
              <tr
                v-for="(it, idx) in paginatedSegmentItems"
                :key="`${it.bin_code}-${it.sku_id}-${it.age}-${idx}`"
                :class="{ 'closed-rule-row': it.fifo_mixed }"
              >
                <td class="text-dim">{{ (segmentItemsModal.page - 1) * segmentItemsModal.pageSize + idx + 1 }}</td>
                <td class="text-yellow font-bold copyable-cell" title="點擊複製儲位" @click="copyCellText(it.bin_code, '儲位')">{{ it.bin_code }}</td>
                <td class="text-blue font-bold copyable-cell" title="點擊複製商品ID" @click="copyCellText(it.sku_id, '商品ID')">{{ it.sku_id }}</td>
                <td class="text-left copyable-cell" title="點擊開啟商品網頁" @click="$openProductWeb && $openProductWeb(it.sku_id)">{{ it.sku_name }}</td>
                <td>
                  <span v-if="it.trade_type === '借'" class="trade-pill pill-borrow">借</span>
                  <span v-else-if="it.trade_type === '採'" class="trade-pill pill-buy">採</span>
                  <span v-else class="text-dim">-</span>
                </td>
                <td class="font-bold">{{ it.qty.toLocaleString() }}</td>
                <td class="font-bold" :class="it.age >= 180 ? 'text-red' : (it.age >= 90 ? 'text-yellow' : 'text-green')">{{ it.age }} 天</td>
                <td style="white-space: nowrap;">
                  <span v-if="it.fifo_mixed" class="health-pill health-overload" :title="`同儲位混放：${it.fifo_ages_text}`">
                    ⚠️ 混放 ({{ it.fifo_ages_text }})
                  </span>
                  <span v-else class="text-green" style="font-size: 11px;">✔ 單一庫齡</span>
                </td>
                <td class="text-dim">{{ it.unit_cubic_feet }}</td>
                <td class="text-yellow font-bold">{{ it.total_cubic_feet }}</td>
                <td>{{ it.cat_code ? `${it.cat_code}-${it.cat_name}` : (it.cat_name || '-') }}</td>
                <td>{{ it.zone_id ? `${it.zone_id}-${it.zone_name}` : (it.zone_name || '-') }}</td>
                <td>{{ it.volume_type || '-' }}</td>
                <td>{{ it.monthly_sales }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-bar" style="margin-top: 8px; border-radius: 6px; border: 1px solid #334155;">
          <span class="text-dim" style="font-size: 12px;">
            顯示第 {{ filteredSegmentItems.length === 0 ? 0 : (segmentItemsModal.page - 1) * segmentItemsModal.pageSize + 1 }}
            ～ {{ Math.min(segmentItemsModal.page * segmentItemsModal.pageSize, filteredSegmentItems.length) }} 筆，共 {{ filteredSegmentItems.length }} 筆
          </span>
          <el-pagination
            background
            layout="sizes, prev, pager, next"
            :total="filteredSegmentItems.length"
            :current-page="segmentItemsModal.page"
            :page-size="segmentItemsModal.pageSize"
            :page-sizes="[50, 100, 200]"
            @current-change="val => segmentItemsModal.page = val"
            @size-change="val => { segmentItemsModal.pageSize = val; segmentItemsModal.page = 1; }"
          />
        </div>
      </div>

      <template #footer>
        <el-button size="mini" type="primary" @click="segmentItemsModal.visible = false">關閉視窗</el-button>
      </template>
    </el-dialog>

    <!-- 異常商品明細視窗 -->
    <el-dialog
      v-model="showRackExceptionModal"
      :title="`🚨 異常商品明細與層架配置建議（${rackExceptionTitle}｜${activeExceptionFilterHint}｜共 ${rackExceptionList.length} 筆）`"
      width="94%"
      top="5vh"
      append-to-body
      class="dark-dialog"
    >
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
        <span class="text-dim" style="font-size: 12px;">
          ※ 目前依著色視角篩選「<strong>{{ activeExceptionFilterHint }}</strong>」（切換上方「🎨 著色視角」可單獨檢視借/採、FIFO混放、專區/大區、材積或月銷異常）。
        </span>
        <el-button size="mini" type="warning" icon="el-icon-download" @click="exportRackExceptionsExcel">
          匯出本排異常清單 Excel
        </el-button>
      </div>

      <div style="max-height: 64vh; overflow: auto; border: 1px solid #334155; border-radius: 6px;">
        <table class="dark-table">
          <thead>
            <tr>
              <th>商品ID</th>
              <th>商品名稱</th>
              <th>儲位</th>
              <th>PCS數</th>
              <th>庫齡</th>
              <th>大區編</th>
              <th>大區名</th>
              <th>區編</th>
              <th>區名</th>
              <th>材積判斷</th>
              <th>總才數</th>
              <th>月銷量</th>
              <th>建議擺放樓層</th>
              <th>區域</th>
              <th>層架類型(依總才數判斷)</th>
              <th>異常原因</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="rackExceptionList.length === 0">
              <td colspan="16" class="empty-td">此段目前無符合【{{ activeExceptionFilterHint }}】的異常明細資料</td>
            </tr>
            <tr v-for="(item, idx) in rackExceptionList" :key="idx">
              <td class="text-blue font-bold clickable-sku" @click="$copySkuId(item.sku_id)">{{ item.sku_id }}</td>
              <td class="text-left clickable-prod-name" @click="$openProductWeb(item.sku_id)">{{ item.sku_name }}</td>
              <td class="text-yellow font-bold copyable-cell" @click="copyCellText(item.bin_code, '儲位')">{{ item.bin_code }}</td>
              <td class="font-bold">{{ item.qty }}</td>
              <td>{{ item.age ?? 0 }}天</td>
              <td>{{ item.cat_code || '-' }}</td>
              <td>{{ item.cat_name || '-' }}</td>
              <td>{{ item.zone_id || '-' }}</td>
              <td>{{ item.zone_name || '-' }}</td>
              <td>{{ item.volume_type || item.vol_type || '-' }}</td>
              <td class="text-yellow font-bold">{{ item.total_cubic_feet ?? 0 }}</td>
              <td class="font-bold">{{ item.monthly_sales }}</td>
              <td class="text-green font-bold">{{ item.suggested_floor || '-' }}</td>
              <td class="text-green font-bold">{{ item.suggested_area || '-' }}</td>
              <td class="text-blue font-bold" style="white-space: nowrap;">{{ item.suggested_rack_type || '-' }}</td>
              <td class="text-left text-red" style="min-width: 180px;">{{ item.reason }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <template #footer>
        <el-button size="mini" type="primary" @click="showRackExceptionModal = false">關閉視窗</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as XLSX from 'xlsx'
import { FLOOR_MODULES } from '../../utils/floorLayoutData.js'

const CAT_PALETTE = {
  DA: '#0284c7', DB: '#16a34a', DC: '#4f46e5', DD: '#db2777', DE: '#d97706',
  DF: '#0d9488', DG: '#2563eb', DH: '#7c3aed', DI: '#e11d48', DJ: '#059669',
  DM: '#ea580c', DN: '#9333ea', DP: '#dc2626', DQ: '#0891b2', DR: '#4338ca',
  DS: '#1d4ed8', DW: '#c026d3', DX: '#65a30d', DY: '#0369a1', KA: '#b45309'
}

export default {
  name: 'StorageFloorplanTab',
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
      newNodeDraft: {
        type: 'START',
        name: ''
      },
      drawingRouteDraft: {
        name: '',
        routeType: 'GENERAL',
        points: []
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

      dragSelect: {
        active: false,
        isDraggingBox: false,
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        appendMode: false
      },

      segmentItemsModal: {
        visible: false,
        loading: false,
        title: '',
        keyword: '',
        onlyFifoMixed: false,
        sortKey: 'total_cubic_feet',
        sortOrder: 'desc',
        page: 1,
        pageSize: 50,
        summary: { itemCount: 0, totalQty: 0, totalCf: 0, fifoMixedCount: 0 },
        items: Object.freeze([])
      },

      showRackExceptionModal: false,
      rackExceptionTitle: '',
      rackExceptionList: [],

      mapEditRule: {
        id: null,
        zone_name: '',
        floor: '2F東',
        storage_type: '',
        area: 'A',
        x_start: '',
        x_end: '',
        y_start: '001',
        y_end: '999',
        layer_start: 'A',
        layer_end: 'Z',
        zone_role: 'PICK',
        rack_length_m: 20,
        walk_distance_m: 0,
        round_trip_sec: 0,
        max_cubic_feet: 0,
        rack_grid_count: 0,
        hasSubRack: false,
        sub_storage_type: 'AGV層架-紙抽',
        sub_rack_grid_count: 0,
        allowed_trade: 'ALL',
        target_type: 'NONE',
        allowed_targets: [],
        allowed_volumes: [],
        allowed_sales_tiers: []
      },

      mapBatchForm: {
        storage_type: 'KEEP',
        zone_role: 'KEEP',
        applyGridCounts: false,
        rack_grid_count: 0,
        hasSubRack: false,
        sub_storage_type: 'AGV層架-紙抽',
        sub_rack_grid_count: 0,
        applyMaxCubicFeet: false,
        max_cubic_feet: 60,
        applyLength: false,
        rack_length_m: 20,
        applyWalkDist: false,
        walk_distance_m: 0,
        applyRoundTripSec: false,
        round_trip_sec: 0,
        allowed_trade: 'KEEP',
        target_type: 'KEEP',
        allowed_targets: [],
        applyVolumes: false,
        allowed_volumes: [],
        applyTiers: false,
        allowed_sales_tiers: []
      }
    }
  },
  computed: {
    rackThicknessFactor() {
      if (!this.autoWideAisle) return 1
      if (this.mapToolMode === 'DRAW_ROUTE') return 0.62
      if (this.mapZoom > 1.0) {
        return Math.max(0.6, Number((1 - (this.mapZoom - 1.0) * 0.35).toFixed(2)))
      }
      return 1
    },
    drawingPreviewPoints() {
      const pts = this.drawingRouteDraft.points || []
      if (pts.length === 0) return []
      if (this.drawingHoverPoint) return [...pts, this.drawingHoverPoint]
      return pts
    },
    drawingHoverSegmentLabel() {
      const pts = this.drawingRouteDraft.points || []
      if (pts.length === 0 || !this.drawingHoverPoint) return ''
      const last = pts[pts.length - 1]
      const dist = Math.hypot(this.drawingHoverPoint.x - last.x, this.drawingHoverPoint.y - last.y)
      return dist > 0.1 ? `${dist.toFixed(1)} m` : ''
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
    currentZoneReconcileStats() {
      const zoneObj = this.currentZoneObj
      const role = zoneObj?.defaultRole
      const roleShort = role === 'STORAGE' ? '庫區' : (role === 'PICK' ? '撿貨區' : '全區')
      const roleHint = role === 'STORAGE'
        ? '僅計算庫區層別 (C~E層)'
        : (role === 'PICK' && this.currentRuleFloorKey !== '4F' ? '僅計算撿貨區層別 (A~B層)' : '計算該區全部有效層別')

      const nodes = (this.currentFloorCanvas?.nodes || []).filter(n => n.isRack && n.xCode)
      return this.aggregateRacksReconcile(nodes, roleShort, roleHint)
    },
    selectedMultiRacksSummary() {
      return this.aggregateRacksReconcile(this.selectedMapRacks, '', '')
    },
    isCurrentZoneLocked() {
      const zId = this.currentZoneObj?.id || ''
      return Boolean(zId && this.zoneLocks?.[zId])
    },
    canEditCurrentZone() {
      return Boolean(this.isSysAdmin && !this.isCurrentZoneLocked)
    },
    activeExceptionFilterHint() {
      const map = {
        TRADE_TYPE: '借/採異常',
        FIFO_MIXED: 'FIFO混放異常',
        CATEGORY: '專區/區名/大區異常',
        VOLUME_TYPE: '材積判斷異常',
        SALES_TIER: '月銷級距異常',
        ZONE_ROLE: '關閉區違規異常',
        WALK_DISTANCE: '動線距離分級'
      }
      return map[this.mapColorMode] || '全部異常'
    },
    selectedRacksCurrentSummary() {
      const summarize = (vals) => {
        const uniq = Array.from(new Set(vals.map(v => String(v || '').trim()).filter(Boolean)))
        if (uniq.length === 0) return '未設定'
        if (uniq.length === 1) return uniq[0]
        if (uniq.length <= 3) return `混有 ${uniq.join(' / ')}`
        return `混有 ${uniq.slice(0, 3).join(' / ')} 等${uniq.length}種`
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
    sandboxActiveLabel() {
      if (!this.sandboxActiveToken) return ''
      return this.formatTargetToken(this.sandboxActiveToken)
    },
    sandboxDemandRows() {
      const list = this.sandboxLevel === 'ZONE' ? (this.sandboxDemand.zones || []) : (this.sandboxDemand.categories || [])
      const kw = (this.sandboxKeyword || '').trim().toLowerCase()
      const filtered = !kw ? list : list.filter(x => x.label.toLowerCase().includes(kw) || x.code.toLowerCase().includes(kw))

      const capByToken = new Map()
      const addCap = (tok, cf) => {
        if (!tok) return
        capByToken.set(tok, (capByToken.get(tok) || 0) + cf)
        if (tok.startsWith('ZONE:')) {
          const zCode = tok.slice(5).split('|')[0] || ''
          const cCode = zCode.slice(0, 2)
          if (cCode) {
            const catItem = (this.sandboxDemand.categories || []).find(c => c.code === cCode)
            if (catItem) capByToken.set(catItem.token, (capByToken.get(catItem.token) || 0) + cf)
          }
        }
      }

      this.rules.forEach(r => {
        if (!r.enabled || r.zone_role === 'CLOSED') return
        const segKey = `${r.floor}|${r.x_start}|${r.y_start || '001'}~${r.y_end || '999'}`
        const draft = this.sandboxDraftMap[segKey]
        const targets = draft ? draft.targets : (r.allowed_targets || [])
        const cap = Number(r.max_cubic_feet || 0)
        if (cap > 0 && targets.length > 0) {
          const share = cap / targets.length
          targets.forEach(t => addCap(t, share))
        }
      })

      Object.entries(this.sandboxDraftMap).forEach(([segKey, draft]) => {
        if (draft.isNewRule) {
          const cap = Number(draft.max_cubic_feet || 0)
          const targets = draft.targets || []
          if (cap > 0 && targets.length > 0) {
            const share = cap / targets.length
            targets.forEach(t => addCap(t, share))
          }
        }
      })

      return filtered.map(item => {
        const allocated = Number((capByToken.get(item.token) || 0).toFixed(1))
        const unassigned = Number(Math.max(0, item.fifoRequiredCf - allocated).toFixed(1))
        return {
          ...item,
          allocatedCapCf: allocated,
          unassignedCf: unassigned
        }
      })
    },
    selectedRacksTotalCapCf() {
      let sum = 0
      this.selectedMapRacks.forEach(rk => {
        const p = this.buildRulePayloadForX(rk)
        sum += Number(p.max_cubic_feet || 0)
      })
      return Number(sum.toFixed(1))
    },
    filteredSegmentItems() {
      const kw = (this.segmentItemsModal.keyword || '').trim().toLowerCase()
      const onlyFifo = Boolean(this.segmentItemsModal.onlyFifoMixed)
      const list = this.segmentItemsModal.items.filter(it => {
        if (onlyFifo && !it.fifo_mixed) return false
        if (!kw) return true
        return (
          it.sku_id.toLowerCase().includes(kw) ||
          it.sku_name.toLowerCase().includes(kw) ||
          it.bin_code.toLowerCase().includes(kw) ||
          (it.cat_name || '').toLowerCase().includes(kw) ||
          (it.zone_name || '').toLowerCase().includes(kw)
        )
      })

      const key = this.segmentItemsModal.sortKey
      const dir = this.segmentItemsModal.sortOrder === 'asc' ? 1 : -1
      if (!key) return list

      const numericKeys = new Set(['qty', 'age', 'unit_cubic_feet', 'total_cubic_feet', 'monthly_sales'])
      return [...list].sort((a, b) => {
        if (key === 'fifo_mixed') {
          return ((a.fifo_mixed ? 1 : 0) - (b.fifo_mixed ? 1 : 0)) * dir
        }
        if (numericKeys.has(key)) {
          return (Number(a[key] || 0) - Number(b[key] || 0)) * dir
        }
        const valA = key === 'cat_display'
          ? `${a.cat_code || ''}-${a.cat_name || ''}`
          : (key === 'zone_display' ? `${a.zone_id || ''}-${a.zone_name || ''}` : String(a[key] || ''))
        const valB = key === 'cat_display'
          ? `${b.cat_code || ''}-${b.cat_name || ''}`
          : (key === 'zone_display' ? `${b.zone_id || ''}-${b.zone_name || ''}` : String(b[key] || ''))
        return valA.localeCompare(valB, 'zh-Hant', { numeric: true }) * dir
      })
    },
    paginatedSegmentItems() {
      const start = (this.segmentItemsModal.page - 1) * this.segmentItemsModal.pageSize
      return this.filteredSegmentItems.slice(start, start + this.segmentItemsModal.pageSize)
    },
    mapEditMainUnitCf() {
      return this.lookupUnitCf(this.mapEditRule.floor, this.mapEditRule.area, this.mapEditRule.storage_type)
    },
    mapEditSubUnitCf() {
      if (!this.mapEditRule.hasSubRack) return 0
      return this.lookupUnitCf(this.mapEditRule.floor, this.mapEditRule.area, this.mapEditRule.sub_storage_type)
    },
    selectedRackUidSet() {
      return new Set(this.selectedMapRacks.map(r => r.uid))
    },
    hasSlotReport() {
      return Boolean(this.report?.bySlot && Object.keys(this.report.bySlot).length > 0)
    },
    indexedExceptions() {
      const list = this.report?.exceptions || []
      return list.map(item => {
        const binStr = String(item.bin_code || '').trim().toUpperCase()
        const m = binStr.match(/^80([A-Z0-9]{3})(\d{2,3})([A-Z]?)$/)
        return {
          raw: item,
          floor: String(item.floor || '').trim(),
          xCode: item.x_code || (m ? m[1] : ''),
          subXCode: item.sub_x_code || (m ? `${m[1]}${String(parseInt(m[2], 10)).padStart(3, '0')}` : ''),
          yCode: Number(item.y_code || (m ? parseInt(m[2], 10) : 0)),
          layerCode: String(item.layer_code || (m ? m[3] : '')).trim().toUpperCase(),
          reason: String(item.reason || ''),
          fifoMixed: Boolean(item.fifo_mixed)
        }
      })
    },
    dragBoxRect() {
      const left = Math.min(this.dragSelect.startX, this.dragSelect.currentX)
      const top = Math.min(this.dragSelect.startY, this.dragSelect.currentY)
      const width = Math.abs(this.dragSelect.currentX - this.dragSelect.startX)
      const height = Math.abs(this.dragSelect.currentY - this.dragSelect.startY)
      return { left, top, right: left + width, bottom: top + height, width, height }
    },
    dragBoxStyle() {
      const r = this.dragBoxRect
      return { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` }
    },
    currentFloorModule() {
      return FLOOR_MODULES[this.selectedMapFloor] || null
    },
    currentFloorZones() {
      return this.currentFloorModule?.zones || []
    },
    formattedFloorZones() {
      const fl = this.selectedMapFloor
      return this.currentFloorZones.map(z => {
        const compact = String(z.label || '')
          .replace(/\s*\(([^()|]+?)\s*[｜|][^()]*\)/g, '($1)')
          .replace(/\s+\(/g, '(')
          .trim()
        return {
          ...z,
          shortBtnLabel: `${fl}-${compact}`
        }
      })
    },
    currentZoneObj() {
      return this.currentFloorZones.find(z => z.id === this.selectedZoneId) || this.currentFloorZones[0] || null
    },
    currentRuleFloorKey() {
      return this.currentZoneObj?.ruleFloor || this.selectedMapFloor
    },
    currentZoneAreaCode() {
      const parts = String(this.currentZoneObj?.id || '').split('-')
      return parts.find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''
    },
    isEastRightOrientation() {
      return this.currentFloorModule?.orientation === 'east-right'
    },
    currentFloorCanvas() {
      const floorData = this.currentFloorModule
      const zoneObj = this.currentZoneObj
      if (!floorData || !zoneObj) return { width: 900, height: 550, nodes: [], outerFrame: null, dividers: [], columns: [] }

      const isEastRight = floorData.orientation === 'east-right'
      const hasSlot = this.hasSlotReport
      const slimFactor = this.rackThicknessFactor

      const applySlimRackGeom = (left, top, w, h) => {
        if (slimFactor >= 0.99) return { left, top, w, h }
        if (h > w * 1.4) {
          const newW = Math.max(8, w * slimFactor)
          return { left: left + (w - newW) / 2, top, w: newW, h }
        }
        const newH = Math.max(8, h * slimFactor)
        return { left, top: top + (h - newH) / 2, w, h: newH }
      }

      const resolveEffectiveLabel = (xCode, rawLabel) => {
        const matched = this.findMatchedRuleForRack({ xCode, label: rawLabel })
        if (matched && matched.x_start === xCode && matched.x_end === xCode) {
          const cleanName = String(matched.zone_name || '').replace(/\s*\((撿貨區|庫區)\)$/, '').trim()
          const isGenericPlaceholder = !cleanName || cleanName === `${xCode} 排` || /^80[A-Z]、/.test(cleanName)
          if (!isGenericPlaceholder) {
            return cleanName
          }
        }
        return rawLabel
      }

      const decorateRack = (xCode, rawLabel, effectiveLabel, widthPx = 0, rawGeom = null) => {
        const rule = this.findMatchedRuleForRack({ xCode, label: rawLabel })
        const xStat = this.computeSegmentStats(xCode, rawLabel, hasSlot)
        const zRole = rule?.zone_role || zoneObj.defaultRole || 'PICK'
        const motion = this.calcNodeMotionMetrics(rawGeom, rule)

        const modeExceptions = this.filterRackExceptions({ xCode, label: rawLabel }, this.mapColorMode)
        const modeErrCnt = modeExceptions.length

        const segKey = this.getSandboxKeyForRack({ xCode, label: rawLabel })
        const draft = this.sandboxDraftMap[segKey]
        const targets = draft ? draft.targets : (rule?.allowed_targets || [])
        const vols = rule?.allowed_volumes || []
        const maxCf = Number(rule?.max_cubic_feet || 0)
        const usedCf = Number(xStat?.usedCf || 0)
        const health = this.evaluateCubicHealth(usedCf, maxCf)

        let statusClass = 'fp-status-unset'
        let customBg = ''
        let capPct = maxCf > 0 ? Number(((usedCf / maxCf) * 100).toFixed(1)) : null

        if (this.mapColorMode === 'WALK_DISTANCE') {
          if (zRole === 'CLOSED') statusClass = 'fp-status-closed'
          else if (motion.roundTripSec < 60) statusClass = 'fp-status-cat'
          else if (motion.roundTripSec < 120) statusClass = 'fp-status-buy'
          else if (motion.roundTripSec < 180) statusClass = 'fp-status-borrow'
          else statusClass = 'fp-status-err'
        } else if (this.mapColorMode === 'PLANNING_SANDBOX') {
          if (zRole === 'CLOSED') {
            statusClass = 'fp-status-closed'
          } else if (targets.length > 0) {
            const firstTok = String(targets[0] || '')
            const cCode = firstTok.startsWith('CAT:')
              ? firstTok.slice(4).split('|')[0]
              : (firstTok.startsWith('ZONE:') ? firstTok.slice(5).split('|')[0].slice(0, 2) : '')
            customBg = this.getCategoryColor(cCode)
            statusClass = draft ? 'fp-status-borrow' : 'fp-status-cat'
          }
        } else if (this.mapColorMode === 'CUBIC_HEALTH') {
          statusClass = health.mapClass
        } else if (this.mapColorMode === 'TRADE_TYPE') {
          if (modeErrCnt > 0) statusClass = 'fp-status-err'
          else if (rule && rule.allowed_trade === '借') statusClass = 'fp-status-borrow'
          else if (rule && rule.allowed_trade === '採') statusClass = 'fp-status-buy'
        } else if (this.mapColorMode === 'FIFO_MIXED') {
          if (modeErrCnt > 0) statusClass = 'fp-status-err'
          else if (xStat && xStat.total > 0) statusClass = 'fp-status-cat'
        } else if (this.mapColorMode === 'ZONE_ROLE') {
          if (modeErrCnt > 0) statusClass = 'fp-status-err'
          else if (zRole === 'CLOSED') statusClass = 'fp-status-closed'
          else if (zRole === 'STORAGE') statusClass = 'fp-status-buy'
          else if (zRole === 'BOTH') statusClass = 'fp-status-borrow'
          else statusClass = 'fp-status-cat'
        } else if (this.mapColorMode === 'CATEGORY') {
          if (modeErrCnt > 0) statusClass = 'fp-status-err'
          else if (zRole === 'CLOSED') statusClass = 'fp-status-closed'
          else if (targets.length > 0) statusClass = 'fp-status-cat'
        } else if (this.mapColorMode === 'VOLUME_TYPE') {
          if (modeErrCnt > 0) statusClass = 'fp-status-err'
          else if (vols.includes('超大材')) statusClass = 'fp-status-borrow'
          else if (vols.includes('大材積')) statusClass = 'fp-status-buy'
          else if (vols.includes('小材積')) statusClass = 'fp-status-cat'
        } else if (this.mapColorMode === 'SALES_TIER') {
          const tiers = rule?.allowed_sales_tiers || []
          if (modeErrCnt > 0) statusClass = 'fp-status-err'
          else if (tiers.length > 0) statusClass = 'fp-status-borrow'
        } else {
          if (modeErrCnt > 0) statusClass = 'fp-status-err'
          else if (zRole === 'CLOSED') statusClass = 'fp-status-closed'
          else if (rule && rule.allowed_trade === '借') statusClass = 'fp-status-borrow'
          else if (rule && rule.allowed_trade === '採') statusClass = 'fp-status-buy'
        }

        const roleLabel = this.zoneRoleLabelMap[zRole] || '撿貨區'
        const mainGridSuffix = Number(rule?.rack_grid_count || 0) > 0 ? `×${rule.rack_grid_count}格` : ''
        const subGridSuffix = (rule?.sub_storage_type && Number(rule?.sub_rack_grid_count || 0) > 0)
          ? `＋${rule.sub_storage_type}×${rule.sub_rack_grid_count}格`
          : ''
        const stTypeText = rule?.storage_type ? `｜層架：${rule.storage_type}${mainGridSuffix}${subGridSuffix}` : ''
        const layerText = rule ? `（${rule.y_start || '001'}~${rule.y_end || '999'}座 ${rule.layer_start || 'A'}~${rule.layer_end || 'Z'}層）` : ''
        const targetText = targets.length ? `｜${draft ? '[沙盤]' : ''}限定：${targets.map(this.formatTargetToken).join('、')}` : ''
        const volText = vols.length ? `｜材積：${vols.join('/')}` : ''
        const motionText = `\n🚶 動線預估：${motion.roundTripM}m / ${motion.roundTripSec}秒（${motion.tier}）`
        const cfText = `\n存放才數：${usedCf} / ${maxCf > 0 ? maxCf + ' 才' : '未設定'}（${health.label}）`
        const ruleText = rule
          ? `用途：【${roleLabel}】${layerText}${stTypeText}｜借採：${rule.allowed_trade === 'ALL' ? '皆可' : '僅限' + rule.allowed_trade}${targetText}${volText}${rule.allowed_sales_tiers?.length ? '｜月銷：' + rule.allowed_sales_tiers.join('/') + '級' : ''}`
          : `預設用途：【${roleLabel}】（尚未建立獨立規則）${targetText}`
        const statText = xStat ? `\n現況：${xStat.skuCount || 0} 品項 / ${(xStat.pcs || 0).toLocaleString()} PCS（${this.activeExceptionFilterHint}：${modeErrCnt} 筆）${cfText}${motionText}` : `${cfText}${motionText}`

        const isCustomizedLabel = effectiveLabel !== rawLabel
        const m = String(effectiveLabel).match(/80([A-Z0-9]{2,4}\d{2,3})/)
        const baseShort = (widthPx >= 110 || isCustomizedLabel) ? effectiveLabel : (m ? m[1] : xCode)
        let displayShort = baseShort
        if (this.mapColorMode === 'WALK_DISTANCE' && widthPx >= 75) {
          displayShort = `${baseShort} (${motion.roundTripSec}s)`
        } else if (this.mapColorMode === 'PLANNING_SANDBOX' && targets.length > 0 && widthPx >= 85) {
          displayShort = `${baseShort}｜${this.formatTargetToken(targets[0]).replace(/^(大區|區):/, '')}`
        }

        return {
          statusClass,
          customBg,
          capPct,
          hasError: modeErrCnt > 0,
          tooltip: `${effectiveLabel}（排號 ${xCode}）\n${ruleText}${statText}`,
          shortLabel: displayShort
        }
      }

      if (zoneObj.meterMode && zoneObj.shell) {
        const px = zoneObj.pxPerM || 20
        const padLeft = 36
        const padTop = 36
        const { widthM, depthM, rooms = [], columns = [], cutouts = [], dividers = [] } = zoneObj.shell
        const racks = floorData.zoneRacks?.[zoneObj.id] || []

        const nodes = []
        rooms.forEach((rm, rIdx) => {
          nodes.push({
            uid: `${zoneObj.id}-rm-${rIdx}`,
            left: padLeft + rm.x * px,
            top: padTop + rm.y * px,
            width: rm.w * px,
            height: rm.h * px,
            label: rm.label,
            rawLabel: rm.label,
            shortLabel: rm.label,
            xCode: '',
            isRack: false,
            isVertical: false,
            statusClass: '',
            customBg: '',
            capPct: null,
            hasError: false,
            tooltip: `${rm.label} (${rm.w}m × ${rm.h}m)`
          })
        })

        racks.forEach((rk, rkIdx) => {
          const rawW = rk.w * px - 1
          const rawH = rk.h * px - 1
          const rawLeft = padLeft + rk.x * px
          const rawTop = padTop + rk.y * px
          const g = applySlimRackGeom(rawLeft, rawTop, rawW, rawH)
          const effectiveLabel = resolveEffectiveLabel(rk.xCode, rk.label)
          const dec = decorateRack(rk.xCode, rk.label, effectiveLabel, rawW, rk)
          nodes.push({
            uid: `${zoneObj.id}-rk-${rkIdx}`,
            left: g.left,
            top: g.top,
            width: g.w,
            height: g.h,
            rawGeom: rk,
            label: effectiveLabel,
            rawLabel: rk.label,
            shortLabel: dec.shortLabel,
            xCode: rk.xCode,
            isRack: true,
            isVertical: rawH > rawW * 1.4,
            statusClass: dec.statusClass,
            customBg: dec.customBg,
            capPct: dec.capPct,
            hasError: dec.hasError,
            tooltip: dec.tooltip
          })
        })

        const colMarkers = columns.map(c => ({
          left: padLeft + c.x * px - 5,
          top: padTop + c.y * px - 5,
          title: `結構柱位 (${c.x}m, ${c.y}m)`
        }))

        const nwCut = cutouts.find(ct => ct.x === 0 && ct.y === 0)
        const swCut = cutouts.find(ct => ct.x === 0 && ct.y > 0)
        const pts = []
        pts.push(nwCut ? `${nwCut.w * px},0` : '0,0')
        pts.push(`${widthM * px},0`)
        pts.push(`${widthM * px},${depthM * px}`)
        if (swCut) {
          pts.push(`${swCut.w * px},${depthM * px}`)
          pts.push(`${swCut.w * px},${swCut.y * px}`)
          pts.push(`0,${swCut.y * px}`)
        } else {
          pts.push(`0,${depthM * px}`)
        }
        if (nwCut) {
          pts.push(`0,${nwCut.h * px}`)
          pts.push(`${nwCut.w * px},${nwCut.h * px}`)
        }
        const outlinePoints = pts.join(' ')

        const dividerLines = dividers.map(dv => ({
          x1: dv.x1 * px,
          y1: dv.y1 * px,
          x2: dv.x2 * px,
          y2: dv.y2 * px,
          label: dv.label || ''
        }))

        return {
          width: padLeft * 2 + widthM * px,
          height: padTop + depthM * px + 24,
          outerFrame: {
            left: padLeft,
            top: padTop,
            width: widthM * px,
            height: depthM * px,
            points: outlinePoints
          },
          dividers: dividerLines,
          columns: colMarkers,
          nodes
        }
      }

      const [rMin, rMax, cMin, cMax] = zoneObj.crop
      const cellW = zoneObj.cellW || (isEastRight ? 9 : 14)
      const cellH = zoneObj.cellH || (isEastRight ? 11 : 14)
      const pad = 36

      const croppedItems = floorData.i.filter(([r, c, sr, sc]) => {
        const rEnd = r + sr
        const cEnd = c + sc
        return rEnd >= rMin && r <= rMax && cEnd >= cMin && c <= cMax
      })

      const nodes = croppedItems.map(([r, c, sr, sc, label, xCode], cIdx) => {
        const isRack = Boolean(xCode)
        let left, top, w, h
        if (isEastRight) {
          left = (rMax - (r + sr)) * cellW + pad
          top = (c - cMin) * cellH + pad
          w = Math.max(14, sr * cellW - (isRack ? 1 : 0))
          h = Math.max(14, sc * cellH - (isRack ? 1 : 0))
        } else {
          left = (c - cMin) * cellW + pad
          top = (r - rMin) * cellH + pad
          w = Math.max(16, sc * cellW - (isRack ? 1 : 0))
          h = Math.max(18, sr * cellH - (isRack ? 1 : 0))
        }

        const g = isRack ? applySlimRackGeom(left, top, w, h) : { left, top, w, h }
        const effectiveLabel = isRack ? resolveEffectiveLabel(xCode, label) : label
        const dec = isRack ? decorateRack(xCode, label, effectiveLabel, w, null) : { statusClass: '', customBg: '', capPct: null, hasError: false, tooltip: label, shortLabel: label }
        return {
          uid: `${zoneObj.id}-c-${cIdx}`,
          left: g.left,
          top: g.top,
          width: g.w,
          height: g.h,
          rawGeom: null,
          label: effectiveLabel,
          rawLabel: label,
          shortLabel: dec.shortLabel,
          xCode,
          isRack,
          isVertical: h > w * 1.4 && isRack,
          statusClass: dec.statusClass,
          customBg: dec.customBg,
          capPct: dec.capPct,
          hasError: dec.hasError,
          tooltip: dec.tooltip
        }
      })

      const canvasWidth = isEastRight
        ? (rMax - rMin + 4) * cellW + pad * 2
        : (cMax - cMin + 4) * cellW + pad * 2
      const canvasHeight = isEastRight
        ? (cMax - cMin + 4) * cellH + pad * 2
        : (rMax - rMin + 4) * cellH + pad * 2

      return {
        width: Math.max(640, canvasWidth),
        height: Math.max(460, canvasHeight),
        outerFrame: null,
        dividers: [],
        columns: [],
        nodes
      }
    },
    selectedRackFilteredExceptions() {
      if (this.selectedMapRacks.length !== 1) return []
      return this.filterRackExceptions(this.selectedMapRacks[0], this.mapColorMode)
    },
    selectedRackMotion() {
      if (this.selectedMapRacks.length !== 1) return { roundTripM: 0, roundTripSec: 0, tier: '-' }
      const rk = this.selectedMapRacks[0]
      const draftRule = {
        walk_distance_m: Number(this.mapEditRule.walk_distance_m || 0),
        round_trip_sec: Math.round(Number(this.mapEditRule.round_trip_sec || 0)),
        allowed_volumes: this.mapEditRule.allowed_volumes || []
      }
      return this.calcNodeMotionMetrics(rk.rawGeom, draftRule)
    },
    selectedRackStats() {
      if (this.selectedMapRacks.length !== 1) {
        return { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, pcs: 0, skuCount: 0, usedCf: 0, accuracyPct: 100, topCatsText: '-', tiers: {} }
      }
      const rk = this.selectedMapRacks[0]
      const st = this.computeSegmentStats(rk.xCode, rk.rawLabel || rk.label, this.hasSlotReport)
      if (!st || st.total === 0) {
        return { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, pcs: 0, skuCount: 0, usedCf: 0, accuracyPct: 100, topCatsText: '-', tiers: {} }
      }
      const modeErr = this.selectedRackFilteredExceptions.length
      const topCats = Object.entries(st.cats || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, v]) => `${k}(${v})`)
        .join('、') || '-'
      return {
        ...st,
        failed: modeErr,
        passed: Math.max(0, st.total - modeErr),
        pcs: Math.round(st.pcs || 0),
        skuCount: Number(st.skuCount || 0),
        usedCf: Number((st.usedCf || 0).toFixed(2)),
        accuracyPct: st.total > 0 ? Number((((st.total - modeErr) / st.total) * 100).toFixed(1)) : 100,
        topCatsText: topCats
      }
    },
    selectedRackHealth() {
      return this.evaluateCubicHealth(this.selectedRackStats.usedCf, this.mapEditRule.max_cubic_feet)
    }
  },
  mounted() {
    window.addEventListener('mousemove', this.onCanvasMouseMove)
    window.addEventListener('mouseup', this.onCanvasMouseUp)
  },
  beforeUnmount() {
    if (this._dragRaf) cancelAnimationFrame(this._dragRaf)
    window.removeEventListener('mousemove', this.onCanvasMouseMove)
    window.removeEventListener('mouseup', this.onCanvasMouseUp)
  },
  methods: {
    // 主路線顯示順序編號前綴（橫向穿越通道不編號）
    formatRouteDisplayLabel(rt) {
      if (!rt) return ''
      if (rt.routeType !== 'SHORTCUT' && rt.order) {
        return `#${rt.order} ${rt.name}`
      }
      return rt.name
    },
    isWaypointConnected(wp) {
      if (!wp) return false
      const wx = Number(wp.x)
      const wy = Number(wp.y)
      return (this.currentZoneRoutes || []).some(rt =>
        (rt.points || []).some(p => Math.hypot(Number(p.x) - wx, Number(p.y) - wy) < 0.25)
      )
    },
    queryCrossZoneWaypointSuggestions(queryString, cb) {
      const zId = (this.currentZoneObj?.id || '').replace(/-STORAGE$/, '')
      const allWps = this.modeSettings.waypoint_nodes || []
      const names = Array.from(new Set(
        allWps
          .filter(w => w.zoneId !== zId && w.name)
          .map(w => String(w.name).trim())
      ))
      const results = (queryString ? names.filter(n => n.toLowerCase().includes(queryString.toLowerCase())) : names)
        .map(n => ({ value: n }))
      cb(results)
    },
    snapToNearbyWaypoint(meterX, meterY) {
      const wps = this.currentZoneWaypoints || []
      let best = null
      let minDist = 1.2
      for (const wp of wps) {
        const d = Math.hypot(meterX - Number(wp.x || 0), meterY - Number(wp.y || 0))
        if (d <= minDist) {
          minDist = d
          best = { x: Number(wp.x), y: Number(wp.y) }
        }
      }
      return best
    },
    onWaypointMouseDown(wp, event) {
      if (!this.isSysAdmin || event.button !== 0) return
      this.draggingWaypoint = wp
      this.draggingWaypointMoved = false
    },
    onMapToolModeChange(val) {
      this.drawingHoverPoint = null
      this.editingRouteId = null
      if (val === 'DRAW_ROUTE') {
        this.drawingRouteDraft = {
          name: `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'A'} 撿貨路線`,
          routeType: 'GENERAL',
          points: []
        }
      } else if (val === 'PLACE_NODE') {
        const defaultNames = {
          START: `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'B'} 撿貨出發地`,
          PACK_SMALL: `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'A'} 小線出貨區`,
          PACK_LARGE: `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'B'} 大線出貨區`,
          STAGING: `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'B'} 集貨場地`,
          ELEVATOR: `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'B'} 電梯接駁點`
        }
        this.newNodeDraft.name = defaultNames[this.newNodeDraft.type] || '新動線點位'
      }
    },
    onDrawingRouteTypeChange(val) {
      const zPrefix = `${this.selectedMapFloor}-${this.currentZoneAreaCode || 'A'}`
      if (val === 'SHORTCUT') {
        this.drawingRouteDraft.name = `${zPrefix} 橫向穿越通道`
      } else if (val === 'SMALL') {
        this.drawingRouteDraft.name = `${zPrefix} 小線撿貨路線`
      } else if (val === 'LARGE') {
        this.drawingRouteDraft.name = `${zPrefix} 大線撿貨路線`
      } else {
        this.drawingRouteDraft.name = `${zPrefix} 撿貨路線`
      }
    },
    undoLastRoutePoint() {
      this.drawingRouteDraft.points.pop()
      if (this.drawingRouteDraft.points.length === 0) {
        this.drawingHoverPoint = null
      }
    },
    snapOrthoPoint(rawX, rawY, prevPt, shiftPressed = false) {
      const useOrtho = shiftPressed ? !this.orthoSnapEnabled : this.orthoSnapEnabled
      if (!useOrtho || !prevPt) {
        return { x: Number(rawX.toFixed(2)), y: Number(rawY.toFixed(2)) }
      }
      const dx = Math.abs(rawX - prevPt.x)
      const dy = Math.abs(rawY - prevPt.y)
      if (dx >= dy) {
        return { x: Number(rawX.toFixed(2)), y: prevPt.y }
      }
      return { x: prevPt.x, y: Number(rawY.toFixed(2)) }
    },
    getWaypointIcon(type) {
      const map = { START: '🚩', PACK_SMALL: '🏁', PACK_LARGE: '📦', STAGING: '📥', ELEVATOR: '🛗' }
      return map[type] || '📍'
    },
    getRouteStrokeColor(routeType) {
      if (routeType === 'SMALL') return '#facc15'
      if (routeType === 'LARGE') return '#fb923c'
      if (routeType === 'SHORTCUT') return '#e879f9'
      if (routeType === 'REPLENISH') return '#c084fc'
      return '#38bdf8'
    },
    formatRouteSvgPoints(points) {
      const px = this.currentZoneObj?.pxPerM || 20
      return (points || []).map(p => `${36 + p.x * px},${36 + p.y * px}`).join(' ')
    },
    async persistMotionSettings(successMsg) {
      try {
        await axios.post('/api/storage-accuracy/mode-settings/save', { settings: this.modeSettings }, this.adminHeaders)
        if (successMsg) ElMessage.success(successMsg)
      } catch (e) {
        ElMessage.error('儲存動線設定失敗：' + (e.response?.data?.message || e.message))
      }
    },
    resolvePortalTarget(wp) {
      const name = String(wp?.name || '').trim().toUpperCase()
      const curFloor = this.selectedMapFloor
      const rawCurZoneId = this.currentZoneObj?.id || ''
      const isCurStorage = rawCurZoneId.endsWith('-STORAGE')
      const curArea = this.currentZoneAreaCode

      let targetFloor = curFloor
      const flMatch = name.match(/([234678]F)/)
      if (flMatch) targetFloor = flMatch[1]

      let targetArea = ''
      let channelNo = ''

      const arrowMatch = name.match(/(?:往|->|➔|>)\s*([A-D])\s*區?\s*(\d+)?/)
      if (arrowMatch) {
        targetArea = arrowMatch[1]
        channelNo = arrowMatch[2] || ''
      } else {
        const pairMatch = name.match(/([A-D])[、,\/\-]([A-D])\s*區?(?:通道)?\s*(\d+)?/)
        if (pairMatch) {
          const [, a1, a2, num] = pairMatch
          if (curArea === a1) targetArea = a2
          else if (curArea === a2) targetArea = a1
          channelNo = num || ''
        }
      }

      if (!targetArea) return null

      let wantStorage = isCurStorage
      if (name.includes('庫區') || name.includes('STORAGE')) wantStorage = true
      else if (name.includes('撿貨') || name.includes('PICK')) wantStorage = false

      const floorZones = FLOOR_MODULES[targetFloor]?.zones || []
      const baseId = `${targetFloor}-${targetArea}`
      const storageId = `${baseId}-STORAGE`
      const candidateZoneId = (wantStorage && floorZones.some(z => z.id === storageId))
        ? storageId
        : baseId

      const existsInFloor = floorZones.some(z => z.id === candidateZoneId)
      if (!existsInFloor || (targetFloor === curFloor && candidateZoneId === rawCurZoneId)) return null
      return { floor: targetFloor, zoneId: candidateZoneId, fromArea: curArea, channelNo }
    },
    confirmDeleteWaypoint(wp) {
      if (!this.isSysAdmin) return
      ElMessageBox.prompt(
        '請輸入新的標示名稱（修改後若符合跨區格式如「往C區3」、「C、D區通道」會自動成為傳送門）：',
        `編輯標示【${wp.name}】`,
        {
          inputValue: wp.name,
          inputPlaceholder: '請輸入點位名稱...',
          confirmButtonText: '💾 儲存新名稱',
          cancelButtonText: '🗑️ 刪除此點位',
          distinguishCancelAndClose: true
        }
      ).then(async ({ value }) => {
        const newName = String(value || '').trim()
        if (!newName) return ElMessage.warning('名稱不可為空白！')
        wp.name = newName
        await this.persistMotionSettings(`✏️ 已將標示更新為【${newName}】`)
      }).catch(async (action) => {
        if (action === 'cancel') {
          this.modeSettings.waypoint_nodes = (this.modeSettings.waypoint_nodes || []).filter(item => item.id !== wp.id)
          await this.persistMotionSettings(`🗑️ 已移除點位【${wp.name}】`)
        }
      })
    },
    async onClickWaypointPin(wp, event) {
      if (this._justDraggedWp) return
      const portal = this.resolvePortalTarget(wp)
      if (portal && !(event && (event.ctrlKey || event.metaKey))) {
        if (portal.floor !== this.selectedMapFloor) {
          this.selectMapFloor(portal.floor)
        }
        this.selectMapZone(portal.zoneId)

        this.$nextTick(() => {
          const targetWps = this.currentZoneWaypoints || []
          const matchedWp = targetWps.find(item => {
            const backPortal = this.resolvePortalTarget(item)
            if (!backPortal) return false
            if (portal.channelNo) {
              return backPortal.zoneId.includes(portal.fromArea) && backPortal.channelNo === portal.channelNo
            }
            return backPortal.zoneId.includes(portal.fromArea)
          })

          if (matchedWp) {
            this.highlightedWaypointId = matchedWp.id
            const el = this.$el?.querySelector?.(`[data-wp-id="${matchedWp.id}"]`)
            if (el && typeof el.scrollIntoView === 'function') {
              el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
            }
            setTimeout(() => {
              if (this.highlightedWaypointId === matchedWp.id) {
                this.highlightedWaypointId = null
              }
            }, 2200)
            ElMessage.success(`↪ 已跳轉至【${portal.floor} - ${portal.zoneId}】並定位【${matchedWp.name}】`)
          } else if (portal.channelNo) {
            ElMessage.warning(`↪ 已跳轉至【${portal.floor} - ${portal.zoneId}】（尚未建立對應的通道 ${portal.channelNo} 標示）`)
          } else {
            ElMessage.success(`↪ 已跳轉至【${portal.floor} - ${portal.zoneId}】平面圖`)
          }
        })
        return
      }
      if (!this.isSysAdmin) return
      this.confirmDeleteWaypoint(wp)
    },
    async finishDrawingRoute() {
      if (this.drawingRouteDraft.points.length < 2) return
      const zId = (this.currentZoneObj?.id || '7F-A').replace(/-STORAGE$/, '')
      if (!Array.isArray(this.modeSettings.picking_routes)) this.modeSettings.picking_routes = []
      const routeName = String(this.drawingRouteDraft.name || `${zId} 撿貨路線`).trim()
      const isShortcut = this.drawingRouteDraft.routeType === 'SHORTCUT'
      const curMainCount = this.currentZoneRoutes.filter(r => r.routeType !== 'SHORTCUT').length
      const nextOrder = isShortcut ? null : (curMainCount + 1)

      this.modeSettings.picking_routes.push({
        id: `rt_${Date.now()}`,
        name: routeName,
        floor: this.currentRuleFloorKey,
        zoneId: zId,
        routeType: this.drawingRouteDraft.routeType,
        order: nextOrder,
        color: this.getRouteStrokeColor(this.drawingRouteDraft.routeType),
        oneWay: !isShortcut,
        points: [...this.drawingRouteDraft.points]
      })
      this.drawingRouteDraft.points = []
      this.drawingHoverPoint = null
      this.mapToolMode = 'SELECT'
      await this.persistMotionSettings(`🎉 已儲存【${nextOrder ? `#${nextOrder} ` : ''}${routeName}】並自動重算動線距離！`)
    },
    cancelDrawingRoute() {
      this.drawingRouteDraft.points = []
      this.drawingHoverPoint = null
      this.mapToolMode = 'SELECT'
    },
    async clearCurrentZoneRoutes() {
      const zId = (this.currentZoneObj?.id || '').replace(/-STORAGE$/, '')
      ElMessageBox.confirm('確定要清除本區所有手繪撿貨路線與穿越通道嗎？', '清除路線確認', {
        confirmButtonText: '確定清除',
        cancelButtonText: '取消',
        type: 'warning'
      }).then(async () => {
        this.modeSettings.picking_routes = (this.modeSettings.picking_routes || []).filter(rt => rt.zoneId !== zId && rt.zoneId !== this.currentZoneObj?.id)
        this.editingRouteId = null
        await this.persistMotionSettings('🧹 已清除本區手繪路線')
      }).catch(() => {})
    },
    // 點擊已儲存路線：改名（主路線可在開頭打 "#2 " 直接調順序）、進入轉角微調模式、或刪除該條路線
    async onClickRouteLine(rt) {
      if (!this.isSysAdmin || this.mapToolMode === 'DRAW_ROUTE' || this._justDraggedRoute) return
      const isShortcut = rt.routeType === 'SHORTCUT'
      const defaultInput = !isShortcut && rt.order ? `#${rt.order} ${rt.name}` : rt.name
      const tipText = isShortcut
        ? '可直接修改穿越通道名稱；按「儲存並調整轉角」後可拖曳黃色圓點微調位置。'
        : '可直接修改路線名稱，在開頭加上「#數字 」（如 #2 7F-D路線）即可調整撿貨順序編號；按「儲存並調整轉角」後可拖曳黃色圓點微調轉角。'

      ElMessageBox.prompt(
        tipText,
        `編輯路線【${this.formatRouteDisplayLabel(rt)}】`,
        {
          inputValue: defaultInput,
          inputPlaceholder: isShortcut ? '請輸入通道名稱...' : '例如：#1 7F-D 撿貨路線',
          confirmButtonText: '💾 儲存並調整轉角',
          cancelButtonText: '🗑️ 刪除此條路線',
          distinguishCancelAndClose: true
        }
      ).then(async ({ value }) => {
        const rawVal = String(value || '').trim()
        if (rawVal) {
          let newOrder = rt.order
          let newName = rawVal
          if (!isShortcut) {
            const orderMatch = rawVal.match(/^#?(\d+)\s+(.+)$/)
            if (orderMatch) {
              newOrder = Number(orderMatch[1])
              newName = orderMatch[2].trim()
            }
          }
          if (newName !== rt.name || newOrder !== rt.order) {
            rt.name = newName
            if (!isShortcut) rt.order = newOrder
            await this.persistMotionSettings(`✏️ 已將路線更新為【${this.formatRouteDisplayLabel(rt)}】`)
          }
        }
        this.editingRouteId = rt.id
        ElMessage.info(`已開啟【${this.formatRouteDisplayLabel(rt)}】轉角微調：可拖曳黃色圓點，或按住線段整條平移`)
      }).catch(async (action) => {
        if (action === 'cancel') {
          this.modeSettings.picking_routes = (this.modeSettings.picking_routes || []).filter(item => item.id !== rt.id)
          if (this.editingRouteId === rt.id) this.editingRouteId = null
          await this.persistMotionSettings(`🗑️ 已刪除路線【${this.formatRouteDisplayLabel(rt)}】`)
        }
      })
    },
    onRouteLineMouseDown(rt, event) {
      if (!this.isSysAdmin || this.mapToolMode === 'DRAW_ROUTE' || event.button !== 0) return
      const pt = this.getCanvasUnscaledPoint(event)
      const px = this.currentZoneObj?.pxPerM || 20
      this.draggingRouteLine = {
        route: rt,
        startMeterX: Math.max(0, (pt.x - 36) / px),
        startMeterY: Math.max(0, (pt.y - 36) / px),
        origPoints: rt.points.map(p => ({ x: Number(p.x), y: Number(p.y) })),
        moved: false
      }
    },
    onRouteVertexMouseDown(rt, pIdx, event) {
      if (!this.isSysAdmin || event.button !== 0) return
      this.draggingRouteVertex = {
        route: rt,
        index: pIdx,
        moved: false
      }
    },
    calcNodeMotionMetrics(rawGeom, rule) {
      const fl = String(this.currentRuleFloorKey || this.selectedMapFloor || '7F').trim()
      const speed = Math.max(0.2, Number(this.modeSettings.walk_speed_mps ?? 1.1))
      const isLoopMode = this.modeSettings.route_calc_mode === 'LOOP'
      const getElev = (f) => {
        if (f.startsWith('7F')) return Number(this.modeSettings.elev_sec_7F ?? 0)
        if (f.startsWith('6F')) return Number(this.modeSettings.elev_sec_6F ?? 45)
        if (f.startsWith('8F')) return Number(this.modeSettings.elev_sec_8F ?? 45)
        if (f.startsWith('4F')) return Number(this.modeSettings.elev_sec_4F ?? 90)
        if (f.startsWith('3F')) return Number(this.modeSettings.elev_sec_3F ?? 90)
        if (f.startsWith('2F')) return Number(this.modeSettings.elev_sec_2F ?? 110)
        return Number(this.modeSettings.elev_sec_1F ?? 130)
      }
      const elevSec = getElev(fl)
      const customDist = Number(rule?.walk_distance_m || 0)
      const customSec = Math.round(Number(rule?.round_trip_sec || 0))

      let roundTripM = 0
      let roundTripSec = 0
      if (customDist > 0 || customSec > 0) {
        roundTripM = customDist > 0 ? Number(customDist.toFixed(1)) : Number((Math.max(0, customSec - elevSec) * speed).toFixed(1))
        roundTripSec = customSec > 0 ? customSec : Math.round(roundTripM / speed + elevSec)
      } else {
        const zId = String(this.currentZoneObj?.id || '').replace(/-STORAGE$/, '')
        const rx = Number(rawGeom?.x ?? 15)
        const ry = Number(rawGeom?.y ?? 15)
        const rw = Number(rawGeom?.w ?? 1)
        const rh = Number(rawGeom?.h ?? 1)
        const targetX = rx + rw / 2
        const targetY = ry + rh / 2

        const allWps = this.modeSettings.waypoint_nodes || []
        const startWp = allWps.find(w => w.type === 'START' && w.zoneId === zId) ||
                        allWps.find(w => w.type === 'START' && w.floor === fl) ||
                        allWps.find(w => w.type === 'START') ||
                        { zoneId: '7F-B', x: 52, y: 30 }

        const vols = rule?.allowed_volumes || []
        const preferSmall = vols.includes('小材積') && !vols.includes('大材積') && !vols.includes('超大材')
        const packType = preferSmall ? 'PACK_SMALL' : 'PACK_LARGE'
        const packWp = allWps.find(w => w.type === packType && w.zoneId === zId) ||
                       allWps.find(w => w.type === 'STAGING' && w.zoneId === zId) ||
                       allWps.find(w => w.type === packType && w.floor === fl) ||
                       allWps.find(w => w.type === packType) ||
                       { zoneId: '7F-A', x: 24, y: 12, dwellSec: 10 }

        const mainRoutes = this.currentZoneRoutes
          .filter(r => r.routeType !== 'SHORTCUT')
          .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))
        const shortcutRoutes = this.currentZoneRoutes.filter(r => r.routeType === 'SHORTCUT')
        let totalWalkM = 0

        if (mainRoutes.length > 0) {
          const rt = mainRoutes[0]
          let bestIdx = 0
          let minSnapDist = Infinity
          rt.points.forEach((p, idx) => {
            const d = Math.abs(p.x - targetX) + Math.abs(p.y - targetY)
            if (d < minSnapDist) {
              minSnapDist = d
              bestIdx = idx
            }
          })
          let pathBefore = 0
          for (let i = 1; i <= bestIdx; i++) {
            pathBefore += Math.abs(rt.points[i].x - rt.points[i - 1].x) + Math.abs(rt.points[i].y - rt.points[i - 1].y)
          }
          let pathAfter = 0
          for (let i = bestIdx + 1; i < rt.points.length; i++) {
            pathAfter += Math.abs(rt.points[i].x - rt.points[i - 1].x) + Math.abs(rt.points[i].y - rt.points[i - 1].y)
          }
          totalWalkM = pathBefore + minSnapDist * 2 + pathAfter

          shortcutRoutes.forEach(sc => {
            if (sc.points.length >= 2) {
              const sA = sc.points[0]
              const sB = sc.points[sc.points.length - 1]
              const scLen = Math.abs(sB.x - sA.x) + Math.abs(sB.y - sA.y)
              const startPt = rt.points[0]
              const endPt = rt.points[rt.points.length - 1]
              const viaAtoB = Math.abs(startPt.x - sA.x) + Math.abs(startPt.y - sA.y) + scLen + Math.abs(sB.x - targetX) + Math.abs(sB.y - targetY) + Math.abs(endPt.x - targetX) + Math.abs(endPt.y - targetY)
              const viaBtoA = Math.abs(startPt.x - sB.x) + Math.abs(startPt.y - sB.y) + scLen + Math.abs(sA.x - targetX) + Math.abs(sA.y - targetY) + Math.abs(endPt.x - targetX) + Math.abs(endPt.y - targetY)
              totalWalkM = Math.min(totalWalkM, viaAtoB, viaBtoA)
            }
          })

          if (isLoopMode && rt.points.length >= 2) {
            const firstPt = rt.points[0]
            const lastPt = rt.points[rt.points.length - 1]
            totalWalkM += Math.abs(lastPt.x - firstPt.x) + Math.abs(lastPt.y - firstPt.y)
          }
        } else {
          const zonePenalty = (z) => (z.includes('-B') ? 35 : (z.includes('-C') ? 70 : (z.includes('-D') ? 105 : 0)))
          const curOffset = zonePenalty(zId)
          const startOffset = zonePenalty(String(startWp.zoneId || ''))
          const packOffset = zonePenalty(String(packWp.zoneId || ''))

          const leg1 = Math.abs(curOffset - startOffset) + Math.abs(targetX - startWp.x) + Math.abs(targetY - startWp.y)
          const leg2 = Math.abs(packOffset - curOffset) + Math.abs(packWp.x - targetX) + Math.abs(packWp.y - targetY)
          const leg3 = isLoopMode ? (Math.abs(startOffset - packOffset) + Math.abs(startWp.x - packWp.x) + Math.abs(startWp.y - packWp.y)) : 0
          totalWalkM = leg1 + leg2 + leg3
        }

        roundTripM = Number(totalWalkM.toFixed(1))
        roundTripSec = Math.round(roundTripM / speed + elevSec * (fl.startsWith('7F') ? 0 : 2) + Number(packWp.dwellSec || 0))
      }

      const tier = roundTripSec < 60
        ? '🥇 T1頂級黃金'
        : (roundTripSec < 120 ? '🥈 T2次級黃金' : (roundTripSec < 180 ? '🥉 T3一般區' : '📦 T4遠端區'))
      return { roundTripM, roundTripSec, tier }
    },
    aggregateRacksReconcile(rackNodes, roleShort = '', roleHint = '') {
      const nodes = (rackNodes || []).filter(n => n && n.isRack && n.xCode)
      if (nodes.length === 0) {
        return { skuCount: 0, totalPcs: 0, binRows: 0, usedCf: 0, roleShort, roleHint }
      }

      const fl = this.selectedMapFloor
      const ruleFl = this.currentRuleFloorKey
      const bySlot = this.report.bySlot || {}
      const byXRow = this.report.byXRow || {}
      const hasSlot = this.hasSlotReport

      const skuSet = new Set()
      let totalPcs = 0
      let binRows = 0
      let usedCf = 0
      const countedBinLayers = new Set()
      const countedWholeSlots = new Set()
      const countedWholeXRows = new Set()

      nodes.forEach(rk => {
        const xCode = rk.xCode
        const rawLbl = rk.rawLabel || rk.label
        const bounds = this.getEffectiveYBounds({ xCode, label: rawLbl })
        const { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ xCode, label: rawLbl })

        if (bounds.hasEffectiveY && hasSlot) {
          const yMin = Math.max(1, bounds.effYStart)
          const yMax = Math.min(200, bounds.effYEnd)
          for (let y = yMin; y <= yMax; y++) {
            const st = bySlot[`${fl}|${xCode}|${y}`] || bySlot[`${ruleFl}|${xCode}|${y}`]
            if (!st) continue

            if (hasLayer && st.layerPcs) {
              const allLayers = new Set([
                ...Object.keys(st.layerPcs || {}),
                ...Object.keys(st.layerCf || {}),
                ...Object.keys(st.layerSkus || {})
              ])
              allLayers.forEach(lc => {
                if (lc < layerStart || lc > layerEnd) return
                const cellKey = `${xCode}|${y}|${lc}`
                if (countedBinLayers.has(cellKey)) return
                countedBinLayers.add(cellKey)

                totalPcs += Number(st.layerPcs?.[lc] || 0)
                usedCf += Number(st.layerCf?.[lc] || 0)
                const skuArr = st.layerSkus?.[lc]
                if (Array.isArray(skuArr)) {
                  skuArr.forEach(s => { if (s) skuSet.add(String(s)) })
                }
              })
              const slotRowKey = `${xCode}|${y}|${layerStart}~${layerEnd}`
              if (!countedWholeSlots.has(slotRowKey)) {
                countedWholeSlots.add(slotRowKey)
                binRows += st.total || 0
              }
            } else {
              const slotKey = `${xCode}|${y}|ALL`
              if (countedWholeSlots.has(slotKey)) continue
              countedWholeSlots.add(slotKey)

              totalPcs += Number(st.pcs || 0)
              usedCf += Number(st.usedCf || 0)
              binRows += st.total || 0
              if (Array.isArray(st.skus)) {
                st.skus.forEach(s => { if (s) skuSet.add(String(s)) })
              }
            }
          }
        } else {
          const st = byXRow[`${fl}|${xCode}`] || byXRow[`${ruleFl}|${xCode}`]
          if (!st) return

          if (hasLayer && st.layerPcs) {
            const allLayers = new Set([
              ...Object.keys(st.layerPcs || {}),
              ...Object.keys(st.layerCf || {}),
              ...Object.keys(st.layerSkus || {})
            ])
            allLayers.forEach(lc => {
              if (lc < layerStart || lc > layerEnd) return
              const xLayerKey = `${xCode}|ALL|${lc}`
              if (countedBinLayers.has(xLayerKey)) return
              countedBinLayers.add(xLayerKey)

              totalPcs += Number(st.layerPcs?.[lc] || 0)
              usedCf += Number(st.layerCf?.[lc] || 0)
              const skuArr = st.layerSkus?.[lc]
              if (Array.isArray(skuArr)) {
                skuArr.forEach(s => { if (s) skuSet.add(String(s)) })
              }
            })
            const xRowKey = `${xCode}|${layerStart}~${layerEnd}`
            if (!countedWholeXRows.has(xRowKey)) {
              countedWholeXRows.add(xRowKey)
              binRows += st.total || 0
            }
          } else {
            const xRowKey = `${xCode}|ALL`
            if (countedWholeXRows.has(xRowKey)) return
            countedWholeXRows.add(xRowKey)

            totalPcs += Number(st.pcs || 0)
            usedCf += Number(st.usedCf || 0)
            binRows += st.total || 0
            if (Array.isArray(st.skus)) {
              st.skus.forEach(s => { if (s) skuSet.add(String(s)) })
            }
          }
        }
      })

      return {
        skuCount: skuSet.size,
        totalPcs: Math.round(totalPcs),
        binRows,
        usedCf: Number(usedCf.toFixed(2)),
        roleShort,
        roleHint
      }
    },
    onToggleCurrentZoneLock(val) {
      if (!this.currentZoneObj) return
      this.$emit('toggle-zone-lock', {
        zoneId: this.currentZoneObj.id,
        zoneLabel: `${this.selectedMapFloor} ${this.currentZoneObj.label}`,
        locked: Boolean(val)
      })
    },
    matchesColorModeException(ex, mode = this.mapColorMode) {
      if (!mode || mode === 'DEFAULT' || mode === 'CUBIC_HEALTH' || mode === 'PLANNING_SANDBOX' || mode === 'WALK_DISTANCE') return true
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
      const val = String(text || '').trim()
      if (!val) return
      if (label === '商品ID' && typeof this.$copySkuId === 'function') {
        this.$copySkuId(val)
        return
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(() => {
          ElMessage.success(`📋 已複製${label}：${val}`)
        }).catch(() => {
          this.fallbackCopyText(val, label)
        })
      } else {
        this.fallbackCopyText(val, label)
      }
    },
    fallbackCopyText(val, label) {
      const ta = document.createElement('textarea')
      ta.value = val
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      try {
        document.execCommand('copy')
        ElMessage.success(`📋 已複製${label}：${val}`)
      } catch (e) {
        ElMessage.warning('複製失敗，請手動選取複製')
      }
      document.body.removeChild(ta)
    },
    getCategoryColor(catCode) {
      return CAT_PALETTE[String(catCode || '').toUpperCase()] || '#047857'
    },
    async onColorModeChange(val) {
      if (val === 'PLANNING_SANDBOX') {
        this.showInspector = true
        if ((this.sandboxDemand.categories || []).length === 0) {
          await this.fetchPlanningDemand()
        }
      }
    },
    async fetchPlanningDemand() {
      this.sandboxLoading = true
      try {
        const res = await axios.get('/api/storage-accuracy/planning-demand')
        if (res.data?.success) {
          this.sandboxDemand = {
            categories: res.data.categories || [],
            zones: res.data.zones || []
          }
        }
      } catch (e) {
        ElMessage.error('載入規劃需求才數失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.sandboxLoading = false
      }
    },
    getSandboxKeyForRack(rk) {
      const bounds = this.getEffectiveYBounds({ xCode: rk.xCode, label: rk.rawLabel || rk.label })
      const y1 = bounds.hasEffectiveY ? String(bounds.effYStart).padStart(3, '0') : '001'
      const y2 = bounds.hasEffectiveY ? String(bounds.effYEnd).padStart(3, '0') : '999'
      return `${this.currentRuleFloorKey}|${rk.xCode}|${y1}~${y2}`
    },
    assignSandboxTargetToSelected() {
      if (!this.sandboxActiveToken || this.selectedMapRacks.length === 0) return
      const next = { ...this.sandboxDraftMap }
      this.selectedMapRacks.forEach(rk => {
        const base = this.buildRulePayloadForX(rk)
        const key = this.getSandboxKeyForRack(rk)
        const existing = next[key] ? next[key].targets : (base.allowed_targets || [])
        const merged = Array.from(new Set([...existing, this.sandboxActiveToken]))
        next[key] = {
          payload: base,
          isNewRule: !base.id,
          max_cubic_feet: Number(base.max_cubic_feet || 0),
          targets: merged
        }
      })
      this.sandboxDraftMap = next
      ElMessage.success(`已於沙盤將【${this.sandboxActiveLabel}】加入 ${this.selectedMapRacks.length} 段貨架`)
    },
    replaceSandboxTargetOnSelected() {
      if (!this.sandboxActiveToken || this.selectedMapRacks.length === 0) return
      const next = { ...this.sandboxDraftMap }
      this.selectedMapRacks.forEach(rk => {
        const base = this.buildRulePayloadForX(rk)
        const key = this.getSandboxKeyForRack(rk)
        next[key] = {
          payload: base,
          isNewRule: !base.id,
          max_cubic_feet: Number(base.max_cubic_feet || 0),
          targets: [this.sandboxActiveToken]
        }
      })
      this.sandboxDraftMap = next
      ElMessage.success(`已於沙盤將 ${this.selectedMapRacks.length} 段貨架設為僅限【${this.sandboxActiveLabel}】`)
    },
    clearSandboxTargetOnSelected() {
      if (this.selectedMapRacks.length === 0) return
      const next = { ...this.sandboxDraftMap }
      this.selectedMapRacks.forEach(rk => {
        const base = this.buildRulePayloadForX(rk)
        const key = this.getSandboxKeyForRack(rk)
        next[key] = {
          payload: base,
          isNewRule: !base.id,
          max_cubic_feet: Number(base.max_cubic_feet || 0),
          targets: []
        }
      })
      this.sandboxDraftMap = next
    },
    resetSandboxDraft() {
      this.sandboxDraftMap = {}
      ElMessage.info('已重置沙盤推演草稿')
    },
    commitSandboxToRules() {
      if (this.isCurrentZoneLocked) return ElMessage.warning('🔒 本區已開啟防異動鎖定，無法套用為正式規則！')
      const entries = Object.values(this.sandboxDraftMap)
      if (entries.length === 0) return
      ElMessageBox.confirm(`確定要將沙盤調整的 ${entries.length} 段儲位大區配置正式寫入系統規則嗎？`, '套用沙盤規劃確認', {
        confirmButtonText: '確定套用',
        cancelButtonText: '取消',
        type: 'warning'
      }).then(async () => {
        this.batchSaving = true
        try {
          const payloads = entries.map(ent => ({
            ...ent.payload,
            allowed_targets: [...ent.targets]
          }))
          for (let i = 0; i < payloads.length; i += 10) {
            const chunk = payloads.slice(i, i + 10)
            await Promise.all(chunk.map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.adminHeaders)))
          }
          this.sandboxDraftMap = {}
          this.$emit('refresh')
          ElMessage.success(`🎉 已成功將 ${payloads.length} 段沙盤規劃套用為正式規則！`)
        } catch (e) {
          ElMessage.error('套用沙盤規則失敗：' + (e.response?.data?.message || e.message))
        } finally {
          this.batchSaving = false
        }
      }).catch(() => {})
    },
    toggleSegmentSort(key) {
      if (this.segmentItemsModal.sortKey === key) {
        this.segmentItemsModal.sortOrder = this.segmentItemsModal.sortOrder === 'asc' ? 'desc' : 'asc'
      } else {
        this.segmentItemsModal.sortKey = key
        const defaultDescKeys = new Set(['qty', 'age', 'fifo_mixed', 'unit_cubic_feet', 'total_cubic_feet', 'monthly_sales'])
        this.segmentItemsModal.sortOrder = defaultDescKeys.has(key) ? 'desc' : 'asc'
      }
      this.segmentItemsModal.page = 1
    },
    getSegmentSortIcon(key) {
      if (this.segmentItemsModal.sortKey !== key) return '⇅'
      return this.segmentItemsModal.sortOrder === 'asc' ? '▲' : '▼'
    },
    async openSegmentItemsModal(rackObj) {
      const rawLbl = rackObj.rawLabel || rackObj.label
      const bounds = this.getEffectiveYBounds({ xCode: rackObj.xCode, label: rawLbl })
      const { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ ...rackObj, label: rawLbl })
      const matchedRule = this.findMatchedRuleForRack(rackObj)

      const y1 = bounds.hasEffectiveY ? String(bounds.effYStart).padStart(3, '0') : '001'
      const y2 = bounds.hasEffectiveY ? String(bounds.effYEnd).padStart(3, '0') : '999'
      const l1 = hasLayer ? layerStart : (matchedRule?.layer_start || 'A')
      const l2 = hasLayer ? layerEnd : (matchedRule?.layer_end || 'Z')

      this.segmentItemsModal = {
        visible: true,
        loading: true,
        title: `${this.currentRuleFloorKey} - ${rackObj.label || rackObj.xCode} (${y1}~${y2}座 ${l1}~${l2}層)`,
        keyword: '',
        onlyFifoMixed: this.mapColorMode === 'FIFO_MIXED',
        sortKey: 'total_cubic_feet',
        sortOrder: 'desc',
        page: 1,
        pageSize: 50,
        summary: { itemCount: 0, totalQty: 0, totalCf: 0, fifoMixedCount: 0 },
        items: Object.freeze([])
      }
      try {
        const res = await axios.get('/api/storage-accuracy/segment-items', {
          params: {
            floor: this.currentRuleFloorKey,
            x_start: rackObj.xCode,
            x_end: rackObj.xCode,
            y_start: y1,
            y_end: y2,
            layer_start: l1,
            layer_end: l2
          }
        })
        if (res.data?.success) {
          this.segmentItemsModal.summary = res.data.summary || { itemCount: 0, totalQty: 0, totalCf: 0, fifoMixedCount: 0 }
          this.segmentItemsModal.items = Object.freeze(res.data.items || [])
        }
      } catch (e) {
        ElMessage.error('載入儲位商品明細失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.segmentItemsModal.loading = false
      }
    },
    exportSegmentItemsExcel() {
      const rows = [
        ['儲位', '商品ID', '商品名稱', '借/採', '庫存數(PCS)', '庫齡(天)', 'FIFO狀態', '混放明細', '單品才數', '總才數', '大區編', '大區名', '區編', '區名', '材積判斷', '月銷量', '月銷級距']
      ]
      this.filteredSegmentItems.forEach(it => {
        rows.push([
          it.bin_code, it.sku_id, it.sku_name, it.trade_type, it.qty, it.age,
          it.fifo_mixed ? 'FIFO混放異常' : '正常', it.fifo_ages_text || '',
          it.unit_cubic_feet, it.total_cubic_feet, it.cat_code, it.cat_name,
          it.zone_id, it.zone_name, it.volume_type, it.monthly_sales, it.sales_tier_label
        ])
      })
      const ws = XLSX.utils.aoa_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '段位商品明細')
      const safeTitle = this.segmentItemsModal.title.replace(/[\\/:*?"<>|]/g, '_')
      XLSX.writeFile(wb, `儲位商品明細_${safeTitle}_${new Date().toISOString().slice(0, 10)}.xlsx`)
      ElMessage.success('🎉 已匯出該段商品明細 Excel！')
    },
    lookupUnitCf(floor, area, storageType) {
      const st = String(storageType || '').trim()
      const cat = this.unitCfCatalog
      if (!st || !cat) return 0
      const fl = String(floor || '').trim()
      const ar = String(area || '').trim().toUpperCase()
      const baseFl = fl.startsWith('2F') ? '2F' : fl
      return (
        cat.exactMap?.[`${fl}|${ar}|${st}`] ||
        cat.exactMap?.[`${baseFl}|${ar}|${st}`] ||
        cat.floorTypeMap?.[`${fl}|${st}`] ||
        cat.floorTypeMap?.[`${baseFl}|${st}`] ||
        cat.globalTypeMap?.[st] ||
        0
      )
    },
    recalcMapEditCubicFeet() {
      const mGrids = Math.max(0, Number(this.mapEditRule.rack_grid_count || 0))
      const sGrids = this.mapEditRule.hasSubRack ? Math.max(0, Number(this.mapEditRule.sub_rack_grid_count || 0)) : 0
      if (mGrids <= 0 && sGrids <= 0) return
      const total = Number((mGrids * this.mapEditMainUnitCf + sGrids * this.mapEditSubUnitCf).toFixed(1))
      if (total > 0) this.mapEditRule.max_cubic_feet = total
    },
    onToggleMapEditSubRack(val) {
      if (val && !this.mapEditRule.sub_storage_type) {
        this.mapEditRule.sub_storage_type = 'AGV層架-紙抽'
      }
      this.recalcMapEditCubicFeet()
    },
    evaluateCubicHealth(usedCf, maxCf) {
      const used = Number(usedCf || 0)
      const cap = Number(maxCf || 0)
      if (cap <= 0) {
        return { pct: 0, label: '⚪ 未設定才數上限', badgeClass: 'health-unset', barClass: 'bg-amber', mapClass: 'fp-status-unset' }
      }
      const lowMax = Number(this.modeSettings.health_low_max ?? 40)
      const tightMin = Number(this.modeSettings.health_tight_min ?? 85)
      const overloadMin = Number(this.modeSettings.health_overload_min ?? 100)
      const pct = Number(((used / cap) * 100).toFixed(1))
      if (pct > overloadMin) return { pct, label: `🔴 超載 (${pct}%)`, badgeClass: 'health-overload', barClass: 'bg-red', mapClass: 'fp-status-err' }
      if (pct >= tightMin) return { pct, label: `🟠 緊繃 (${pct}%)`, badgeClass: 'health-tight', barClass: 'bg-amber', mapClass: 'fp-status-borrow' }
      if (pct >= lowMax) return { pct, label: `🟢 健康 (${pct}%)`, badgeClass: 'health-ok', barClass: 'bg-green', mapClass: 'fp-status-cat' }
      return { pct, label: `🟡 偏低 (${pct}%)`, badgeClass: 'health-low', barClass: 'bg-amber', mapClass: 'fp-status-buy' }
    },
    getCanvasUnscaledPoint(event) {
      const el = this.$refs.fpScaleInner
      if (!el) return { x: 0, y: 0 }
      const rect = el.getBoundingClientRect()
      const zoom = this.mapZoom || 1
      return { x: (event.clientX - rect.left) / zoom, y: (event.clientY - rect.top) / zoom }
    },
    async onCanvasMouseDown(event) {
      if (!this.isSysAdmin || event.button !== 0) return
      const pt = this.getCanvasUnscaledPoint(event)
      const px = this.currentZoneObj?.pxPerM || 20
      const meterX = Number(Math.max(0, (pt.x - 36) / px).toFixed(2))
      const meterY = Number(Math.max(0, (pt.y - 36) / px).toFixed(2))

      if (this.mapToolMode === 'PLACE_NODE') {
        const zId = (this.currentZoneObj?.id || '7F-B').replace(/-STORAGE$/, '')
        if (!Array.isArray(this.modeSettings.waypoint_nodes)) this.modeSettings.waypoint_nodes = []
        const nodeName = String(this.newNodeDraft.name || '').trim() || `${zId} 新點位`
        this.modeSettings.waypoint_nodes.push({
          id: `wp_${Date.now()}`,
          type: this.newNodeDraft.type,
          name: nodeName,
          floor: this.currentRuleFloorKey,
          zoneId: zId,
          x: meterX,
          y: meterY,
          dwellSec: this.newNodeDraft.type === 'START' ? 0 : 10
        })
        this.mapToolMode = 'SELECT'
        await this.persistMotionSettings(`📍 已於 (${meterX}m, ${meterY}m) 設定【${nodeName}】！`)
        return
      }

      if (this.mapToolMode === 'DRAW_ROUTE') {
        const wpSnap = this.snapToNearbyWaypoint(meterX, meterY)
        const pts = this.drawingRouteDraft.points
        const prevPt = pts.length > 0 ? pts[pts.length - 1] : null
        const snapped = wpSnap || this.snapOrthoPoint(meterX, meterY, prevPt, event.shiftKey)
        pts.push(snapped)
        this.drawingHoverPoint = snapped
        return
      }

      // 點擊空白處退出單條路線編輯高亮狀態
      this.editingRouteId = null

      this.dragSelect.active = true
      this.dragSelect.isDraggingBox = false
      this.dragSelect.startX = pt.x
      this.dragSelect.startY = pt.y
      this.dragSelect.currentX = pt.x
      this.dragSelect.currentY = pt.y
      this.dragSelect.appendMode = Boolean(this.mapMultiSelectMode || event.ctrlKey || event.metaKey || event.shiftKey)
    },
    onCanvasMouseMove(event) {
      // 1. 單獨拖曳路線轉角節點（支援自動吸附接駁點與正交拉直）
      if (this.draggingRouteVertex) {
        const pt = this.getCanvasUnscaledPoint(event)
        const px = this.currentZoneObj?.pxPerM || 20
        const meterX = Math.max(0, (pt.x - 36) / px)
        const meterY = Math.max(0, (pt.y - 36) / px)
        const { route, index } = this.draggingRouteVertex
        const wpSnap = this.snapToNearbyWaypoint(meterX, meterY)
        const prevPt = index > 0 ? route.points[index - 1] : null
        const snapped = wpSnap || this.snapOrthoPoint(meterX, meterY, prevPt, event.shiftKey)
        route.points[index] = snapped
        this.draggingRouteVertex.moved = true
        return
      }

      // 2. 整條路線平移拖曳
      if (this.draggingRouteLine) {
        const pt = this.getCanvasUnscaledPoint(event)
        const px = this.currentZoneObj?.pxPerM || 20
        const curMeterX = Math.max(0, (pt.x - 36) / px)
        const curMeterY = Math.max(0, (pt.y - 36) / px)
        const dx = curMeterX - this.draggingRouteLine.startMeterX
        const dy = curMeterY - this.draggingRouteLine.startMeterY
        if (Math.hypot(dx, dy) > 0.12) {
          this.draggingRouteLine.moved = true
          this.draggingRouteLine.route.points = this.draggingRouteLine.origPoints.map(p => ({
            x: Number(Math.max(0, p.x + dx).toFixed(2)),
            y: Number(Math.max(0, p.y + dy).toFixed(2))
          }))
        }
        return
      }

      // 3. 拖曳標示點位（同步拉動原本就接在這個標示上的路線端點）
      if (this.draggingWaypoint) {
        const pt = this.getCanvasUnscaledPoint(event)
        const px = this.currentZoneObj?.pxPerM || 20
        const oldX = Number(this.draggingWaypoint.x)
        const oldY = Number(this.draggingWaypoint.y)
        const newX = Number(Math.max(0, (pt.x - 36) / px).toFixed(2))
        const newY = Number(Math.max(0, (pt.y - 36) / px).toFixed(2))
        this.draggingWaypoint.x = newX
        this.draggingWaypoint.y = newY
        this.draggingWaypointMoved = true

        this.currentZoneRoutes.forEach(rt => {
          (rt.points || []).forEach(p => {
            if (Math.hypot(Number(p.x) - oldX, Number(p.y) - oldY) < 0.25) {
              p.x = newX
              p.y = newY
            }
          })
        })
        return
      }

      if (this.mapToolMode === 'DRAW_ROUTE' && this.drawingRouteDraft.points.length > 0) {
        const pt = this.getCanvasUnscaledPoint(event)
        const px = this.currentZoneObj?.pxPerM || 20
        const meterX = Math.max(0, (pt.x - 36) / px)
        const meterY = Math.max(0, (pt.y - 36) / px)
        const wpSnap = this.snapToNearbyWaypoint(meterX, meterY)
        const pts = this.drawingRouteDraft.points
        this.drawingHoverPoint = wpSnap || this.snapOrthoPoint(meterX, meterY, pts[pts.length - 1], event.shiftKey)
      }

      if (!this.dragSelect.active) return
      const clientX = event.clientX
      const clientY = event.clientY
      if (this._dragRaf) return
      this._dragRaf = requestAnimationFrame(() => {
        this._dragRaf = null
        if (!this.dragSelect.active) return
        const pt = this.getCanvasUnscaledPoint({ clientX, clientY })
        this.dragSelect.currentX = pt.x
        this.dragSelect.currentY = pt.y
        if (!this.dragSelect.isDraggingBox) {
          const dist = Math.hypot(pt.x - this.dragSelect.startX, pt.y - this.dragSelect.startY)
          if (dist > 6) this.dragSelect.isDraggingBox = true
        }
      })
    },
    onCanvasMouseUp() {
      if (this.draggingRouteVertex) {
        const { route, moved } = this.draggingRouteVertex
        this.draggingRouteVertex = null
        if (moved) {
          this._justDraggedRoute = true
          setTimeout(() => { this._justDraggedRoute = false }, 80)
          this.persistMotionSettings(`📍 已微調路線【${this.formatRouteDisplayLabel(route)}】的轉角位置`)
        }
        return
      }

      if (this.draggingRouteLine) {
        const { route, moved } = this.draggingRouteLine
        this.draggingRouteLine = null
        if (moved) {
          this._justDraggedRoute = true
          setTimeout(() => { this._justDraggedRoute = false }, 80)
          this.persistMotionSettings(`↔ 已移動整條路線【${this.formatRouteDisplayLabel(route)}】`)
        }
        return
      }

      if (this.draggingWaypoint) {
        const wp = this.draggingWaypoint
        const moved = this.draggingWaypointMoved
        this.draggingWaypoint = null
        this.draggingWaypointMoved = false
        if (moved) {
          this._justDraggedWp = true
          setTimeout(() => { this._justDraggedWp = false }, 80)
          this.persistMotionSettings(`📍 已移動【${wp.name}】至 (${wp.x}m, ${wp.y}m)`)
        }
        return
      }

      if (!this.dragSelect.active) return
      const wasDraggingBox = this.dragSelect.isDraggingBox
      const box = this.dragBoxRect
      const appendMode = this.dragSelect.appendMode

      this.dragSelect.active = false
      this.dragSelect.isDraggingBox = false

      if (wasDraggingBox) {
        this._justDraggedBox = true
        setTimeout(() => { this._justDraggedBox = false }, 60)

        const hitNodes = (this.currentFloorCanvas.nodes || []).filter(n => {
          if (!n.isRack) return false
          return n.left <= box.right && (n.left + n.width) >= box.left && n.top <= box.bottom && (n.top + n.height) >= box.top
        })

        if (appendMode) {
          const map = new Map(this.selectedMapRacks.map(r => [r.uid, r]))
          hitNodes.forEach(n => map.set(n.uid, n))
          this.selectedMapRacks = Array.from(map.values())
        } else {
          this.selectedMapRacks = hitNodes
        }

        if (this.selectedMapRacks.length > 0) {
          this.showInspector = true
          if (this.mapColorMode !== 'PLANNING_SANDBOX') {
            if (this.selectedMapRacks.length === 1) this.loadSingleRackRule(this.selectedMapRacks[0])
            else this.resetMapBatchForm()
          }
        }
      }
    },
    isNodeInDragBox(node) {
      if (!this.dragSelect.isDraggingBox || !node.isRack) return false
      const box = this.dragBoxRect
      return node.left <= box.right && (node.left + node.width) >= box.left && node.top <= box.bottom && (node.top + node.height) >= box.top
    },
    getSegmentCountForXCode(xCode) {
      const zoneObj = this.currentZoneObj
      const floorData = this.currentFloorModule
      if (!zoneObj || !floorData || !xCode) return 1
      if (zoneObj.meterMode && zoneObj.shell) {
        const racks = floorData.zoneRacks?.[zoneObj.id] || []
        return racks.filter(r => r.xCode === xCode).length || 1
      }
      if (Array.isArray(zoneObj.crop) && Array.isArray(floorData.i)) {
        const [rMin, rMax, cMin, cMax] = zoneObj.crop
        return floorData.i.filter(([r, c, sr, sc, , code]) =>
          code === xCode && (r + sr) >= rMin && r <= rMax && (c + sc) >= cMin && c <= cMax
        ).length || 1
      }
      return 1
    },
    getEffectiveYBounds(rackObj) {
      const xCode = rackObj.xCode
      const rawLbl = rackObj.rawLabel || rackObj.label
      const range = this.parseRackYRange(rawLbl, xCode)
      const matchedRule = this.findMatchedRuleForRack({ xCode, label: rawLbl })

      const ruleY1 = matchedRule ? Math.min(parseInt(matchedRule.y_start || '0', 10), parseInt(matchedRule.y_end || '999', 10)) : 0
      const ruleY2 = matchedRule ? Math.max(parseInt(matchedRule.y_start || '0', 10), parseInt(matchedRule.y_end || '999', 10)) : 999
      const hasSpecificSingleRuleY = Boolean(matchedRule && matchedRule.x_start === matchedRule.x_end && (ruleY2 - ruleY1 < 900))
      const segCount = this.getSegmentCountForXCode(xCode)

      if (segCount <= 1 && hasSpecificSingleRuleY) {
        return { hasEffectiveY: true, effYStart: ruleY1, effYEnd: ruleY2 }
      }

      if (segCount > 1 && range.hasYRange) {
        if (hasSpecificSingleRuleY) {
          const overlapStart = Math.max(range.yStart, ruleY1)
          const overlapEnd = Math.min(range.yEnd, ruleY2)
          const baseSpan = range.yEnd - range.yStart
          const ruleSpan = ruleY2 - ruleY1
          const isRuleForThisSegment = overlapStart <= overlapEnd && Math.abs(ruleSpan - baseSpan) <= 12
          if (isRuleForThisSegment) {
            return { hasEffectiveY: true, effYStart: ruleY1, effYEnd: ruleY2 }
          }
        }
        return { hasEffectiveY: true, effYStart: range.yStart, effYEnd: range.yEnd }
      }

      if (range.hasYRange) {
        return { hasEffectiveY: true, effYStart: range.yStart, effYEnd: range.yEnd }
      }
      if (hasSpecificSingleRuleY) {
        return { hasEffectiveY: true, effYStart: ruleY1, effYEnd: ruleY2 }
      }
      return { hasEffectiveY: false, effYStart: 0, effYEnd: 999 }
    },
    findMatchedRuleForRack(rackObj) {
      const xCode = rackObj.xCode
      if (!xCode) return null
      const rawLbl = rackObj.rawLabel || rackObj.label
      const range = this.parseRackYRange(rawLbl, xCode)
      const ruleFl = this.currentRuleFloorKey
      const targetRole = this.currentZoneObj?.defaultRole
      const isRoleSplitView = targetRole === 'PICK' || targetRole === 'STORAGE'

      const floorRules = this.rules
        .filter(r => r.enabled && (r.floor === ruleFl || r.floor === this.selectedMapFloor))
        .sort((a, b) => {
          const aSingle = a.x_start === a.x_end ? 1 : 0
          const bSingle = b.x_start === b.x_end ? 1 : 0
          if (bSingle !== aSingle) return bSingle - aSingle
          if (range.hasYRange) {
            const aY1 = Math.min(parseInt(a.y_start || '0', 10), parseInt(a.y_end || '999', 10))
            const aY2 = Math.max(parseInt(a.y_start || '0', 10), parseInt(a.y_end || '999', 10))
            const bY1 = Math.min(parseInt(b.y_start || '0', 10), parseInt(b.y_end || '999', 10))
            const bY2 = Math.max(parseInt(b.y_start || '0', 10), parseInt(b.y_end || '999', 10))
            const aExact = (aY1 === range.yStart && aY2 === range.yEnd) ? 1 : 0
            const bExact = (bY1 === range.yStart && bY2 === range.yEnd) ? 1 : 0
            if (bExact !== aExact) return bExact - aExact
            const aDist = Math.abs(aY1 - range.yStart) + Math.abs(aY2 - range.yEnd)
            const bDist = Math.abs(bY1 - range.yStart) + Math.abs(bY2 - range.yEnd)
            if (aDist !== bDist) return aDist - bDist
          }
          return (b.id || 0) - (a.id || 0)
        })

      const matchX = (r) => (r.x_start === r.x_end)
        ? (r.x_start === xCode || xCode.startsWith(r.x_start))
        : (xCode >= r.x_start && xCode <= r.x_end)

      const matchY = (r) => {
        if (!range.hasYRange) return true
        const raw1 = parseInt(r.y_start || '0', 10)
        const raw2 = parseInt(r.y_end || '999', 10)
        const rY1 = Math.min(raw1, raw2)
        const rY2 = Math.max(raw1, raw2)
        if (rY2 - rY1 >= 900) return true
        if (rY1 === range.yStart && rY2 === range.yEnd) return true
        return range.yStart <= rY2 && range.yEnd >= rY1
      }

      if (isRoleSplitView) {
        return floorRules.find(r => matchX(r) && matchY(r) && r.zone_role === targetRole) ||
               floorRules.find(r => matchX(r) && matchY(r) && r.zone_role === 'BOTH') ||
               null
      }
      return floorRules.find(r => matchX(r) && matchY(r)) || null
    },
    parseRackYRange(label, xCode) {
      const str = String(label || '').trim().toUpperCase()
      const cleanX = String(xCode || '').trim().toUpperCase()

      if (cleanX && (str === cleanX || str === `80${cleanX}` || str.startsWith(`80${cleanX} `) || str.startsWith(`${cleanX} `))) {
        return { hasYRange: false, yStart: 0, yEnd: 999, hasLayerRange: false, layerStart: '', layerEnd: '' }
      }

      const mSingleYLayerRange = str.match(/^80([A-Z0-9]{3})(\d{3})([A-Z])~([A-Z])$/)
      if (mSingleYLayerRange) {
        const yVal = parseInt(mSingleYLayerRange[2], 10)
        const l1 = mSingleYLayerRange[3]
        const l2 = mSingleYLayerRange[4]
        return {
          hasYRange: true,
          yStart: yVal,
          yEnd: yVal,
          hasLayerRange: true,
          layerStart: l1 <= l2 ? l1 : l2,
          layerEnd: l1 <= l2 ? l2 : l1
        }
      }

      const mRange = str.match(/80([A-Z0-9]{2,5}?)(\d{2,3})([A-Z])?~(\d{2,3})(?:([A-Z])(?:~([A-Z]))?)?/)
      if (mRange) {
        const n1 = parseInt(mRange[2], 10)
        const n2 = parseInt(mRange[4], 10)
        const l1 = mRange[3] && mRange[5] && !mRange[6] ? mRange[3] : (mRange[5] || mRange[3] || '')
        const l2 = mRange[3] && mRange[5] && !mRange[6] ? mRange[5] : (mRange[6] || l1)
        return {
          hasYRange: true,
          yStart: Math.min(n1, n2),
          yEnd: Math.max(n1, n2),
          hasLayerRange: Boolean(l1),
          layerStart: l1 && l2 ? (l1 <= l2 ? l1 : l2) : '',
          layerEnd: l1 && l2 ? (l1 <= l2 ? l2 : l1) : ''
        }
      }

      const mLayerOnly = str.match(/80([A-Z0-9]{2,5})([A-Z])~([A-Z])/)
      if (mLayerOnly) {
        const l1 = mLayerOnly[2]
        const l2 = mLayerOnly[3]
        return { hasYRange: false, yStart: 0, yEnd: 999, hasLayerRange: true, layerStart: l1 <= l2 ? l1 : l2, layerEnd: l1 <= l2 ? l2 : l1 }
      }

      if (cleanX.length <= 3) {
        const mSingle = str.match(/^80([A-Z0-9]{3})(\d{2,3})([A-Z])?(?:$|[^A-Z0-9~])/)
        if (mSingle) {
          const yVal = parseInt(mSingle[2], 10)
          const l1 = mSingle[3] || ''
          return { hasYRange: true, yStart: yVal, yEnd: yVal, hasLayerRange: Boolean(l1), layerStart: l1, layerEnd: l1 }
        }
      }
      return { hasYRange: false, yStart: 0, yEnd: 999, hasLayerRange: false, layerStart: '', layerEnd: '' }
    },
    getEffectiveLayerBounds(rackObj) {
      const range = this.parseRackYRange(rackObj.rawLabel || rackObj.label, rackObj.xCode)
      const matchedRule = this.findMatchedRuleForRack(rackObj)
      if (matchedRule && (matchedRule.layer_start || matchedRule.layer_end)) {
        const rL1 = String(matchedRule.layer_start || 'A').trim().toUpperCase()
        const rL2 = String(matchedRule.layer_end || 'Z').trim().toUpperCase()
        if (!(rL1 === 'A' && rL2 === 'Z')) {
          return {
            hasLayer: true,
            layerStart: rL1 <= rL2 ? rL1 : rL2,
            layerEnd: rL1 <= rL2 ? rL2 : rL1
          }
        }
      }
      if (range.hasLayerRange) {
        return { hasLayer: true, layerStart: range.layerStart, layerEnd: range.layerEnd }
      }
      const ruleFl = this.currentRuleFloorKey
      const defaultRole = this.currentZoneObj?.defaultRole
      if (ruleFl === '4F') return { hasLayer: false, layerStart: 'A', layerEnd: 'Z' }
      if (defaultRole === 'PICK') return { hasLayer: true, layerStart: 'A', layerEnd: 'B' }
      if (defaultRole === 'STORAGE') return { hasLayer: true, layerStart: 'C', layerEnd: ruleFl === '6F' ? 'C' : 'E' }
      return { hasLayer: false, layerStart: 'A', layerEnd: 'Z' }
    },
    filterRackExceptions(rackObj, mode = this.mapColorMode) {
      const xCode = rackObj.xCode
      const rawLbl = rackObj.rawLabel || rackObj.label
      const bounds = this.getEffectiveYBounds({ xCode, label: rawLbl })
      const fl = this.selectedMapFloor
      const ruleFl = this.currentRuleFloorKey
      const { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ ...rackObj, label: rawLbl })

      return this.indexedExceptions
        .filter(ex => {
          const floorMatch = ex.floor === fl || ex.floor === ruleFl || (fl === '2F' && ex.floor.startsWith('2F'))
          if (!floorMatch || (ex.xCode !== xCode && ex.subXCode !== xCode)) return false
          if (bounds.hasEffectiveY && ex.yCode > 0 && (ex.yCode < bounds.effYStart || ex.yCode > bounds.effYEnd)) return false
          if (hasLayer && ex.layerCode && (ex.layerCode < layerStart || ex.layerCode > layerEnd)) return false
          return this.matchesColorModeException(ex, mode)
        })
        .map(ex => ex.raw)
    },
    computeSegmentStats(xCode, label, hasSlot = this.hasSlotReport) {
      const fl = this.selectedMapFloor
      const ruleFl = this.currentRuleFloorKey
      const bounds = this.getEffectiveYBounds({ xCode, label })
      const { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ xCode, label })
      const bySlot = this.report.bySlot || {}

      if (bounds.hasEffectiveY && hasSlot) {
        const skuSet = new Set()
        const agg = { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, pcs: 0, skuCount: 0, usedCf: 0, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } }
        const yMin = Math.max(1, bounds.effYStart)
        const yMax = Math.min(200, bounds.effYEnd)
        for (let y = yMin; y <= yMax; y++) {
          const st = bySlot[`${fl}|${xCode}|${y}`] || bySlot[`${ruleFl}|${xCode}|${y}`]
          if (!st) continue
          agg.total += st.total
          agg.passed += st.passed
          agg.failed += st.failed
          agg.borrowCnt += st.borrowCnt
          agg.buyCnt += st.buyCnt

          if (hasLayer && st.layerCf) {
            Object.entries(st.layerCf).forEach(([lc, lcf]) => {
              if (lc >= layerStart && lc <= layerEnd) agg.usedCf += Number(lcf || 0)
            })
          } else {
            agg.usedCf += Number(st.usedCf || 0)
          }

          if (hasLayer && st.layerPcs) {
            Object.entries(st.layerPcs).forEach(([lc, lpcs]) => {
              if (lc >= layerStart && lc <= layerEnd) agg.pcs += Number(lpcs || 0)
            })
            if (st.layerSkus) {
              Object.entries(st.layerSkus).forEach(([lc, skuArr]) => {
                if (lc >= layerStart && lc <= layerEnd && Array.isArray(skuArr)) {
                  skuArr.forEach(s => skuSet.add(s))
                }
              })
            }
          } else {
            agg.pcs += Number(st.pcs || 0)
            if (Array.isArray(st.skus)) st.skus.forEach(s => skuSet.add(s))
          }

          Object.entries(st.cats || {}).forEach(([k, v]) => { agg.cats[k] = (agg.cats[k] || 0) + v })
          ;['A', 'B', 'C', 'D'].forEach(t => { agg.tiers[t] += st.tiers?.[t] || 0 })
        }
        agg.usedCf = Number(agg.usedCf.toFixed(2))
        agg.pcs = Math.round(agg.pcs)
        agg.skuCount = skuSet.size
        if (hasLayer) {
          const layerFailed = this.filterRackExceptions({ xCode, label }, 'DEFAULT').length
          agg.failed = layerFailed
          agg.passed = Math.max(0, agg.total - layerFailed)
        }
        return agg
      }

      const base = this.report.byXRow?.[`${fl}|${xCode}`] || this.report.byXRow?.[`${ruleFl}|${xCode}`] || null
      if (base) {
        let pcs = Number(base.pcs || 0)
        const skuSet = new Set()
        if (hasLayer && base.layerPcs) {
          pcs = 0
          Object.entries(base.layerPcs).forEach(([lc, lpcs]) => {
            if (lc >= layerStart && lc <= layerEnd) pcs += Number(lpcs || 0)
          })
          if (base.layerSkus) {
            Object.entries(base.layerSkus).forEach(([lc, skuArr]) => {
              if (lc >= layerStart && lc <= layerEnd && Array.isArray(skuArr)) {
                skuArr.forEach(s => skuSet.add(s))
              }
            })
          }
        } else if (Array.isArray(base.skus)) {
          base.skus.forEach(s => skuSet.add(s))
        }

        const layerFailed = hasLayer ? this.filterRackExceptions({ xCode, label }, 'DEFAULT').length : base.failed
        return {
          ...base,
          pcs: Math.round(pcs),
          skuCount: skuSet.size,
          failed: layerFailed,
          passed: Math.max(0, base.total - layerFailed)
        }
      }
      return null
    },
    getSubOptionsByType(targetType) {
      if (targetType === 'GROUP') {
        return (this.modeSettings.sku_groups || []).filter(g => g && g.name).map(g => ({ value: `GROUP:${g.name}`, label: `${g.name} (${(g.skus || []).length}品)` }))
      }
      if (targetType === 'ZONE') return (this.lookupOptions.zones || []).map(z => ({ value: z.token, label: z.label }))
      if (targetType === 'CAT') return (this.lookupOptions.categories || []).map(c => ({ value: c.token, label: c.label }))
      return []
    },
    detectTargetType(targets) {
      if (!Array.isArray(targets) || targets.length === 0) return 'NONE'
      const first = String(targets[0] || '')
      if (first.startsWith('GROUP:')) return 'GROUP'
      if (first.startsWith('ZONE:')) return 'ZONE'
      if (first.startsWith('CAT:')) return 'CAT'
      return 'NONE'
    },
    formatTargetToken(token) {
      const str = String(token || '')
      if (str.startsWith('GROUP:')) return `🏷️ ${str.slice(6)}`
      if (str.startsWith('ZONE:')) {
        const [code, name] = str.slice(5).split('|')
        return code && name ? `區:${code}-${name}` : `區:${code || name}`
      }
      if (str.startsWith('CAT:')) {
        const [code, name] = str.slice(4).split('|')
        return code && name ? `大區:${code}-${name}` : `大區:${code || name}`
      }
      return str
    },
    selectMapFloor(fl) {
      this.selectedMapFloor = fl
      this.selectedMapRacks = []
      const zones = FLOOR_MODULES[fl]?.zones || []
      this.selectedZoneId = zones[0]?.id || ''
      this.mapZoom = 1.15
      this.mapToolMode = 'SELECT'
      this.drawingHoverPoint = null
      this.editingRouteId = null
    },
    selectMapZone(zoneId) {
      this.selectedZoneId = zoneId
      this.selectedMapRacks = []
      this.mapToolMode = 'SELECT'
      this.drawingHoverPoint = null
      this.editingRouteId = null
    },
    clearMapSelection() {
      this.selectedMapRacks = []
    },
    selectAllRacksInZone() {
      if (!this.isSysAdmin) return
      const racks = (this.currentFloorCanvas.nodes || []).filter(n => n.isRack)
      const uniqueMap = new Map()
      racks.forEach(r => {
        const uid = r.uid || `${r.xCode}|${r.label}`
        if (!uniqueMap.has(uid)) uniqueMap.set(uid, r)
      })
      this.selectedMapRacks = Array.from(uniqueMap.values())
      if (this.selectedMapRacks.length > 0) this.showInspector = true
      if (this.mapColorMode !== 'PLANNING_SANDBOX') {
        if (this.selectedMapRacks.length === 1) this.loadSingleRackRule(this.selectedMapRacks[0])
        else if (this.selectedMapRacks.length > 1) this.resetMapBatchForm()
      }
    },
    openRackExceptionDialog(target) {
      const rackObj = typeof target === 'object' ? target : { xCode: target, label: target }
      this.rackExceptionTitle = `${this.currentRuleFloorKey} - ${rackObj.label || rackObj.xCode}`
      this.rackExceptionList = this.filterRackExceptions(rackObj, this.mapColorMode)
      this.showRackExceptionModal = true
    },
    exportRackExceptionsExcel() {
      const rows = [
        ['商品ID', '商品名稱', '儲位', 'PCS數', '庫齡(天)', '大區編', '大區名', '區編', '區名', '材積判斷', '總才數', '月銷量', '建議擺放樓層', '區域', '層架類型(依總才數判斷)', '異常原因']
      ]
      this.rackExceptionList.forEach(item => {
        rows.push([
          item.sku_id, item.sku_name, item.bin_code, item.qty, item.age ?? 0, item.cat_code || '', item.cat_name || '',
          item.zone_id || '', item.zone_name || '', item.volume_type || item.vol_type || '',
          item.total_cubic_feet ?? 0, item.monthly_sales, item.suggested_floor || '',
          item.suggested_area || '', item.suggested_rack_type || '', item.reason
        ])
      })
      const ws = XLSX.utils.aoa_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '排號異常明細')
      XLSX.writeFile(wb, `異常商品明細_${this.rackExceptionTitle}_${new Date().toISOString().slice(0, 10)}.xlsx`)
      ElMessage.success('🎉 已匯出本排異常清單 Excel！')
    },
    handleRackClick(node, event) {
      if (this._justDraggedBox) return
      this.showInspector = true
      const isMulti = this.isSysAdmin && (this.mapMultiSelectMode || event.ctrlKey || event.metaKey || event.shiftKey)
      if (isMulti) {
        const existsIdx = this.selectedMapRacks.findIndex(r => r.uid === node.uid)
        if (existsIdx !== -1) this.selectedMapRacks.splice(existsIdx, 1)
        else this.selectedMapRacks.push(node)
      } else {
        this.selectedMapRacks = [node]
      }
      if (this.mapColorMode !== 'PLANNING_SANDBOX') {
        if (this.selectedMapRacks.length === 1) this.loadSingleRackRule(this.selectedMapRacks[0])
        else if (this.selectedMapRacks.length > 1) this.resetMapBatchForm()
      }
    },
    resetMapBatchForm() {
      this.mapBatchForm = {
        storage_type: 'KEEP',
        zone_role: 'KEEP',
        applyGridCounts: false,
        rack_grid_count: 0,
        hasSubRack: false,
        sub_storage_type: 'AGV層架-紙抽',
        sub_rack_grid_count: 0,
        applyMaxCubicFeet: false,
        max_cubic_feet: 60,
        applyLength: false,
        rack_length_m: 20,
        applyWalkDist: false,
        walk_distance_m: 0,
        applyRoundTripSec: false,
        round_trip_sec: 0,
        allowed_trade: 'KEEP',
        target_type: 'KEEP',
        allowed_targets: [],
        applyVolumes: false,
        allowed_volumes: [],
        applyTiers: false,
        allowed_sales_tiers: []
      }
    },
    buildRulePayloadForX(rackNode) {
      const node = typeof rackNode === 'object' ? rackNode : { xCode: rackNode, label: rackNode }
      const xCode = node.xCode
      const rawLbl = node.rawLabel || node.label
      const range = this.parseRackYRange(rawLbl, xCode)
      const segYStart = range.hasYRange ? String(range.yStart).padStart(3, '0') : '001'
      const segYEnd = range.hasYRange ? String(range.yEnd).padStart(3, '0') : '999'

      const ruleFl = this.currentRuleFloorKey
      const zoneArea = this.currentZoneAreaCode
      const targetRole = this.currentZoneObj?.defaultRole
      const isRoleSplitView = targetRole === 'PICK' || targetRole === 'STORAGE'
      const defaultRole = targetRole || 'PICK'
      const segCount = this.getSegmentCountForXCode(xCode)

      const singleRules = this.rules
        .filter(r =>
          (r.floor === ruleFl || r.floor === this.selectedMapFloor) &&
          r.x_start === xCode &&
          r.x_end === xCode &&
          (!isRoleSplitView || r.zone_role === targetRole || r.zone_role === 'BOTH')
        )
        .sort((a, b) => {
          const aSpan = Math.abs(parseInt(a.y_end || '999', 10) - parseInt(a.y_start || '0', 10))
          const bSpan = Math.abs(parseInt(b.y_end || '999', 10) - parseInt(b.y_start || '0', 10))
          const aSpec = aSpan < 900 ? 1 : 0
          const bSpec = bSpan < 900 ? 1 : 0
          if (bSpec !== aSpec) return bSpec - aSpec
          return (b.id || 0) - (a.id || 0)
        })

      const exactRule = singleRules.find(r => {
        if (!range.hasYRange) return true
        const raw1 = parseInt(r.y_start || '0', 10)
        const raw2 = parseInt(r.y_end || '999', 10)
        return Math.min(raw1, raw2) === range.yStart && Math.max(raw1, raw2) === range.yEnd
      }) || singleRules.find(r => {
        if (!range.hasYRange) return true
        const raw1 = parseInt(r.y_start || '0', 10)
        const raw2 = parseInt(r.y_end || '999', 10)
        const rY1 = Math.min(raw1, raw2)
        const rY2 = Math.max(raw1, raw2)
        if (segCount <= 1) {
          return rY2 - rY1 < 900 && range.yStart <= rY2 && range.yEnd >= rY1
        }
        return rY2 - rY1 < 900 && Math.abs(rY1 - range.yStart) <= 10 && Math.abs(rY2 - range.yEnd) <= 10
      }) || (segCount <= 1 ? (singleRules[0] || null) : null)

      if (exactRule) {
        const targets = [...(exactRule.allowed_targets || [])]
        const hasSub = Boolean(exactRule.sub_storage_type && Number(exactRule.sub_rack_grid_count || 0) > 0)
        return {
          ...exactRule,
          area: exactRule.area || zoneArea,
          storage_type: exactRule.storage_type || '',
          zone_role: exactRule.zone_role || defaultRole,
          rack_length_m: Number(exactRule.rack_length_m || 20),
          walk_distance_m: Number(exactRule.walk_distance_m || 0),
          round_trip_sec: Math.round(Number(exactRule.round_trip_sec || 0)),
          max_cubic_feet: Number(exactRule.max_cubic_feet || 0),
          rack_grid_count: Number(exactRule.rack_grid_count || 0),
          hasSubRack: hasSub,
          sub_storage_type: exactRule.sub_storage_type || 'AGV層架-紙抽',
          sub_rack_grid_count: Number(exactRule.sub_rack_grid_count || 0),
          target_type: this.detectTargetType(targets),
          allowed_targets: targets,
          allowed_volumes: [...(exactRule.allowed_volumes || [])],
          allowed_sales_tiers: [...(exactRule.allowed_sales_tiers || [])]
        }
      }

      const rangeRule = this.rules.find(r => {
        if (!(r.floor === ruleFl || r.floor === this.selectedMapFloor)) return false
        if (isRoleSplitView && r.zone_role !== targetRole && r.zone_role !== 'BOTH') return false
        const matchX = (r.x_start === r.x_end && xCode.startsWith(r.x_start)) || (xCode >= r.x_start && xCode <= r.x_end)
        if (!matchX) return false
        if (range.hasYRange) {
          const raw1 = parseInt(r.y_start || '0', 10)
          const raw2 = parseInt(r.y_end || '999', 10)
          const rY1 = Math.min(raw1, raw2)
          const rY2 = Math.max(raw1, raw2)
          return range.yStart >= rY1 && range.yEnd <= rY2
        }
        return true
      })

      const defaultLayerStart = isRoleSplitView && ruleFl !== '4F' ? (targetRole === 'PICK' ? 'A' : 'C') : (rangeRule ? rangeRule.layer_start : 'A')
      const defaultLayerEnd = isRoleSplitView && ruleFl !== '4F'
        ? (targetRole === 'PICK' ? 'B' : (ruleFl === '6F' ? 'C' : 'E'))
        : (rangeRule ? rangeRule.layer_end : 'Z')
      const roleSuffix = isRoleSplitView && ruleFl !== '4F' ? (targetRole === 'PICK' ? ' (撿貨區)' : ' (庫區)') : ''
      const rangeTargets = rangeRule ? [...(rangeRule.allowed_targets || [])] : []
      const hasSubRange = Boolean(rangeRule?.sub_storage_type && Number(rangeRule?.sub_rack_grid_count || 0) > 0)

      return {
        id: null,
        zone_name: `${node.label || xCode + ' 排'}${roleSuffix}`,
        floor: ruleFl,
        storage_type: rangeRule ? (rangeRule.storage_type || '') : '',
        area: zoneArea || (rangeRule ? rangeRule.area : ''),
        x_start: xCode,
        x_end: xCode,
        y_start: range.hasYRange ? segYStart : (rangeRule ? rangeRule.y_start : '001'),
        y_end: range.hasYRange ? segYEnd : (rangeRule ? rangeRule.y_end : '999'),
        layer_start: defaultLayerStart,
        layer_end: defaultLayerEnd,
        zone_role: defaultRole,
        rack_length_m: rangeRule ? Number(rangeRule.rack_length_m || 20) : 20,
        walk_distance_m: rangeRule ? Number(rangeRule.walk_distance_m || 0) : 0,
        round_trip_sec: rangeRule ? Math.round(Number(rangeRule.round_trip_sec || 0)) : 0,
        max_cubic_feet: rangeRule ? Number(rangeRule.max_cubic_feet || 0) : 0,
        rack_grid_count: rangeRule ? Number(rangeRule.rack_grid_count || 0) : 0,
        hasSubRack: hasSubRange,
        sub_storage_type: rangeRule?.sub_storage_type || 'AGV層架-紙抽',
        sub_rack_grid_count: rangeRule ? Number(rangeRule.sub_rack_grid_count || 0) : 0,
        allowed_trade: rangeRule ? rangeRule.allowed_trade : 'ALL',
        target_type: this.detectTargetType(rangeTargets),
        allowed_targets: rangeTargets,
        allowed_volumes: rangeRule ? [...(rangeRule.allowed_volumes || [])] : [],
        allowed_sales_tiers: rangeRule ? [...(rangeRule.allowed_sales_tiers || [])] : [],
        enabled: true
      }
    },
    loadSingleRackRule(node) {
      this.mapEditRule = this.buildRulePayloadForX(node)
    },
    async saveMapRackRule() {
      if (!this.canEditCurrentZone) return ElMessage.warning('🔒 本區已鎖定或無系統管理員權限，無法儲存修改')
      this.batchSaving = true
      try {
        const payload = {
          ...this.mapEditRule,
          walk_distance_m: Number(this.mapEditRule.walk_distance_m || 0),
          round_trip_sec: Math.round(Number(this.mapEditRule.round_trip_sec || 0)),
          sub_storage_type: this.mapEditRule.hasSubRack ? (this.mapEditRule.sub_storage_type || '') : '',
          sub_rack_grid_count: this.mapEditRule.hasSubRack ? Number(this.mapEditRule.sub_rack_grid_count || 0) : 0,
          allowed_targets: this.mapEditRule.target_type === 'NONE' ? [] : [...(this.mapEditRule.allowed_targets || [])]
        }
        await axios.post('/api/storage-accuracy/rules/save', { rule: payload }, this.adminHeaders)
        ElMessage.success(`🎉 已儲存【${payload.floor} - ${payload.zone_name || payload.x_start}】設定！`)
        this.$emit('refresh')
        if (this.selectedMapRacks.length === 1) {
          this.selectedMapRacks[0].label = payload.zone_name || this.selectedMapRacks[0].label
        }
      } catch (e) {
        ElMessage.error('儲存規則失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.batchSaving = false
      }
    },
    async saveMapBatchRules() {
      if (!this.canEditCurrentZone) return ElMessage.warning('🔒 本區已鎖定或無系統管理員權限，無法批次修改')
      const f = this.mapBatchForm
      if (
        f.storage_type === 'KEEP' &&
        f.zone_role === 'KEEP' &&
        !f.applyGridCounts &&
        !f.applyMaxCubicFeet &&
        !f.applyLength &&
        !f.applyWalkDist &&
        !f.applyRoundTripSec &&
        f.allowed_trade === 'KEEP' &&
        f.target_type === 'KEEP' &&
        !f.applyVolumes &&
        !f.applyTiers
      ) {
        return ElMessage.warning('請至少選擇一項要批次套用的屬性！')
      }
      this.batchSaving = true
      try {
        const payloads = this.selectedMapRacks.map(rk => {
          const base = this.buildRulePayloadForX(rk)
          if (f.storage_type !== 'KEEP') base.storage_type = f.storage_type
          if (f.zone_role !== 'KEEP') base.zone_role = f.zone_role
          if (f.applyGridCounts) {
            base.rack_grid_count = Number(f.rack_grid_count || 0)
            base.sub_storage_type = f.hasSubRack ? (f.sub_storage_type || '') : ''
            base.sub_rack_grid_count = f.hasSubRack ? Number(f.sub_rack_grid_count || 0) : 0
          } else if (f.applyMaxCubicFeet) {
            base.rack_grid_count = 0
            base.sub_storage_type = ''
            base.sub_rack_grid_count = 0
            base.max_cubic_feet = f.max_cubic_feet
          }
          if (f.applyLength) base.rack_length_m = f.rack_length_m
          if (f.applyWalkDist) base.walk_distance_m = Number(f.walk_distance_m || 0)
          if (f.applyRoundTripSec) base.round_trip_sec = Math.round(Number(f.round_trip_sec || 0))
          if (f.allowed_trade !== 'KEEP') base.allowed_trade = f.allowed_trade
          if (f.target_type === 'NONE') base.allowed_targets = []
          else if (['GROUP', 'ZONE', 'CAT'].includes(f.target_type)) base.allowed_targets = [...f.allowed_targets]
          if (f.applyVolumes) base.allowed_volumes = [...f.allowed_volumes]
          if (f.applyTiers) base.allowed_sales_tiers = [...f.allowed_sales_tiers]
          return base
        })

        for (let i = 0; i < payloads.length; i += 10) {
          const chunk = payloads.slice(i, i + 10)
          await Promise.all(chunk.map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.adminHeaders)))
        }

        ElMessage.success(`🎉 已成功批次套用至 ${payloads.length} 段貨架！`)
        this.$emit('refresh')
      } catch (e) {
        ElMessage.error('批次套用失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.batchSaving = false
      }
    }
  }
}
</script>

<style scoped>
.tab-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.panel-head { background: #0f172a; padding: 7px 12px; font-size: 13px; font-weight: bold; border-bottom: 1px solid #334155; flex-shrink: 0; }
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }

.compact-fp-toolbar { padding: 6px 10px !important; gap: 6px !important; flex-shrink: 0; }
.fp-single-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fp-bar-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.fp-route-tool-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  background: rgba(15, 23, 42, 0.92);
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px dashed #38bdf8;
}
.fp-route-svg-layer {
  position: absolute;
  left: 0;
  top: 0;
  pointer-events: none;
  z-index: 15;
}
.fp-route-hit-area {
  pointer-events: stroke;
  cursor: pointer;
}
text.fp-route-hit-area {
  pointer-events: auto;
}
.fp-route-vertex-handle {
  pointer-events: auto;
  cursor: move;
}
.fp-waypoint-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  z-index: 30;
  padding: 3px 8px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: bold;
  white-space: nowrap;
  cursor: grab;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.65);
  transition: transform 0.12s ease;
}
.fp-waypoint-pin:hover {
  transform: translate(-50%, -50%) scale(1.1);
  z-index: 35;
}
.fp-waypoint-pin.is-dragging-wp {
  cursor: grabbing !important;
  z-index: 45;
  box-shadow: 0 0 12px rgba(250, 204, 21, 0.9);
}
.fp-waypoint-pin.is-highlighted-wp {
  z-index: 50;
  outline: 3px solid #facc15;
  animation: wpPulseGlow 0.55s ease-in-out 4;
}
@keyframes wpPulseGlow {
  0%, 100% {
    transform: translate(-50%, -50%) scale(1);
    box-shadow: 0 0 8px rgba(250, 204, 21, 0.7);
  }
  50% {
    transform: translate(-50%, -50%) scale(1.22);
    box-shadow: 0 0 22px rgba(250, 204, 21, 1);
  }
}
.wp-type-START { background: #15803d; border: 1.5px solid #4ade80; color: #ffffff; }
.wp-type-PACK_SMALL { background: #b45309; border: 1.5px solid #facc15; color: #ffffff; }
.wp-type-PACK_LARGE { background: #c2410c; border: 1.5px solid #fb923c; color: #ffffff; }
.wp-type-STAGING { background: #0369a1; border: 1.5px solid #38bdf8; color: #ffffff; }
.wp-type-ELEVATOR { background: #6d28d9; border: 1.5px solid #c084fc; color: #ffffff; }

.zone-reconcile-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 6px;
  background: rgba(14, 165, 233, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #e2e8f0;
  font-size: 11.5px;
  font-weight: bold;
  white-space: nowrap;
}
.pill-sep {
  color: #475569;
  font-weight: normal;
}

.zone-lock-box {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: 6px;
  border: 1px solid #475569;
  background: #1e293b;
  color: #cbd5e1;
}
.zone-lock-box.is-locked {
  background: rgba(239, 68, 68, 0.16);
  border-color: rgba(239, 68, 68, 0.55);
  color: #fca5a5;
}
.locked-banner-tip {
  background: rgba(239, 68, 68, 0.16);
  border: 1px solid rgba(239, 68, 68, 0.5);
  color: #fca5a5;
  font-size: 11.5px;
  font-weight: bold;
  padding: 8px 10px;
  border-radius: 6px;
  line-height: 1.5;
}

.sortable-th { cursor: pointer; user-select: none; }
.sortable-th:hover { background: #1e293b !important; color: #38bdf8 !important; }
.sort-ind { font-size: 10px; color: #38bdf8; margin-left: 2px; }
.copyable-cell { cursor: pointer; text-decoration: underline dotted rgba(148, 163, 184, 0.45); }
.copyable-cell:hover { background: rgba(56, 189, 248, 0.16); }
.closed-rule-row td { background: rgba(239, 68, 68, 0.08) !important; }

.seg-stat-pill {
  background: #1e293b;
  border: 1px solid #334155;
  color: #cbd5e1;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 5px;
}

.sandbox-demand-list {
  max-height: 245px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.sandbox-demand-item {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 5px;
  padding: 6px 8px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.sandbox-demand-item:hover { border-color: #38bdf8; }
.sandbox-demand-item.active {
  background: rgba(2, 132, 199, 0.24);
  border-color: #facc15;
  box-shadow: 0 0 6px rgba(250, 204, 21, 0.4);
}
.cat-color-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; flex-shrink: 0; }

.rack-mini-cap-bar {
  position: absolute;
  left: 1px;
  right: 1px;
  bottom: 1px;
  height: 3px;
  background: rgba(15, 23, 42, 0.75);
  border-radius: 2px;
  overflow: hidden;
  pointer-events: none;
}
.rack-mini-cap-fill { height: 100%; }

.fp-legend { display: flex; align-items: center; gap: 10px; font-size: 12px; color: #cbd5e1; flex-wrap: wrap; }
.leg-item { display: inline-flex; align-items: center; gap: 5px; }
.leg-dot { width: 11px; height: 11px; border-radius: 3px; display: inline-block; }
.dot-buy { background: #2563eb; border: 1px solid #60a5fa; }
.dot-borrow { background: #d97706; border: 1px solid #fbbf24; }
.dot-cat { background: #059669; border: 1px solid #34d399; }
.dot-closed { background: #334155; border: 1px dashed #94a3b8; }
.dot-err { background: #dc2626; border: 1px solid #f87171; }
.fp-zoom-controls { display: flex; align-items: center; gap: 4px; }

.fp-workspace { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 340px; gap: 10px; }
.fp-workspace.sandbox-wide { grid-template-columns: 1fr 375px; }
.fp-workspace.inspector-hidden { grid-template-columns: 1fr; }
.hide-inspector-btn { background: #1e293b; border: 1px solid #475569; color: #cbd5e1; font-size: 11px; padding: 2px 8px; border-radius: 4px; cursor: pointer; }
.reopen-inspector-btn { position: absolute; top: 12px; right: 16px; z-index: 45; background: rgba(30, 41, 59, 0.95); border: 1px solid #38bdf8; color: #38bdf8; font-size: 12px; font-weight: bold; padding: 7px 12px; border-radius: 8px; cursor: pointer; }

.fp-canvas-wrapper { position: relative; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.fp-canvas-scroll { flex: 1; background: #090e1a; border: 1px solid #334155; border-radius: 8px; overflow: auto; position: relative; }
.fp-canvas { position: relative; }
.fp-scale-inner { position: relative; user-select: none; }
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

.fp-inspector { overflow-y: auto; }
.fp-inspector-empty { padding: 36px 16px; text-align: center; color: #cbd5e1; font-size: 13px; }
.fp-inspector-body { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.insp-title-box { border-bottom: 1px solid #334155; padding-bottom: 6px; }
.selected-tags-box { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; max-height: 78px; overflow-y: auto; }
.mini-rack-tag { background: rgba(250, 204, 21, 0.18); border: 1px solid rgba(250, 204, 21, 0.45); color: #fde047; font-size: 11px; font-weight: bold; padding: 1px 6px; border-radius: 4px; }
.insp-stat-card, .insp-rule-form { background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 10px; }
.insp-sub-title { font-size: 12px; font-weight: bold; color: #38bdf8; margin-bottom: 6px; }
.insp-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; font-size: 12px; }
.m-lbl { display: block; font-size: 12px; font-weight: bold; color: #cbd5e1; margin-bottom: 4px; }

.rack-calc-box {
  background: #1e293b;
  border: 1px solid #38bdf8;
  border-radius: 6px;
  padding: 8px 9px;
}
.unit-cf-hint {
  font-size: 11px;
  color: #fde047;
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid #334155;
  border-radius: 4px;
  padding: 4px 6px;
  text-align: center;
}

.st-bar-wrap { height: 7px; background: #334155; border-radius: 4px; overflow: hidden; }
.st-bar { height: 100%; }
.bg-green { background: #4ade80; }
.bg-amber { background: #facc15; }
.bg-red { background: #f87171; }

.health-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.health-ok { background: rgba(74, 222, 128, 0.16); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.4); }
.health-low { background: rgba(56, 189, 248, 0.16); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
.health-tight { background: rgba(250, 204, 21, 0.18); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.45); }
.health-overload { background: rgba(239, 68, 68, 0.22); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5); }
.health-unset { background: rgba(148, 163, 184, 0.14); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.3); }

.trade-pill { padding: 2px 7px; border-radius: 4px; font-weight: bold; font-size: 11px; }
.pill-borrow { background: rgba(250, 204, 21, 0.2); color: #facc15; }
.pill-buy { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }
.pagination-bar { background: #0f172a; border-top: 1px solid #334155; padding: 6px 12px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0; }

.dark-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dark-table th { position: sticky; top: 0; z-index: 10; background: #0f172a; color: #cbd5e1; padding: 8px 6px; border-bottom: 1px solid #475569; border-right: 1px solid #334155; white-space: nowrap; }
.dark-table td { padding: 6px 8px; border-bottom: 1px solid #334155; border-right: 1px solid #334155; text-align: center; }
.text-left { text-align: left !important; }
.empty-td { padding: 30px !important; color: #94a3b8; }
.text-blue { color: #38bdf8; }
.text-green { color: #4ade80; }
.text-yellow { color: #facc15; }
.text-red { color: #f87171; }
.text-dim { color: #94a3b8; }
.font-bold { font-weight: bold; }
.clickable-sku { cursor: pointer; }
.clickable-prod-name { cursor: pointer; }
</style>