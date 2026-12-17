<!-- frontend/src/components/storage/FloorplanModals.vue -->
<template>
  <div>
    <!-- Modal S: 該段存放商品明細視窗 -->
    <el-dialog
      :model-value="segmentItemsModal.visible"
      :title="`📦 儲位存放商品明細（${segmentItemsModal.title}｜共 ${segmentItemsModal.summary.itemCount} 筆）`"
      width="94%"
      top="4vh"
      append-to-body
      class="dark-dialog"
      @update:model-value="val => segmentItemsModal.visible = val"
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
                <td class="text-yellow font-bold copyable-cell" title="點擊複製儲位" @click="$emit('copy-text', it.bin_code, '儲位')">{{ it.bin_code }}</td>
                <td class="text-blue font-bold copyable-cell" title="點擊複製商品ID" @click="$emit('copy-text', it.sku_id, '商品ID')">{{ it.sku_id }}</td>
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
      :model-value="showRackExceptionModal"
      :title="`🚨 異常商品明細與層架配置建議（${rackExceptionTitle}｜${activeExceptionFilterHint}｜共 ${rackExceptionList.length} 筆）`"
      width="94%"
      top="5vh"
      append-to-body
      class="dark-dialog"
      @update:model-value="val => $emit('update:showRackExceptionModal', val)"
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
              <td class="text-blue font-bold clickable-sku" @click="$copySkuId && $copySkuId(item.sku_id)">{{ item.sku_id }}</td>
              <td class="text-left clickable-prod-name" @click="$openProductWeb && $openProductWeb(item.sku_id)">{{ item.sku_name }}</td>
              <td class="text-yellow font-bold copyable-cell" @click="$emit('copy-text', item.bin_code, '儲位')">{{ item.bin_code }}</td>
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
        <el-button size="mini" type="primary" @click="$emit('update:showRackExceptionModal', false)">關閉視窗</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import { ElMessage } from 'element-plus'
import * as XLSX from 'xlsx'

export default {
  name: 'FloorplanModals',
  props: {
    segmentItemsModal: { type: Object, required: true },
    showRackExceptionModal: { type: Boolean, default: false },
    rackExceptionTitle: { type: String, default: '' },
    rackExceptionList: { type: Array, default: () => [] },
    activeExceptionFilterHint: { type: String, default: '全部異常' }
  },
  emits: ['update:showRackExceptionModal', 'copy-text'],
  computed: {
    filteredSegmentItems() {
      const kw = (this.segmentItemsModal.keyword || '').trim().toLowerCase()
      const onlyFifo = Boolean(this.segmentItemsModal.onlyFifoMixed)
      const list = (this.segmentItemsModal.items || []).filter(it => {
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
    }
  },
  methods: {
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
    }
  }
}
</script>

<style scoped>
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.sortable-th { cursor: pointer; user-select: none; }
.sortable-th:hover { background: #1e293b !important; color: #38bdf8 !important; }
.sort-ind { font-size: 10px; color: #38bdf8; margin-left: 2px; }
.copyable-cell { cursor: pointer; text-decoration: underline dotted rgba(148, 163, 184, 0.45); }
.copyable-cell:hover { background: rgba(56, 189, 248, 0.16); }
.closed-rule-row td { background: rgba(239, 68, 68, 0.08) !important; }
.seg-stat-pill { background: #1e293b; border: 1px solid #334155; color: #cbd5e1; font-size: 12px; padding: 4px 10px; border-radius: 5px; }
.health-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.health-overload { background: rgba(239, 68, 68, 0.22); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5); }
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