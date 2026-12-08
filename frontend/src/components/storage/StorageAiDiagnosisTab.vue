<!-- frontend/src/components/storage/StorageAiDiagnosisTab.vue -->
<template>
  <div class="tab-content" v-loading="loading" style="overflow-y: auto; padding-right: 4px;">
    <div class="kpi-grid">
      <div class="kpi-box highlight-kpi">
        <div class="kpi-lbl">🤖 診斷引擎來源</div>
        <div class="kpi-num text-blue" style="font-size: 16px;">{{ aiReport.engineUsed || '尚未分析' }}</div>
        <div class="text-dim" style="font-size: 11px; margin-top: 3px;">更新時間：{{ aiReport.generatedAt || '-' }}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">📦 實際存放總才數</div>
        <div class="kpi-num text-yellow">{{ (aiReport.kpis?.totalUsedCf || 0).toLocaleString() }} 才</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">⚠️ 跨樓層錯位總才數</div>
        <div class="kpi-num text-red">{{ (aiReport.kpis?.mislocatedCfTotal || 0).toLocaleString() }} 才</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">🚫 關閉中區域殘留</div>
        <div class="kpi-num text-purple">{{ (aiReport.kpis?.closedZoneCount || 0).toLocaleString() }} 筆</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">🔥 爆品誤放純庫區</div>
        <div class="kpi-num text-green">{{ (aiReport.kpis?.hotInStorageCount || 0).toLocaleString() }} 筆</div>
      </div>
    </div>

    <div class="panel-card" style="flex-shrink: 0;">
      <div class="panel-head row-between">
        <span>🧠 AI 倉儲容量瓶頸與動線優化診斷結論</span>
        <el-button size="mini" type="primary" icon="el-icon-refresh" :loading="loading" @click="$emit('refresh')">
          重新執行 AI 健檢
        </el-button>
      </div>
      <div style="padding: 12px 16px; font-size: 13px; line-height: 1.75; color: #e2e8f0; white-space: pre-wrap; background: #0f172a;">
        {{ aiReport.aiReportText || '點擊右上角「重新執行 AI 健檢」即可自動分析目前全庫儲位與大小區配置！' }}
      </div>
    </div>

    <div class="panel-card" style="flex-shrink: 0; max-height: 270px;">
      <div class="panel-head">🏢 各樓層建立總才數、儲格佔用率與實際存放總覽</div>
      <div class="table-scroll">
        <table class="dark-table">
          <thead>
            <tr>
              <th>樓層</th>
              <th>建立總儲格數</th>
              <th>建立總才數</th>
              <th>目前已用儲位</th>
              <th>儲格佔用率</th>
              <th>存放品項數 (SKU)</th>
              <th>存放 PCS 數</th>
              <th>實際存放總才數</th>
              <th>才數使用率</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fl in aiReport.floorSummary" :key="fl.floor">
              <td class="font-bold text-blue">{{ fl.floor }}</td>
              <td>{{ fl.planGrids ? fl.planGrids.toLocaleString() : '-' }}</td>
              <td class="text-yellow font-bold">{{ fl.planCf ? fl.planCf.toLocaleString() + ' 才' : '-' }}</td>
              <td>{{ fl.usedBins.toLocaleString() }}</td>
              <td>
                <span v-if="fl.planGrids > 0" :class="fl.gridUsagePct >= 90 ? 'text-red font-bold' : 'text-green font-bold'">
                  {{ fl.gridUsagePct }}%
                </span>
                <span v-else class="text-dim">-</span>
              </td>
              <td class="font-bold">{{ fl.skuCount.toLocaleString() }}</td>
              <td>{{ fl.pcs.toLocaleString() }}</td>
              <td class="text-green font-bold">{{ fl.usedCf.toLocaleString() }} 才</td>
              <td>{{ fl.planCf > 0 ? fl.cfUsagePct + '%' : '-' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel-card" style="min-height: 360px; flex-shrink: 0;">
      <div class="panel-head row-between">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span>🗂️ 類別定義複合條件分析：</span>
          <div class="sub-tabs">
            <button
              type="button"
              class="sub-tab-btn"
              :class="{ active: aiZoneView === 'BIG' }"
              @click="aiZoneView = 'BIG'"
            >
              📦 大區 × 材積 ({{ filteredBigZones.length }} 組)
            </button>
            <button
              type="button"
              class="sub-tab-btn"
              :class="{ active: aiZoneView === 'SMALL' }"
              @click="aiZoneView = 'SMALL'"
            >
              🔎 小區 × 材積 ({{ filteredSmallZones.length }} 組)
            </button>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <el-select v-model="aiVolFilter" size="mini" style="width: 115px;">
            <el-option label="全部材積" value="ALL" />
            <el-option label="小材積" value="小材積" />
            <el-option label="大材積" value="大材積" />
            <el-option label="超大材" value="超大材" />
          </el-select>
          <el-checkbox v-model="aiOnlyHasStock" size="mini" border>
            僅顯示有庫存
          </el-checkbox>
          <el-input
            v-model="aiZoneKeyword"
            size="mini"
            placeholder="搜尋大區編/大區名/區編/區名/樓層..."
            style="width: 215px;"
            clearable
          />
        </div>
      </div>

      <div v-if="aiZoneView === 'BIG'" class="table-scroll">
        <table class="dark-table">
          <thead>
            <tr>
              <th>大區編</th>
              <th>大區名</th>
              <th>材積判斷</th>
              <th>類別定義設定樓層</th>
              <th>實際主力樓層</th>
              <th>品項數 (SKU)</th>
              <th>存放 PCS 數</th>
              <th>存放總才數</th>
              <th>跨樓層錯位才數</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="bz in filteredBigZones" :key="bz.key">
              <td class="font-bold text-blue">{{ bz.catCode }}</td>
              <td class="font-bold">{{ bz.catName }}</td>
              <td><span class="vol-pill">{{ bz.volType }}</span></td>
              <td>{{ bz.definedFloors }}</td>
              <td class="text-yellow font-bold">{{ bz.mainActualFloor }}</td>
              <td>{{ bz.skuCount.toLocaleString() }}</td>
              <td>{{ bz.pcs.toLocaleString() }}</td>
              <td class="text-green font-bold">{{ bz.totalCf.toLocaleString() }} 才</td>
              <td :class="bz.mismatchedCf > 0 ? 'text-red font-bold' : 'text-dim'">
                {{ bz.mismatchedCf > 0 ? bz.mismatchedCf.toLocaleString() + ' 才' : '0' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="table-scroll">
        <table class="dark-table">
          <thead>
            <tr>
              <th>區編 (小區)</th>
              <th>區名</th>
              <th>所屬大區</th>
              <th>材積判斷</th>
              <th>類別定義設定樓層</th>
              <th>實際主力樓層</th>
              <th>品項數 (SKU)</th>
              <th>存放 PCS 數</th>
              <th>存放總才數</th>
              <th>跨樓層錯位才數</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="sz in filteredSmallZones" :key="sz.key">
              <td class="font-bold text-blue">{{ sz.zoneId }}</td>
              <td class="text-left font-bold">{{ sz.zoneName }}</td>
              <td>{{ sz.catCode }}-{{ sz.catName }}</td>
              <td><span class="vol-pill">{{ sz.volType }}</span></td>
              <td>{{ sz.definedFloors }}</td>
              <td class="text-yellow font-bold">{{ sz.mainActualFloor }}</td>
              <td>{{ sz.skuCount.toLocaleString() }}</td>
              <td>{{ sz.pcs.toLocaleString() }}</td>
              <td class="text-green font-bold">{{ sz.totalCf.toLocaleString() }} 才</td>
              <td :class="sz.mismatchedCf > 0 ? 'text-red font-bold' : 'text-dim'">
                {{ sz.mismatchedCf > 0 ? sz.mismatchedCf.toLocaleString() + ' 才' : '0' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'StorageAiDiagnosisTab',
  props: {
    loading: Boolean,
    aiReport: { type: Object, required: true }
  },
  emits: ['refresh'],
  data() {
    return {
      aiZoneView: 'BIG',
      aiVolFilter: 'ALL',
      aiOnlyHasStock: true,
      aiZoneKeyword: ''
    }
  },
  computed: {
    filteredBigZones() {
      const kw = (this.aiZoneKeyword || '').trim().toLowerCase()
      return (this.aiReport.bigZoneAnalysis || []).filter(b => {
        if (this.aiVolFilter !== 'ALL' && b.volType !== this.aiVolFilter) return false
        if (this.aiOnlyHasStock && Number(b.pcs || 0) === 0) return false
        return !kw ||
          String(b.catCode || '').toLowerCase().includes(kw) ||
          String(b.catName || '').toLowerCase().includes(kw) ||
          String(b.volType || '').toLowerCase().includes(kw) ||
          String(b.definedFloors || '').toLowerCase().includes(kw) ||
          String(b.mainActualFloor || '').toLowerCase().includes(kw)
      })
    },
    filteredSmallZones() {
      const kw = (this.aiZoneKeyword || '').trim().toLowerCase()
      return (this.aiReport.smallZoneAnalysis || []).filter(s => {
        if (this.aiVolFilter !== 'ALL' && s.volType !== this.aiVolFilter) return false
        if (this.aiOnlyHasStock && Number(s.pcs || 0) === 0) return false
        return !kw ||
          String(s.zoneId || '').toLowerCase().includes(kw) ||
          String(s.zoneName || '').toLowerCase().includes(kw) ||
          String(s.catCode || '').toLowerCase().includes(kw) ||
          String(s.catName || '').toLowerCase().includes(kw) ||
          String(s.volType || '').toLowerCase().includes(kw) ||
          String(s.definedFloors || '').toLowerCase().includes(kw) ||
          String(s.mainActualFloor || '').toLowerCase().includes(kw)
      })
    }
  }
}
</script>

<style scoped>
.tab-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
.kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; flex-shrink: 0; }
.kpi-box { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 10px 14px; }
.highlight-kpi { border-color: #38bdf8; background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); }
.kpi-lbl { font-size: 12px; color: #94a3b8; margin-bottom: 4px; }
.kpi-num { font-size: 22px; font-weight: 800; }

.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.panel-head { background: #0f172a; padding: 7px 12px; font-size: 13px; font-weight: bold; border-bottom: 1px solid #334155; flex-shrink: 0; }
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.sub-tabs { display: inline-flex; background: #0f172a; padding: 3px; border-radius: 6px; border: 1px solid #334155; gap: 4px; }
.sub-tab-btn { background: transparent; border: none; color: #cbd5e1; font-size: 12px; font-weight: bold; padding: 5px 11px; border-radius: 5px; cursor: pointer; }
.sub-tab-btn.active { background: #2563eb; color: #ffffff; }

.table-scroll { flex: 1; overflow: auto; }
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
.dark-table tbody tr:hover td { background: rgba(56, 189, 248, 0.08); }
.text-left { text-align: left !important; }

.vol-pill {
  display: inline-block;
  background: rgba(45, 212, 191, 0.16);
  border: 1px solid rgba(45, 212, 191, 0.4);
  color: #5eead4;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
  white-space: nowrap;
}

.text-blue { color: #38bdf8; }
.text-purple { color: #c084fc; }
.text-green { color: #4ade80; }
.text-yellow { color: #facc15; }
.text-red { color: #f87171; }
.text-dim { color: #94a3b8; }
.font-bold { font-weight: bold; }
</style>