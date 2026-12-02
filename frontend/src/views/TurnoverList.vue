<!-- frontend/src/views/TurnoverList.vue -->
<template>
  <div class="turnover-page dark-bg">
    <!-- 頂部操作與篩選列 -->
    <div class="top-filter-bar">
      <div class="title-group">
        <span class="page-title">📈 迴轉率分析清單</span>
        
        <!-- 雙庫切換 -->
        <el-radio-group v-model="warehouseType" size="small" @change="handleFilterChange">
          <el-radio-button label="15">📦 15庫 (自動化倉)</el-radio-button>
          <el-radio-button label="80">🔍 80庫 (人工倉)</el-radio-button>
          <el-radio-button label="all">🔄 雙庫合併 (15+80)</el-radio-button>
        </el-radio-group>

        <span class="report-time">報表產出時間：{{ reportTime }}</span>
      </div>

      <div class="controls-group">
        <el-button
          v-if="hasCustomColOrder"
          type="info"
          size="small"
          plain
          title="將表格欄位順序恢復為系統預設排列"
          @click="resetColumnPrefs"
        >
          ↺ 恢復預設欄位
        </el-button>

        <el-button 
          v-if="isSysAdmin"
          type="warning" 
          size="small" 
          icon="el-icon-setting" 
          @click="showParamDialog = true"
        >
          ⚙️ 進階參數 (Top {{ limitCount }})
        </el-button>

        <el-button 
          type="primary" 
          size="small" 
          icon="el-icon-search" 
          :loading="loading"
          @click="handleFilterChange"
        >
          查詢
        </el-button>

        <el-button 
          type="success" 
          size="small" 
          icon="el-icon-document" 
          :loading="exporting"
          @click="exportExcel"
        >
          📊 匯出 Excel
        </el-button>
      </div>
    </div>

    <!-- 級距勾選與快篩列 -->
    <div class="quick-filter-bar">
      <div class="tier-checkbox-group">
        <span class="filter-lbl">級距篩選：</span>
        <el-checkbox 
          v-model="checkAllTiers" 
          :indeterminate="isIndeterminate" 
          @change="handleCheckAllChange"
          class="dark-chk"
        >
          🌐 全部級距
        </el-checkbox>
        <el-checkbox-group v-model="selectedTiers" @change="handleTierGroupChange" class="tier-chk-inner">
          <el-checkbox label="y_under_1" class="dark-chk">1 年以下</el-checkbox>
          <el-checkbox label="y_1_5" class="dark-chk">1 年 ~ 5 年</el-checkbox>
          <el-checkbox label="y_5_10" class="dark-chk">5 年 ~ 10 年</el-checkbox>
          <el-checkbox label="y_over_10" class="dark-chk">10 年以上</el-checkbox>
          <el-checkbox label="y99999" class="dark-chk text-red">🚨 滯銷 99999</el-checkbox>
        </el-checkbox-group>
      </div>

      <!-- 右側門檻與過濾控制項 -->
      <div class="inputs-inline-group">
        <el-checkbox v-model="excludeGifts" class="dark-chk text-yellow" @change="handleFilterChange">
          🚫 排除贈品
        </el-checkbox>

        <div class="inline-item">
          <span class="inline-lbl">庫齡 ≥</span>
          <el-input-number v-model="minAge" :min="0" :max="99999" size="mini" controls-position="right" style="width: 85px;" @change="handleFilterChange" />
          <span class="unit-lbl">天</span>
        </div>

        <div class="inline-item">
          <span class="inline-lbl">迴轉 ≥</span>
          <el-input-number v-model="minTurnover" :min="0" :max="99999" size="mini" controls-position="right" style="width: 85px;" @change="handleFilterChange" />
          <span class="unit-lbl">月</span>
        </div>

        <div class="inline-item">
          <span class="inline-lbl">月銷</span>
          <el-input-number v-model="minMonthlySales" :min="0" placeholder="下限" size="mini" controls-position="right" style="width: 75px;" @change="handleFilterChange" />
          <span class="split-lbl">~</span>
          <el-input-number v-model="maxMonthlySales" :min="0" placeholder="上限" size="mini" controls-position="right" style="width: 75px;" @change="handleFilterChange" />
        </div>

        <div class="inline-item">
          <span class="inline-lbl">板數 ≥</span>
          <el-input-number v-model="minPallets" :min="0" size="mini" controls-position="right" style="width: 80px;" @change="handleFilterChange" />
        </div>
      </div>
    </div>

    <!-- 總計摘要面板（支援個人記憶收合／展開） -->
    <div class="summary-overview-card" v-loading="loading">
      <div class="summary-header">
        <div class="summary-header-text">
          【摘要】{{ warehouseLabel }} 門檻：迴轉(月) ≥ {{ minTurnover }} | 庫齡 ≥ {{ minAge }} 天 | 
          <span v-if="minMonthlySales !== null || maxMonthlySales !== null">
            月銷量：{{ minMonthlySales !== null ? '≥ ' + minMonthlySales : '' }} {{ (minMonthlySales !== null && maxMonthlySales !== null) ? '且' : '' }} {{ maxMonthlySales !== null ? '≤ ' + maxMonthlySales : '' }} | 
          </span>
          <span v-if="minPallets > 0">板數 ≥ {{ minPallets }} | </span>
          <span v-if="excludeGifts" class="text-orange">[已排除贈品] | </span>
          筆數 Top {{ summary.limitCount || limitCount }}
          <span v-if="!summaryExpanded" class="collapsed-inline-kpi">
            （品項 <strong>{{ formatNumber(summary.totalItems) }}</strong> ｜ PCS <strong>{{ formatNumber(summary.totalPcs) }}</strong> ｜ 才數 <strong>{{ formatNumber(summary.totalVolume, 2) }}</strong> ｜ 板數 <strong>{{ formatNumber(summary.totalPallets, 2) }}</strong>）
          </span>
        </div>

        <button
          type="button"
          class="summary-toggle-btn"
          @click="toggleSummaryExpanded"
        >
          {{ summaryExpanded ? '▲ 收合摘要' : '▼ 展開摘要' }}
        </button>
      </div>

      <template v-if="summaryExpanded">
        <div class="summary-totals-grid">
          <div class="total-box"><span class="lbl">筆數上限內品項</span><span class="val text-blue">{{ formatNumber(summary.totalItems) }}</span></div>
          <div class="total-box"><span class="lbl">PCS 數總計</span><span class="val text-green">{{ formatNumber(summary.totalPcs) }}</span></div>
          <div class="total-box"><span class="lbl">總才數總計</span><span class="val text-orange">{{ formatNumber(summary.totalVolume, 2) }}</span></div>
          <div class="total-box"><span class="lbl">總板數總計</span><span class="val text-cyan">{{ formatNumber(summary.totalPallets, 2) }}</span></div>
        </div>

        <!-- 動態級距門檻統計表格 -->
        <div class="tier-table-wrapper">
          <table class="tier-table">
            <thead>
              <tr>
                <th>級距門檻 (年限)</th>
                <th>品項數</th>
                <th>PCS 數</th>
                <th>才數</th>
                <th>板數</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in tiers" :key="t.key" :class="{ 'highlight-滞銷': t.key === 'y99999' }">
                <td class="tier-label font-bold">{{ t.label }}</td>
                <td class="text-right">{{ formatNumber(t.items) }}</td>
                <td class="text-right">{{ formatNumber(t.pcs) }}</td>
                <td class="text-right">{{ formatNumber(t.vol, 2) }}</td>
                <td class="text-right font-bold text-cyan">{{ formatNumber(t.pallets, 2) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>

    <!-- 數據表格（表頭支援拖曳調換順序 + 商品ID/商品名稱固定左側 + 個人帳號獨立記憶） -->
    <div class="data-table-card" v-loading="loading">
      <div class="col-drag-tip-bar">
        <span>💡 提示：可直接<strong>按住上方欄位名稱左右拖曳</strong>調整欄位順序（「商品ID」與「商品名稱」橫向滑動時自動固定在左側）</span>
        <span class="pref-owner-tag">👤 個人版面偏好已獨立記憶（帳號：<strong>{{ currentUserKey }}</strong>）</span>
      </div>

      <el-table 
        :key="tableRenderKey"
        :data="tableData" 
        border 
        stripe 
        size="mini" 
        class="dark-table"
        :height="summaryExpanded ? 'calc(100vh - 455px)' : 'calc(100vh - 235px)'"
      >
        <el-table-column
          v-for="(col, idx) in orderedColumns"
          :key="col.key"
          :prop="col.prop"
          :label="col.label"
          :width="col.width"
          :min-width="col.minWidth"
          :align="col.align || 'left'"
          :sortable="col.sortable"
          :fixed="col.fixed || false"
          :show-overflow-tooltip="col.showOverflowTooltip"
        >
          <!-- 自訂可拖曳表頭 -->
          <template #header>
            <div
              class="draggable-th-box"
              :class="{
                'th-dragging': draggingColIdx === idx,
                'th-drag-over': dragOverColIdx === idx && draggingColIdx !== idx
              }"
              draggable="true"
              title="按住滑鼠左鍵左右拖曳可調整此欄位順序"
              @dragstart="onColDragStart($event, idx)"
              @dragover.prevent="onColDragOver($event, idx)"
              @dragleave="onColDragLeave(idx)"
              @drop.prevent="onColDrop($event, idx)"
              @dragend="onColDragEnd"
            >
              <span class="drag-grip">⋮⋮</span>
              <span>{{ col.label }}</span>
              <span v-if="col.fixed === 'left'" class="pin-dot" title="橫向滾動時固定顯示">📌</span>
            </div>
          </template>

          <!-- 各欄位內容渲染 -->
          <template #default="scope">
            <template v-if="col.key === 'item_id'">
              <span class="font-bold text-blue clickable-link" @click="openQuickTagModal(scope.row)">
                {{ scope.row.item_id }} 🏷️
              </span>
            </template>

            <template v-else-if="col.key === 'total_qty' || col.key === 'monthly_sales'">
              {{ formatNumber(scope.row[col.prop]) }}
            </template>

            <template v-else-if="col.key === 'total_cubic_feet'">
              <span class="text-orange">{{ formatNumber(scope.row.total_cubic_feet, 2) }}</span>
            </template>

            <template v-else-if="col.key === 'turnover_month'">
              <span :class="scope.row.turnover_month === 99999 ? 'tag-stagnant' : 'text-blue'">
                {{ scope.row.turnover_month === 99999 ? '滯銷(99999)' : scope.row.turnover_month }}
              </span>
            </template>

            <template v-else-if="col.key === 'pallets'">
              <span class="text-cyan font-bold">{{ formatNumber(scope.row.pallets, 2) }}</span>
            </template>

            <template v-else-if="col.key === 'item_tag'">
              <span class="tag-badge" :class="getTagBadgeClass(scope.row.item_tag)">
                {{ formatTagText(scope.row.item_tag) }}
              </span>
            </template>

            <template v-else-if="col.key === 'remark'">
              <span :class="scope.row.remark ? 'text-light' : 'text-gray'">
                {{ scope.row.remark || '-' }}
              </span>
            </template>

            <template v-else>
              {{ scope.row[col.prop] }}
            </template>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分頁列 -->
      <div class="pagination-footer">
        <el-pagination
          background
          layout="total, prev, pager, next, jumper"
          :current-page="currentPage"
          :page-size="pageSize"
          :total="totalRows"
          @current-change="handlePageChange"
        />
      </div>
    </div>

    <!-- 點選商品 ID 快速標記 Modal -->
    <el-dialog 
      v-model="showQuickTagModal" 
      title="🏷️ 商品屬性與備註標記" 
      width="460px"
      append-to-body
      class="custom-turnover-dialog"
    >
      <div v-if="activeItem" class="modal-body-content">
        <div class="item-info-line">
          <span class="info-lbl">商品編號：</span>
          <span class="info-val text-blue">{{ activeItem.item_id }}</span>
          <el-button 
            size="mini" 
            type="primary" 
            plain 
            class="copy-btn"
            @click="copyItemId(activeItem.item_id)"
          >
            📋 複製ID
          </el-button>
        </div>
        <div class="item-info-line">
          <span class="info-lbl">商品名稱：</span>
          <span class="info-val">{{ activeItem.item_name }}</span>
        </div>
        <div class="item-info-line">
          <span class="info-lbl">商品屬性：</span>
          <el-radio-group v-model="modalTag" size="small">
            <el-radio-button label="主商品">📦 主商品</el-radio-button>
            <el-radio-button label="贈品">🎁 贈品</el-radio-button>
            <el-radio-button label="樣品">🏷️ 樣品</el-radio-button>
            <el-radio-button label="耗材">📦 耗材</el-radio-button>
          </el-radio-group>
        </div>
        <div class="item-info-line column">
          <span class="info-lbl">永久備註說明：</span>
          <el-input 
            v-model="modalRemark" 
            type="textarea" 
            :rows="3" 
            placeholder="請輸入屬性說明，如滿額活動搭配、非賣品等..."
          />
        </div>
      </div>
      <template #footer>
        <span class="dialog-footer">
          <el-button size="small" class="dialog-cancel-btn" @click="showQuickTagModal = false">取消</el-button>
          <el-button type="primary" size="small" @click="saveModalTag">💾 儲存標記</el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 進階參數 Dialog -->
    <el-dialog 
      v-model="showParamDialog" 
      title="⚙️ 迴轉率進階參數設定" 
      width="460px"
      class="custom-turnover-dialog"
    >
      <div class="dialog-body">
        <div class="param-row">
          <span class="param-label">上限筆數：</span>
          <el-input-number v-model="limitCount" :min="1" :max="10000" size="small" style="width: 180px;" />
          <span class="param-tip">(1 ~ 10,000 筆)</span>
        </div>

        <div class="param-row">
          <span class="param-label">資料排序欄位：</span>
          <el-select v-model="sortBy" size="small" style="width: 120px;">
            <el-option label="依板數" value="pallets" />
            <el-option label="依月銷量" value="monthly_sales" />
            <el-option label="依庫齡" value="max_age" />
            <el-option label="依總才數" value="total_cubic_feet" />
            <el-option label="依加總庫存" value="total_qty" />
          </el-select>
          <el-select v-model="sortOrder" size="small" style="width: 100px;">
            <el-option label="降冪 (大到小)" value="desc" />
            <el-option label="升冪 (小到大)" value="asc" />
          </el-select>
        </div>
      </div>

      <template #footer>
        <span class="dialog-footer">
          <el-button size="small" class="dialog-cancel-btn" @click="showParamDialog = false">取消</el-button>
          <el-button type="primary" size="small" @click="applyParamSettings">套用並重新計算</el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import axios from 'axios'
import * as XLSX from 'xlsx'
import { ElMessage } from 'element-plus'

const ALL_TIER_KEYS = ['y_under_1', 'y_1_5', 'y_5_10', 'y_over_10', 'y99999'];

const DEFAULT_COLUMNS_CONFIG = [
  { key: 'item_id', prop: 'item_id', label: '商品ID', width: 180, sortable: true },
  { key: 'item_name', prop: 'item_name', label: '商品名稱', width: 220, showOverflowTooltip: true },
  { key: 'borrow_proc', prop: 'borrow_proc', label: '借/採', width: 75, align: 'center' },
  { key: 'total_qty', prop: 'total_qty', label: '加總庫存數', width: 105, align: 'right', sortable: true },
  { key: 'max_age', prop: 'max_age', label: '最長庫齡', width: 95, align: 'right', sortable: true },
  { key: 'zone_id', prop: 'zone_id', label: '區編', width: 80, align: 'center' },
  { key: 'zone_name', prop: 'zone_name', label: '區名', width: 100, align: 'center' },
  { key: 'total_cubic_feet', prop: 'total_cubic_feet', label: '總才數', width: 115, align: 'right', sortable: true },
  { key: 'turnover_month', prop: 'turnover_month', label: '迴轉(月)', width: 105, align: 'right', sortable: true },
  { key: 'monthly_sales', prop: 'monthly_sales', label: '月銷量', width: 95, align: 'right', sortable: true },
  { key: 'pallets', prop: 'pallets', label: '板數', width: 115, align: 'right', sortable: true },
  { key: 'item_tag', prop: 'item_tag', label: '商品屬性', width: 110, align: 'center', sortable: true },
  { key: 'remark', prop: 'remark', label: '自訂備註', minWidth: 160, showOverflowTooltip: true }
];

export default {
  name: 'TurnoverList',
  props: {
    isSysAdmin: { type: Boolean, default: false }
  },
  data() {
    return {
      loading: false,
      exporting: false,
      showParamDialog: false,
      warehouseType: '15',
      minTurnover: 0,
      minAge: 0,
      minMonthlySales: null,
      maxMonthlySales: null,
      minPallets: 0,
      limitCount: 500,
      sortBy: 'pallets',
      sortOrder: 'desc',
      excludeGifts: false,

      // 個人版面偏好設定（依登入帳號獨立記憶）
      currentUserKey: 'guest',
      summaryExpanded: true,
      columnOrderKeys: DEFAULT_COLUMNS_CONFIG.map(c => c.key),
      draggingColIdx: -1,
      dragOverColIdx: -1,
      tableRenderKey: 0,

      checkAllTiers: true,
      isIndeterminate: false,
      selectedTiers: [...ALL_TIER_KEYS],

      currentPage: 1,
      pageSize: 500,
      totalRows: 0,
      reportTime: '',
      summary: { minTurnover: 0, minAge: 0, limitCount: 500, totalItems: 0, totalPcs: 0, totalVolume: 0, totalPallets: 0 },
      tiers: [],
      tableData: [],
      exportFullData: [],

      showQuickTagModal: false,
      activeItem: null,
      modalTag: '主商品',
      modalRemark: '',
      attrMap: {}
    }
  },
  computed: {
    warehouseLabel() {
      if (this.warehouseType === '15') return '15庫 (自動化倉)';
      if (this.warehouseType === '80') return '80庫 (人工倉)';
      return '雙庫合併 (15+80)';
    },
    orderedColumns() {
      const colMap = new Map(DEFAULT_COLUMNS_CONFIG.map(c => [c.key, c]));
      const result = [];
      this.columnOrderKeys.forEach(k => {
        if (colMap.has(k)) {
          result.push({ ...colMap.get(k) });
          colMap.delete(k);
        }
      });
      colMap.forEach(c => result.push({ ...c }));

      // 橫向滾動時，永遠自動固定「商品ID」與「商品名稱」在左側（不論使用者將它們拖到哪個順序）
      return result.map(col => {
        if (col.key === 'item_id' || col.key === 'item_name') {
          col.fixed = 'left';
        } else {
          col.fixed = false;
        }
        return col;
      });
    },
    hasCustomColOrder() {
      const defKeys = DEFAULT_COLUMNS_CONFIG.map(c => c.key);
      return JSON.stringify(this.columnOrderKeys) !== JSON.stringify(defKeys);
    }
  },
  created() {
    this.initUserPreferences();
  },
  mounted() {
    this.updateReportTime();
    this.fetchTurnoverData();
  },
  methods: {
    // ==================== 個人帳號獨立偏好讀寫 ====================
    getPreferenceStorageKey() {
      try {
        const sess = JSON.parse(localStorage.getItem('auth_session') || '{}');
        const uname = String(sess.username || '').trim();
        this.currentUserKey = uname || 'guest';
      } catch (e) {
        this.currentUserKey = 'guest';
      }
      return `turnover_list_prefs_${this.currentUserKey}`;
    },
    initUserPreferences() {
      const storageKey = this.getPreferenceStorageKey();
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
        if (saved && typeof saved === 'object') {
          if (typeof saved.summaryExpanded === 'boolean') {
            this.summaryExpanded = saved.summaryExpanded;
          }
          if (Array.isArray(saved.columnOrderKeys) && saved.columnOrderKeys.length > 0) {
            const validSet = new Set(DEFAULT_COLUMNS_CONFIG.map(c => c.key));
            const cleaned = saved.columnOrderKeys.filter(k => validSet.has(k));
            DEFAULT_COLUMNS_CONFIG.forEach(c => {
              if (!cleaned.includes(c.key)) cleaned.push(c.key);
            });
            this.columnOrderKeys = cleaned;
          }
        }
      } catch (e) {}
    },
    saveUserPreferences() {
      const storageKey = this.getPreferenceStorageKey();
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          summaryExpanded: this.summaryExpanded,
          columnOrderKeys: this.columnOrderKeys,
          updatedAt: new Date().toISOString()
        }));
      } catch (e) {}
    },
    toggleSummaryExpanded() {
      this.summaryExpanded = !this.summaryExpanded;
      this.saveUserPreferences();
    },
    resetColumnPrefs() {
      this.columnOrderKeys = DEFAULT_COLUMNS_CONFIG.map(c => c.key);
      this.tableRenderKey++;
      this.saveUserPreferences();
      ElMessage.success('已恢復為預設欄位順序！');
    },

    // ==================== 表頭拖曳左右移動欄位 ====================
    onColDragStart(e, idx) {
      this.draggingColIdx = idx;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(idx));
      }
    },
    onColDragOver(e, idx) {
      if (this.draggingColIdx === -1 || this.draggingColIdx === idx) return;
      this.dragOverColIdx = idx;
    },
    onColDragLeave(idx) {
      if (this.dragOverColIdx === idx) {
        this.dragOverColIdx = -1;
      }
    },
    onColDrop(e, targetIdx) {
      const fromIdx = this.draggingColIdx;
      this.draggingColIdx = -1;
      this.dragOverColIdx = -1;
      if (fromIdx === -1 || fromIdx === targetIdx) return;

      const nextKeys = this.orderedColumns.map(c => c.key);
      const [moved] = nextKeys.splice(fromIdx, 1);
      nextKeys.splice(targetIdx, 0, moved);

      this.columnOrderKeys = nextKeys;
      this.tableRenderKey++;
      this.saveUserPreferences();
      ElMessage.success('已調整欄位順序並儲存至您的個人偏好');
    },
    onColDragEnd() {
      this.draggingColIdx = -1;
      this.dragOverColIdx = -1;
    },

    updateReportTime() {
      const now = new Date();
      this.reportTime = `${now.getFullYear()}/${String(now.getMonth()+1).padStart(2,'0')}/${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    },
    formatNumber(val, decimals = 0) {
      if (val === null || val === undefined || val === '') return '0';
      const num = Number(val);
      if (isNaN(num)) return val;
      return num.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    },
    formatTagText(tag) {
      if (!tag || tag === '主商品') return '📦 主商品';
      if (tag === '贈品') return '🎁 贈品';
      if (tag === '樣品') return '🏷️ 樣品';
      if (tag === '耗材') return '📦 耗材';
      return tag;
    },
    getTagBadgeClass(tag) {
      if (tag === '贈品') return 'badge-gift';
      if (tag === '樣品') return 'badge-sample';
      if (tag === '耗材') return 'badge-consumable';
      return 'badge-main';
    },
    handleCheckAllChange(val) {
      this.selectedTiers = val ? [...ALL_TIER_KEYS] : [];
      this.isIndeterminate = false;
      this.handleFilterChange();
    },
    handleTierGroupChange(value) {
      const checkedCount = value.length;
      this.checkAllTiers = checkedCount === ALL_TIER_KEYS.length;
      this.isIndeterminate = checkedCount > 0 && checkedCount < ALL_TIER_KEYS.length;
      this.handleFilterChange();
    },
    handleFilterChange() {
      this.currentPage = 1;
      this.$nextTick(() => {
        this.fetchTurnoverData();
      });
    },
    applyParamSettings() {
      this.showParamDialog = false;
      this.handleFilterChange();
    },
    handlePageChange(page) {
      this.currentPage = page;
      this.fetchTurnoverData();
    },
    getItemTierKey(item) {
      const t = Number(item.turnover_month);
      if (t === 99999) return 'y99999';
      if (t <= 12) return 'y_under_1';
      if (t > 12 && t <= 60) return 'y_1_5';
      if (t > 60 && t <= 120) return 'y_5_10';
      if (t > 120) return 'y_over_10';
      return 'y_under_1';
    },

    copyItemId(id) {
      if (!id) return;
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(id).then(() => {
          ElMessage.success(`📋 已成功複製商品編號：${id}`);
        }).catch(() => {
          this.fallbackCopy(id);
        });
      } else {
        this.fallbackCopy(id);
      }
    },
    fallbackCopy(text) {
      const input = document.createElement('textarea');
      input.value = text;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand('copy');
        ElMessage.success(`📋 已成功複製商品編號：${text}`);
      } catch (err) {
        ElMessage.error('複製失敗，請手動選取複製');
      }
      document.body.removeChild(input);
    },

    openQuickTagModal(row) {
      this.activeItem = row;
      this.modalTag = row.item_tag || '主商品';
      this.modalRemark = row.remark || '';
      this.showQuickTagModal = true;
    },

    async saveModalTag() {
      if (!this.activeItem) return;
      try {
        const res = await axios.post('/api/item-sales-history/update-tag-remark', {
          item_id: this.activeItem.item_id,
          item_tag: this.modalTag,
          remark: this.modalRemark
        });
        if (res.data?.success) {
          this.activeItem.item_tag = this.modalTag;
          this.activeItem.remark = this.modalRemark;
          this.attrMap[this.activeItem.item_id] = { item_tag: this.modalTag, remark: this.modalRemark };
          ElMessage.success(res.data.message);
          this.showQuickTagModal = false;
        }
      } catch (e) {
        ElMessage.error('儲存失敗：' + (e.response?.data?.message || e.message));
      }
    },

    async fetchTurnoverData() {
      this.loading = true;
      this.updateReportTime();

      try {
        const attrRes = await axios.get('/api/item-sales-history/list?pageSize=50000').catch(() => null);
        if (attrRes?.data?.success && attrRes.data.data) {
          const m = {};
          attrRes.data.data.forEach(r => {
            m[r.item_id] = { item_tag: r.item_tag || '主商品', remark: r.remark || '' };
          });
          this.attrMap = m;
        }

        let rawList = [];
        let exportList = [];

        if (this.warehouseType === 'all') {
          const p15 = new URLSearchParams({ minTurnover: this.minTurnover, minAge: this.minAge, limit: this.limitCount, sortOrder: this.sortOrder });
          const p80 = new URLSearchParams({ minTurnover: this.minTurnover, minAge: this.minAge, limit: this.limitCount, sortOrder: this.sortOrder });

          const [res15, res80] = await Promise.all([
            axios.get(`/api/turnover15/search?${p15.toString()}`).catch(() => ({ data: { success: false } })),
            axios.get(`/api/turnover80/search?${p80.toString()}`).catch(() => ({ data: { success: false } }))
          ]);

          const list15 = (res15.data?.success && res15.data.data) ? res15.data.data : [];
          const list80 = (res80.data?.success && res80.data.data) ? res80.data.data : [];

          const mergedMap = new Map();
          [...list15, ...list80].forEach(item => {
            if (!mergedMap.has(item.item_id)) {
              mergedMap.set(item.item_id, { ...item });
            } else {
              const cur = mergedMap.get(item.item_id);
              cur.total_qty = (Number(cur.total_qty) || 0) + (Number(item.total_qty) || 0);
              cur.total_cubic_feet = parseFloat(((Number(cur.total_cubic_feet) || 0) + (Number(item.total_cubic_feet) || 0)).toFixed(2));
              cur.pallets = parseFloat(((Number(cur.pallets) || 0) + (Number(item.pallets) || 0)).toFixed(2));
              cur.max_age = Math.max(Number(cur.max_age) || 0, Number(item.max_age) || 0);
              cur.monthly_sales = Math.max(Number(cur.monthly_sales) || 0, Number(item.monthly_sales) || 0);
            }
          });

          rawList = Array.from(mergedMap.values());
          exportList = rawList;
        } else {
          const apiEndpoint = this.warehouseType === '80' ? '/api/turnover80/search' : '/api/turnover15/search';
          const params = new URLSearchParams({
            minTurnover: this.minTurnover,
            minAge: this.minAge,
            limit: this.limitCount,
            sortOrder: this.sortOrder,
            tier: 'all',
            page: 1,
            pageSize: 10000
          });

          const res = await axios.get(`${apiEndpoint}?${params.toString()}`);
          if (res.data?.success) {
            rawList = res.data.data || [];
            exportList = res.data.exportData || rawList;
          }
        }

        rawList.forEach(item => {
          const meta = this.attrMap[item.item_id];
          item.item_tag = meta ? meta.item_tag : '主商品';
          item.remark = meta ? meta.remark : '';
        });

        const filterFn = (item) => {
          const age = Number(item.max_age) || 0;
          const sales = Number(item.monthly_sales) || 0;
          const pallets = Number(item.pallets) || 0;

          if (this.excludeGifts && item.item_tag === '贈品') return false;
          if (this.minAge > 0 && age < this.minAge) return false;
          if (this.minTurnover > 0 && Number(item.turnover_month) < this.minTurnover) return false;
          if (this.minMonthlySales !== null && sales < this.minMonthlySales) return false;
          if (this.maxMonthlySales !== null && sales > this.maxMonthlySales) return false;
          if (this.minPallets > 0 && pallets < this.minPallets) return false;

          const tKey = this.getItemTierKey(item);
          if (!this.selectedTiers.includes(tKey)) return false;

          return true;
        };

        const filtered = rawList.filter(filterFn);

        filtered.sort((a, b) => {
          const valA = Number(a[this.sortBy]) || 0;
          const valB = Number(b[this.sortBy]) || 0;
          return this.sortOrder === 'asc' ? valA - valB : valB - valA;
        });

        const limitedRows = filtered.slice(0, this.limitCount);
        this.tableData = limitedRows;
        this.exportFullData = exportList.filter(filterFn).slice(0, this.limitCount);
        this.totalRows = limitedRows.length;

        this.recalculateSummaryAndTiers(limitedRows);

      } catch (e) {
        ElMessage.error('資料載入失敗：' + e.message);
      } finally {
        this.loading = false;
      }
    },

    recalculateSummaryAndTiers(rows) {
      let totalPcs = 0;
      let totalVol = 0;
      let totalPallets = 0;

      const tierMap = {
        y_under_1: { label: '1 年以下 (<=12個月)', items: 0, pcs: 0, vol: 0, pallets: 0, key: 'y_under_1' },
        y_1_5: { label: '1 年 ~ 5 年 (13~60個月)', items: 0, pcs: 0, vol: 0, pallets: 0, key: 'y_1_5' },
        y_5_10: { label: '5 年 ~ 10 年 (61~120個月)', items: 0, pcs: 0, vol: 0, pallets: 0, key: 'y_5_10' },
        y_over_10: { label: '10 年以上 (>120個月)', items: 0, pcs: 0, vol: 0, pallets: 0, key: 'y_over_10' },
        y99999: { label: '🚨 99999 滯銷品', items: 0, pcs: 0, vol: 0, pallets: 0, key: 'y99999' }
      };

      rows.forEach(r => {
        const pcs = Number(r.total_qty) || 0;
        const vol = Number(r.total_cubic_feet) || 0;
        const pal = Number(r.pallets) || 0;

        totalPcs += pcs;
        totalVol += vol;
        totalPallets += pal;

        const k = this.getItemTierKey(r);
        if (tierMap[k]) {
          tierMap[k].items += 1;
          tierMap[k].pcs += pcs;
          tierMap[k].vol += vol;
          tierMap[k].pallets += pal;
        }
      });

      this.summary = {
        minTurnover: this.minTurnover,
        minAge: this.minAge,
        limitCount: this.limitCount,
        totalItems: rows.length,
        totalPcs,
        totalVolume: parseFloat(totalVol.toFixed(2)),
        totalPallets: parseFloat(totalPallets.toFixed(2))
      };

      this.tiers = Object.values(tierMap);
    },

    async exportExcel() {
      const exportList = this.exportFullData.length > 0 ? this.exportFullData : this.tableData;
      if (exportList.length === 0) return ElMessage.warning('查無資料可供匯出');
      
      this.exporting = true;
      const whName = this.warehouseLabel.replace(/\s+/g, '_');
      try {
        const wb = XLSX.utils.book_new();
        const aoa = [
          [`【摘要】${whName} 門檻設定：迴轉(月) ≥ ${this.minTurnover} | 庫齡 ≥ ${this.minAge}天 | 月銷量：${this.minMonthlySales ?? '無'} ~ ${this.maxMonthlySales ?? '無'} | 板數 ≥ ${this.minPallets} | 筆數上限 Top ${this.limitCount}`],
          [`品項數總計：`, this.summary.totalItems, `PCS數總計：`, this.summary.totalPcs, `總才數總計：`, this.summary.totalVolume, `總板數總計：`, this.summary.totalPallets],
          [],
          ['級距門檻', '品項數', 'PCS 數', '才數', '板數']
        ];

        this.tiers.forEach(t => {
          aoa.push([t.label, t.items, t.pcs, t.vol, t.pallets]);
        });

        aoa.push([]);
        const cols = this.orderedColumns;
        aoa.push(cols.map(c => c.label));

        exportList.forEach(r => {
          aoa.push(cols.map(c => {
            if (c.key === 'item_tag') return r.item_tag || '主商品';
            if (c.key === 'remark') return r.remark || '';
            return r[c.prop] ?? '';
          }));
        });

        const ws = XLSX.utils.aoa_to_sheet(aoa);
        XLSX.utils.book_append_sheet(wb, ws, `${whName}_迴轉率年限清單`);
        XLSX.writeFile(wb, `${whName}_迴轉率年限清單_${new Date().toISOString().split('T')[0]}.xlsx`);
        ElMessage.success('🎉 成功匯出迴轉率 Excel 報表（已依您目前欄位順序匯出）！');
      } catch (e) {
        ElMessage.error('匯出 Excel 失敗：' + e.message);
      } finally {
        this.exporting = false;
      }
    }
  }
}
</script>

<style scoped>
.turnover-page { padding: 12px 16px; height: calc(100vh - 52px); box-sizing: border-box; display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
.top-filter-bar { display: flex; justify-content: space-between; align-items: center; background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 8px 16px; flex-shrink: 0; }
.title-group { display: flex; align-items: center; gap: 14px; }
.page-title { font-size: 15px; font-weight: bold; color: #38bdf8; }
.report-time { font-size: 12px; color: #94a3b8; }
.controls-group { display: flex; align-items: center; gap: 10px; }

.quick-filter-bar { display: flex; justify-content: space-between; align-items: center; background: #0f172a; border: 1px solid #334155; border-radius: 8px; padding: 6px 14px; flex-shrink: 0; gap: 12px; flex-wrap: wrap; }
.tier-checkbox-group { display: flex; align-items: center; gap: 10px; }
.filter-lbl { font-size: 12px; font-weight: bold; color: #38bdf8; }
.tier-chk-inner { display: flex; align-items: center; gap: 12px; }

:deep(.dark-chk .el-checkbox__label) { color: #cbd5e1 !important; font-size: 12px; }
:deep(.dark-chk.is-checked .el-checkbox__label) { color: #38bdf8 !important; font-weight: bold; }
:deep(.dark-chk.text-red.is-checked .el-checkbox__label) { color: #f43f5e !important; }
:deep(.dark-chk.text-yellow.is-checked .el-checkbox__label) { color: #fbbf24 !important; }

.inputs-inline-group { display: flex; align-items: center; gap: 12px; }
.inline-item { display: flex; align-items: center; gap: 4px; background: #1e293b; padding: 2px 6px; border-radius: 4px; border: 1px solid #334155; }
.inline-lbl { font-size: 12px; color: #94a3b8; font-weight: bold; white-space: nowrap; }
.unit-lbl, .split-lbl { font-size: 11px; color: #64748b; }

.summary-overview-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 8px 14px; display: flex; flex-direction: column; gap: 6px; flex-shrink: 0; }
.summary-header {
  background: #312e81;
  color: #c7d2fe;
  padding: 5px 10px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.summary-header-text { flex: 1; min-width: 0; }
.collapsed-inline-kpi { color: #fde047; margin-left: 6px; }
.summary-toggle-btn {
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid rgba(199, 210, 254, 0.45);
  color: #e0e7ff;
  font-size: 11px;
  font-weight: bold;
  padding: 2px 9px;
  border-radius: 4px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.summary-toggle-btn:hover {
  background: #4f46e5;
  color: #ffffff;
  border-color: #a5b4fc;
}

.summary-totals-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.total-box { background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 4px 10px; display: flex; flex-direction: column; }
.total-box .lbl { font-size: 11px; color: #94a3b8; }
.total-box .val { font-size: 15px; font-weight: bold; margin-top: 1px; }

.tier-table-wrapper { overflow-x: auto; }
.tier-table { width: 100%; border-collapse: collapse; font-size: 12px; background: #0f172a; }
.tier-table th, .tier-table td { border: 1px solid #334155; padding: 4px 8px; }
.tier-table th { background: #1e293b; color: #38bdf8; font-weight: bold; text-align: center; }
.tier-table tr.highlight-滞銷 td { background: rgba(244, 63, 94, 0.1); color: #f43f5e; }

.col-drag-tip-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 5px;
  padding: 3px 10px;
  font-size: 11px;
  color: #94a3b8;
  flex-shrink: 0;
}
.pref-owner-tag { color: #7dd3fc; }

.draggable-th-box {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: grab;
  padding: 2px 4px;
  border-radius: 4px;
  user-select: none;
  transition: background 0.15s, border-color 0.15s;
}
.draggable-th-box:hover {
  background: rgba(56, 189, 248, 0.14);
}
.draggable-th-box:active {
  cursor: grabbing;
}
.th-dragging {
  opacity: 0.45;
}
.th-drag-over {
  background: rgba(56, 189, 248, 0.28) !important;
  outline: 1px dashed #38bdf8;
}
.drag-grip {
  color: #64748b;
  font-size: 11px;
  letter-spacing: -1px;
}
.pin-dot {
  font-size: 10px;
}

.text-right { text-align: right; }
.text-blue { color: #38bdf8; }
.text-green { color: #4ade80; }
.text-orange { color: #fbbf24; }
.text-cyan { color: #22d3ee; }
.text-red { color: #f43f5e !important; }
.font-bold { font-weight: bold; }

.clickable-link { cursor: pointer; text-decoration: underline; transition: all 0.2s; }
.clickable-link:hover { color: #38bdf8 !important; text-shadow: 0 0 4px rgba(56, 189, 248, 0.5); }

.copy-btn {
  margin-left: 10px;
  padding: 3px 8px;
  font-size: 11px;
}

.tag-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: bold;
}
.badge-main { color: #94a3b8; background: rgba(148, 163, 184, 0.1); }
.badge-gift { color: #f43f5e; background: rgba(244, 63, 94, 0.15); border: 1px solid rgba(244, 63, 94, 0.3); }
.badge-sample { color: #eab308; background: rgba(234, 179, 8, 0.15); border: 1px solid rgba(234, 179, 8, 0.3); }
.badge-consumable { color: #38bdf8; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); }

.text-light { color: #f1f5f9; }

.tag-stagnant { background: #f43f5e; color: #ffffff; padding: 2px 6px; border-radius: 4px; font-weight: bold; font-size: 11px; }
.data-table-card { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; }
.pagination-footer { display: flex; justify-content: flex-end; background: #1e293b; padding: 4px 10px; border-radius: 6px; border: 1px solid #334155; }

.modal-body-content { display: flex; flex-direction: column; gap: 14px; }
.item-info-line { display: flex; align-items: center; gap: 8px; }
.item-info-line.column { flex-direction: column; align-items: flex-start; }
.info-lbl { font-size: 13px; color: #94a3b8; font-weight: bold; }
.info-val { font-size: 14px; font-weight: bold; }

.dialog-body { display: flex; flex-direction: column; gap: 16px; padding: 10px 0; }
.param-row { display: flex; align-items: center; gap: 10px; }
.param-label { width: 120px; text-align: right; font-size: 13px; color: #ffffff !important; font-weight: bold; }
.param-tip { font-size: 12px; color: #93c5fd !important; }
.dialog-cancel-btn { background-color: #334155 !important; border-color: #475569 !important; color: #f1f5f9 !important; }
</style>

<style>
.custom-turnover-dialog { background-color: #1e293b !important; border: 1px solid #334155 !important; border-radius: 10px !important; }
.custom-turnover-dialog .el-dialog__header { background-color: #0f172a !important; border-bottom: 1px solid #334155 !important; }
.custom-turnover-dialog .el-dialog__title { color: #38bdf8 !important; font-weight: bold !important; }
.custom-turnover-dialog .el-dialog__body { background-color: #1e293b !important; color: #ffffff !important; }
.custom-turnover-dialog .el-dialog__footer { background-color: #0f172a !important; border-top: 1px solid #334155 !important; }
.quick-filter-bar .el-input__inner { background-color: #ffffff !important; color: #000000 !important; font-weight: bold !important; padding: 0 4px !important; }
</style>