<!-- frontend/src/components/PickRouteSimulator.vue -->
<template>
  <div class="sim-lab-wrap">
    <!-- ==================== 視角 1：模擬下單購買 ＋ 動態撿貨路線 ==================== -->
    <div v-if="subView === 'ROUTE'" class="route-workspace">
      <!-- 左側：模擬購物車下單面板 -->
      <div class="order-builder-panel">
        <div class="panel-head">🛒 模擬下訂單購買品項</div>

        <div class="preset-btn-group">
          <el-button size="mini" type="primary" plain :loading="simLoading" @click="runPresetOrder('SMALL')">
            🎲 隨機小線訂單
          </el-button>
          <el-button size="mini" type="warning" plain :loading="simLoading" @click="runPresetOrder('LARGE')">
            📦 隨機大線訂單
          </el-button>
          <el-button size="mini" type="success" plain :loading="simLoading" @click="runPresetOrder('MULTI_FLOOR')">
            🛗 跨樓層混合單
          </el-button>
        </div>

        <div class="sku-picker-box">
          <el-select
            v-model="selectedSkuToAdd"
            filterable
            clearable
            size="mini"
            placeholder="搜尋商品ID或名稱加入訂單..."
            style="flex: 1; min-width: 0;"
          >
            <el-option
              v-for="s in skuOptions.slice(0, 300)"
              :key="s.sku_id"
              :label="s.label"
              :value="s.sku_id"
            />
          </el-select>
          <el-input-number v-model="addQty" :min="1" :max="50" size="mini" style="width: 82px;" />
          <el-button size="mini" type="primary" :disabled="!selectedSkuToAdd" @click="addCartItem">
            +加入
          </el-button>
        </div>

        <div class="cart-list">
          <div v-if="cartItems.length === 0" class="empty-cart-tip">
            請點上方「🎲 隨機生成訂單」或搜尋商品加入購物車，再按「送出模擬訂單」！
          </div>
          <div v-for="(item, idx) in cartItems" :key="item.sku_id + idx" class="cart-item-row">
            <div class="ci-main">
              <div class="ci-title">{{ item.sku_id }}｜{{ item.sku_name }}</div>
              <div class="ci-meta">
                樓層：<strong class="text-blue">{{ item.floor || '7F' }}</strong>
                ｜儲位：<strong class="text-yellow">{{ item.bin_code || '-' }}</strong>
                <span v-if="item.line_cf">｜佔才數：{{ item.line_cf }} 才</span>
              </div>
            </div>
            <div class="ci-actions">
              <el-input-number v-model="item.qty" :min="1" :max="99" size="mini" style="width: 78px;" />
              <el-button size="mini" type="danger" icon="el-icon-delete" circle @click="cartItems.splice(idx, 1)" />
            </div>
          </div>
        </div>

        <div class="cart-footer">
          <el-button
            type="success"
            size="small"
            style="width: 100%; font-weight: bold;"
            :loading="simLoading"
            :disabled="cartItems.length === 0"
            @click="simulateCustomCart"
          >
            🚀 送出模擬訂單並計算動態路線
          </el-button>
        </div>

        <div v-if="orderResult" class="order-result-card">
          <div class="or-line-badge" :class="orderResult.orderSummary.packingLine.type === 'SMALL' ? 'badge-small' : 'badge-large'">
            {{ orderResult.orderSummary.packingLine.type === 'SMALL' ? '📦 分流：7F-A 小線出貨區' : '🚛 分流：7F-B 大線出貨區' }}
          </div>
          <div class="or-stats-grid">
            <div>總件數：<strong>{{ orderResult.orderSummary.totalQty }} 件</strong></div>
            <div>總才數：<strong>{{ orderResult.orderSummary.totalCubicFeet }} / {{ orderResult.orderSummary.smallLineMaxCf }} 才</strong></div>
            <div>總步行：<strong>{{ orderResult.orderSummary.totalDistanceM }} m</strong></div>
            <div>預估耗時：<strong>{{ formatSec(orderResult.orderSummary.totalDurationSec) }}</strong></div>
          </div>
        </div>
      </div>

      <!-- 右側：真實建築比例連通平面圖畫布 ＋ 步驟播放器 -->
      <div class="route-canvas-panel">
        <div class="canvas-toolbar">
          <div class="floor-pills">
            <button
              v-for="fl in availableFloors"
              :key="fl.key"
              class="fl-pill"
              :class="{ active: activeFloor === fl.key, visited: visitedFloors.includes(fl.key) }"
              @click="manualSelectFloor(fl.key)"
            >
              {{ fl.label }}
              <span v-if="visitedFloors.includes(fl.key)" class="dot-ind">●</span>
            </button>
          </div>

          <div class="toolbar-right-group">
            <div class="zoom-controls">
              <el-button size="mini" plain @click="adjustZoom(-0.25)">－</el-button>
              <span class="zoom-val">{{ Math.round(zoomScale * 100) }}%</span>
              <el-button size="mini" plain @click="adjustZoom(0.25)">＋</el-button>
              <el-button size="mini" plain @click="resetViewTransform">重置</el-button>
            </div>

            <div v-if="orderResult" class="player-controls">
              <el-button size="mini" type="primary" @click="togglePlay">
                {{ isPlaying ? '⏸ 暫停' : '▶ 播放' }}
              </el-button>
              <el-button size="mini" plain @click="resetAnimation">⏮ 重播</el-button>
              <el-select v-model="playSpeed" size="mini" style="width: 76px;">
                <el-option label="1x 速" :value="1" />
                <el-option label="2x 速" :value="2" />
                <el-option label="4x 速" :value="4" />
              </el-select>
            </div>
          </div>
        </div>

        <div v-if="currentStepObj" class="step-banner" :class="`step-${currentStepObj.type}`">
          <span class="sb-idx">步驟 {{ currentStepIdx + 1 }} / {{ orderResult.steps.length }}</span>
          <span class="sb-text">{{ currentStepObj.label }}</span>
          <span class="sb-metrics">
            累計：<strong>{{ currentStepObj.cumDistanceM }} m</strong> ｜ <strong>{{ formatSec(currentStepObj.cumDurationSec) }}</strong>
          </span>
        </div>

        <!-- SVG 高精細建築連通平面圖畫布 -->
        <div
          class="svg-stage"
          @wheel.prevent="onWheelZoom"
          @mousedown="startPan"
          @mousemove="onPan"
          @mouseup="endPan"
          @mouseleave="endPan"
        >
          <svg
            :viewBox="`-4 -8 ${connectedFloorPlan.widthM + 8} ${connectedFloorPlan.depthM + 14}`"
            preserveAspectRatio="xMidYMid meet"
            class="sim-svg"
            :style="{ transform: `translate(${panX}px, ${panY}px) scale(${zoomScale})` }"
          >
            <!-- 頂部東側碼頭橫幅 -->
            <rect
              x="0"
              y="-6.5"
              :width="connectedFloorPlan.widthM"
              height="4.8"
              rx="0.6"
              fill="rgba(250, 204, 21, 0.14)"
              stroke="rgba(250, 204, 21, 0.6)"
              stroke-width="0.25"
            />
            <text
              :x="connectedFloorPlan.widthM / 2"
              y="-3.3"
              fill="#fde047"
              font-size="2.6"
              font-weight="bold"
              text-anchor="middle"
            >
              ▲ 東側碼頭方向（柱心距 12m｜左 A → 右 D 連通視角）
            </text>

            <!-- 底部西側標示 -->
            <text
              :x="connectedFloorPlan.widthM / 2"
              :y="connectedFloorPlan.depthM + 4.2"
              fill="#64748b"
              font-size="2.4"
              font-weight="bold"
              text-anchor="middle"
            >
              ▼ 西側方向
            </text>

            <!-- 建築外框底板 -->
            <rect
              x="0"
              y="0"
              :width="connectedFloorPlan.widthM"
              :height="connectedFloorPlan.depthM"
              fill="#090e1a"
              stroke="#64748b"
              stroke-width="0.45"
            />

            <!-- 連通分區區塊 (A / B / C / D) -->
            <g v-for="sec in connectedFloorPlan.sections" :key="sec.id">
              <rect
                :x="sec.ox"
                :y="sec.oy"
                :width="sec.w"
                :height="sec.h"
                :fill="sec.closed ? 'rgba(239, 68, 68, 0.08)' : 'transparent'"
                stroke="#334155"
                stroke-width="0.35"
                stroke-dasharray="1.5,1"
              />
              <text
                :x="sec.ox + sec.w / 2"
                :y="sec.oy + 3.6"
                :fill="sec.closed ? '#f87171' : '#38bdf8'"
                font-size="2.8"
                font-weight="bold"
                text-anchor="middle"
              >
                {{ sec.title }}
              </text>
            </g>

            <!-- 建築固定隔間（機房、樓梯、電梯、排煙管道） -->
            <g v-for="(rm, idx) in connectedFloorPlan.rooms" :key="'rm' + idx">
              <rect
                :x="rm.x"
                :y="rm.y"
                :width="rm.w"
                :height="rm.h"
                :fill="rm.fill || 'rgba(51, 65, 85, 0.38)'"
                :stroke="rm.stroke || '#475569'"
                :stroke-dasharray="rm.dashed ? '1.2,0.8' : 'none'"
                stroke-width="0.25"
                rx="0.3"
              />
              <text
                v-if="rm.label && rm.w >= 2.2 && rm.h >= 2.0"
                :x="rm.x + rm.w / 2"
                :y="rm.y + rm.h / 2 + 0.6"
                :fill="rm.textColor || '#94a3b8'"
                :font-size="rm.fontSize || Math.min(2.1, Math.max(1.1, Math.min(rm.w, rm.h) * 0.28))"
                font-weight="bold"
                text-anchor="middle"
              >
                {{ rm.label }}
              </text>
            </g>

            <!-- 夾層／挑高分界線 -->
            <g v-for="(dv, idx) in connectedFloorPlan.dividers" :key="'dv' + idx">
              <line
                :x1="dv.x1"
                :y1="dv.y1"
                :x2="dv.x2"
                :y2="dv.y2"
                stroke="#38bdf8"
                stroke-width="0.3"
                stroke-dasharray="1.5,1"
              />
            </g>

            <!-- 真實貨架群（與樓層儲位平面配置圖同款樣式與儲位標示） -->
            <g v-for="(rk, idx) in connectedFloorPlan.racks" :key="'rk' + idx">
              <rect
                :x="rk.x"
                :y="rk.y"
                :width="rk.w"
                :height="rk.h"
                :fill="rk.fill || '#1e293b'"
                :stroke="rk.stroke || '#64748b'"
                stroke-width="0.16"
                rx="0.15"
              >
                <title>{{ rk.label }}</title>
              </rect>
              <text
                v-if="rk.shortLabel && (rk.w >= 3.2 || rk.h >= 5.5)"
                :x="rk.x + rk.w / 2"
                :y="rk.y + rk.h / 2 + 0.35"
                fill="#cbd5e1"
                font-size="0.95"
                font-weight="bold"
                text-anchor="middle"
                :transform="rk.h > rk.w * 1.6 ? `rotate(-90, ${rk.x + rk.w / 2}, ${rk.y + rk.h / 2})` : undefined"
              >
                {{ rk.shortLabel }}
              </text>
            </g>

            <!-- 建築結構柱位 (12m 柱心方塊) -->
            <rect
              v-for="(col, cIdx) in connectedFloorPlan.columns"
              :key="'col' + cIdx"
              :x="col.x - 0.45"
              :y="col.y - 0.45"
              width="0.9"
              height="0.9"
              fill="#020617"
              stroke="#94a3b8"
              stroke-width="0.18"
            />

            <!-- 7F 專用作業區標記（出發綠框、小線出貨黃框、大線出貨橘黃框） -->
            <g v-for="(ov, idx) in connectedFloorPlan.overlays" :key="'ov' + idx">
              <rect
                :x="ov.x"
                :y="ov.y"
                :width="ov.w"
                :height="ov.h"
                :fill="ov.fill"
                :stroke="ov.stroke"
                stroke-width="0.45"
                :stroke-dasharray="ov.dashed ? '1.4,0.9' : 'none'"
                rx="0.5"
              />
              <text
                :x="ov.x + ov.w / 2"
                :y="ov.y + ov.h / 2 + 0.7"
                :fill="ov.textColor"
                :font-size="ov.fontSize || 2.1"
                font-weight="bold"
                text-anchor="middle"
              >
                {{ ov.label }}
              </text>
            </g>

            <!-- 當前樓層完整路徑底線（虛線） -->
            <polyline
              v-if="floorFullPolylinePoints"
              :points="floorFullPolylinePoints"
              fill="none"
              stroke="rgba(56, 189, 248, 0.55)"
              stroke-width="0.65"
              stroke-dasharray="1.4,1"
            />

            <!-- 已走過路徑（亮綠色實線） -->
            <polyline
              v-if="floorWalkedPolylinePoints"
              :points="floorWalkedPolylinePoints"
              fill="none"
              stroke="#4ade80"
              stroke-width="1.05"
              stroke-linecap="round"
              stroke-linejoin="round"
            />

            <!-- 目標儲位標記點 -->
            <g v-for="(pt, idx) in floorPickMarkers" :key="'mk' + idx">
              <circle :cx="pt.x" :cy="pt.y" r="1.35" fill="#facc15" stroke="#0f172a" stroke-width="0.3" />
              <text :x="pt.x + 1.8" :y="pt.y + 0.7" fill="#fef08a" font-size="2.1" font-weight="bold">
                #{{ pt.seq }} {{ pt.bin }}
              </text>
            </g>

            <!-- 移動人員動態光點 -->
            <g v-if="walkerPos && walkerPos.floor === activeFloor">
              <circle :cx="walkerPos.x" :cy="walkerPos.y" r="2.6" fill="rgba(74, 222, 128, 0.35)">
                <animate attributeName="r" values="1.8;3.6;1.8" dur="1.1s" repeatCount="indefinite" />
              </circle>
              <circle :cx="walkerPos.x" :cy="walkerPos.y" r="1.4" fill="#22c55e" stroke="#ffffff" stroke-width="0.35" />
            </g>
          </svg>
          <div class="canvas-tip-overlay">💡 滾輪可無段放大看清貨架儲位編號，按住滑鼠左鍵可拖曳平移</div>
        </div>
      </div>
    </div>

    <!-- ==================== 視角 2：黃金區域最佳化配置建議 ==================== -->
    <div v-else-if="subView === 'GOLDEN'" class="golden-workspace" v-loading="goldenLoading">
      <div class="golden-header-bar">
        <div>
          <strong>📊 庫存精算總量：</strong>
          全庫總才數 <span class="text-yellow font-bold">{{ goldenData.totalInventoryCf?.toLocaleString() || 0 }} 才</span>
          ｜共 <span class="text-blue font-bold">{{ goldenData.totalCategoriesCount || 0 }}</span> 組「大區＋區編＋材積」組合（已排除 1F 純庫區）
        </div>
        <el-button size="mini" type="primary" icon="el-icon-refresh" @click="fetchGoldenPlan">重新精算配置</el-button>
      </div>

      <div class="golden-grid">
        <div
          v-for="zp in goldenData.zonePlans"
          :key="zp.id"
          class="golden-zone-card"
          :class="{ 'gz-top': zp.priority <= 4 }"
        >
          <div class="gz-top-row">
            <span class="gz-rank">黃金順位 #{{ zp.priority }}</span>
            <span class="gz-elev">{{ zp.elevatorNote }}</span>
          </div>
          <div class="gz-title">{{ zp.title }}</div>
          <div class="gz-cap-bar">
            <span>配置才數：<strong>{{ zp.usedCf.toLocaleString() }}</strong> / {{ zp.capacityCf.toLocaleString() }} 才 ({{ zp.utilizationPct }}%)</span>
            <div class="gz-progress">
              <div class="gz-progress-fill" :style="{ width: zp.utilizationPct + '%' }"></div>
            </div>
          </div>

          <div class="gz-cat-list">
            <div v-if="zp.topCategories.length === 0" class="text-dim" style="font-size: 12px;">（預留緩衝空間）</div>
            <div v-for="(cat, idx) in zp.topCategories.slice(0, 5)" :key="idx" class="gz-cat-item">
              <div class="gz-cat-head">
                <span class="text-green font-bold">{{ cat.label }}</span>
                <span class="text-yellow">{{ cat.cf }} 才｜月銷 {{ cat.sales.toLocaleString() }}</span>
              </div>
              <div v-if="cat.subZones.length > 0" class="gz-sub-zones">
                建議區編：{{ cat.subZones.join('、') }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== 視角 3：月銷量級距與優先移庫建議表 ==================== -->
    <div v-else class="stats-workspace">
      <div class="panel-card">
        <div class="panel-head">📊 現況 80 庫月銷量級距與黃金區位佔比分析</div>
        <div class="table-scroll">
          <table class="dark-table">
            <thead>
              <tr>
                <th>月銷級距</th>
                <th>品項數</th>
                <th>儲位筆數</th>
                <th>月總銷量</th>
                <th>月揀貨單天數</th>
                <th>已放黃金區位</th>
                <th>黃金區位佔比</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in simData.tierDistribution" :key="t.tier">
                <td><span class="tier-pill" :class="`tier-${t.tier}`">{{ t.label }}</span></td>
                <td class="font-bold">{{ t.skuCount.toLocaleString() }}</td>
                <td>{{ t.binCount.toLocaleString() }}</td>
                <td class="text-yellow font-bold">{{ Math.round(t.totalSales).toLocaleString() }}</td>
                <td class="text-blue font-bold">{{ Math.round(t.pickFreq).toLocaleString() }}</td>
                <td class="text-green font-bold">{{ t.goldenBins.toLocaleString() }}</td>
                <td class="font-bold">
                  {{ t.binCount > 0 ? ((t.goldenBins / t.binCount) * 100).toFixed(1) : 0 }}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">🚀 優先移庫建議：關閉中殘留庫存 / 庫區爆品 / 遠端爆品（Top 15）</div>
        <div class="table-scroll">
          <table class="dark-table">
            <thead>
              <tr>
                <th>商品ID</th>
                <th>商品名稱</th>
                <th>月銷量</th>
                <th>目前樓層/儲位</th>
                <th>目前用途</th>
                <th>往返距離</th>
                <th>往返時間</th>
                <th>優先處置建議</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!simData.topMoveCandidates || simData.topMoveCandidates.length === 0">
                <td colspan="8" class="empty-td">🎉 目前無關閉中殘留庫存或急需前移的爆品！</td>
              </tr>
              <tr v-for="(c, i) in simData.topMoveCandidates" :key="i">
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
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { FLOOR_2F } from '../utils/floors/floor2F.js'
import { FLOOR_3F } from '../utils/floors/floor3F.js'
import { FLOOR_4F } from '../utils/floors/floor4F.js'
import { FLOOR_6F } from '../utils/floors/floor6F.js'
import { FLOOR_7F } from '../utils/floors/floor7F.js'
import { FLOOR_8F } from '../utils/floors/floor8F.js'
import { SHELL_2F_EAST, SHELL_2F_WEST, SHELL_3F_BC, SHELL_6F, SHELL_7F, SHELL_8F } from '../utils/architecturalShells.js'

export default {
  name: 'PickRouteSimulator',
  props: {
    simData: {
      type: Object,
      default: () => ({ tierDistribution: [], topMoveCandidates: [] })
    },
    subView: {
      type: String,
      default: 'ROUTE'
    }
  },
  data() {
    return {
      skuOptions: [],
      selectedSkuToAdd: '',
      addQty: 1,
      cartItems: [],
      simLoading: false,
      orderResult: null,

      activeFloor: '7F',
      isPlaying: false,
      playSpeed: 1,
      currentStepIdx: 0,
      stepProgress: 0,
      animTimer: null,

      zoomScale: 1,
      panX: 0,
      panY: 0,
      isPanning: false,
      panStartX: 0,
      panStartY: 0,

      goldenLoading: false,
      goldenData: {
        hasData: false,
        totalInventoryCf: 0,
        totalCategoriesCount: 0,
        zonePlans: []
      }
    }
  },
  watch: {
    subView: {
      immediate: true,
      handler(val) {
        if (val === 'GOLDEN' && !this.goldenData.hasData) {
          this.fetchGoldenPlan()
        }
      }
    }
  },
  computed: {
    availableFloors() {
      return [
        { key: '7F', label: '7F 全層 (A~D連通)' },
        { key: '6F', label: '6F 東側 (B~D 3區)' },
        { key: '8F', label: '8F 東側 (A~D 4區)' },
        { key: '3F', label: '3F 中央重型架 (B/C 2區)' },
        { key: '4F', label: '4F 貴重區 (4B完整圖)' },
        { key: '2F西', label: '2F 西側 (B/C 2區)' },
        { key: '2F東', label: '2F 東側 (A~C 3區)' }
      ]
    },
    visitedFloors() {
      return this.orderResult?.orderSummary?.visitedFloors || []
    },
    currentStepObj() {
      if (!this.orderResult || !this.orderResult.steps) return null
      return this.orderResult.steps[this.currentStepIdx] || null
    },
    // 直接讀取真實樓層模組並旋轉/拼接為圖4統一方向（上東、下西，左A→右D）
    connectedFloorPlan() {
      const fl = this.activeFloor

      const extractShortLabel = (label, xCode) => {
        const m = String(label || '').match(/80([A-Z0-9]{2,4}\d{2,3})/)
        return m ? m[1] : xCode
      }

      // 1. 7F 全層 (240m × 132m)：將 east-right (132m寬×60m深) 逆時針轉90度為 (60m寬×132m深)，並排 A, B, C, D
      if (fl === '7F') {
        const zoneKeys = [
          { key: '7F-A', title: '7F-A 區 (AGV + N55~69)', ox: 0 },
          { key: '7F-B', title: '7F-B 區 (N35~53)', ox: 60 },
          { key: '7F-C', title: '7F-C 區 (N15~34)', ox: 120 },
          { key: '7F-D', title: '7F-D 區 (N01~14 + S01~05)', ox: 180 }
        ]
        const sections = []
        const rooms = []
        const racks = []
        const columns = []
        const dividers = []

        zoneKeys.forEach((zk) => {
          const shell = SHELL_7F[zk.key]
          const zRacks = FLOOR_7F.zoneRacks[zk.key] || []
          sections.push({ id: zk.key, ox: zk.ox, oy: 0, w: 60, h: 132, title: zk.title })

          // 旋轉隔間：(x, y, w, h) -> (ox + y, 132 - x - w, h, w)
          ;(shell.rooms || []).forEach((rm) => {
            rooms.push({
              x: zk.ox + rm.y,
              y: 132 - rm.x - rm.w,
              w: rm.h,
              h: rm.w,
              label: rm.label,
              fill: rm.label.includes('電梯') || rm.label.includes('客梯')
                ? 'rgba(56, 189, 248, 0.25)'
                : 'rgba(51, 65, 85, 0.45)',
              stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#38bdf8' : '#64748b',
              textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#7dd3fc' : '#94a3b8'
            })
          })

          // 旋轉貨架
          zRacks.forEach((rk) => {
            const isClosed = String(rk.label || '').includes('關閉中')
            const isAgv = rk.xCode && rk.xCode.startsWith('M')
            racks.push({
              x: zk.ox + rk.y,
              y: 132 - rk.x - rk.w,
              w: rk.h,
              h: rk.w,
              label: rk.label,
              shortLabel: extractShortLabel(rk.label, rk.xCode),
              fill: isClosed ? '#334155' : (isAgv ? '#064e3b' : '#1e3a8a'),
              stroke: isClosed ? '#94a3b8' : (isAgv ? '#34d399' : '#60a5fa')
            })
          })

          // 旋轉柱位
          ;(shell.columns || []).forEach((c) => {
            columns.push({
              x: zk.ox + c.y,
              y: 132 - c.x
            })
          })

          // 挑高區與夾層分隔線 (原 x=108 -> 新 y=24)
          dividers.push({
            x1: zk.ox,
            y1: 24,
            x2: zk.ox + 60,
            y2: 24
          })
        })

        // 精準疊加在走道空地上的三個作業框（完全不壓到貨架）
        const overlays = [
          // 圖1 黃色框：7F-A 小線出貨區（位於 A 區東側走道 x=24~48, y=24~36）
          {
            x: 24,
            y: 24,
            w: 24,
            h: 12,
            label: '小線出貨區 (≤30×21×39)',
            fill: 'rgba(250, 204, 21, 0.22)',
            stroke: '#facc15',
            textColor: '#fde047',
            fontSize: 1.9
          },
          // 圖2 綠色框：7F-B 出發位置（位於 B 區東側走道 x=72~108, y=36~48）
          {
            x: 72,
            y: 36,
            w: 36,
            h: 12,
            label: '出發區 (綠框起點)',
            fill: 'rgba(34, 197, 94, 0.25)',
            stroke: '#22c55e',
            textColor: '#4ade80',
            dashed: true,
            fontSize: 2.2
          },
          // 圖2 黃色框：7F-B 大線出貨區（緊鄰夾層線下方 x=60~118, y=25~34）
          {
            x: 61,
            y: 25,
            w: 58,
            h: 8.5,
            label: '大線出貨區 (7F-B)',
            fill: 'rgba(249, 115, 22, 0.24)',
            stroke: '#fb923c',
            textColor: '#fdba74',
            fontSize: 2.2
          }
        ]

        return { widthM: 240, depthM: 132, sections, rooms, racks, columns, dividers, overlays }
      }

      // 2. 6F 東側 3 個區 (B, C, D 橫向相連 = 180m × 24m)
      if (fl === '6F') {
        const zoneList = [
          { key: '6F-B', title: '6F-B 區', ox: 0 },
          { key: '6F-C', title: '6F-C 區', ox: 60 },
          { key: '6F-D', title: '6F-D 區', ox: 120 }
        ]
        return this.buildHorizontalEastUpPlan(zoneList, SHELL_6F, FLOOR_6F.zoneRacks, 180, 24)
      }

      // 3. 8F 東側 4 個區 (A, B, C, D 橫向相連 = 240m × 24m)
      if (fl === '8F') {
        const zoneList = [
          { key: '8F-A', title: '8F-A 區', ox: 0 },
          { key: '8F-B', title: '8F-B 區', ox: 60 },
          { key: '8F-C', title: '8F-C 區', ox: 120 },
          { key: '8F-D', title: '8F-D 區', ox: 180 }
        ]
        return this.buildHorizontalEastUpPlan(zoneList, SHELL_8F, FLOOR_8F.zoneRacks, 240, 24)
      }

      // 4. 3F 中央重型架 (B/C 兩區連通 = 120m × 72m，對應 7F B/C 正中央)
      if (fl === '3F') {
        const racks3F = FLOOR_3F.zoneRacks['3F-BC-PICK'] || []
        const sections = [
          { id: '3F-B', ox: 0, oy: 0, w: 60, h: 72, title: '3F-B 區 (對應7F-B中央)' },
          { id: '3F-C', ox: 60, oy: 0, w: 60, h: 72, title: '3F-C 區 (對應7F-C中央)' }
        ]
        // 將 east-right (72m×24m) 逆時針轉90度置於中央 (x=48~72, y=0~72)
        const rooms = (SHELL_3F_BC.rooms || []).map((rm) => ({
          x: 48 + rm.y,
          y: 72 - rm.x - rm.w,
          w: rm.h,
          h: rm.w,
          label: rm.label,
          fill: rm.label.includes('出貨') ? 'rgba(250, 204, 21, 0.2)' : 'rgba(56, 189, 248, 0.18)',
          stroke: rm.label.includes('出貨') ? '#facc15' : '#38bdf8',
          textColor: rm.label.includes('出貨') ? '#fde047' : '#7dd3fc'
        }))
        rooms.push({
          x: 52,
          y: 72,
          w: 16,
          h: 5,
          label: '西側 B/C 5T貨梯',
          fill: 'rgba(192, 132, 252, 0.28)',
          stroke: '#c084fc',
          textColor: '#f3e8ff',
          fontSize: 1.8
        })

        const racks = racks3F.map((rk) => ({
          x: 48 + rk.y,
          y: 72 - rk.x - rk.w,
          w: rk.h,
          h: rk.w,
          label: rk.label,
          shortLabel: extractShortLabel(rk.label, rk.xCode),
          fill: '#1e3a8a',
          stroke: '#60a5fa'
        }))
        const columns = (SHELL_3F_BC.columns || []).map((c) => ({
          x: 48 + c.y,
          y: 72 - c.x
        }))
        return { widthM: 120, depthM: 72, sections, rooms, racks, columns, dividers: [], overlays: [] }
      }

      // 5. 4F 貴重區（直接用 6B 完整建築平面圖製作，並在東北側嵌入 80H01~18 貴重庫房）
      if (fl === '4F') {
        const shell4B = SHELL_6F['6F-B']
        const rooms = (shell4B.rooms || []).map((rm) => ({
          x: rm.x,
          y: rm.y,
          w: rm.w,
          h: rm.h,
          label: rm.label,
          fill: rm.label.includes('電梯') || rm.label.includes('客梯')
            ? 'rgba(192, 132, 252, 0.28)'
            : 'rgba(51, 65, 85, 0.45)',
          stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#c084fc' : '#64748b',
          textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#f3e8ff' : '#94a3b8'
        }))

        // 4B 東北側貴重區外框（位於 x=45.5~53.8, y=2.0~9.2，緊鄰中央廁所與客梯上方）
        const vx = 45.5
        const vy = 2.0
        rooms.push({
          x: vx,
          y: vy,
          w: 8.2,
          h: 7.2,
          label: '',
          fill: 'rgba(250, 204, 21, 0.22)',
          stroke: '#facc15'
        })
        // 入口標記（東南角）
        rooms.push({
          x: vx + 6.8,
          y: vy + 7.2,
          w: 1.4,
          h: 1.0,
          label: '入口',
          fill: '#f59e0b',
          stroke: '#fef08a',
          textColor: '#0f172a',
          fontSize: 0.8
        })

        // 嵌入 FLOOR_4F 的 80H01~18 實際層架
        const racks4H = (FLOOR_4F.zoneRacks['4F-MAIN'] || []).map((rk) => ({
          x: Number((vx + 0.5 + rk.x).toFixed(2)),
          y: Number((vy + 0.4 + rk.y).toFixed(2)),
          w: rk.w,
          h: rk.h,
          label: rk.label,
          shortLabel: rk.xCode,
          fill: '#78350f',
          stroke: '#facc15'
        }))

        return {
          widthM: 60,
          depthM: 24,
          sections: [{ id: '4F-B', ox: 0, oy: 0, w: 60, h: 24, title: '4F-B 區（同 6B 結構｜東北側為貴重區 80H01~18）' }],
          rooms,
          racks: racks4H,
          columns: shell4B.columns || [],
          dividers: [],
          overlays: []
        }
      }

      // 6. 2F 西側 2 個區 (B區 + C區已關閉 = 120m × 24m)
      if (fl === '2F西') {
        const zoneList = [
          { key: '2F-W-B', title: '2F西-B 區 (重型2層)', ox: 0 },
          { key: '2F-W-C', title: '2F西-C 區 (🚫 已關閉)', ox: 60, closed: true }
        ]
        return this.buildHorizontalEastUpPlan(zoneList, SHELL_2F_WEST, FLOOR_2F.zoneRacks, 120, 24)
      }

      // 7. 2F 東側 3 個區 (A庫區 + B庫區 + C已關閉 = 180m × 24m)
      const zoneList2E = [
        { key: '2F-E-A', title: '2F東-A 區 (📦 庫區)', ox: 0 },
        { key: '2F-E-B', title: '2F東-B 區 (📦 庫區)', ox: 60 },
        { key: '2F-E-C', title: '2F東-C 區 (🚫 已關閉)', ox: 120, closed: true }
      ]
      return this.buildHorizontalEastUpPlan(zoneList2E, SHELL_2F_EAST, FLOOR_2F.zoneRacks, 180, 24)
    },
    floorPickMarkers() {
      if (!this.orderResult || !this.orderResult.steps) return []
      const list = []
      let seq = 1
      this.orderResult.steps.forEach(st => {
        if (st.type === 'PICK' && st.floor === this.activeFloor) {
          list.push({
            seq: seq++,
            x: st.to.x,
            y: st.to.y,
            bin: st.item?.bin_code || ''
          })
        }
      })
      return list
    },
    floorFullPolylinePoints() {
      if (!this.orderResult || !this.orderResult.steps) return ''
      const pts = []
      this.orderResult.steps.forEach(st => {
        if (st.floor === this.activeFloor && Array.isArray(st.waypoints)) {
          st.waypoints.forEach(w => pts.push(`${w.x},${w.y}`))
        }
      })
      return pts.join(' ')
    },
    walkerPos() {
      const st = this.currentStepObj
      if (!st) return null
      const x = st.from.x + (st.to.x - st.from.x) * this.stepProgress
      const y = st.from.y + (st.to.y - st.from.y) * this.stepProgress
      return { floor: st.floor, x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) }
    },
    floorWalkedPolylinePoints() {
      if (!this.orderResult || !this.orderResult.steps) return ''
      const pts = []
      for (let i = 0; i <= this.currentStepIdx; i++) {
        const st = this.orderResult.steps[i]
        if (!st || st.floor !== this.activeFloor) continue
        if (i < this.currentStepIdx) {
          (st.waypoints || []).forEach(w => pts.push(`${w.x},${w.y}`))
        } else if (this.walkerPos) {
          pts.push(`${st.from.x},${st.from.y}`)
          pts.push(`${this.walkerPos.x},${this.walkerPos.y}`)
        }
      }
      return pts.join(' ')
    }
  },
  mounted() {
    this.fetchLookupSkus()
  },
  beforeUnmount() {
    this.stopTimer()
  },
  methods: {
    // 共用橫向拼接產生器（用於 6F B~D、8F A~D、2F東 A~C、2F西 B~C）
    buildHorizontalEastUpPlan(zoneList, shellMap, rackMap, totalW, totalH) {
      const sections = []
      const rooms = []
      const racks = []
      const columns = []

      zoneList.forEach((zk) => {
        const shell = shellMap[zk.key] || { rooms: [], columns: [] }
        const zRacks = rackMap[zk.key] || []
        sections.push({
          id: zk.key,
          ox: zk.ox,
          oy: 0,
          w: 60,
          h: totalH,
          title: zk.title,
          closed: Boolean(zk.closed)
        })

        ;(shell.rooms || []).forEach((rm) => {
          rooms.push({
            x: zk.ox + rm.x,
            y: rm.y,
            w: rm.w,
            h: rm.h,
            label: rm.label,
            fill: rm.label.includes('電梯') || rm.label.includes('客梯')
              ? 'rgba(56, 189, 248, 0.25)'
              : 'rgba(51, 65, 85, 0.45)',
            stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#38bdf8' : '#64748b',
            textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#7dd3fc' : '#94a3b8'
          })
        })

        zRacks.forEach((rk) => {
          const isClosed = zk.closed || String(rk.label || '').includes('不使用')
          const m = String(rk.label || '').match(/80([A-Z0-9]{2,4}\d{2,3})/)
          racks.push({
            x: zk.ox + rk.x,
            y: rk.y,
            w: rk.w,
            h: rk.h,
            label: rk.label,
            shortLabel: m ? m[1] : rk.xCode,
            fill: isClosed ? '#334155' : '#1e3a8a',
            stroke: isClosed ? '#94a3b8' : '#60a5fa'
          })
        })

        ;(shell.columns || []).forEach((c) => {
          columns.push({ x: zk.ox + c.x, y: c.y })
        })
      })

      return { widthM: totalW, depthM: totalH, sections, rooms, racks, columns, dividers: [], overlays: [] }
    },
    formatSec(sec) {
      const s = Math.max(0, Math.round(Number(sec || 0)))
      const m = Math.floor(s / 60)
      const r = s % 60
      return m > 0 ? `${m}分${String(r).padStart(2, '0')}秒` : `${r}秒`
    },
    adjustZoom(delta) {
      this.zoomScale = Math.min(4.5, Math.max(0.75, Number((this.zoomScale + delta).toFixed(2))))
    },
    onWheelZoom(e) {
      this.adjustZoom(e.deltaY < 0 ? 0.15 : -0.15)
    },
    resetViewTransform() {
      this.zoomScale = 1
      this.panX = 0
      this.panY = 0
    },
    startPan(e) {
      this.isPanning = true
      this.panStartX = e.clientX - this.panX
      this.panStartY = e.clientY - this.panY
    },
    onPan(e) {
      if (!this.isPanning) return
      this.panX = e.clientX - this.panStartX
      this.panY = e.clientY - this.panStartY
    },
    endPan() {
      this.isPanning = false
    },
    async fetchLookupSkus() {
      try {
        const res = await axios.get('/api/storage-accuracy/lookup-options')
        if (res.data?.success) {
          this.skuOptions = res.data.skus || []
        }
      } catch (e) {}
    },
    addCartItem() {
      const found = this.skuOptions.find(s => s.sku_id === this.selectedSkuToAdd)
      if (!found) return
      const existing = this.cartItems.find(c => c.sku_id === found.sku_id)
      if (existing) {
        existing.qty += this.addQty
      } else {
        this.cartItems.push({
          sku_id: found.sku_id,
          sku_name: found.sku_name,
          qty: this.addQty,
          floor: '',
          bin_code: ''
        })
      }
      this.selectedSkuToAdd = ''
      this.addQty = 1
    },
    async runPresetOrder(preset) {
      this.simLoading = true
      this.stopTimer()
      try {
        const res = await axios.post('/api/storage-accuracy/simulate-order', { preset })
        if (res.data?.success) {
          this.orderResult = res.data
          this.cartItems = (res.data.items || []).map(it => ({
            sku_id: it.sku_id,
            sku_name: it.sku_name,
            qty: it.order_qty,
            floor: it.floor,
            bin_code: it.bin_code,
            line_cf: it.line_cf
          }))
          this.startAnimation()
        }
      } catch (e) {
        ElMessage.error(e.response?.data?.message || '模擬訂單失敗：' + e.message)
      } finally {
        this.simLoading = false
      }
    },
    async simulateCustomCart() {
      if (this.cartItems.length === 0) return
      this.simLoading = true
      this.stopTimer()
      try {
        const res = await axios.post('/api/storage-accuracy/simulate-order', {
          items: this.cartItems.map(c => ({ sku_id: c.sku_id, qty: c.qty }))
        })
        if (res.data?.success) {
          this.orderResult = res.data
          this.cartItems = (res.data.items || []).map(it => ({
            sku_id: it.sku_id,
            sku_name: it.sku_name,
            qty: it.order_qty,
            floor: it.floor,
            bin_code: it.bin_code,
            line_cf: it.line_cf
          }))
          this.startAnimation()
        }
      } catch (e) {
        ElMessage.error(e.response?.data?.message || '模擬訂單失敗：' + e.message)
      } finally {
        this.simLoading = false
      }
    },
    startAnimation() {
      this.currentStepIdx = 0
      this.stepProgress = 0
      if (this.orderResult?.steps?.[0]) {
        this.activeFloor = this.orderResult.steps[0].floor
      }
      this.isPlaying = true
      this.runTimer()
    },
    resetAnimation() {
      this.stopTimer()
      this.startAnimation()
    },
    togglePlay() {
      if (this.isPlaying) {
        this.stopTimer()
      } else {
        if (this.currentStepIdx >= (this.orderResult?.steps?.length || 1) - 1 && this.stepProgress >= 1) {
          this.currentStepIdx = 0
          this.stepProgress = 0
        }
        this.isPlaying = true
        this.runTimer()
      }
    },
    stopTimer() {
      this.isPlaying = false
      if (this.animTimer) {
        clearInterval(this.animTimer)
        this.animTimer = null
      }
    },
    runTimer() {
      if (this.animTimer) clearInterval(this.animTimer)
      this.animTimer = setInterval(() => {
        if (!this.isPlaying || !this.orderResult) return
        const steps = this.orderResult.steps || []
        if (steps.length === 0) return

        this.stepProgress += 0.08 * this.playSpeed
        if (this.stepProgress >= 1) {
          if (this.currentStepIdx < steps.length - 1) {
            this.currentStepIdx++
            this.stepProgress = 0
            const nextStep = steps[this.currentStepIdx]
            if (nextStep && nextStep.floor && nextStep.floor !== this.activeFloor) {
              this.activeFloor = nextStep.floor
            }
          } else {
            this.stepProgress = 1
            this.stopTimer()
          }
        }
      }, 60)
    },
    manualSelectFloor(fl) {
      this.activeFloor = fl
      this.resetViewTransform()
    },
    async fetchGoldenPlan() {
      this.goldenLoading = true
      try {
        const res = await axios.get('/api/storage-accuracy/golden-zone-plan')
        if (res.data?.success) {
          this.goldenData = res.data
        }
      } catch (e) {
        ElMessage.error('載入黃金區域配置建議失敗：' + e.message)
      } finally {
        this.goldenLoading = false
      }
    }
  }
}
</script>

<style scoped>
.sim-lab-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 10px;
  min-height: 600px;
}

.route-workspace {
  flex: 1;
  display: grid;
  grid-template-columns: 380px 1fr;
  gap: 10px;
  min-height: 540px;
}
.order-builder-panel, .route-canvas-panel {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.panel-head {
  background: #0f172a;
  padding: 8px 12px;
  font-size: 13px;
  font-weight: bold;
  border-bottom: 1px solid #334155;
}
.preset-btn-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px;
  border-bottom: 1px solid #334155;
}
.preset-btn-group .el-button {
  margin-left: 0 !important;
  flex: 1 1 auto;
}
.sku-picker-box {
  display: flex;
  gap: 6px;
  padding: 8px;
  border-bottom: 1px solid #334155;
}
.cart-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 200px;
}
.empty-cart-tip {
  color: #94a3b8;
  font-size: 12px;
  text-align: center;
  padding: 32px 12px;
  line-height: 1.6;
}
.cart-item-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 6px;
  padding: 6px 8px;
}
.ci-title { font-size: 12px; font-weight: bold; color: #f8fafc; }
.ci-meta { font-size: 11px; color: #94a3b8; margin-top: 2px; }
.ci-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.cart-footer { padding: 8px; border-top: 1px solid #334155; }

.order-result-card {
  margin: 0 8px 8px;
  padding: 8px 10px;
  background: #0f172a;
  border: 1px solid #475569;
  border-radius: 6px;
}
.or-line-badge {
  font-size: 12px;
  font-weight: bold;
  padding: 4px 8px;
  border-radius: 4px;
  text-align: center;
  margin-bottom: 6px;
}
.badge-small { background: rgba(250, 204, 21, 0.2); color: #fde047; border: 1px solid rgba(250, 204, 21, 0.5); }
.badge-large { background: rgba(249, 115, 22, 0.2); color: #fdba74; border: 1px solid rgba(249, 115, 22, 0.5); }
.or-stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  font-size: 12px;
  color: #cbd5e1;
}

.canvas-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  background: #0f172a;
  border-bottom: 1px solid #334155;
}
.floor-pills { display: flex; flex-wrap: wrap; gap: 4px; }
.fl-pill {
  background: #1e293b;
  color: #94a3b8;
  border: 1px solid #334155;
  padding: 4px 9px;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
}
.fl-pill.visited { color: #e2e8f0; border-color: #64748b; }
.fl-pill.active { background: #0284c7; color: #ffffff; border-color: #38bdf8; font-weight: bold; }
.dot-ind { color: #4ade80; margin-left: 3px; }

.toolbar-right-group { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.zoom-controls { display: flex; align-items: center; gap: 4px; }
.zoom-val { font-size: 11px; color: #cbd5e1; min-width: 38px; text-align: center; }
.player-controls { display: flex; align-items: center; gap: 6px; }

.step-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  font-size: 12px;
  background: rgba(56, 189, 248, 0.14);
  border-bottom: 1px solid #334155;
  color: #f8fafc;
}
.step-banner.step-ELEVATOR { background: rgba(192, 132, 252, 0.2); color: #f3e8ff; }
.sb-idx { font-weight: bold; color: #38bdf8; white-space: nowrap; }
.sb-text { flex: 1; font-weight: bold; }
.sb-metrics { white-space: nowrap; color: #cbd5e1; }

.svg-stage {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #020617;
  overflow: hidden;
  cursor: grab;
  min-height: 490px;
}
.svg-stage:active { cursor: grabbing; }
.sim-svg {
  width: 100%;
  height: 100%;
  min-height: 490px;
  transform-origin: center center;
  transition: transform 0.05s linear;
}
.canvas-tip-overlay {
  position: absolute;
  bottom: 8px;
  right: 10px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid #334155;
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 11px;
  color: #94a3b8;
  pointer-events: none;
}

.golden-workspace, .stats-workspace {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.golden-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #1e293b;
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid #334155;
  font-size: 12px;
}
.golden-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 10px;
  max-height: 540px;
  overflow-y: auto;
}
.golden-zone-card {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.golden-zone-card.gz-top {
  border-color: #facc15;
  background: linear-gradient(180deg, rgba(250, 204, 21, 0.08) 0%, #1e293b 45%);
}
.gz-top-row { display: flex; justify-content: space-between; font-size: 11px; }
.gz-rank { background: rgba(250, 204, 21, 0.2); color: #fde047; padding: 1px 6px; border-radius: 4px; font-weight: bold; }
.gz-elev { color: #38bdf8; }
.gz-title { font-size: 13px; font-weight: bold; color: #f8fafc; }
.gz-cap-bar { font-size: 11px; color: #cbd5e1; }
.gz-progress { height: 5px; background: #0f172a; border-radius: 3px; margin-top: 3px; overflow: hidden; }
.gz-progress-fill { height: 100%; background: #4ade80; }
.gz-cat-list { display: flex; flex-direction: column; gap: 5px; margin-top: 4px; }
.gz-cat-item { background: #0f172a; padding: 5px 8px; border-radius: 4px; border: 1px solid #334155; font-size: 11px; }
.gz-cat-head { display: flex; justify-content: space-between; }
.gz-sub-zones { color: #94a3b8; margin-top: 2px; }

.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.table-scroll { max-height: 280px; overflow: auto; }
.dark-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dark-table th {
  position: sticky;
  top: 0;
  z-index: 10;
  background: #0f172a;
  color: #cbd5e1;
  padding: 8px 6px;
  border-bottom: 1px solid #475569;
  border-right: 1px solid #334155;
  white-space: nowrap;
}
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
.text-blue { color: #38bdf8; }
.text-yellow { color: #facc15; }
.text-green { color: #4ade80; }
.text-red { color: #f87171; }
.text-dim { color: #94a3b8; }
.font-bold { font-weight: bold; }
</style>