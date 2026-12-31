<!-- frontend/src/components/storage/StorageDashboardTab.vue -->
<template>
  <div class="tab-content" v-loading="loading">
    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-lbl">📦 總庫存儲位筆數</div>
        <div class="kpi-num text-blue">{{ report.summary.total.toLocaleString() }}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">🔍 納入規則稽核筆數</div>
        <div class="kpi-num text-purple">{{ report.summary.audited.toLocaleString() }}</div>
        <div class="text-dim" style="font-size: 10.5px; margin-top: 2px;">
          免稽核：{{ (report.summary.unAuditedCount || Math.max(0, report.summary.total - report.summary.audited)).toLocaleString() }} 筆
        </div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">✅ 擺放合格筆數</div>
        <div class="kpi-num text-green">{{ report.summary.passed.toLocaleString() }}</div>
        <div class="text-dim" style="font-size: 10.5px; margin-top: 2px;">
          含免稽核 {{ (report.summary.unAuditedCount || Math.max(0, report.summary.total - report.summary.audited)).toLocaleString() }} 筆
        </div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">⚠️ 擺放異常筆數</div>
        <div class="kpi-num text-red">{{ report.summary.failed.toLocaleString() }}</div>
      </div>
      <div class="kpi-box highlight-kpi">
        <div class="kpi-lbl">🎯 全庫擺放準確率</div>
        <div class="kpi-num" :class="report.summary.accuracyPct >= 95 ? 'text-green' : 'text-yellow'">
          {{ report.summary.accuracyPct }}%
        </div>
        <div class="text-dim" style="font-size: 10.5px; margin-top: 2px;">口徑B：以總筆數為分母</div>
      </div>
    </div>

    <div v-if="!report.hasData" class="empty-guide-card">
      <h4>尚未匯入 80 庫庫存快照資料</h4>
      <p>請由系統管理員匯入 80 庫庫存資料後，系統即可自動產生準確率與異常優先調整清單。</p>
    </div>

    <template v-else>
      <div class="breakdown-grid-4">
        <div class="panel-card">
          <div class="panel-head">🏷️ 區域用途 / 借採準確率</div>
          <div class="stat-list">
            <div v-for="zr in report.byZoneRole" :key="zr.role" class="stat-row">
              <span class="st-name font-bold">{{ zr.label }}</span>
              <span class="st-cnt">{{ zr.passed.toLocaleString() }} / {{ zr.total.toLocaleString() }}</span>
              <div class="st-bar-wrap"><div class="st-bar" :style="{ width: `${zr.accuracyPct}%` }" :class="zr.role === 'CLOSED' && zr.failed > 0 ? 'bg-red' : 'bg-green'"></div></div>
              <span class="st-pct">{{ zr.accuracyPct }}%</span>
            </div>
            <div v-for="t in report.byTrade" :key="t.label" class="stat-row">
              <span class="st-name font-bold text-blue">借/採：{{ t.label }}</span>
              <span class="st-cnt">{{ t.passed.toLocaleString() }} / {{ t.total.toLocaleString() }}</span>
              <div class="st-bar-wrap"><div class="st-bar" :style="{ width: `${t.accuracyPct}%` }" :class="t.accuracyPct >= 95 ? 'bg-green' : 'bg-amber'"></div></div>
              <span class="st-pct">{{ t.accuracyPct }}%</span>
            </div>
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head">🔥 月銷量級距準確率</div>
          <div class="stat-list">
            <div v-for="s in report.bySalesTier" :key="s.tier" class="stat-row">
              <span class="st-name font-bold">{{ s.label }}</span>
              <span class="st-cnt">{{ s.passed.toLocaleString() }} / {{ s.total.toLocaleString() }}</span>
              <div class="st-bar-wrap"><div class="st-bar" :style="{ width: `${s.accuracyPct}%` }" :class="s.accuracyPct >= 95 ? 'bg-green' : 'bg-purple'"></div></div>
              <span class="st-pct">{{ s.accuracyPct }}%</span>
            </div>
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head">🏢 各樓層擺放準確率</div>
          <div class="stat-list">
            <div v-for="f in report.byFloor" :key="f.label" class="stat-row">
              <span class="st-name font-bold">{{ f.label }}</span>
              <span class="st-cnt">{{ f.passed.toLocaleString() }} / {{ f.total.toLocaleString() }}</span>
              <div class="st-bar-wrap"><div class="st-bar" :style="{ width: `${f.accuracyPct}%` }" :class="f.accuracyPct >= 95 ? 'bg-green' : 'bg-amber'"></div></div>
              <span class="st-pct">{{ f.accuracyPct }}%</span>
            </div>
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head">🗂️ 各商品大區準確率</div>
          <div class="stat-list">
            <div v-for="c in report.byCategory" :key="c.label" class="stat-row">
              <span class="st-name font-bold">{{ c.label }}</span>
              <span class="st-cnt">{{ c.passed.toLocaleString() }} / {{ c.total.toLocaleString() }}</span>
              <div class="st-bar-wrap"><div class="st-bar" :style="{ width: `${c.accuracyPct}%` }" :class="c.accuracyPct >= 95 ? 'bg-green' : 'bg-red'"></div></div>
              <span class="st-pct">{{ c.accuracyPct }}%</span>
            </div>
          </div>
        </div>
      </div>

      <div class="panel-card exception-table-card">
        <div class="panel-head row-between">
          <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
            <div class="sub-tabs">
              <button
                type="button"
                class="sub-tab-btn"
                :class="{ active: listView === 'EXCEPTIONS' }"
                @click="listView = 'EXCEPTIONS'"
              >
                🚨 異常清單 (顯示 {{ filteredExceptions.length.toLocaleString() }} / 共 {{ report.summary.failed.toLocaleString() }} 筆)
              </button>
              <button
                type="button"
                class="sub-tab-btn"
                :class="{ active: listView === 'UNAUDITED' }"
                @click="listView = 'UNAUDITED'"
              >
                🔍 未稽核明細 (顯示 {{ filteredUnAudited.length.toLocaleString() }} / 共 {{ (report.summary.unAuditedCount || 0).toLocaleString() }} 筆)
              </button>
            </div>
          </div>

          <div class="exc-filters">
            <el-input v-model="excKeyword" size="mini" placeholder="搜尋商品ID/名稱/儲位..." style="width: 165px;" clearable />
            <template v-if="listView === 'EXCEPTIONS'">
              <el-select v-model="excRoleFilter" size="mini" style="width: 120px;">
                <el-option label="全部區域用途" value="ALL" />
                <el-option label="🚫 關閉中" value="CLOSED" />
                <el-option label="🛒 撿貨區" value="PICK" />
                <el-option label="🔄 庫區+撿貨區" value="BOTH" />
                <el-option label="📦 庫區" value="STORAGE" />
              </el-select>
              <el-select v-model="excTradeFilter" size="mini" style="width: 95px;">
                <el-option label="全部借/採" value="ALL" />
                <el-option label="僅看「借」" value="借" />
                <el-option label="僅看「採」" value="採" />
              </el-select>
              <el-select v-model="excTierFilter" size="mini" style="width: 110px;">
                <el-option label="全部月銷" value="ALL" />
                <el-option label="A級爆品" value="A" />
                <el-option label="B級常銷" value="B" />
                <el-option label="C級慢銷" value="C" />
                <el-option label="D級滯銷" value="D" />
              </el-select>
              <el-select v-model="excFloorFilter" size="mini" style="width: 100px;">
                <el-option label="全部樓層" value="ALL" />
                <el-option v-for="f in report.byFloor" :key="f.label" :label="f.label" :value="f.label" />
              </el-select>
              <el-button size="mini" type="warning" icon="el-icon-download" @click="exportAllExceptionsExcel">
                匯出全部異常
              </el-button>
            </template>
            <template v-else>
              <el-button size="mini" type="success" icon="el-icon-download" @click="downloadAllUnAuditedCsv">
                匯出全部未稽核 CSV
              </el-button>
            </template>
          </div>
        </div>

        <!-- 異常明細表 -->
        <div v-if="listView === 'EXCEPTIONS'" class="table-scroll">
          <table class="dark-table">
            <thead>
              <tr>
                <th>商品ID</th><th>商品名稱</th><th>借/採</th><th>大區編 / 大區名</th><th>區編 / 區名</th>
                <th>材積判斷</th><th>月銷量</th><th>樓層</th><th>目前儲位</th><th>區域用途</th>
                <th>庫存數</th><th>異常原因</th><th>建議調整區段</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="filteredExceptions.length === 0">
                <td colspan="13" class="empty-td">🎉 目前篩選條件下無放錯儲位的異常商品！</td>
              </tr>
              <tr v-for="(item, idx) in filteredExceptions.slice(0, 300)" :key="idx">
                <td class="text-blue font-bold clickable-sku" @click="$copySkuId(item.sku_id)">{{ item.sku_id }}</td>
                <td class="text-left clickable-prod-name" @click="$openProductWeb(item.sku_id)">{{ item.sku_name }}</td>
                <td><span class="trade-pill" :class="item.trade_type === '借' ? 'pill-borrow' : 'pill-buy'">{{ item.trade_type }}</span></td>
                <td>{{ item.cat_code ? `${item.cat_code} - ${item.cat_name}` : item.cat_name }}</td>
                <td>{{ item.zone_id ? `${item.zone_id} - ${item.zone_name}` : item.zone_name }}</td>
                <td><span v-if="item.volume_type" class="vol-pill">{{ item.volume_type }}</span><span v-else class="text-dim">-</span></td>
                <td class="font-bold text-yellow">{{ item.monthly_sales }}</td>
                <td class="font-bold">{{ item.floor }}</td>
                <td class="text-yellow font-bold">{{ item.bin_code }}</td>
                <td><span class="role-pill" :class="`role-${item.zone_role}`">{{ item.zone_role_label }}</span></td>
                <td class="font-bold">{{ item.qty }}</td>
                <td class="text-left text-red">{{ item.reason }}</td>
                <td class="text-left text-green">{{ item.suggested_zone }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 未稽核明細表 -->
        <div v-else class="table-scroll">
          <table class="dark-table">
            <thead>
              <tr>
                <th>商品ID</th><th>商品名稱</th><th>借/採</th><th>樓層</th><th>區域</th>
                <th>目前儲位</th><th>大區編 / 大區名</th><th>區編 / 區名</th><th>庫存數</th>
                <th>配對規則名稱</th><th>未稽核原因</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="filteredUnAudited.length === 0">
                <td colspan="11" class="empty-td">🎉 目前無未稽核（免稽核）明細！</td>
              </tr>
              <tr v-for="(item, idx) in filteredUnAudited.slice(0, 300)" :key="idx">
                <td class="text-blue font-bold clickable-sku" @click="$copySkuId(item.sku_id)">{{ item.sku_id }}</td>
                <td class="text-left clickable-prod-name" @click="$openProductWeb(item.sku_id)">{{ item.sku_name }}</td>
                <td><span class="trade-pill" :class="item.trade_type === '借' ? 'pill-borrow' : 'pill-buy'">{{ item.trade_type }}</span></td>
                <td class="font-bold">{{ item.floor }}</td>
                <td>{{ item.area }}</td>
                <td class="text-yellow font-bold">{{ item.bin_code }}</td>
                <td>{{ item.cat_code ? `${item.cat_code} - ${item.cat_name}` : item.cat_name }}</td>
                <td>{{ item.zone_id ? `${item.zone_id} - ${item.zone_name}` : item.zone_name }}</td>
                <td class="font-bold">{{ item.qty }}</td>
                <td class="text-blue">{{ item.matched_rule_name || '-' }}</td>
                <td class="text-left text-yellow">{{ item.un_audit_reason }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage } from 'element-plus'
import * as XLSX from 'xlsx'

export default {
  name: 'StorageDashboardTab',
  props: {
    loading: Boolean,
    report: { type: Object, required: true }
  },
  data() {
    return {
      listView: 'EXCEPTIONS',
      excKeyword: '',
      excRoleFilter: 'ALL',
      excTradeFilter: 'ALL',
      excTierFilter: 'ALL',
      excFloorFilter: 'ALL'
    }
  },
  computed: {
    filteredExceptions() {
      const kw = this.excKeyword.trim().toLowerCase()
      return (this.report.exceptions || []).filter(item => {
        const okRole = this.excRoleFilter === 'ALL' || item.zone_role === this.excRoleFilter
        const okTrade = this.excTradeFilter === 'ALL' || item.trade_type === this.excTradeFilter
        const okTier = this.excTierFilter === 'ALL' || item.sales_tier === this.excTierFilter
        const okFloor = this.excFloorFilter === 'ALL' || item.floor === this.excFloorFilter
        const okKw = !kw ||
          String(item.sku_id || '').toLowerCase().includes(kw) ||
          String(item.sku_name || '').toLowerCase().includes(kw) ||
          String(item.bin_code || '').toLowerCase().includes(kw)
        return okRole && okTrade && okTier && okFloor && okKw
      })
    },
    filteredUnAudited() {
      const kw = this.excKeyword.trim().toLowerCase()
      return (this.report.unAudited || []).filter(item => {
        return !kw ||
          String(item.sku_id || '').toLowerCase().includes(kw) ||
          String(item.sku_name || '').toLowerCase().includes(kw) ||
          String(item.bin_code || '').toLowerCase().includes(kw) ||
          String(item.un_audit_reason || '').toLowerCase().includes(kw)
      })
    }
  },
  methods: {
    async exportAllExceptionsExcel() {
      let list = this.filteredExceptions
      if ((this.report.summary?.failed || 0) > (this.report.exceptions || []).length) {
        try {
          ElMessage.info('正在抓取全部異常明細，請稍候...')
          const res = await axios.get(`/api/storage-accuracy/audit/report?mode=${this.report.activeMode || 'CAT_TRADE'}&export=1`)
          if (res.data?.success && Array.isArray(res.data.exceptions)) {
            list = res.data.exceptions
          }
        } catch (e) {
          ElMessage.warning('抓取全部筆數失敗，改匯出目前畫面資料')
        }
      }
      const rows = [
        ['商品ID', '商品名稱', '借/採', '大區編', '商品大區', '區編', '區名', '材積判斷', '總才數', '月銷量', '月銷級距', '樓層', '目前儲位', '區域用途', '庫存數', '建議擺放樓層', '建議區域', '層架類型(依總才數判斷)', '異常原因']
      ]
      list.forEach(item => {
        rows.push([
          item.sku_id, item.sku_name, item.trade_type, item.cat_code || '', item.cat_name,
          item.zone_id || '', item.zone_name, item.volume_type || item.vol_type || '',
          item.total_cubic_feet ?? 0, item.monthly_sales, item.sales_tier_label,
          item.floor, item.bin_code, item.zone_role_label, item.qty,
          item.suggested_floor || '', item.suggested_area || '', item.suggested_rack_type || '', item.reason
        ])
      })
      const ws = XLSX.utils.aoa_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '儲位異常清單')
      XLSX.writeFile(wb, `80庫儲位異常清單_全部_${new Date().toISOString().slice(0, 10)}.xlsx`)
      ElMessage.success(`🎉 已匯出 ${list.length.toLocaleString()} 筆異常明細！`)
    },
    downloadAllUnAuditedCsv() {
      const baseUrl = axios.defaults.baseURL || ''
      window.open(`${baseUrl}/api/storage-accuracy/audit/export-unaudited`, '_blank')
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

.empty-guide-card { background: #1e293b; border: 1px dashed #475569; border-radius: 8px; padding: 40px 20px; text-align: center; color: #cbd5e1; }
.breakdown-grid-4 { display: grid; grid-template-columns: 1.15fr 1fr 1fr 1.3fr; gap: 10px; height: 210px; flex-shrink: 0; }
.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.panel-head { background: #0f172a; padding: 7px 12px; font-size: 13px; font-weight: bold; border-bottom: 1px solid #334155; flex-shrink: 0; }
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.sub-tabs { display: inline-flex; background: #0f172a; padding: 3px; border-radius: 6px; border: 1px solid #334155; gap: 4px; }
.sub-tab-btn { background: transparent; border: none; color: #cbd5e1; font-size: 12px; font-weight: bold; padding: 4px 10px; border-radius: 5px; cursor: pointer; }
.sub-tab-btn.active { background: #2563eb; color: #ffffff; }

.stat-list { flex: 1; overflow-y: auto; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.stat-row { display: grid; grid-template-columns: 95px 84px 1fr 46px; align-items: center; gap: 6px; font-size: 12px; }
.st-cnt { color: #94a3b8; font-size: 11px; text-align: right; }
.st-bar-wrap { height: 7px; background: #334155; border-radius: 4px; overflow: hidden; }
.st-bar { height: 100%; }
.st-pct { font-weight: bold; text-align: right; }

.exception-table-card { flex: 1; min-height: 0; }
.exc-filters { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.table-scroll { flex: 1; overflow: auto; }
.dark-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dark-table th { position: sticky; top: 0; z-index: 10; background: #0f172a; color: #cbd5e1; padding: 8px 6px; border-bottom: 1px solid #475569; border-right: 1px solid #334155; white-space: nowrap; }
.dark-table td { padding: 6px 8px; border-bottom: 1px solid #334155; border-right: 1px solid #334155; text-align: center; }
.dark-table tbody tr:hover td { background: rgba(56, 189, 248, 0.08); }
.text-left { text-align: left !important; }
.empty-td { padding: 30px !important; color: #94a3b8; }

.role-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.role-PICK { background: rgba(74, 222, 128, 0.16); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.35); }
.role-STORAGE { background: rgba(56, 189, 248, 0.16); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); }
.role-BOTH { background: rgba(250, 204, 21, 0.16); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.35); }
.role-CLOSED { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.45); }
.vol-pill { display: inline-block; background: rgba(45, 212, 191, 0.16); border: 1px solid rgba(45, 212, 191, 0.4); color: #5eead4; padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.trade-pill { padding: 2px 7px; border-radius: 4px; font-weight: bold; font-size: 11px; }
.pill-borrow { background: rgba(250, 204, 21, 0.2); color: #facc15; }
.pill-buy { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }
.bg-green { background: #4ade80; } .bg-amber { background: #facc15; } .bg-purple { background: #c084fc; } .bg-red { background: #f87171; }
.text-blue { color: #38bdf8; } .text-purple { color: #c084fc; } .text-green { color: #4ade80; } .text-yellow { color: #facc15; } .text-red { color: #f87171; } .text-dim { color: #94a3b8; } .font-bold { font-weight: bold; }
.clickable-sku { cursor: pointer; } .clickable-sku:hover { color: #7dd3fc; text-decoration: underline; }
.clickable-prod-name { cursor: pointer; } .clickable-prod-name:hover { color: #38bdf8; text-decoration: underline; }
</style>