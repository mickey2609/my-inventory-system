<!-- frontend/src/components/StorageSimulationTab.vue -->
<template>
  <div class="tab-content" v-loading="simLoading">
    <div v-if="!simData.hasData" class="empty-guide-card">
      <h4>尚無 80 庫庫存數據可供動線模擬</h4>
      <p>請先上傳 80 庫 CSV（或從首頁匯入 80 庫），系統即可自動依區域用途與層架公尺數算出撿貨距離與時間！</p>
    </div>

    <template v-else>
      <!-- 三模式評估面板（在 sim_MODES 時預設展開，其餘分頁可收合） -->
      <div class="modes-compact-wrapper">
        <div class="modes-compact-header" :class="{ 'is-collapsed': !isModesExpanded }">
          <div class="mch-left">
            <span class="mch-title">🧠 三模式撿貨動線評估</span>
            <span class="mch-sub">（時間含跨樓層電梯往返固定秒數，非純步行時間）</span>
          </div>
          <div class="mch-actions">
            <el-button
              v-if="isModesExpanded"
              size="mini"
              type="text"
              @click="showModeDetails = !showModeDetails"
            >
              {{ showModeDetails ? '▲ 收合優缺點' : '▼ 展開優缺點' }}
            </el-button>
            <el-button
              v-if="subView !== 'MODES'"
              size="mini"
              type="primary"
              plain
              @click="showModesPanel = !showModesPanel"
            >
              {{ showModesPanel ? '▲ 收合模式評估' : '▼ 展開模式評估' }}
            </el-button>
          </div>
        </div>

        <div v-show="isModesExpanded" class="sim-modes-grid">
          <div
            v-for="m in simData.modesComparison"
            :key="m.mode"
            class="sim-mode-card"
            :class="{ 'sim-recommended': m.recommended, 'sim-active': activeMode === m.mode }"
          >
            <div class="sim-card-top">
              <div class="sim-mode-title">{{ m.name }}</div>
              <div class="sim-badges">
                <span v-if="m.recommended" class="rec-badge">🏆 推薦</span>
                <span v-if="activeMode === m.mode" class="cur-badge">啟用中</span>
              </div>
            </div>

            <div class="sim-metrics-row">
              <div class="sim-metric">
                <span class="sm-lbl">🚶 月步行里程</span>
                <span class="sm-val text-blue">{{ m.walkDistanceIndex }} <small>km</small></span>
                <span v-if="m.walkSavingPct > 0" class="sm-sub text-green">
                  ▼ 省 {{ m.walkSavingPct }}% ({{ m.savedHours }}h)
                </span>
                <span v-else class="sm-sub text-dim">約 {{ m.totalHours || 0 }} 小時(含電梯)</span>
              </div>
              <div class="sim-metric">
                <span class="sm-lbl">🔥 黃金爆品率</span>
                <span class="sm-val text-yellow">{{ m.goldenHotPct }}%</span>
                <span class="sm-sub text-dim">A/B級佔比</span>
              </div>
              <div class="sim-metric">
                <span class="sm-lbl">🧭 找貨直覺度</span>
                <span class="sm-val text-purple">{{ m.findEaseScore }} 分</span>
                <span class="sm-sub text-dim">品類聚合度</span>
              </div>
              <div class="sim-metric-action">
                <el-button
                  v-if="isSysAdmin"
                  size="mini"
                  :type="m.recommended ? 'success' : 'primary'"
                  :plain="activeMode === m.mode"
                  @click="$emit('apply-mode', m.mode)"
                >
                  {{ activeMode === m.mode ? '✓ 已套用' : '套用' }}
                </el-button>
              </div>
            </div>

            <div v-if="showModeDetails || subView === 'MODES'" class="sim-desc-box">
              <div><strong>📦 調整成本：</strong><span class="text-yellow">{{ m.moveEffortLevel }}</span></div>
              <div><strong class="text-green">✅ 優勢：</strong>{{ m.pros }}</div>
              <div><strong class="text-red">⚠️ 限制：</strong>{{ m.cons }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 當 subView === 'MODES' 時不重複渲染下方的銷量級距與優先調整表 -->
      <PickRouteSimulator v-if="subView !== 'MODES'" :simData="simData" :subView="subView" />
    </template>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage } from 'element-plus'
import PickRouteSimulator from './PickRouteSimulator.vue'

export default {
  name: 'StorageSimulationTab',
  components: { PickRouteSimulator },
  props: {
    activeMode: { type: String, default: 'CAT_TRADE' },
    isSysAdmin: { type: Boolean, default: false },
    subView: { type: String, default: 'ROUTE' }
  },
  emits: ['apply-mode'],
  data() {
    return {
      simLoading: false,
      showModesPanel: false,
      showModeDetails: false,
      simData: {
        hasData: false,
        tierDistribution: [],
        modesComparison: [],
        topMoveCandidates: []
      }
    }
  },
  computed: {
    isModesExpanded() {
      return this.subView === 'MODES' || this.showModesPanel
    }
  },
  mounted() {
    this.fetchSimulation()
  },
  methods: {
    async fetchSimulation() {
      this.simLoading = true
      try {
        const res = await axios.get('/api/storage-accuracy/audit/simulate-modes')
        if (res.data?.success) {
          this.simData = res.data
        }
      } catch (e) {
        ElMessage.error('載入動線模擬分析失敗：' + e.message)
      } finally {
        this.simLoading = false
      }
    }
  }
}
</script>

<style scoped>
.tab-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; overflow-y: auto; }
.empty-guide-card { background: #1e293b; border: 1px dashed #475569; border-radius: 8px; padding: 40px 20px; text-align: center; color: #cbd5e1; }
.modes-compact-wrapper { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 8px 12px; flex-shrink: 0; }
.modes-compact-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.modes-compact-header.is-collapsed { margin-bottom: 0; }
.mch-actions { display: flex; align-items: center; gap: 8px; }
.mch-title { font-size: 13.5px; font-weight: bold; color: #f8fafc; }
.mch-sub { font-size: 11px; color: #94a3b8; margin-left: 6px; }
.sim-modes-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.sim-mode-card { background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.sim-recommended { border-color: #4ade80; }
.sim-active { box-shadow: 0 0 0 1px #38bdf8; }
.sim-card-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.sim-mode-title { font-size: 13px; font-weight: bold; color: #f8fafc; }
.sim-badges { display: flex; gap: 4px; flex-shrink: 0; }
.rec-badge { background: rgba(74, 222, 128, 0.2); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.45); font-size: 10px; font-weight: bold; padding: 1px 6px; border-radius: 8px; }
.cur-badge { background: rgba(56, 189, 248, 0.2); color: #38bdf8; font-size: 10px; font-weight: bold; padding: 1px 6px; border-radius: 8px; }
.sim-metrics-row { display: grid; grid-template-columns: 1.2fr 0.85fr 0.85fr auto; align-items: center; gap: 6px; }
.sim-metric { display: flex; flex-direction: column; }
.sm-lbl { font-size: 10px; color: #94a3b8; }
.sm-val { font-size: 14px; font-weight: 800; }
.sm-sub { font-size: 10px; }
.sim-desc-box { font-size: 11.5px; color: #cbd5e1; line-height: 1.5; border-top: 1px solid #1e293b; padding-top: 6px; }
.text-blue { color: #38bdf8; } .text-purple { color: #c084fc; } .text-green { color: #4ade80; } .text-yellow { color: #facc15; } .text-red { color: #f87171; } .text-dim { color: #94a3b8; }
</style>