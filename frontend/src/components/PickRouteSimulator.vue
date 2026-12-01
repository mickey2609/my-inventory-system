<!-- frontend/src/components/PickRouteSimulator.vue -->
<template>
  <div class="sim-lab-wrap">
    <!-- 頂部功能子切換 -->
    <div class="sub-mode-bar">
      <div class="sub-tabs">
        <button
          class="sub-tab-btn"
          :class="{ active: subView === 'ROUTE' }"
          @click="subView = 'ROUTE'"
        >
          🎬 模擬下單購買 ＋ 跨樓層動態撿貨路線
        </button>
        <button
          class="sub-tab-btn"
          :class="{ active: subView === 'GOLDEN' }"
          @click="switchToGoldenView"
        >
          🗺️ 黃金區域最佳化配置建議（依庫存才數與熱度精算）
        </button>
      </div>
      <div class="sub-hint">
        起點：<strong>7F-B 綠框出發區</strong> ｜ 終點：<strong>7F-A 小線出貨區 (≤30×21×39cm)</strong> 或 <strong>7F-B 大線出貨區</strong>
      </div>
    </div>

    <!-- ==================== 視角 1：模擬下單購買 ＋ 動態撿貨路線 ==================== -->
    <div v-if="subView === 'ROUTE'" class="route-workspace">
      <!-- 左側：模擬購物車下單面板 -->
      <div class="order-builder-panel">
        <div class="panel-head">🛒 模擬下訂單購買品項</div>

        <!-- 快速隨機下單按鈕 -->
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

        <!-- 手動搜尋挑品加入購物車 -->
        <div class="sku-picker-box">
          <el-select
            v-model="selectedSkuToAdd"
            filterable
            clearable
            size="mini"
            placeholder="搜尋商品ID或名稱加入訂單..."
            style="flex: 1;"
          >
            <el-option
              v-for="s in skuOptions.slice(0, 300)"
              :key="s.sku_id"
              :label="s.label"
              :value="s.sku_id"
            />
          </el-select>
          <el-input-number v-model="addQty" :min="1" :max="50" size="mini" style="width: 78px;" />
          <el-button size="mini" type="primary" :disabled="!selectedSkuToAdd" @click="addCartItem">
            +加入
          </el-button>
        </div>

        <!-- 購物車明細 -->
        <div class="cart-list">
          <div v-if="cartItems.length === 0" class="empty-cart-tip">
            請點上方「🎲 隨機生成訂單」或搜尋商品加入購物車，再按「開始模擬路線」！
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
              <el-input-number v-model="item.qty" :min="1" :max="99" size="mini" style="width: 74px;" />
              <el-button size="mini" type="danger" icon="el-icon-delete" circle @click="cartItems.splice(idx, 1)" />
            </div>
          </div>
        </div>

        <!-- 執行模擬按鈕 -->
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

        <!-- 訂單分流結果摘要 -->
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

      <!-- 右側：動態平面圖畫布 ＋ 步驟播放器 -->
      <div class="route-canvas-panel">
        <div class="canvas-toolbar">
          <div class="floor-pills">
            <button
              v-for="fl in availableFloors"
              :key="fl"
              class="fl-pill"
              :class="{ active: activeFloor === fl, visited: visitedFloors.includes(fl) }"
              @click="manualSelectFloor(fl)"
            >
              {{ fl === '7F' ? '7F 全層(A~D)' : fl }}
              <span v-if="visitedFloors.includes(fl)" class="dot-ind">●</span>
            </button>
          </div>

          <div v-if="orderResult" class="player-controls">
            <el-button size="mini" type="primary" @click="togglePlay">
              {{ isPlaying ? '⏸ 暫停' : '▶ 播放動態路線' }}
            </el-button>
            <el-button size="mini" plain @click="resetAnimation">⏮ 重播</el-button>
            <el-select v-model="playSpeed" size="mini" style="width: 78px;">
              <el-option label="1x 速" :value="1" />
              <el-option label="2x 速" :value="2" />
              <el-option label="4x 速" :value="4" />
            </el-select>
          </div>
        </div>

        <!-- 動態指示橫幅 -->
        <div v-if="currentStepObj" class="step-banner" :class="`step-${currentStepObj.type}`">
          <span class="sb-idx">步驟 {{ currentStepIdx + 1 }} / {{ orderResult.steps.length }}</span>
          <span class="sb-text">{{ currentStepObj.label }}</span>
          <span class="sb-metrics">
            累計：<strong>{{ currentStepObj.cumDistanceM }} m</strong> ｜ <strong>{{ formatSec(currentStepObj.cumDurationSec) }}</strong>
          </span>
        </div>

        <!-- SVG 動態平面圖畫布 -->
        <div class="svg-stage">
          <svg
            :viewBox="`0 0 ${canvasMeta.widthM} ${canvasMeta.depthM}`"
            preserveAspectRatio="xMidYMid meet"
            class="sim-svg"
          >
            <!-- 7F 全層 A~D 拼接底圖 -->
            <template v-if="activeFloor === '7F'">
              <g v-for="(zName, zIdx) in ['A', 'B', 'C', 'D']" :key="zName">
                <rect
                  x="0"
                  :y="zIdx * 60"
                  width="132"
                  height="60"
                  fill="#0b1120"
                  stroke="#334155"
                  stroke-width="0.6"
                />
                <text x="129" :y="zIdx * 60 + 6" fill="#38bdf8" font-size="3.2" font-weight="bold" text-anchor="end">
                  7F-{{ zName }}區
                </text>
                <!-- 7F 貨架 -->
                <rect
                  v-for="(rk, rIdx) in get7FZoneRacks(zName)"
                  :key="zName + rIdx"
                  :x="rk.x"
                  :y="zIdx * 60 + rk.y"
                  :width="rk.w"
                  :height="rk.h"
                  fill="#1e293b"
                  stroke="#475569"
                  stroke-width="0.2"
                />
              </g>

              <!-- 圖2 綠色框：出發位置 (7F-B區) -->
              <rect
                x="72"
                y="72"
                width="12"
                height="36"
                fill="rgba(34, 197, 94, 0.18)"
                stroke="#22c55e"
                stroke-width="0.8"
                stroke-dasharray="1.5,1"
              />
              <text x="78" y="90" fill="#4ade80" font-size="2.6" font-weight="bold" text-anchor="middle">
                出發區(綠框)
              </text>

              <!-- 圖1 黃色框：7F-A 小線出貨區 -->
              <rect
                x="84"
                y="12"
                width="12"
                height="24"
                fill="rgba(250, 204, 21, 0.18)"
                stroke="#facc15"
                stroke-width="0.8"
              />
              <text x="90" y="24" fill="#fde047" font-size="2.4" font-weight="bold" text-anchor="middle">
                小線出貨區
              </text>

              <!-- 圖2 黃色框：7F-B 大線出貨區 -->
              <rect
                x="88"
                y="60"
                width="7"
                height="58"
                fill="rgba(249, 115, 22, 0.2)"
                stroke="#fb923c"
                stroke-width="0.8"
              />
              <text x="91.5" y="90" fill="#fdba74" font-size="2.3" font-weight="bold" text-anchor="middle">
                大線出貨
              </text>
            </template>

            <!-- 其他樓層 (6F / 8F / 3F / 4F / 2F) 平面底圖 -->
            <template v-else>
              <rect
                x="0"
                y="0"
                :width="canvasMeta.widthM"
                :height="canvasMeta.depthM"
                fill="#0b1120"
                stroke="#334155"
                stroke-width="0.5"
              />
              <rect
                v-for="(rm, idx) in canvasMeta.rooms"
                :key="'rm' + idx"
                :x="rm.x"
                :y="rm.y"
                :width="rm.w"
                :height="rm.h"
                :fill="rm.label.includes('電梯') || rm.label.includes('客梯') ? 'rgba(56, 189, 248, 0.22)' : '#1e293b'"
                stroke="#475569"
                stroke-width="0.3"
              />
              <rect
                v-for="(rk, idx) in canvasMeta.racks"
                :key="'rk' + idx"
                :x="rk.x"
                :y="rk.y"
                :width="rk.w"
                :height="rk.h"
                fill="#1e293b"
                stroke="#475569"
                stroke-width="0.2"
              />
            </template>

            <!-- 當前樓層完整路徑底線（虛線） -->
            <polyline
              v-if="floorFullPolylinePoints"
              :points="floorFullPolylinePoints"
              fill="none"
              stroke="rgba(56, 189, 248, 0.35)"
              stroke-width="0.8"
              stroke-dasharray="1.5,1"
            />

            <!-- 已走過路徑（亮綠色實線） -->
            <polyline
              v-if="floorWalkedPolylinePoints"
              :points="floorWalkedPolylinePoints"
              fill="none"
              stroke="#4ade80"
              stroke-width="1.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />

            <!-- 目標儲位標記點 -->
            <g v-for="(pt, idx) in floorPickMarkers" :key="'mk' + idx">
              <circle :cx="pt.x" :cy="pt.y" r="1.4" fill="#facc15" stroke="#0f172a" stroke-width="0.3" />
              <text :x="pt.x + 1.8" :y="pt.y + 0.8" fill="#fef08a" font-size="2.2" font-weight="bold">
                #{{ pt.seq }} {{ pt.bin }}
              </text>
            </g>

            <!-- 移動人員動態光點 -->
            <g v-if="walkerPos && walkerPos.floor === activeFloor">
              <circle :cx="walkerPos.x" :cy="walkerPos.y" r="2.6" fill="rgba(74, 222, 128, 0.35)">
                <animate attributeName="r" values="2.0;3.6;2.0" dur="1.1s" repeatCount="indefinite" />
              </circle>
              <circle :cx="walkerPos.x" :cy="walkerPos.y" r="1.5" fill="#22c55e" stroke="#ffffff" stroke-width="0.4" />
            </g>
          </svg>
        </div>
      </div>
    </div>

    <!-- ==================== 視角 2：黃金區域最佳化配置建議平面圖 ==================== -->
    <div v-else class="golden-workspace" v-loading="goldenLoading">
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
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { FLOOR_MODULES } from '../utils/floorLayoutData.js'

export default {
  name: 'PickRouteSimulator',
  data() {
    return {
      subView: 'ROUTE',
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

      goldenLoading: false,
      goldenData: {
        hasData: false,
        totalInventoryCf: 0,
        totalCategoriesCount: 0,
        zonePlans: []
      }
    }
  },
  computed: {
    availableFloors() {
      return ['7F', '6F', '8F', '3F', '4F', '2F西', '2F東']
    },
    visitedFloors() {
      return this.orderResult?.orderSummary?.visitedFloors || []
    },
    currentStepObj() {
      if (!this.orderResult || !this.orderResult.steps) return null
      return this.orderResult.steps[this.currentStepIdx] || null
    },
    canvasMeta() {
      if (this.activeFloor === '7F') {
        return { widthM: 132, depthM: 240, rooms: [], racks: [] }
      }
      const modKey = this.activeFloor === '2F西' || this.activeFloor === '2F東' ? '2F' : this.activeFloor
      const mod = FLOOR_MODULES[modKey] || FLOOR_MODULES[this.activeFloor]
      if (!mod || !mod.zones || mod.zones.length === 0) {
        return { widthM: 72, depthM: 24, rooms: [], racks: [] }
      }
      const targetZone = mod.zones.find(z =>
        (this.activeFloor === '2F西' && z.id.startsWith('2F-W')) ||
        (this.activeFloor === '2F東' && z.id.startsWith('2F-E'))
      ) || mod.zones[0]
      const shell = targetZone.shell || { widthM: 72, depthM: 24, rooms: [] }
      const racks = mod.zoneRacks?.[targetZone.id] || []
      return {
        widthM: shell.widthM || 72,
        depthM: shell.depthM || 24,
        rooms: shell.rooms || [],
        racks
      }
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
    get7FZoneRacks(zLetter) {
      const mod = FLOOR_MODULES['7F']
      return mod?.zoneRacks?.[`7F-${zLetter}`] || []
    },
    formatSec(sec) {
      const s = Math.max(0, Math.round(Number(sec || 0)))
      const m = Math.floor(s / 60)
      const r = s % 60
      return m > 0 ? `${m}分${String(r).padStart(2, '0')}秒` : `${r}秒`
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
            // 跨樓層搭電梯時自動切換畫布樓層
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
    },
    switchToGoldenView() {
      this.subView = 'GOLDEN'
      if (!this.goldenData.hasData) {
        this.fetchGoldenPlan()
      }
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
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 10px;
  min-height: 540px;
}
.sub-mode-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  border-bottom: 1px solid #334155;
  padding-bottom: 8px;
}
.sub-tabs { display: flex; gap: 8px; }
.sub-tab-btn {
  background: #1e293b;
  color: #cbd5e1;
  border: 1px solid #475569;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: bold;
  cursor: pointer;
}
.sub-tab-btn.active {
  background: rgba(56, 189, 248, 0.2);
  color: #38bdf8;
  border-color: #38bdf8;
}
.sub-hint { font-size: 12px; color: #94a3b8; }

.route-workspace {
  display: grid;
  grid-template-columns: 350px 1fr;
  gap: 10px;
  min-height: 480px;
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
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 8px;
  border-bottom: 1px solid #334155;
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
  max-height: 240px;
}
.empty-cart-tip {
  color: #94a3b8;
  font-size: 12px;
  text-align: center;
  padding: 24px 10px;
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
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #020617;
  padding: 8px;
  min-height: 420px;
}
.sim-svg {
  width: 100%;
  height: 440px;
  max-height: 480px;
}

.golden-workspace {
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
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 10px;
  max-height: 480px;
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
.text-blue { color: #38bdf8; }
.text-yellow { color: #facc15; }
.text-green { color: #4ade80; }
.text-dim { color: #94a3b8; }
.font-bold { font-weight: bold; }
</style>