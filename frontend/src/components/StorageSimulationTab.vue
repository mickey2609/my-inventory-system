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

            <!-- 修正：移除 || subView === 'MODES'，讓收合/展開按鈕可正常運作 -->
            <div v-if="showModeDetails" class="sim-desc-box">
              <div><strong>📦 調整成本：</strong><span class="text-yellow">{{ m.moveEffortLevel }}</span></div>
              <div><strong class="text-green">✅ 優勢：</strong>{{ m.pros }}</div>
              <div><strong class="text-red">⚠️ 限制：</strong>{{ m.cons }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 當 subView === 'MODES' 時顯示決策比較儀表板（橫向對照表 + 長條圖 + 人力工時換算） -->
      <div v-if="subView === 'MODES'" class="decision-dashboard">
        <!-- 1. 省時與正職人力換算 -->
        <div class="panel-card">
          <div class="panel-head row-between">
            <span>👥 效益試算：節省工時與正職人力換算（以基準月工時 {{ monthlyHoursPerHead }} 小時／人計算）</span>
            <div style="display: flex; align-items: center; gap: 6px; font-size: 12px;">
              <span class="text-dim">單人月工時：</span>
              <el-input-number v-model="monthlyHoursPerHead" :min="80" :max="240" :step="8" size="mini" style="width: 90px;" />
              <span class="text-dim">h/月</span>
            </div>
          </div>
          <div class="impact-cards-grid">
            <div v-for="m in comparisonRows" :key="m.mode" class="impact-card" :class="{ 'impact-best': m.recommended }">
              <div class="ic-title">{{ m.shortName }}</div>
              <div class="ic-stats">
                <div class="ic-stat">
                  <span class="ic-lbl">月省總工時</span>
                  <strong :class="m.savedHours > 0 ? 'text-green' : 'text-dim'">
                    {{ m.savedHours > 0 ? `-${m.savedHours.toLocaleString()} h` : '基準' }}
                  </strong>
                </div>
                <div class="ic-stat">
                  <span class="ic-lbl">日均省下 (÷22天)</span>
                  <strong :class="m.savedPerDay > 0 ? 'text-blue' : 'text-dim'">
                    {{ m.savedPerDay > 0 ? `${m.savedPerDay} h/天` : '-' }}
                  </strong>
                </div>
                <div class="ic-stat">
                  <span class="ic-lbl">約省下人力</span>
                  <strong :class="m.savedHeads > 0 ? 'text-yellow' : 'text-dim'">
                    {{ m.savedHeads > 0 ? `≈ ${m.savedHeads} 人` : '-' }}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. 橫向指標對照表 + 長條圖 -->
        <div class="panel-card">
          <div class="panel-head">📊 三模式關鍵指標橫向對照表</div>
          <div class="table-scroll">
            <table class="dark-table">
              <thead>
                <tr>
                  <th style="width: 220px;">模式名稱</th>
                  <th style="width: 140px;">月步行里程 (km)</th>
                  <th style="width: 180px;">里程相對比較</th>
                  <th style="width: 140px;">預估總工時 (含電梯)</th>
                  <th style="width: 100px;">里程省幅</th>
                  <th style="width: 100px;">工時省幅</th>
                  <th style="width: 100px;">黃金爆品率</th>
                  <th style="width: 100px;">找貨直覺度</th>
                  <th>調整成本評估</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="m in comparisonRows" :key="m.mode" :class="{ 'row-active': activeMode === m.mode }">
                  <td class="text-left font-bold">
                    {{ m.name }}
                    <span v-if="m.recommended" class="rec-badge" style="margin-left: 4px;">推薦</span>
                  </td>
                  <td class="text-blue font-bold">{{ m.walkDistanceIndex.toLocaleString() }} km</td>
                  <td>
                    <div class="bar-track">
                      <div class="bar-fill" :class="m.recommended ? 'bg-green' : 'bg-blue'" :style="{ width: m.kmBarPct + '%' }"></div>
                    </div>
                  </td>
                  <td class="font-bold">{{ (m.totalHours || 0).toLocaleString() }} h</td>
                  <td :class="m.walkSavingPct > 0 ? 'text-green font-bold' : 'text-dim'">
                    {{ m.walkSavingPct > 0 ? `▼ ${m.walkSavingPct}%` : '-' }}
                  </td>
                  <td :class="m.hourSavingPct > 0 ? 'text-green font-bold' : 'text-dim'">
                    {{ m.hourSavingPct > 0 ? `▼ ${m.hourSavingPct}%` : '-' }}
                  </td>
                  <td class="text-yellow font-bold">{{ m.goldenHotPct }}%</td>
                  <td class="text-purple font-bold">{{ m.findEaseScore }} 分</td>
                  <td class="text-left" style="font-size: 11.5px;">{{ m.moveEffortLevel }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- 非 MODES 模式時顯示原本的 PickRouteSimulator -->
      <PickRouteSimulator v-else :simData="simData" :subView="subView" />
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
      showModeDetails: true,
      monthlyHoursPerHead: 168,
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
    },
    comparisonRows() {
      const list = this.simData.modesComparison || []
      if (list.length === 0) return []
      const maxKm = Math.max(...list.map(m => Number(m.walkDistanceIndex || 0)), 1)
      const baseHours = Number(list[0]?.totalHours || 0)
      return list.map(m => {
        const savedH = Number(m.savedHours || 0)
        const km = Number(m.walkDistanceIndex || 0)
        return {
          ...m,
          shortName: String(m.name || '').split('（')[0],
          kmBarPct: Math.max(8, Math.round((km / maxKm) * 100)),
          hourSavingPct: baseHours > 0 && savedH > 0 ? Number(((savedH / baseHours) * 100).toFixed(1)) : 0,
          savedPerDay: savedH > 0 ? Number((savedH / 22).toFixed(1)) : 0,
          savedHeads: savedH > 0 ? Number((savedH / Math.max(1, this.monthlyHoursPerHead)).toFixed(1)) : 0
        }
      })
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

.decision-dashboard { display: flex; flex-direction: column; gap: 10px; }
.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; overflow: hidden; }
.panel-head { background: #0f172a; padding: 8px 12px; font-size: 13px; font-weight: bold; border-bottom: 1px solid #334155; color: #f8fafc; }
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.impact-cards-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 10px 12px; }
.impact-card { background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 10px 12px; }
.impact-card.impact-best { border-color: #4ade80; background: linear-gradient(180deg, rgba(74, 222, 128, 0.08) 0%, #0f172a 70%); }
.ic-title { font-size: 12.5px; font-weight: bold; color: #cbd5e1; margin-bottom: 8px; }
.ic-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.ic-stat { display: flex; flex-direction: column; gap: 2px; }
.ic-lbl { font-size: 10.5px; color: #94a3b8; }
.ic-stat strong { font-size: 15px; }

.table-scroll { overflow-x: auto; }
.dark-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dark-table th { background: #0f172a; color: #cbd5e1; padding: 8px 8px; border-bottom: 1px solid #475569; border-right: 1px solid #334155; white-space: nowrap; }
.dark-table td { padding: 8px 8px; border-bottom: 1px solid #334155; border-right: 1px solid #334155; text-align: center; color: #e2e8f0; }
.dark-table tr.row-active td { background: rgba(56, 189, 248, 0.1); }
.text-left { text-align: left !important; }
.bar-track { width: 100%; height: 10px; background: #0f172a; border-radius: 5px; overflow: hidden; border: 1px solid #334155; }
.bar-fill { height: 100%; border-radius: 5px; }
.bg-green { background: #4ade80; }
.bg-blue { background: #38bdf8; }
.text-blue { color: #38bdf8; } .text-purple { color: #c084fc; } .text-green { color: #4ade80; } .text-yellow { color: #facc15; } .text-red { color: #f87171; } .text-dim { color: #94a3b8; } .font-bold { font-weight: bold; }
</style>