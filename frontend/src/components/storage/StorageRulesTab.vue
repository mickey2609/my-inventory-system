<!-- frontend/src/components/storage/StorageRulesTab.vue -->
<template>
  <div class="tab-content" v-loading="loading || batchSaving">
    <input
      type="file"
      ref="ruleExcelInput"
      style="display: none;"
      accept=".xlsx,.xls"
      @change="handleRuleExcelImport"
    />
    <input
      type="file"
      ref="catDefExcelInput"
      style="display: none;"
      accept=".xlsx,.xls"
      @change="handleCategoryDefExcelImport"
    />

    <!-- 工具列 -->
    <div class="panel-card rules-toolbar-card">
      <div class="row-between">
        <div class="rule-filters">
          <el-select
            v-model="ruleFloorFilter"
            multiple
            collapse-tags
            clearable
            size="mini"
            placeholder="全部樓層"
            style="width: 125px;"
            @change="rulePage = 1"
          >
            <el-option v-for="fl in floorOptions" :key="fl" :label="fl" :value="fl" />
          </el-select>
          <el-select
            v-model="ruleAreaFilter"
            multiple
            collapse-tags
            clearable
            size="mini"
            placeholder="全部區"
            style="width: 112px;"
            @change="rulePage = 1"
          >
            <el-option label="A區" value="A" />
            <el-option label="B區" value="B" />
            <el-option label="C區" value="C" />
            <el-option label="D區" value="D" />
          </el-select>
          <el-select
            v-model="ruleStorageTypeFilter"
            multiple
            collapse-tags
            clearable
            size="mini"
            placeholder="全部儲位類型"
            style="width: 155px;"
            @change="rulePage = 1"
          >
            <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
          </el-select>
          <el-select
            v-model="ruleRoleFilter"
            multiple
            collapse-tags
            clearable
            size="mini"
            placeholder="全部區域用途"
            style="width: 145px;"
            @change="rulePage = 1"
          >
            <el-option label="📦 庫區" value="STORAGE" />
            <el-option label="🛒 撿貨區" value="PICK" />
            <el-option label="🔄 庫區+撿貨區" value="BOTH" />
            <el-option label="🚫 關閉中" value="CLOSED" />
          </el-select>
          <el-input
            v-model="ruleKeyword"
            size="mini"
            placeholder="搜尋區域名稱、X軸、專區或大區..."
            style="width: 200px;"
            clearable
            @input="rulePage = 1"
          />
          <template v-if="selectedRuleIds.length > 0">
            <el-button size="mini" type="warning" @click="openTableBatchModal">
              ⚡ 批次編輯已選 ({{ selectedRuleIds.length }} 條)
            </el-button>
            <el-button size="mini" type="danger" icon="el-icon-delete" @click="batchDeleteSelectedRules">
              🗑️ 批次刪除已選 ({{ selectedRuleIds.length }} 條)
            </el-button>
          </template>
        </div>

        <div class="rule-actions">
          <el-button size="mini" type="warning" plain @click="triggerCategoryDefExcelInput">
            📥 匯入類別定義 Excel
          </el-button>
          <el-button size="mini" type="success" plain icon="el-icon-download" @click="exportRulesExcel">
            匯出規則 Excel
          </el-button>
          <el-button size="mini" type="info" plain icon="el-icon-upload2" @click="triggerRuleExcelInput">
            匯入規則 Excel
          </el-button>
          <el-button size="mini" type="primary" icon="el-icon-plus" @click="openNewRuleModal">
            新增規則
          </el-button>
        </div>
      </div>
    </div>

    <!-- 儲位規則總表 -->
    <div class="panel-card rules-table-card">
      <div class="table-scroll">
        <table class="dark-table">
          <thead>
            <tr>
              <th style="width: 36px;">
                <input type="checkbox" :checked="isAllPageRulesSelected" @change="toggleSelectAllPageRules" />
              </th>
              <th style="width: 55px;">狀態</th>
              <th style="width: 62px;">樓層</th>
              <th style="width: 56px;">區</th>
              <th style="width: 130px;">區域名稱</th>
              <th style="width: 95px;">X軸 (排號)</th>
              <th style="width: 88px;">Y軸 / 層</th>
              <th style="width: 145px;">🗄️ 儲位類型 / 格數</th>
              <th style="width: 102px;">🏷️ 區域用途</th>
              <th style="width: 125px;">📐 已用/設定才數</th>
              <th style="width: 115px;">🩺 存放健康度</th>
              <th style="width: 78px;">① 借/採</th>
              <th style="min-width: 240px;">② 商品ID專區 / 區名 / 大區名</th>
              <th style="width: 120px;">③ 材積判斷</th>
              <th style="width: 115px;">④ 月銷級距</th>
              <th style="width: 125px;">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="paginatedRuleRows.length === 0">
              <td colspan="16" class="empty-td">查無符合篩選條件的儲位規則</td>
            </tr>
            <tr
              v-for="item in paginatedRuleRows"
              :key="item.raw.id"
              :class="{ 'closed-rule-row': item.raw.zone_role === 'CLOSED', 'selected-rule-row': selectedRuleIdSet.has(item.raw.id), 'locked-rule-row': item.isLocked }"
            >
              <td>
                <input
                  type="checkbox"
                  :value="item.raw.id"
                  v-model="selectedRuleIds"
                  :disabled="item.isLocked"
                  :title="item.isLocked ? '本區已於平面圖開啟防異動鎖定' : ''"
                />
              </td>
              <td>
                <span class="status-dot-txt" :class="item.raw.enabled ? 'text-green' : 'text-dim'">
                  {{ item.raw.enabled ? '● 啟用' : '○ 停用' }}
                </span>
              </td>
              <td class="font-bold text-blue">{{ item.raw.floor }}</td>
              <td>
                <span v-if="item.area" class="area-badge">{{ item.area }}區</span>
                <span v-else class="text-dim">-</span>
              </td>
              <td class="font-bold text-left">{{ item.raw.zone_name }}</td>
              <td class="font-bold text-yellow">
                <span v-if="item.raw.x_start === item.raw.x_end">{{ item.raw.x_start }}</span>
                <span v-else>{{ item.raw.x_start }} ~ {{ item.raw.x_end }}</span>
              </td>
              <td style="font-size: 11px;">{{ item.raw.y_start }}~{{ item.raw.y_end }} ({{ item.raw.layer_start }}~{{ item.raw.layer_end }})</td>
              <td>
                <div style="display: flex; flex-direction: column; align-items: center; gap: 2px;">
                  <span v-if="item.raw.storage_type" class="stype-badge">
                    {{ item.raw.storage_type }}<template v-if="Number(item.raw.rack_grid_count || 0) > 0"> ×{{ item.raw.rack_grid_count }}格</template>
                  </span>
                  <span v-if="item.raw.sub_storage_type && Number(item.raw.sub_rack_grid_count || 0) > 0" class="stype-sub-badge">
                    ＋{{ item.raw.sub_storage_type }} ×{{ item.raw.sub_rack_grid_count }}格
                  </span>
                  <span v-if="!item.raw.storage_type" class="text-dim">-</span>
                </div>
              </td>
              <td>
                <span class="role-pill" :class="`role-${item.raw.zone_role || 'PICK'}`">
                  {{ zoneRoleLabelMap[item.raw.zone_role || 'PICK'] }}
                </span>
              </td>
              <td style="white-space: nowrap; font-size: 11.5px;">
                <button
                  type="button"
                  class="cf-inspect-btn"
                  title="點擊檢視該段存放之全部商品明細（含庫齡與 FIFO 混放檢查）"
                  @click="openSegmentItemsModal(item.raw)"
                >
                  📦 {{ item.metric.usedCf }}
                </button>
                <span class="text-dim"> / {{ Number(item.raw.max_cubic_feet || 0) > 0 ? `${item.raw.max_cubic_feet}才` : '未設' }}</span>
              </td>
              <td style="white-space: nowrap;">
                <span class="health-pill" :class="item.metric.health.badgeClass">
                  {{ item.metric.health.label }}
                </span>
              </td>
              <td>
                <span v-if="item.raw.allowed_trade === '借'" class="trade-pill pill-borrow">僅限借</span>
                <span v-else-if="item.raw.allowed_trade === '採'" class="trade-pill pill-buy">僅限採</span>
                <span v-else class="text-dim">皆可</span>
              </td>

              <td class="text-left">
                <template v-if="item.raw.allowed_targets && item.raw.allowed_targets.length">
                  <div class="compact-targets-wrap">
                    <span
                      v-for="tok in item.raw.allowed_targets.slice(0, 2)"
                      :key="tok"
                      class="cat-chip"
                      :class="getTargetChipClass(tok)"
                    >
                      {{ formatTargetToken(tok) }}
                    </span>
                    <button
                      v-if="item.raw.allowed_targets.length > 2"
                      type="button"
                      class="more-targets-btn"
                      :title="`點擊檢視全部 ${item.raw.allowed_targets.length} 項條件（依大區分類）`"
                      @click="openTargetInspectModal(item.raw)"
                    >
                      +{{ item.raw.allowed_targets.length - 2 }} 項（{{ item.prefixSummary }}）
                    </button>
                  </div>
                </template>
                <span v-else class="text-dim">不限</span>
              </td>

              <td>
                <template v-if="item.raw.allowed_volumes && item.raw.allowed_volumes.length">
                  <span v-for="vol in item.raw.allowed_volumes" :key="vol" class="vol-pill" style="margin-right: 3px;">
                    {{ vol }}
                  </span>
                </template>
                <span v-else class="text-dim">不限</span>
              </td>
              <td>
                <template v-if="item.raw.allowed_sales_tiers && item.raw.allowed_sales_tiers.length">
                  <span v-for="tr in item.raw.allowed_sales_tiers" :key="tr" class="tier-pill" :class="`tier-${tr}`" style="margin-right: 3px;">
                    {{ tr }}級
                  </span>
                </template>
                <span v-else class="text-dim">不限</span>
              </td>
              <td style="white-space: nowrap;">
                <span v-if="item.isLocked" class="locked-rule-badge" title="本區已於平面圖開啟防異動鎖定，欲修改請先至平面圖解鎖">
                  🔒 已上鎖
                </span>
                <template v-else>
                  <button type="button" class="expand-rule-btn" @click="openEditRuleModal(item.raw)">編輯</button>
                  <button v-if="item.raw.x_start !== item.raw.x_end" type="button" class="expand-rule-btn" @click="expandSingleRangeRule(item.raw)">展開</button>
                  <button type="button" class="del-rule-btn" @click="deleteRule(item.raw)">刪除</button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pagination-bar">
        <span class="text-dim" style="font-size: 12px;">
          共 <strong>{{ filteredRules.length }}</strong> 條規則（目前已勾選 {{ selectedRuleIds.length }} 條）
        </span>
        <el-pagination
          background
          layout="sizes, prev, pager, next"
          :total="filteredRules.length"
          :current-page="rulePage"
          :page-size="rulePageSize"
          :page-sizes="[50, 100, 200, 500]"
          @current-change="val => rulePage = val"
          @size-change="val => { rulePageSize = val; rulePage = 1; }"
        />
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
                <td
                  class="text-yellow font-bold copyable-cell"
                  title="點擊複製儲位"
                  @click="copyCellText(it.bin_code, '儲位')"
                >
                  {{ it.bin_code }}
                </td>
                <td
                  class="text-blue font-bold copyable-cell"
                  title="點擊複製商品ID"
                  @click="copyCellText(it.sku_id, '商品ID')"
                >
                  {{ it.sku_id }}
                </td>
                <td
                  class="text-left copyable-cell"
                  title="點擊開啟商品網頁"
                  @click="$openProductWeb && $openProductWeb(it.sku_id)"
                >
                  {{ it.sku_name }}
                </td>
                <td>
                  <span v-if="it.trade_type === '借'" class="trade-pill pill-borrow">借</span>
                  <span v-else-if="it.trade_type === '採'" class="trade-pill pill-buy">採</span>
                  <span v-else class="text-dim">-</span>
                </td>
                <td class="font-bold">{{ it.qty.toLocaleString() }}</td>
                <td class="font-bold" :class="it.age >= 180 ? 'text-red' : (it.age >= 90 ? 'text-yellow' : 'text-green')">
                  {{ it.age }} 天
                </td>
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

    <!-- Modal A: 點擊「+N 項」彈出依大區分類的完整明細預覽視窗 -->
    <el-dialog
      v-model="targetInspectModal.visible"
      :title="`📋 ${targetInspectModal.title}（共 ${targetInspectModal.tokens.length} 項條件）`"
      width="680px"
      append-to-body
      class="dark-dialog"
    >
      <div style="margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
        <el-input
          v-model="targetInspectModal.keyword"
          size="mini"
          placeholder="搜尋區編、大區或名稱..."
          clearable
          style="width: 240px;"
        />
        <el-button
          v-if="targetInspectModal.rule && !isRuleLocked(targetInspectModal.rule)"
          size="mini"
          type="primary"
          @click="openEditFromInspect"
        >
          ✏️ 進入編輯與增刪條件
        </el-button>
      </div>

      <div class="grouped-inspect-scroll">
        <div v-for="grp in groupedInspectTargets" :key="grp.groupTitle" class="inspect-group-card">
          <div class="inspect-group-head">
            <span>{{ grp.groupTitle }}</span>
            <span class="text-dim">({{ grp.items.length }} 項)</span>
          </div>
          <div class="inspect-group-chips">
            <span
              v-for="tok in grp.items"
              :key="tok"
              class="cat-chip"
              :class="getTargetChipClass(tok)"
            >
              {{ formatTargetToken(tok) }}
            </span>
          </div>
        </div>
      </div>

      <template #footer>
        <el-button size="mini" @click="targetInspectModal.visible = false">關閉</el-button>
      </template>
    </el-dialog>

    <!-- Modal 1: 新增 / 編輯單條規則（含主/副層架格數自動換算） -->
    <el-dialog
      v-model="showRuleModal"
      :title="ruleForm.id ? `✏️ 編輯儲位規則（${ruleForm.floor} - ${ruleForm.x_start}）` : '➕ 新增儲位擺放規則'"
      width="700px"
      top="3vh"
      append-to-body
      class="dark-dialog"
    >
      <div class="modal-grid-2">
        <div>
          <label class="m-lbl">樓層 *</label>
          <el-select v-model="ruleForm.floor" size="mini" style="width: 100%;" @change="recalcRuleFormCubicFeet">
            <el-option v-for="fl in floorOptions" :key="fl" :label="fl" :value="fl" />
          </el-select>
        </div>
        <div>
          <label class="m-lbl">所屬分區 (A~D)</label>
          <el-select v-model="ruleForm.area" size="mini" clearable placeholder="選擇 A~D 區" style="width: 100%;" @change="recalcRuleFormCubicFeet">
            <el-option label="A區" value="A" />
            <el-option label="B區" value="B" />
            <el-option label="C區" value="C" />
            <el-option label="D區" value="D" />
          </el-select>
        </div>
        <div style="grid-column: span 2;">
          <label class="m-lbl">區域名稱（填寫如 80D07059~065A 可同步更新平面圖文字）*</label>
          <el-input v-model="ruleForm.zone_name" size="mini" placeholder="例如: 80D07059~065A" />
        </div>
        <div>
          <label class="m-lbl">X軸起點 (排號) *</label>
          <el-input v-model="ruleForm.x_start" size="mini" placeholder="例如: D07" />
        </div>
        <div>
          <label class="m-lbl">X軸終點 (單條請填同上)</label>
          <el-input v-model="ruleForm.x_end" size="mini" placeholder="留空即代表單條" />
        </div>
        <div>
          <label class="m-lbl">Y軸起點 (座)</label>
          <el-input v-model="ruleForm.y_start" size="mini" placeholder="059" />
        </div>
        <div>
          <label class="m-lbl">Y軸終點 (座)</label>
          <el-input v-model="ruleForm.y_end" size="mini" placeholder="065" />
        </div>
        <div>
          <label class="m-lbl">層別起點</label>
          <el-input v-model="ruleForm.layer_start" size="mini" placeholder="A" />
        </div>
        <div>
          <label class="m-lbl">層別終點</label>
          <el-input v-model="ruleForm.layer_end" size="mini" placeholder="Z" />
        </div>

        <!-- 🗄️ 層架規格與格數自動換算區塊 -->
        <div class="rack-calc-box" style="grid-column: span 2;">
          <div class="row-between" style="margin-bottom: 6px;">
            <span style="font-size: 12px; font-weight: bold; color: #38bdf8;">
              🗄️ 層架規格與格數自動換算（自動帶入儲位結構定義之單格才數）
            </span>
            <el-checkbox v-model="ruleForm.hasSubRack" size="mini" @change="onToggleRuleFormSubRack">
              ＋混合副層架（如 B/C 層紙抽）
            </el-checkbox>
          </div>

          <div style="display: grid; grid-template-columns: 1.4fr 1fr 1.1fr; gap: 8px; align-items: end;">
            <div>
              <label class="m-lbl">主儲位類型：</label>
              <el-select
                v-model="ruleForm.storage_type"
                filterable
                allow-create
                clearable
                size="mini"
                placeholder="選擇儲位類型..."
                style="width: 100%;"
                @change="recalcRuleFormCubicFeet"
              >
                <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
              </el-select>
            </div>
            <div>
              <label class="m-lbl">主格數 (板/格)：</label>
              <el-input-number
                v-model="ruleForm.rack_grid_count"
                :min="0"
                :max="9999"
                :step="1"
                size="mini"
                style="width: 100%;"
                @change="recalcRuleFormCubicFeet"
              />
            </div>
            <div class="unit-cf-hint">
              單格：<strong>{{ ruleFormMainUnitCf > 0 ? `${ruleFormMainUnitCf} 才` : '未定義' }}</strong>
              <span v-if="ruleFormMainUnitCf > 0 && ruleForm.rack_grid_count > 0">
                = <strong>{{ Number((ruleFormMainUnitCf * ruleForm.rack_grid_count).toFixed(1)) }} 才</strong>
              </span>
            </div>
          </div>

          <div v-if="ruleForm.hasSubRack" style="display: grid; grid-template-columns: 1.4fr 1fr 1.1fr; gap: 8px; align-items: end; margin-top: 8px; padding-top: 8px; border-top: 1px dashed #334155;">
            <div>
              <label class="m-lbl">混合副儲位類型（如紙抽）：</label>
              <el-select
                v-model="ruleForm.sub_storage_type"
                filterable
                allow-create
                clearable
                size="mini"
                placeholder="選擇副儲位類型..."
                style="width: 100%;"
                @change="recalcRuleFormCubicFeet"
              >
                <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
              </el-select>
            </div>
            <div>
              <label class="m-lbl">副格數 (板/格)：</label>
              <el-input-number
                v-model="ruleForm.sub_rack_grid_count"
                :min="0"
                :max="9999"
                :step="1"
                size="mini"
                style="width: 100%;"
                @change="recalcRuleFormCubicFeet"
              />
            </div>
            <div class="unit-cf-hint">
              單格：<strong>{{ ruleFormSubUnitCf > 0 ? `${ruleFormSubUnitCf} 才` : '未定義' }}</strong>
              <span v-if="ruleFormSubUnitCf > 0 && ruleForm.sub_rack_grid_count > 0">
                = <strong>{{ Number((ruleFormSubUnitCf * ruleForm.sub_rack_grid_count).toFixed(1)) }} 才</strong>
              </span>
            </div>
          </div>
        </div>

        <div>
          <label class="m-lbl">🏷️ 區域用途屬性</label>
          <el-select v-model="ruleForm.zone_role" size="mini" style="width: 100%;">
            <el-option label="📦 庫區" value="STORAGE" />
            <el-option label="🛒 撿貨區" value="PICK" />
            <el-option label="🔄 庫區+撿貨區" value="BOTH" />
            <el-option label="🚫 關閉中" value="CLOSED" />
          </el-select>
        </div>
        <div>
          <label class="m-lbl">📐 設定存放才數上限 (才｜填格數自動算，亦可微調)</label>
          <el-input-number
            v-model="ruleForm.max_cubic_feet"
            :min="0"
            :max="99999"
            :step="5"
            :precision="1"
            size="mini"
            style="width: 100%;"
          />
        </div>
        <div>
          <label class="m-lbl">📏 層架長度 (公尺)</label>
          <el-input-number
            v-model="ruleForm.rack_length_m"
            :min="0.5"
            :max="200"
            :step="0.5"
            size="mini"
            style="width: 100%;"
          />
        </div>
        <div>
          <label class="m-lbl">① 第一順位｜允許借 / 採</label>
          <el-select v-model="ruleForm.allowed_trade" size="mini" style="width: 100%;">
            <el-option label="借採皆可" value="ALL" />
            <el-option label="僅限「借」" value="借" />
            <el-option label="僅限「採」" value="採" />
          </el-select>
        </div>
        <div style="grid-column: span 2;">
          <label class="m-lbl">② 第二順位｜主條件類別</label>
          <el-select
            v-model="ruleForm.target_type"
            size="mini"
            style="width: 100%;"
            @change="ruleForm.allowed_targets = []"
          >
            <el-option label="不限（跳過第二順位）" value="NONE" />
            <el-option label="① 商品ID**區（專區優先）" value="GROUP" />
            <el-option label="② 區名（帶區編）" value="ZONE" />
            <el-option label="③ 大區名（帶大區編）" value="CAT" />
          </el-select>
        </div>

        <!-- 第二順位下拉選單 ＋ 展開完整可管理標籤池 -->
        <div style="grid-column: span 2;">
          <label class="m-lbl">② 第二順位｜新增子條件明細（可搜尋多選）：</label>
          <el-select
            v-model="ruleForm.allowed_targets"
            :disabled="ruleForm.target_type === 'NONE'"
            multiple
            collapse-tags
            filterable
            size="mini"
            :placeholder="ruleForm.target_type === 'NONE' ? '請先於上方選擇主條件' : '請搜尋並勾選要加入的條件...'"
            style="width: 100%;"
          >
            <el-option
              v-for="opt in getSubOptionsByType(ruleForm.target_type)"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>

          <div v-if="ruleForm.target_type !== 'NONE'" class="selected-tag-pool">
            <div class="tag-pool-header">
              <span>📋 已選取條件清單（共 <strong>{{ ruleForm.allowed_targets.length }}</strong> 項，點 × 可單獨移除）</span>
              <button
                v-if="ruleForm.allowed_targets.length > 0"
                type="button"
                class="clear-pool-btn"
                @click="ruleForm.allowed_targets = []"
              >
                🗑️ 全部清空
              </button>
            </div>
            <div v-if="ruleForm.allowed_targets.length === 0" class="text-dim" style="font-size: 11px; padding: 6px 0;">
              尚未選取任何條件（代表此順位不限制）
            </div>
            <div v-else class="tag-pool-items">
              <span
                v-for="(tok, tIdx) in ruleForm.allowed_targets"
                :key="tok"
                class="removable-chip"
                :class="getTargetChipClass(tok)"
              >
                <span>{{ formatTargetToken(tok) }}</span>
                <button
                  type="button"
                  class="chip-remove-x"
                  title="移除此項"
                  @click="ruleForm.allowed_targets.splice(tIdx, 1)"
                >
                  ×
                </button>
              </span>
            </div>
          </div>
        </div>

        <div>
          <label class="m-lbl">③ 第三順位｜允許材積判斷（可多選）</label>
          <el-select v-model="ruleForm.allowed_volumes" multiple collapse-tags size="mini" placeholder="不限材積" style="width: 100%;">
            <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
          </el-select>
        </div>
        <div>
          <label class="m-lbl">④ 第四順位｜允許月銷量級距（可多選）</label>
          <el-select v-model="ruleForm.allowed_sales_tiers" multiple collapse-tags size="mini" placeholder="不限月銷級距" style="width: 100%;">
            <el-option :label="`A級爆品 (≥${modeSettings.tierA_min})`" value="A" />
            <el-option :label="`B級常銷 (${modeSettings.tierB_min}~${modeSettings.tierA_min - 1})`" value="B" />
            <el-option :label="`C級慢銷 (${modeSettings.tierC_min}~${modeSettings.tierB_min - 1})`" value="C" />
            <el-option label="D級滯銷 (0)" value="D" />
          </el-select>
        </div>
      </div>
      <template #footer>
        <el-button size="mini" @click="showRuleModal = false">取消</el-button>
        <el-button size="mini" type="primary" @click="submitRuleForm">儲存並套用</el-button>
      </template>
    </el-dialog>

    <!-- Modal 2: 規則總表勾選批次編輯（選項動態顯示目前設定值） -->
    <el-dialog
      v-model="showTableBatchModal"
      :title="`⚡ 批次修改已勾選的 ${selectedRuleIds.length} 條規則`"
      width="620px"
      top="3vh"
      append-to-body
      class="dark-dialog"
    >
      <div style="display: flex; flex-direction: column; gap: 10px;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <div>
            <label class="m-lbl">📍 所屬分區 (A~D)：</label>
            <el-select v-model="tableBatchForm.area" size="mini" style="width: 100%;">
              <el-option :label="`（維持原設定：${selectedTableRulesCurrentSummary.area}）`" value="KEEP" />
              <el-option label="A區" value="A" />
              <el-option label="B區" value="B" />
              <el-option label="C區" value="C" />
              <el-option label="D區" value="D" />
            </el-select>
          </div>
          <div>
            <label class="m-lbl">🗄️ 主儲位類型：</label>
            <el-select v-model="tableBatchForm.storage_type" filterable allow-create size="mini" style="width: 100%;">
              <el-option :label="`（維持原設定：${selectedTableRulesCurrentSummary.storage_type}）`" value="KEEP" />
              <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
            </el-select>
          </div>
        </div>

        <!-- 批次填寫格數自動換算才數 -->
        <div class="rack-calc-box">
          <div class="row-between" style="margin-bottom: 6px;">
            <el-checkbox v-model="tableBatchForm.applyGridCounts" size="mini">
              <strong>📐 依「格數 (板數)」自動換算才數上限</strong>
            </el-checkbox>
            <el-checkbox v-if="tableBatchForm.applyGridCounts" v-model="tableBatchForm.hasSubRack" size="mini">
              ＋混合副層架（紙抽）
            </el-checkbox>
          </div>
          <div v-if="tableBatchForm.applyGridCounts" style="display: grid; grid-template-columns: 1fr 1.3fr; gap: 8px;">
            <div>
              <label class="m-lbl">主層架格數 (板)：</label>
              <el-input-number v-model="tableBatchForm.rack_grid_count" :min="0" :max="9999" size="mini" style="width: 100%;" />
            </div>
            <div v-if="tableBatchForm.hasSubRack" style="display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 6px;">
              <div>
                <label class="m-lbl">副層架類型：</label>
                <el-select v-model="tableBatchForm.sub_storage_type" filterable allow-create size="mini" style="width: 100%;">
                  <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
                </el-select>
              </div>
              <div>
                <label class="m-lbl">副格數：</label>
                <el-input-number v-model="tableBatchForm.sub_rack_grid_count" :min="0" :max="9999" size="mini" style="width: 100%;" />
              </div>
            </div>
          </div>
        </div>

        <div>
          <label class="m-lbl">🏷️ 區域用途屬性：</label>
          <el-select v-model="tableBatchForm.zone_role" size="mini" style="width: 100%;">
            <el-option :label="`（維持原設定：${selectedTableRulesCurrentSummary.zone_role}）`" value="KEEP" />
            <el-option label="🛒 撿貨區" value="PICK" />
            <el-option label="📦 庫區" value="STORAGE" />
            <el-option label="🔄 庫區+撿貨區" value="BOTH" />
            <el-option label="🚫 關閉中" value="CLOSED" />
          </el-select>
        </div>
        <div v-if="!tableBatchForm.applyGridCounts">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <label class="m-lbl">📐 手動設定存放才數上限（目前：{{ selectedTableRulesCurrentSummary.max_cubic_feet }}）：</label>
            <el-checkbox v-model="tableBatchForm.applyMaxCubicFeet" size="mini">套用此才數</el-checkbox>
          </div>
          <el-input-number
            v-model="tableBatchForm.max_cubic_feet"
            :disabled="!tableBatchForm.applyMaxCubicFeet"
            :min="0"
            :max="99999"
            :step="5"
            :precision="1"
            size="mini"
            style="width: 100%;"
          />
        </div>
        <div>
          <label class="m-lbl">① 第一順位｜允許借 / 採：</label>
          <el-select v-model="tableBatchForm.allowed_trade" size="mini" style="width: 100%;">
            <el-option :label="`（維持原設定：${selectedTableRulesCurrentSummary.allowed_trade}）`" value="KEEP" />
            <el-option label="借採皆可" value="ALL" />
            <el-option label="僅限「借」" value="借" />
            <el-option label="僅限「採」" value="採" />
          </el-select>
        </div>
        <div>
          <label class="m-lbl">② 第二順位｜主條件類別：</label>
          <el-select
            v-model="tableBatchForm.target_type"
            size="mini"
            style="width: 100%;"
            @change="tableBatchForm.allowed_targets = []"
          >
            <el-option :label="`（維持原設定：${selectedTableRulesCurrentSummary.targets}）`" value="KEEP" />
            <el-option label="清除為不限" value="NONE" />
            <el-option label="① 商品ID**區（專區優先）" value="GROUP" />
            <el-option label="② 區名（帶區編）" value="ZONE" />
            <el-option label="③ 大區名（帶大區編）" value="CAT" />
          </el-select>
        </div>
        <div v-if="['GROUP', 'ZONE', 'CAT'].includes(tableBatchForm.target_type)">
          <label class="m-lbl">② 第二順位｜子條件明細（可多選）：</label>
          <el-select
            v-model="tableBatchForm.allowed_targets"
            multiple
            collapse-tags
            filterable
            size="mini"
            :placeholder="`請搜尋並多選${targetTypeLabelMap[tableBatchForm.target_type]}...`"
            style="width: 100%;"
          >
            <el-option
              v-for="opt in getSubOptionsByType(tableBatchForm.target_type)"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>

          <div class="selected-tag-pool">
            <div class="tag-pool-header">
              <span>📋 已選取批次條件（共 <strong>{{ tableBatchForm.allowed_targets.length }}</strong> 項）</span>
              <button
                v-if="tableBatchForm.allowed_targets.length > 0"
                type="button"
                class="clear-pool-btn"
                @click="tableBatchForm.allowed_targets = []"
              >
                🗑️ 全部清空
              </button>
            </div>
            <div v-if="tableBatchForm.allowed_targets.length > 0" class="tag-pool-items">
              <span
                v-for="(tok, tIdx) in tableBatchForm.allowed_targets"
                :key="tok"
                class="removable-chip"
                :class="getTargetChipClass(tok)"
              >
                <span>{{ formatTargetToken(tok) }}</span>
                <button
                  type="button"
                  class="chip-remove-x"
                  @click="tableBatchForm.allowed_targets.splice(tIdx, 1)"
                >
                  ×
                </button>
              </span>
            </div>
          </div>
        </div>
        <div>
          <div style="display: flex; justify-content: space-between;">
            <label class="m-lbl">③ 第三順位｜允許材積判斷（目前：{{ selectedTableRulesCurrentSummary.volumes }}）：</label>
            <el-checkbox v-model="tableBatchForm.applyVolumes" size="mini">覆蓋材積設定</el-checkbox>
          </div>
          <el-select v-model="tableBatchForm.allowed_volumes" :disabled="!tableBatchForm.applyVolumes" multiple collapse-tags size="mini" style="width: 100%;">
            <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
          </el-select>
        </div>
        <div>
          <div style="display: flex; justify-content: space-between;">
            <label class="m-lbl">④ 第四順位｜允許月銷量級距（目前：{{ selectedTableRulesCurrentSummary.tiers }}）：</label>
            <el-checkbox v-model="tableBatchForm.applyTiers" size="mini">覆蓋月銷設定</el-checkbox>
          </div>
          <el-select v-model="tableBatchForm.allowed_sales_tiers" :disabled="!tableBatchForm.applyTiers" multiple collapse-tags size="mini" style="width: 100%;">
            <el-option :label="`A級爆品 (≥${modeSettings.tierA_min})`" value="A" />
            <el-option :label="`B級常銷 (${modeSettings.tierB_min}~${modeSettings.tierA_min - 1})`" value="B" />
            <el-option :label="`C級慢銷 (${modeSettings.tierC_min}~${modeSettings.tierB_min - 1})`" value="C" />
            <el-option label="D級滯銷 (0)" value="D" />
          </el-select>
        </div>
      </div>
      <template #footer>
        <el-button size="mini" @click="showTableBatchModal = false">取消</el-button>
        <el-button size="mini" type="primary" :loading="batchSaving" @click="submitTableBatchEdit">
          確定批次套用
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as XLSX from 'xlsx'
import { FLOOR_MODULES } from '../../utils/floorLayoutData.js'

export default {
  name: 'StorageRulesTab',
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
  emits: ['refresh'],
  data() {
    return {
      batchSaving: false,
      ruleFloorFilter: [],
      ruleAreaFilter: [],
      ruleStorageTypeFilter: [],
      ruleRoleFilter: [],
      ruleKeyword: '',
      rulePage: 1,
      rulePageSize: 500,
      selectedRuleIds: [],

      floorOptions: ['1F', '2F東', '2F西', '3F', '4F', '6F', '7F', '8F'],
      storageTypeOptions: ['AGV層架', 'AGV層架-紙抽', '重型層架', '重型層架-低', '落地儲位', '自動化板式', '鐵櫃', '中型層架(格)', '小藍格'],
      volumeTypeOptions: ['小材積', '大材積', '超大材'],
      targetTypeLabelMap: { GROUP: '商品ID**區', ZONE: '區編 - 區名', CAT: '大區編 - 大區名' },
      zoneRoleLabelMap: { STORAGE: '庫區', PICK: '撿貨區', BOTH: '庫區+撿貨區', CLOSED: '關閉中' },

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

      targetInspectModal: {
        visible: false,
        title: '',
        tokens: [],
        keyword: '',
        rule: null
      },

      showRuleModal: false,
      showTableBatchModal: false,

      ruleForm: {
        id: null,
        zone_name: '',
        floor: '7F',
        storage_type: 'AGV層架',
        area: '',
        x_start: '',
        x_end: '',
        y_start: '001',
        y_end: '999',
        layer_start: 'A',
        layer_end: 'Z',
        zone_role: 'PICK',
        rack_length_m: 20,
        max_cubic_feet: 0,
        rack_grid_count: 0,
        hasSubRack: false,
        sub_storage_type: 'AGV層架-紙抽',
        sub_rack_grid_count: 0,
        allowed_trade: 'ALL',
        target_type: 'NONE',
        allowed_targets: [],
        allowed_volumes: [],
        allowed_sales_tiers: [],
        enabled: true
      },

      tableBatchForm: {
        area: 'KEEP',
        storage_type: 'KEEP',
        zone_role: 'KEEP',
        applyGridCounts: false,
        rack_grid_count: 0,
        hasSubRack: false,
        sub_storage_type: 'AGV層架-紙抽',
        sub_rack_grid_count: 0,
        applyMaxCubicFeet: false,
        max_cubic_feet: 60,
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
    selectedTableRulesCurrentSummary() {
      const summarize = (vals) => {
        const uniq = Array.from(new Set(vals.map(v => String(v || '').trim()).filter(Boolean)))
        if (uniq.length === 0) return '未設定'
        if (uniq.length === 1) return uniq[0]
        if (uniq.length <= 3) return `混有 ${uniq.join(' / ')}`
        return `混有 ${uniq.slice(0, 3).join(' / ')} 等${uniq.length}種`
      }
      const idSet = this.selectedRuleIdSet
      const list = this.rules.filter(r => idSet.has(r.id))
      return {
        area: summarize(list.map(r => {
          const ar = this.resolveRuleArea(r)
          return ar ? `${ar}區` : '未設分區'
        })),
        storage_type: summarize(list.map(r => r.storage_type || '未設定')),
        zone_role: summarize(list.map(r => this.zoneRoleLabelMap[r.zone_role || 'PICK'] || '撿貨區')),
        max_cubic_feet: summarize(list.map(r => Number(r.max_cubic_feet || 0) > 0 ? `${r.max_cubic_feet}才` : '未設定')),
        allowed_trade: summarize(list.map(r => r.allowed_trade === 'ALL' ? '借採皆可' : `僅限「${r.allowed_trade}」`)),
        targets: summarize(list.map(r => (r.allowed_targets && r.allowed_targets.length > 0) ? r.allowed_targets.map(this.formatTargetToken).join('、') : '不限')),
        volumes: summarize(list.map(r => (r.allowed_volumes && r.allowed_volumes.length > 0) ? r.allowed_volumes.join('、') : '不限')),
        tiers: summarize(list.map(r => (r.allowed_sales_tiers && r.allowed_sales_tiers.length > 0) ? r.allowed_sales_tiers.join('、') + '級' : '不限'))
      }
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
    ruleFormMainUnitCf() {
      return this.lookupUnitCf(this.ruleForm.floor, this.ruleForm.area, this.ruleForm.storage_type)
    },
    ruleFormSubUnitCf() {
      if (!this.ruleForm.hasSubRack) return 0
      return this.lookupUnitCf(this.ruleForm.floor, this.ruleForm.area, this.ruleForm.sub_storage_type)
    },
    filteredRules() {
      const kw = this.ruleKeyword.trim().toLowerCase()
      return this.rules.filter(r => {
        const okFloor = this.ruleFloorFilter.length === 0 || this.ruleFloorFilter.includes(r.floor)
        const okArea = this.ruleAreaFilter.length === 0 || this.ruleAreaFilter.includes(this.resolveRuleArea(r))
        const okSt = this.ruleStorageTypeFilter.length === 0 ||
          this.ruleStorageTypeFilter.includes(r.storage_type || '') ||
          this.ruleStorageTypeFilter.includes(r.sub_storage_type || '')
        const okRole = this.ruleRoleFilter.length === 0 || this.ruleRoleFilter.includes(r.zone_role || 'PICK')
        const okKw = !kw ||
          r.zone_name.toLowerCase().includes(kw) ||
          r.x_start.toLowerCase().includes(kw) ||
          r.x_end.toLowerCase().includes(kw) ||
          (r.storage_type || '').toLowerCase().includes(kw) ||
          (r.allowed_targets || []).some(t => this.formatTargetToken(t).toLowerCase().includes(kw))
        return okFloor && okArea && okSt && okRole && okKw
      })
    },
    paginatedRules() {
      const start = (this.rulePage - 1) * this.rulePageSize
      return this.filteredRules.slice(start, start + this.rulePageSize)
    },
    selectedRuleIdSet() {
      return new Set(this.selectedRuleIds)
    },
    hasSlotReport() {
      return Boolean(this.report?.bySlot && Object.keys(this.report.bySlot).length > 0)
    },
    paginatedRuleRows() {
      const hasSlot = this.hasSlotReport
      return this.paginatedRules.map(r => ({
        raw: r,
        area: this.resolveRuleArea(r),
        isLocked: this.isRuleLocked(r),
        metric: this.getRuleCubicMetric(r, hasSlot),
        prefixSummary: (r.allowed_targets && r.allowed_targets.length > 2)
          ? this.summarizeTargetPrefixes(r.allowed_targets)
          : ''
      }))
    },
    isAllPageRulesSelected() {
      const unlockedPageRules = this.paginatedRules.filter(r => !this.isRuleLocked(r))
      return unlockedPageRules.length > 0 && unlockedPageRules.every(r => this.selectedRuleIdSet.has(r.id))
    },
    groupedInspectTargets() {
      const kw = (this.targetInspectModal.keyword || '').trim().toLowerCase()
      const catNameMap = new Map()
      ;(this.lookupOptions.categories || []).forEach(c => {
        if (c.cat_code) catNameMap.set(c.cat_code, c.cat_name)
      })

      const groups = new Map()
      for (const tok of this.targetInspectModal.tokens) {
        const formatted = this.formatTargetToken(tok)
        if (kw && !formatted.toLowerCase().includes(kw) && !tok.toLowerCase().includes(kw)) continue

        let groupTitle = '其他條件'
        if (tok.startsWith('GROUP:')) {
          groupTitle = '🏷️ 商品ID專區'
        } else if (tok.startsWith('ZONE:')) {
          const code = tok.slice(5).split('|')[0] || ''
          const prefix = code.slice(0, 2)
          const cName = catNameMap.get(prefix)
          groupTitle = prefix ? `📦 大區 ${prefix}${cName ? '-' + cName : ''} 旗下小區` : '📦 指定小區'
        } else if (tok.startsWith('CAT:')) {
          groupTitle = '🗂️ 指定大區'
        }

        if (!groups.has(groupTitle)) groups.set(groupTitle, [])
        groups.get(groupTitle).push(tok)
      }

      return Array.from(groups.entries()).map(([groupTitle, items]) => ({ groupTitle, items }))
    }
  },
  methods: {
    // 依據規則的樓層、分區(A~D)與區域用途(PICK/STORAGE/BOTH)，比對平面圖是否已開啟防異動鎖定
    isRuleLocked(r) {
      if (!r || !this.zoneLocks) return false
      const fl = String(r.floor || '').trim()
      const baseFl = fl.startsWith('2F') ? '2F' : fl
      const mod = FLOOR_MODULES[baseFl]
      if (!mod || !Array.isArray(mod.zones)) return false

      const ruleArea = this.resolveRuleArea(r)
      const role = r.zone_role || 'PICK'

      const matchingZones = mod.zones.filter(z => {
        if (z.ruleFloor && z.ruleFloor !== fl && z.ruleFloor !== baseFl) return false
        const zParts = String(z.id || '').split('-')
        const zArea = zParts.find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''
        if (zArea && ruleArea && zArea !== ruleArea) return false

        if (z.defaultRole === 'PICK') {
          return role === 'PICK' || role === 'BOTH'
        }
        if (z.defaultRole === 'STORAGE') {
          return role === 'STORAGE' || role === 'BOTH'
        }
        return true
      })

      return matchingZones.some(z => Boolean(this.zoneLocks[z.id]))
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
    async openSegmentItemsModal(rule) {
      const xRangeStr = rule.x_start === rule.x_end ? rule.x_start : `${rule.x_start}~${rule.x_end}`
      this.segmentItemsModal = {
        visible: true,
        loading: true,
        title: `${rule.floor} - ${rule.zone_name} (${xRangeStr}｜${rule.y_start}~${rule.y_end}座 ${rule.layer_start}~${rule.layer_end}層)`,
        keyword: '',
        onlyFifoMixed: false,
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
            floor: rule.floor,
            x_start: rule.x_start,
            x_end: rule.x_end || rule.x_start,
            y_start: rule.y_start || '001',
            y_end: rule.y_end || '999',
            layer_start: rule.layer_start || 'A',
            layer_end: rule.layer_end || 'Z'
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
    recalcRuleFormCubicFeet() {
      const mGrids = Math.max(0, Number(this.ruleForm.rack_grid_count || 0))
      const sGrids = this.ruleForm.hasSubRack ? Math.max(0, Number(this.ruleForm.sub_rack_grid_count || 0)) : 0
      if (mGrids <= 0 && sGrids <= 0) return
      const total = Number((mGrids * this.ruleFormMainUnitCf + sGrids * this.ruleFormSubUnitCf).toFixed(1))
      if (total > 0) this.ruleForm.max_cubic_feet = total
    },
    onToggleRuleFormSubRack(val) {
      if (val && !this.ruleForm.sub_storage_type) {
        this.ruleForm.sub_storage_type = 'AGV層架-紙抽'
      }
      this.recalcRuleFormCubicFeet()
    },
    expandXRange(xStart, xEnd) {
      const s = String(xStart || '').trim().toUpperCase()
      const e = String(xEnd || '').trim().toUpperCase()
      if (!s || !e || s === e) return [s]
      const ms = s.match(/^([A-Z]+)(\d+)$/)
      const me = e.match(/^([A-Z]+)(\d+)$/)
      if (ms && me && ms[1] === me[1]) {
        const prefix = ms[1]
        const padLen = ms[2].length
        const n1 = parseInt(ms[2], 10)
        const n2 = parseInt(me[2], 10)
        const step = n1 <= n2 ? 1 : -1
        const list = []
        for (let n = n1; step > 0 ? n <= n2 : n >= n2; n += step) {
          list.push(`${prefix}${String(n).padStart(padLen, '0')}`)
          if (list.length > 200) break
        }
        return list
      }
      return [s, e]
    },
    evaluateCubicHealth(usedCf, maxCf) {
      const used = Number(usedCf || 0)
      const cap = Number(maxCf || 0)
      if (cap <= 0) return { pct: 0, label: '⚪ 未設定才數上限', badgeClass: 'health-unset' }
      const lowMax = Number(this.modeSettings.health_low_max ?? 40)
      const tightMin = Number(this.modeSettings.health_tight_min ?? 85)
      const overloadMin = Number(this.modeSettings.health_overload_min ?? 100)
      const pct = Number(((used / cap) * 100).toFixed(1))
      if (pct > overloadMin) return { pct, label: `🔴 超載 (${pct}%)`, badgeClass: 'health-overload' }
      if (pct >= tightMin) return { pct, label: `🟠 緊繃 (${pct}%)`, badgeClass: 'health-tight' }
      if (pct >= lowMax) return { pct, label: `🟢 健康 (${pct}%)`, badgeClass: 'health-ok' }
      return { pct, label: `🟡 偏低 (${pct}%)`, badgeClass: 'health-low' }
    },
    getRuleCubicMetric(r, hasSlot) {
      const fl = String(r.floor || '').trim()
      const baseFl = fl.startsWith('2F') ? '2F' : fl
      const xList = this.expandXRange(r.x_start, r.x_end)
      const y1 = Math.min(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10))
      const y2 = Math.max(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10))
      const rawL1 = String(r.layer_start || 'A').trim().toUpperCase()
      const rawL2 = String(r.layer_end || 'Z').trim().toUpperCase()
      const lStart = rawL1 <= rawL2 ? rawL1 : rawL2
      const lEnd = rawL1 <= rawL2 ? rawL2 : rawL1
      const hasLayerFilter = !(lStart === 'A' && lEnd === 'Z')

      const bySlot = this.report.bySlot || {}
      const byXRow = this.report.byXRow || {}

      let usedCf = 0
      if (hasSlot && (y2 - y1 < 900 || hasLayerFilter)) {
        const yMin = Math.max(1, y1)
        const yMax = Math.min(200, y2)
        xList.forEach(xCode => {
          for (let y = yMin; y <= yMax; y++) {
            const st = bySlot[`${baseFl}|${xCode}|${y}`]
            if (!st) continue
            if (hasLayerFilter && st.layerCf) {
              Object.entries(st.layerCf).forEach(([lc, lcf]) => {
                if (lc >= lStart && lc <= lEnd) usedCf += Number(lcf || 0)
              })
            } else {
              usedCf += Number(st.usedCf || 0)
            }
          }
        })
      } else {
        xList.forEach(xCode => {
          const st = byXRow[`${baseFl}|${xCode}`]
          if (st) usedCf += Number(st.usedCf || 0)
        })
      }
      usedCf = Number(usedCf.toFixed(2))
      return { usedCf, health: this.evaluateCubicHealth(usedCf, r.max_cubic_feet) }
    },
    summarizeTargetPrefixes(tokens) {
      const prefixes = new Set()
      for (const tok of tokens) {
        if (tok.startsWith('GROUP:')) prefixes.add('專區')
        else if (tok.startsWith('ZONE:')) {
          const code = tok.slice(5).split('|')[0] || ''
          if (code.length >= 2) prefixes.add(code.slice(0, 2))
        } else if (tok.startsWith('CAT:')) {
          const code = tok.slice(4).split('|')[0] || ''
          if (code) prefixes.add(code)
        }
      }
      const arr = Array.from(prefixes)
      if (arr.length === 0) return '點擊檢視'
      if (arr.length <= 3) return `含 ${arr.join('、')}`
      return `含 ${arr.slice(0, 3).join('、')} 等`
    },
    openTargetInspectModal(rule) {
      this.targetInspectModal = {
        visible: true,
        title: `${rule.floor} - ${rule.zone_name} (${rule.x_start})`,
        tokens: [...(rule.allowed_targets || [])],
        keyword: '',
        rule
      }
    },
    openEditFromInspect() {
      const r = this.targetInspectModal.rule
      this.targetInspectModal.visible = false
      if (r && !this.isRuleLocked(r)) this.openEditRuleModal(r)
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
    getTargetChipClass(token) {
      const str = String(token || '')
      if (str.startsWith('GROUP:')) return 'chip-group'
      if (str.startsWith('ZONE:')) return 'chip-zone'
      return ''
    },
    resolveRuleArea(r) {
      if (r.area && ['A', 'B', 'C', 'D'].includes(String(r.area).trim().toUpperCase())) return String(r.area).trim().toUpperCase()
      const zn = String(r.zone_name || '')
      const m1 = zn.match(/([A-D])區/)
      if (m1) return m1[1]
      const m2 = zn.match(/80(?:C2|F3|H4)([A-D])/)
      if (m2) return m2[1]
      const xs = String(r.x_start || '')
      const m3 = xs.match(/^(?:C2|F3|H4)([A-D])/)
      if (m3) return m3[1]
      return ''
    },
    toggleSelectAllPageRules(e) {
      const checked = e.target.checked
      const unlockedPageIds = this.paginatedRules.filter(r => !this.isRuleLocked(r)).map(r => r.id)
      if (checked) this.selectedRuleIds = Array.from(new Set([...this.selectedRuleIds, ...unlockedPageIds]))
      else {
        const pageSet = new Set(unlockedPageIds)
        this.selectedRuleIds = this.selectedRuleIds.filter(id => !pageSet.has(id))
      }
    },
    openNewRuleModal() {
      this.ruleForm = {
        id: null,
        zone_name: '',
        floor: '7F',
        storage_type: 'AGV層架',
        area: 'A',
        x_start: '',
        x_end: '',
        y_start: '001',
        y_end: '999',
        layer_start: 'A',
        layer_end: 'Z',
        zone_role: 'PICK',
        rack_length_m: 20,
        max_cubic_feet: 0,
        rack_grid_count: 0,
        hasSubRack: false,
        sub_storage_type: 'AGV層架-紙抽',
        sub_rack_grid_count: 0,
        allowed_trade: 'ALL',
        target_type: 'NONE',
        allowed_targets: [],
        allowed_volumes: [],
        allowed_sales_tiers: [],
        enabled: true
      }
      this.showRuleModal = true
    },
    openEditRuleModal(r) {
      if (this.isRuleLocked(r)) {
        return ElMessage.warning('🔒 本區已於平面圖開啟「防異動鎖定」，若需修改請先至平面圖解鎖！')
      }
      const targets = [...(r.allowed_targets || [])]
      const hasSub = Boolean(r.sub_storage_type && Number(r.sub_rack_grid_count || 0) > 0)
      this.ruleForm = {
        ...r,
        area: this.resolveRuleArea(r),
        storage_type: r.storage_type || '',
        zone_role: r.zone_role || 'PICK',
        rack_length_m: Number(r.rack_length_m || 20),
        max_cubic_feet: Number(r.max_cubic_feet || 0),
        rack_grid_count: Number(r.rack_grid_count || 0),
        hasSubRack: hasSub,
        sub_storage_type: r.sub_storage_type || 'AGV層架-紙抽',
        sub_rack_grid_count: Number(r.sub_rack_grid_count || 0),
        target_type: this.detectTargetType(targets),
        allowed_targets: targets,
        allowed_volumes: [...(r.allowed_volumes || [])],
        allowed_sales_tiers: [...(r.allowed_sales_tiers || [])]
      }
      this.showRuleModal = true
    },
    async submitRuleForm() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可修改儲位規則')
      if (!this.ruleForm.zone_name || !this.ruleForm.x_start) return ElMessage.warning('請填寫區域名稱與 X 軸排號！')
      if (this.isRuleLocked(this.ruleForm)) {
        return ElMessage.warning('🔒 目標樓層分區已於平面圖開啟「防異動鎖定」，無法新增或修改！')
      }
      const payload = {
        ...this.ruleForm,
        x_end: this.ruleForm.x_end || this.ruleForm.x_start,
        sub_storage_type: this.ruleForm.hasSubRack ? (this.ruleForm.sub_storage_type || '') : '',
        sub_rack_grid_count: this.ruleForm.hasSubRack ? Number(this.ruleForm.sub_rack_grid_count || 0) : 0,
        allowed_targets: this.ruleForm.target_type === 'NONE' ? [] : [...(this.ruleForm.allowed_targets || [])]
      }
      try {
        await axios.post('/api/storage-accuracy/rules/save', { rule: payload }, this.adminHeaders)
        this.showRuleModal = false
        this.$emit('refresh')
        ElMessage.success('🎉 已儲存儲位規則並同步更新平面圖！')
      } catch (e) {
        ElMessage.error('儲存規則失敗：' + (e.response?.data?.message || e.message))
      }
    },
    openTableBatchModal() {
      const idSet = this.selectedRuleIdSet
      const lockedCnt = this.rules.filter(r => idSet.has(r.id) && this.isRuleLocked(r)).length
      if (lockedCnt > 0) {
        return ElMessage.warning(`🔒 已勾選項目中包含 ${lockedCnt} 條已上鎖分區的規則，請先取消勾選或至平面圖解鎖！`)
      }
      this.tableBatchForm = {
        area: 'KEEP',
        storage_type: 'KEEP',
        zone_role: 'KEEP',
        applyGridCounts: false,
        rack_grid_count: 0,
        hasSubRack: false,
        sub_storage_type: 'AGV層架-紙抽',
        sub_rack_grid_count: 0,
        applyMaxCubicFeet: false,
        max_cubic_feet: 60,
        allowed_trade: 'KEEP',
        target_type: 'KEEP',
        allowed_targets: [],
        applyVolumes: false,
        allowed_volumes: [],
        applyTiers: false,
        allowed_sales_tiers: []
      }
      this.showTableBatchModal = true
    },
    async submitTableBatchEdit() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可修改儲位規則')
      const f = this.tableBatchForm
      if (f.area === 'KEEP' && f.storage_type === 'KEEP' && f.zone_role === 'KEEP' && !f.applyGridCounts && !f.applyMaxCubicFeet && f.allowed_trade === 'KEEP' && f.target_type === 'KEEP' && !f.applyVolumes && !f.applyTiers) {
        return ElMessage.warning('請至少選擇一項要修改的屬性！')
      }
      this.batchSaving = true
      try {
        const idSet = this.selectedRuleIdSet
        const targets = this.rules.filter(r => idSet.has(r.id) && !this.isRuleLocked(r))
        const payloads = targets.map(r => {
          const copy = { ...r }
          if (f.area !== 'KEEP') copy.area = f.area
          if (f.storage_type !== 'KEEP') copy.storage_type = f.storage_type
          if (f.zone_role !== 'KEEP') copy.zone_role = f.zone_role
          if (f.applyGridCounts) {
            copy.rack_grid_count = Number(f.rack_grid_count || 0)
            copy.sub_storage_type = f.hasSubRack ? (f.sub_storage_type || '') : ''
            copy.sub_rack_grid_count = f.hasSubRack ? Number(f.sub_rack_grid_count || 0) : 0
          } else if (f.applyMaxCubicFeet) {
            copy.rack_grid_count = 0
            copy.sub_storage_type = ''
            copy.sub_rack_grid_count = 0
            copy.max_cubic_feet = f.max_cubic_feet
          }
          if (f.allowed_trade !== 'KEEP') copy.allowed_trade = f.allowed_trade
          if (f.target_type === 'NONE') copy.allowed_targets = []
          else if (['GROUP', 'ZONE', 'CAT'].includes(f.target_type)) copy.allowed_targets = [...f.allowed_targets]
          if (f.applyVolumes) copy.allowed_volumes = [...f.allowed_volumes]
          if (f.applyTiers) copy.allowed_sales_tiers = [...f.allowed_sales_tiers]
          return copy
        })

        for (let i = 0; i < payloads.length; i += 10) {
          const chunk = payloads.slice(i, i + 10)
          await Promise.all(chunk.map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.adminHeaders)))
        }

        this.showTableBatchModal = false
        this.selectedRuleIds = []
        this.$emit('refresh')
        ElMessage.success(`🎉 已批次更新 ${payloads.length} 條規則！`)
      } catch (e) {
        ElMessage.error('批次更新失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.batchSaving = false
      }
    },
    batchDeleteSelectedRules() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可批次刪除規則')
      const idSet = this.selectedRuleIdSet
      const deletableIds = this.rules.filter(r => idSet.has(r.id) && !this.isRuleLocked(r)).map(r => r.id)
      const count = deletableIds.length
      if (count === 0) return ElMessage.warning('🔒 所選規則皆位於已上鎖保護分區，無法刪除！')
      ElMessageBox.confirm(`確定要永久刪除已勾選的 ${count} 條儲位規則嗎？此操作無法復原。`, '批次刪除規則確認', {
        confirmButtonText: `確定刪除 (${count} 條)`,
        cancelButtonText: '取消',
        type: 'warning'
      }).then(async () => {
        this.batchSaving = true
        try {
          const res = await axios.post('/api/storage-accuracy/rules/batch-delete', { ids: deletableIds }, this.adminHeaders)
          if (res.data?.success) {
            this.selectedRuleIds = []
            this.$emit('refresh')
            ElMessage.success(res.data.message || `🗑️ 已成功刪除 ${count} 條規則！`)
          }
        } catch (e) {
          ElMessage.error('批次刪除失敗：' + (e.response?.data?.message || e.message))
        } finally {
          this.batchSaving = false
        }
      }).catch(() => {})
    },
    async expandSingleRangeRule(rule) {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可操作')
      if (this.isRuleLocked(rule)) return ElMessage.warning('🔒 本區已於平面圖開啟防異動鎖定，無法展開！')
      try {
        const res = await axios.post('/api/storage-accuracy/rules/expand', { ruleId: rule.id }, this.adminHeaders)
        if (res.data?.success) {
          ElMessage.success(res.data.message)
          this.$emit('refresh')
        }
      } catch (e) {
        ElMessage.error('展開失敗：' + (e.response?.data?.message || e.message))
      }
    },
    deleteRule(rule) {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可刪除規則')
      if (this.isRuleLocked(rule)) return ElMessage.warning('🔒 本區已於平面圖開啟防異動鎖定，無法刪除！')
      ElMessageBox.confirm(`確定要刪除「${rule.floor} - ${rule.zone_name} (${rule.x_start})」嗎？`, '刪除規則確認', {
        confirmButtonText: '確定刪除',
        cancelButtonText: '取消',
        type: 'warning'
      }).then(async () => {
        await axios.post('/api/storage-accuracy/rules/delete', { id: rule.id }, this.adminHeaders)
        this.selectedRuleIds = this.selectedRuleIds.filter(id => id !== rule.id)
        this.$emit('refresh')
        ElMessage.success('已刪除該條規則')
      }).catch(() => {})
    },
    triggerCategoryDefExcelInput() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可匯入類別定義')
      if (this.$refs.catDefExcelInput) {
        this.$refs.catDefExcelInput.value = ''
        this.$refs.catDefExcelInput.click()
      }
    },
    async handleCategoryDefExcelImport(e) {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可匯入類別定義')
      const file = e.target.files?.[0]
      if (!file) return
      this.batchSaving = true
      try {
        const buf = await file.arrayBuffer()
        const wb = XLSX.read(buf, { type: 'array' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' })
        const definitions = rows
          .filter(r => r['區編'] || r['大區編'])
          .map(r => ({
            vol: String(r['材積'] || '').trim(),
            floor: String(r['樓層'] || '').trim(),
            zone_id: String(r['區編'] || '').trim(),
            zone_name: String(r['區名'] || '').trim(),
            cat_code: String(r['大區編'] || '').trim(),
            cat_name: String(r['大區名'] || '').trim()
          }))

        if (definitions.length === 0) throw new Error('未讀取到有效的「材積、樓層、區編、區名、大區編、大區名」欄位')

        const res = await axios.post('/api/storage-accuracy/category-definitions/save', { definitions }, this.adminHeaders)
        if (res.data?.success) {
          this.$emit('refresh')
          ElMessage.success(res.data.message)
        }
      } catch (err) {
        ElMessage.error('匯入類別定義 Excel 失敗：' + (err.response?.data?.message || err.message))
      } finally {
        this.batchSaving = false
      }
    },
    exportRulesExcel() {
      const rows = [
        ['規則ID(勿改)', '啟用(1/0)', '樓層', '區(A~D)', '區域名稱', 'X軸起點', 'X軸終點', 'Y軸起點', 'Y軸終點', '層別起點', '層別終點', '儲位類型', '主格數(板)', '混合副儲位類型', '副格數(板)', '區域用途(PICK/STORAGE/BOTH/CLOSED)', '設定存放才數(才)', '層架長度(m)', '允許借採(ALL/借/採)', '第二順位專區/區名/大區代碼', '第三順位材積判斷(逗號分隔)', '第四順位月銷級距(逗號分隔)']
      ]
      this.filteredRules.forEach(r => {
        rows.push([
          r.id || '', r.enabled ? 1 : 0, r.floor, this.resolveRuleArea(r), r.zone_name, r.x_start, r.x_end,
          r.y_start || '001', r.y_end || '999', r.layer_start || 'A', r.layer_end || 'Z',
          r.storage_type || '', Number(r.rack_grid_count || 0), r.sub_storage_type || '', Number(r.sub_rack_grid_count || 0),
          r.zone_role || 'PICK', Number(r.max_cubic_feet || 0), r.rack_length_m || 20,
          r.allowed_trade || 'ALL', (r.allowed_targets || []).join(','), (r.allowed_volumes || []).join(','), (r.allowed_sales_tiers || []).join(',')
        ])
      })
      const ws = XLSX.utils.aoa_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '80庫儲位規則')
      XLSX.writeFile(wb, `80庫儲位規則設定_${new Date().toISOString().slice(0, 10)}.xlsx`)
      ElMessage.success('🎉 已匯出儲位規則 Excel！')
    },
    triggerRuleExcelInput() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可匯入規則')
      if (this.$refs.ruleExcelInput) {
        this.$refs.ruleExcelInput.value = ''
        this.$refs.ruleExcelInput.click()
      }
    },
    async handleRuleExcelImport(e) {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可匯入規則')
      const file = e.target.files?.[0]
      if (!file) return
      this.batchSaving = true
      try {
        const buf = await file.arrayBuffer()
        const wb = XLSX.read(buf, { type: 'array' })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' })
        if (rows.length === 0) throw new Error('Excel 檔案內容為空')

        const allPayloads = rows
          .filter(row => row['樓層'] && row['X軸起點'])
          .map(row => {
            const volsRaw = String(row['第三順位材積判斷(逗號分隔)'] || '').trim()
            const tiersRaw = String(row['第四順位月銷級距(逗號分隔)'] || row['允許月銷級距(逗號分隔)'] || '').trim()
            const targetsRaw = String(row['第二順位專區/區名/大區代碼'] || '').trim()
            return {
              id: row['規則ID(勿改)'] || null,
              enabled: String(row['啟用(1/0)']).trim() !== '0',
              floor: String(row['樓層']).trim(),
              area: String(row['區(A~D)'] || '').trim().toUpperCase(),
              zone_name: String(row['區域名稱'] || `${row['X軸起點']} 排`).trim(),
              x_start: String(row['X軸起點']).trim(),
              x_end: String(row['X軸終點'] || row['X軸起點']).trim(),
              y_start: String(row['Y軸起點'] || '001').trim(),
              y_end: String(row['Y軸終點'] || '999').trim(),
              layer_start: String(row['層別起點'] || 'A').trim(),
              layer_end: String(row['層別終點'] || 'Z').trim(),
              storage_type: String(row['儲位類型'] || '').trim(),
              rack_grid_count: Number(row['主格數(板)'] || 0),
              sub_storage_type: String(row['混合副儲位類型'] || '').trim(),
              sub_rack_grid_count: Number(row['副格數(板)'] || 0),
              zone_role: String(row['區域用途(PICK/STORAGE/BOTH/CLOSED)'] || 'PICK').trim(),
              max_cubic_feet: Number(row['設定存放才數(才)'] || 0),
              rack_length_m: Number(row['層架長度(m)'] || 20),
              allowed_trade: String(row['允許借採(ALL/借/採)'] || 'ALL').trim(),
              allowed_targets: targetsRaw ? targetsRaw.split(/[,，]/).map(s => s.trim()).filter(Boolean) : [],
              allowed_volumes: volsRaw ? volsRaw.split(/[,，]/).map(s => s.trim()).filter(Boolean) : [],
              allowed_sales_tiers: tiersRaw ? tiersRaw.split(/[,，]/).map(s => s.trim()).filter(Boolean) : []
            }
          })

        const payloads = allPayloads.filter(p => !this.isRuleLocked(p))
        const skippedLockedCount = allPayloads.length - payloads.length

        for (let i = 0; i < payloads.length; i += 10) {
          const chunk = payloads.slice(i, i + 10)
          await Promise.all(chunk.map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.adminHeaders)))
        }

        this.$emit('refresh')
        if (skippedLockedCount > 0) {
          ElMessage.warning(`🎉 已更新 ${payloads.length} 條規則（另有 ${skippedLockedCount} 條因所屬分區已開啟「防異動鎖定」而自動略過保護）`)
        } else {
          ElMessage.success(`🎉 成功匯入並更新 ${payloads.length} 條儲位規則！`)
        }
      } catch (err) {
        ElMessage.error('匯入規則 Excel 失敗：' + (err.response?.data?.message || err.message))
      } finally {
        this.batchSaving = false
      }
    }
  }
}
</script>

<style scoped>
.tab-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; overflow: hidden; }
.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.rules-toolbar-card { padding: 8px 12px; flex-shrink: 0; }
.rule-filters, .rule-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rules-table-card { flex: 1; min-height: 0; }

.table-scroll { flex: 1; overflow: auto; }
.dark-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dark-table th { position: sticky; top: 0; z-index: 10; background: #0f172a; color: #cbd5e1; padding: 8px 6px; border-bottom: 1px solid #475569; border-right: 1px solid #334155; white-space: nowrap; }
.dark-table td { padding: 6px 8px; border-bottom: 1px solid #334155; border-right: 1px solid #334155; text-align: center; }
.dark-table tbody tr:hover td { background: rgba(56, 189, 248, 0.08); }
.text-left { text-align: left !important; }
.empty-td { padding: 30px !important; color: #94a3b8; }

.sortable-th { cursor: pointer; user-select: none; }
.sortable-th:hover { background: #1e293b !important; color: #38bdf8 !important; }
.sort-ind { font-size: 10px; color: #38bdf8; margin-left: 2px; }
.copyable-cell { cursor: pointer; text-decoration: underline dotted rgba(148, 163, 184, 0.45); }
.copyable-cell:hover { background: rgba(56, 189, 248, 0.16); }

.closed-rule-row td { background: rgba(239, 68, 68, 0.06) !important; }
.selected-rule-row td { background: rgba(56, 189, 248, 0.12) !important; }
.locked-rule-row td { background: rgba(148, 163, 184, 0.06) !important; }
.locked-rule-badge {
  display: inline-block;
  background: rgba(239, 68, 68, 0.16);
  border: 1px solid rgba(239, 68, 68, 0.45);
  color: #fca5a5;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
}
.status-dot-txt { font-size: 11px; font-weight: bold; }

.cf-inspect-btn {
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #38bdf8;
  font-size: 11.5px;
  font-weight: bold;
  padding: 1px 7px;
  border-radius: 4px;
  cursor: pointer;
}
.cf-inspect-btn:hover {
  background: #0284c7;
  color: #ffffff;
}

.seg-stat-pill {
  background: #1e293b;
  border: 1px solid #334155;
  color: #cbd5e1;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 5px;
}

.rack-calc-box {
  background: #1e293b;
  border: 1px solid #38bdf8;
  border-radius: 6px;
  padding: 9px 10px;
}
.unit-cf-hint {
  font-size: 11.5px;
  color: #fde047;
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid #334155;
  border-radius: 4px;
  padding: 4px 8px;
  white-space: nowrap;
}

.compact-targets-wrap { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.more-targets-btn {
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.5);
  color: #fde047;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
  cursor: pointer;
  white-space: nowrap;
}
.more-targets-btn:hover { background: #eab308; color: #0f172a; }

.grouped-inspect-scroll { max-height: 55vh; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; }
.inspect-group-card { background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 10px; }
.inspect-group-head { font-size: 12.5px; font-weight: bold; color: #38bdf8; margin-bottom: 8px; display: flex; justify-content: space-between; }
.inspect-group-chips { display: flex; flex-wrap: wrap; gap: 5px; }

.selected-tag-pool {
  margin-top: 8px;
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 6px;
  padding: 8px 10px;
}
.tag-pool-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  color: #cbd5e1;
  margin-bottom: 6px;
}
.clear-pool-btn {
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #f87171;
  border-radius: 4px;
  padding: 2px 7px;
  font-size: 11px;
  cursor: pointer;
}
.clear-pool-btn:hover { background: #dc2626; color: #ffffff; }
.tag-pool-items {
  max-height: 135px;
  overflow-y: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding-top: 2px;
}
.removable-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #7dd3fc;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11.5px;
}
.removable-chip.chip-group { background: rgba(250, 204, 21, 0.18); border-color: rgba(250, 204, 21, 0.45); color: #fde047; }
.removable-chip.chip-zone { background: rgba(168, 85, 247, 0.18); border-color: rgba(168, 85, 247, 0.45); color: #d8b4fe; }
.chip-remove-x {
  background: transparent;
  border: none;
  color: inherit;
  font-weight: bold;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  padding: 0 2px;
}
.chip-remove-x:hover { color: #f87171; }

.cat-chip { display: inline-block; background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.35); color: #7dd3fc; padding: 1px 6px; border-radius: 4px; font-size: 11px; }
.cat-chip.chip-group { background: rgba(250, 204, 21, 0.18); border-color: rgba(250, 204, 21, 0.45); color: #fde047; font-weight: bold; }
.cat-chip.chip-zone { background: rgba(168, 85, 247, 0.18); border-color: rgba(168, 85, 247, 0.45); color: #d8b4fe; }

.health-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.health-ok { background: rgba(74, 222, 128, 0.16); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.4); }
.health-low { background: rgba(56, 189, 248, 0.16); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
.health-tight { background: rgba(250, 204, 21, 0.18); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.45); }
.health-overload { background: rgba(239, 68, 68, 0.22); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5); }
.health-unset { background: rgba(148, 163, 184, 0.14); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.3); }

.role-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.role-PICK { background: rgba(74, 222, 128, 0.16); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.35); }
.role-STORAGE { background: rgba(56, 189, 248, 0.16); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.35); }
.role-BOTH { background: rgba(250, 204, 21, 0.16); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.35); }
.role-CLOSED { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.45); }

.stype-badge { display: inline-block; background: rgba(14, 165, 233, 0.16); border: 1px solid rgba(14, 165, 233, 0.4); color: #7dd3fc; padding: 1px 6px; border-radius: 4px; font-size: 11px; white-space: nowrap; }
.stype-sub-badge { display: inline-block; background: rgba(250, 204, 21, 0.14); border: 1px solid rgba(250, 204, 21, 0.4); color: #fde047; padding: 1px 6px; border-radius: 4px; font-size: 10.5px; white-space: nowrap; }
.vol-pill { display: inline-block; background: rgba(45, 212, 191, 0.16); border: 1px solid rgba(45, 212, 191, 0.4); color: #5eead4; padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.area-badge { display: inline-block; background: rgba(168, 85, 247, 0.18); border: 1px solid rgba(168, 85, 247, 0.45); color: #d8b4fe; padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; }

.tier-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; }
.tier-A { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); }
.tier-B { background: rgba(250, 204, 21, 0.2); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.4); }
.tier-C { background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
.tier-D { background: rgba(148, 163, 184, 0.2); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.4); }

.trade-pill { padding: 2px 7px; border-radius: 4px; font-weight: bold; font-size: 11px; }
.pill-borrow { background: rgba(250, 204, 21, 0.2); color: #facc15; }
.pill-buy { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }

.expand-rule-btn { background: rgba(56, 189, 248, 0.15); border: 1px solid #38bdf8; color: #38bdf8; border-radius: 4px; padding: 2px 7px; font-size: 11px; font-weight: bold; cursor: pointer; margin-right: 4px; }
.expand-rule-btn:hover { background: #0284c7; color: #ffffff; }
.del-rule-btn { background: transparent; border: 1px solid #475569; color: #f87171; border-radius: 4px; padding: 2px 7px; font-size: 11px; cursor: pointer; }
.del-rule-btn:hover { background: rgba(248, 113, 113, 0.15); border-color: #f87171; }

.pagination-bar { background: #0f172a; border-top: 1px solid #334155; padding: 6px 12px; display: flex; justify-content: space-between; align-items: center; flex-shrink: 0; }
.modal-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.m-lbl { display: block; font-size: 12px; font-weight: bold; color: #cbd5e1; margin-bottom: 4px; }

.text-blue { color: #38bdf8; }
.text-green { color: #4ade80; }
.text-yellow { color: #facc15; }
.text-red { color: #f87171; }
.text-dim { color: #94a3b8; }
.font-bold { font-weight: bold; }
</style>