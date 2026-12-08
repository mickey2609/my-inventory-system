<!-- frontend/src/views/GeneralAffairsView.vue -->
<template>
  <div class="ga-page dark-bg">
    <!-- ==================== 訪客/現場人員「輸入員編驗證」快速通道 ==================== -->
    <div v-if="isGuestSelfService && !verifiedGuestEmp" class="guest-verify-overlay">
      <div class="guest-verify-card">
        <div class="gv-icon">📎</div>
        <h2>現場文具與耗材領用申請</h2>
        <p class="gv-desc">無需系統帳號密碼，請直接輸入您的「員工編號」驗證身分後即可申請領用文具。</p>

        <el-input
          v-model="guestEmpIdInput"
          placeholder="請輸入員工編號（例如：801854）"
          size="large"
          clearable
          style="margin-bottom: 14px;"
          @keyup.enter="verifyGuestEmpId"
        />

        <el-button
          type="primary"
          size="large"
          style="width: 100%; font-weight: bold;"
          :loading="verifyingGuest"
          @click="verifyGuestEmpId"
        >
          進入文具領用申請
        </el-button>
      </div>
    </div>

    <template v-else>
      <!-- 頂部標題與狀態列 -->
      <div class="ga-header">
        <div class="header-left">
          <span class="header-title">📎 總務文具與耗材設備管理</span>
          <el-tag v-if="verifiedGuestEmp" type="success" effect="dark" round>
            👤 現場領用人：{{ verifiedGuestEmp.full_label }}（{{ verifiedGuestEmp.dept_group || '未設組別' }}）
          </el-tag>
          <template v-else>
            <el-tag v-if="pendingList.length > 0" type="danger" effect="dark" round>
              待發放申請：{{ pendingList.length }} 筆
            </el-tag>
            <el-tag v-else type="success" effect="dark" round>
              ✓ 目前無待發放申請
            </el-tag>
            <el-tag v-if="lowStockCount > 0" type="warning" effect="dark" round>
              ⚠️ 低庫存警戒：{{ lowStockCount }} 項
            </el-tag>
            <el-tag v-if="canManageGA" type="primary" effect="dark" round>
              🛡️ 總務管理權限（{{ issuerName }}）
            </el-tag>
          </template>
        </div>

        <div class="header-right" style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
          <!-- 登入頁「現場文具領用快速入口」全域開關（預設關閉） -->
          <div
            v-if="canManageGA"
            style="display: flex; align-items: center; gap: 6px; background: #0f172a; border: 1px solid #334155; padding: 3px 10px; border-radius: 6px;"
          >
            <span style="font-size: 12px; color: #cbd5e1; font-weight: 600;">登入頁快速入口：</span>
            <el-switch
              v-model="gaQuickEntryEnabled"
              size="small"
              active-text="開啟"
              inactive-text="關閉"
              @change="toggleGaQuickEntry"
            />
          </div>

          <el-button v-if="verifiedGuestEmp" size="small" @click="switchGuestEmp">
            🔄 切換員編
          </el-button>
          <el-button v-if="canManageGA" type="warning" size="small" @click="openOrgImportDialog">
            ⚙️ Excel 匯入組別・班別・領用人
          </el-button>
          <el-button type="primary" size="small" @click="refreshAll" :loading="loading">
            🔄 重新整理
          </el-button>
        </div>
      </div>

      <!-- 主分頁容器 -->
      <div class="ga-main-card">
        <el-tabs v-model="activeTab" type="border-card" class="dark-tabs">
          <!-- ==================== 分頁 1：現場幹部填單申請（最多 10 項・支援電腦表格＋手機卡片） ==================== -->
          <el-tab-pane label="📝 現場領用 / 借用申請" name="apply">
            <div class="dark-notice-bar">
              <span class="notice-icon">ℹ️</span>
              <span>送出申請後系統會先<strong>預扣可用庫存</strong>並建立「待發放」申請單（無可用庫存或超過領用上限無法申請）；每張單據最多可申請 <strong>10 個品項</strong>。</span>
            </div>

            <el-form :model="applyForm" label-position="top" class="dark-form">
              <el-row :gutter="16">
                <el-col :xs="24" :sm="6" :md="5">
                  <el-form-item label="申請日期" required>
                    <el-date-picker
                      v-model="applyForm.apply_date"
                      type="date"
                      value-format="YYYY-MM-DD"
                      style="width: 100%;"
                    />
                  </el-form-item>
                </el-col>
                <el-col :xs="24" :sm="6" :md="5">
                  <el-form-item label="領用組別" required>
                    <el-select
                      v-model="applyForm.dept_group"
                      filterable
                      placeholder="請先選擇組別"
                      style="width: 100%;"
                      @change="onGroupOrShiftChange"
                    >
                      <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
                    </el-select>
                  </el-form-item>
                </el-col>
                <el-col :xs="24" :sm="6" :md="5">
                  <el-form-item label="班別" required>
                    <el-select
                      v-model="applyForm.shift"
                      filterable
                      placeholder="請選擇班別"
                      style="width: 100%;"
                      @change="onGroupOrShiftChange"
                    >
                      <el-option v-for="s in meta.shifts" :key="s" :label="s" :value="s" />
                    </el-select>
                  </el-form-item>
                </el-col>
                <el-col :xs="24" :sm="6" :md="9">
                  <el-form-item label="領用人（選完組別與班別後，從清單選取）" required>
                    <el-select
                      v-model="applyForm.applicant"
                      filterable
                      :disabled="!applyForm.dept_group || !applyForm.shift"
                      :placeholder="applicantPlaceholder"
                      no-data-text="此組別與班別尚無建檔人員"
                      style="width: 100%;"
                    >
                      <el-option
                        v-for="emp in filteredEmployeesByGroupAndShift"
                        :key="emp.emp_id"
                        :label="emp.full_label"
                        :value="emp.full_label"
                      />
                    </el-select>
                  </el-form-item>
                </el-col>
              </el-row>

              <el-row :gutter="16">
                <el-col :span="24">
                  <el-form-item label="整單備註">
                    <el-input v-model="applyForm.remark" placeholder="選填（例如：現場作業補充、活動支援、設備臨時借用說明）" />
                  </el-form-item>
                </el-col>
              </el-row>

              <!-- 工具列：列印申請物品明細 (A5 滿版 16px) ＋ 新增品項（上限 10 列） -->
              <div class="section-toolbar">
                <span class="section-title">📋 申請物品明細（已選 {{ applyForm.items.length }} / 10 項，請先選擇「類別篩選」）</span>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                  <el-button type="info" size="small" @click="printApplySlipA5">
                    🖨️ 列印申請物品明細 (A5)
                  </el-button>
                  <el-button
                    type="success"
                    size="small"
                    :disabled="applyForm.items.length >= 10"
                    @click="addApplyRow"
                  >
                    ➕ 新增一列品項 ({{ applyForm.items.length }}/10)
                  </el-button>
                </div>
              </div>

              <!-- 電腦版：完整明細表格 -->
              <el-table
                v-if="!isMobile"
                :data="applyForm.items"
                border
                size="default"
                style="width: 100%; margin-bottom: 18px;"
              >
                <el-table-column label="類別篩選" width="160">
                  <template #default="{ row }">
                    <el-select
                      v-model="row.categoryFilter"
                      clearable
                      placeholder="請先選類別"
                      style="width: 100%;"
                      @change="onCategoryFilterChange(row)"
                    >
                      <el-option label="A-文具" value="A-文具" />
                      <el-option label="B-雜項" value="B-雜項" />
                      <el-option label="C-設備" value="C-設備" />
                      <el-option label="D-清潔用品" value="D-清潔用品" />
                      <el-option label="E-耗材" value="E-耗材" />
                    </el-select>
                  </template>
                </el-table-column>

                <el-table-column label="品項（無可用庫存品項無法申請）" min-width="350">
                  <template #default="{ row }">
                    <el-select
                      v-model="row.item_code"
                      filterable
                      :disabled="!row.categoryFilter"
                      :placeholder="row.categoryFilter ? `請選擇 ${row.categoryFilter} 品項...` : '請先在左側選擇類別'"
                      no-data-text="此類別目前無品項"
                      style="width: 100%;"
                      @change="(val) => onSelectApplyItem(row, val)"
                    >
                      <el-option
                        v-for="it in filteredItems(row.categoryFilter)"
                        :key="it.item_code"
                        :disabled="getAvailableStock(it.item_code) <= 0"
                        :label="formatItemOptionLabel(it)"
                        :value="it.item_code"
                      />
                    </el-select>
                  </template>
                </el-table-column>

                <el-table-column label="可用庫存 / 上限" width="150" align="center">
                  <template #default="{ row }">
                    <template v-if="row.item_code">
                      <el-tag :type="getEffectiveMaxQty(row.item_code) >= row.qty && getEffectiveMaxQty(row.item_code) > 0 ? 'success' : 'danger'" effect="dark">
                        可用 {{ getAvailableStock(row.item_code) }}
                        <template v-if="getItemMaxLimit(row.item_code) > 0">
                          / 限{{ getItemMaxLimit(row.item_code) }}
                        </template>
                      </el-tag>
                    </template>
                    <span v-else class="text-muted">-</span>
                  </template>
                </el-table-column>

                <el-table-column label="申請類型" width="135">
                  <template #default="{ row }">
                    <el-select v-model="row.tx_type" style="width: 100%;">
                      <el-option label="2-領用" value="2-領用" />
                      <el-option label="3-借用" value="3-借用" />
                    </el-select>
                  </template>
                </el-table-column>

                <el-table-column label="申請數量" width="150" align="center">
                  <template #default="{ row }">
                    <el-input-number
                      v-model="row.qty"
                      :min="1"
                      :max="Math.max(1, getEffectiveMaxQty(row.item_code))"
                      :disabled="!row.item_code || getEffectiveMaxQty(row.item_code) <= 0"
                      style="width: 100%;"
                    />
                  </template>
                </el-table-column>

                <el-table-column label="單位" width="100">
                  <template #default="{ row }">
                    <el-select v-model="row.unit" style="width: 100%;">
                      <el-option v-for="u in meta.units" :key="u" :label="u" :value="u" />
                    </el-select>
                  </template>
                </el-table-column>

                <el-table-column label="操作" width="75" align="center">
                  <template #default="{ $index }">
                    <el-button
                      type="danger"
                      link
                      :disabled="applyForm.items.length === 1"
                      @click="applyForm.items.splice($index, 1)"
                    >
                      刪除
                    </el-button>
                  </template>
                </el-table-column>
              </el-table>

              <!-- 手機版：卡片式單手填單介面 -->
              <div v-else class="mobile-cards-list">
                <div v-for="(row, idx) in applyForm.items" :key="idx" class="mobile-item-card">
                  <div class="mic-header">
                    <span class="mic-index">第 {{ idx + 1 }} 項物品</span>
                    <el-button
                      type="danger"
                      link
                      size="small"
                      :disabled="applyForm.items.length === 1"
                      @click="applyForm.items.splice(idx, 1)"
                    >
                      🗑️ 刪除此項
                    </el-button>
                  </div>

                  <div class="mic-row">
                    <label>1. 類別篩選</label>
                    <el-select
                      v-model="row.categoryFilter"
                      clearable
                      placeholder="請先選類別"
                      style="width: 100%;"
                      @change="onCategoryFilterChange(row)"
                    >
                      <el-option label="A-文具" value="A-文具" />
                      <el-option label="B-雜項" value="B-雜項" />
                      <el-option label="C-設備" value="C-設備" />
                      <el-option label="D-清潔用品" value="D-清潔用品" />
                      <el-option label="E-耗材" value="E-耗材" />
                    </el-select>
                  </div>

                  <div class="mic-row">
                    <label>2. 選擇品項</label>
                    <el-select
                      v-model="row.item_code"
                      filterable
                      :disabled="!row.categoryFilter"
                      :placeholder="row.categoryFilter ? '點選或搜尋品項...' : '請先選擇上方類別'"
                      style="width: 100%;"
                      @change="(val) => onSelectApplyItem(row, val)"
                    >
                      <el-option
                        v-for="it in filteredItems(row.categoryFilter)"
                        :key="it.item_code"
                        :disabled="getAvailableStock(it.item_code) <= 0"
                        :label="formatItemOptionLabel(it)"
                        :value="it.item_code"
                      />
                    </el-select>
                  </div>

                  <div class="mic-grid-2">
                    <div>
                      <label>3. 申請類型</label>
                      <el-select v-model="row.tx_type" style="width: 100%;">
                        <el-option label="2-領用" value="2-領用" />
                        <el-option label="3-借用" value="3-借用" />
                      </el-select>
                    </div>
                    <div>
                      <label>
                        4. 數量（可申上限: {{ row.item_code ? getEffectiveMaxQty(row.item_code) : 0 }} {{ row.unit }}）
                      </label>
                      <el-input-number
                        v-model="row.qty"
                        :min="1"
                        :max="Math.max(1, getEffectiveMaxQty(row.item_code))"
                        :disabled="!row.item_code || getEffectiveMaxQty(row.item_code) <= 0"
                        style="width: 100%;"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div class="submit-bar">
                <el-button
                  type="primary"
                  size="large"
                  @click="submitApply"
                  :loading="submitting"
                  :style="isMobile ? 'width: 100%; font-weight: bold;' : 'padding: 12px 28px; font-weight: bold;'"
                >
                  📤 送出領用申請單（共 {{ validApplyCount }} 項）
                </el-button>
              </div>
            </el-form>
          </el-tab-pane>

          <!-- ==================== 分頁 2：總務待發放審核 & 確認扣庫存 ==================== -->
          <el-tab-pane v-if="!isGuestSelfService" name="issue">
            <template #label>
              <span>
                ✅ 總務確認發放作業
                <el-badge v-if="pendingList.length > 0" :value="pendingList.length" style="margin-left: 6px;" />
              </span>
            </template>

            <div v-if="!canManageGA" class="dark-warn-bar">
              <span>🔒 您目前的帳號所屬組別非「<strong>行政-總務</strong>」，僅可檢視待發放進度；確認發放與扣庫存作業限「行政-總務」人員登入執行。</span>
            </div>

            <div class="toolbar-row">
              <div class="toolbar-group">
                <span class="field-label">發放人（行政-總務）：</span>
                <el-input
                  v-model="issuerName"
                  disabled
                  placeholder="限行政-總務帳號登入自動帶入"
                  style="width: 240px;"
                />
              </div>

              <el-button
                type="success"
                :disabled="!canManageGA || selectedPendingIds.length === 0"
                @click="confirmIssueBatch"
                :loading="submitting"
              >
                ✔️ 批次確認已發放並扣庫存（已勾選 {{ selectedPendingIds.length }} 筆）
              </el-button>
            </div>

            <el-table
              :data="pendingList"
              border
              stripe
              size="default"
              max-height="360"
              @selection-change="(rows) => selectedPendingIds = rows.map(r => r.id)"
            >
              <el-table-column type="selection" width="48" align="center" :selectable="() => canManageGA" />
              <el-table-column prop="apply_date" label="申請日期" width="115" />
              <el-table-column prop="dept_group" label="申請組別" width="130" />
              <el-table-column prop="shift" label="班別" width="150" />
              <el-table-column prop="applicant" label="領用人" width="150" />
              <el-table-column prop="tx_type" label="項目" width="95" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.tx_type === '3-借用' ? 'warning' : 'primary'" effect="dark" size="small">
                    {{ row.tx_type }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="item_name" label="品名" min-width="230" />
              <el-table-column label="申請數量" width="110" align="right">
                <template #default="{ row }">
                  <strong style="font-size: 14px; color: #38bdf8;">{{ row.qty }} {{ row.unit }}</strong>
                </template>
              </el-table-column>
              <el-table-column label="現有庫存" width="115" align="right">
                <template #default="{ row }">
                  <el-tag :type="getItemStock(row.item_code) >= row.qty ? 'success' : 'danger'" effect="dark" size="small">
                    {{ getItemStock(row.item_code) }} {{ row.unit }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="remark" label="備註" min-width="150" />
              <el-table-column label="發放確認" width="215" fixed="right" align="center">
                <template #default="{ row }">
                  <template v-if="canManageGA">
                    <el-button type="info" link size="small" @click="printSingleRecordA5(row)">🖨️ A5</el-button>
                    <el-button type="success" size="small" @click="confirmIssueSingle(row)">確認已發放</el-button>
                    <el-button type="danger" link size="small" @click="rejectSingle(row)">駁回</el-button>
                  </template>
                  <span v-else class="text-muted">限總務操作</span>
                </template>
              </el-table-column>
            </el-table>

            <!-- 外借中未歸還設備清單 -->
            <div style="margin-top: 22px;">
              <div class="section-title" style="margin-bottom: 10px;">🔄 外借中設備追蹤（歸還後自動加回庫存）</div>
              <el-table :data="borrowedList" border size="default" max-height="240">
                <el-table-column prop="apply_date" label="借用日期" width="120" />
                <el-table-column prop="dept_group" label="借用組別" width="135" />
                <el-table-column prop="applicant" label="借用人" width="150" />
                <el-table-column prop="item_name" label="設備名稱" min-width="240" />
                <el-table-column label="借出數量" width="110" align="right">
                  <template #default="{ row }">{{ row.qty }} {{ row.unit }}</template>
                </el-table-column>
                <el-table-column prop="issuer" label="發放人" width="140" />
                <el-table-column label="歸還操作" width="130" align="center">
                  <template #default="{ row }">
                    <el-button v-if="canManageGA" type="warning" size="small" @click="returnBorrowed(row)">確認歸還</el-button>
                    <span v-else class="text-muted">限總務操作</span>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-tab-pane>

          <!-- ==================== 分頁 3：庫存總覽（含每品項領用上限）、盤點作業與期初匯入 ==================== -->
          <el-tab-pane v-if="!isGuestSelfService" label="📦 庫存總覽 / 盤點與匯入" name="stock">
            <div class="toolbar-row">
              <div class="toolbar-group">
                <el-radio-group v-model="stockSubMode" size="small">
                  <el-radio-button label="overview">📊 庫存總覽</el-radio-button>
                  <el-radio-button label="stocktake">📋 庫存盤點作業（電腦／手機）</el-radio-button>
                </el-radio-group>

                <el-select v-model="stockCategoryFilter" clearable placeholder="全部類別（共 200 項）" style="width: 185px;">
                  <el-option label="A-文具 (82項)" value="A-文具" />
                  <el-option label="B-雜項 (80項)" value="B-雜項" />
                  <el-option label="C-設備 (21項)" value="C-設備" />
                  <el-option label="D-清潔用品 (17項)" value="D-清潔用品" />
                  <el-option label="E-耗材" value="E-耗材" />
                </el-select>
                <el-input v-model="stockKeyword" clearable placeholder="搜尋編號或品名..." style="width: 210px;" />
                <el-checkbox v-if="stockSubMode === 'overview'" v-model="onlyLowStock" style="color: #e2e8f0;">僅顯示低於安全存量</el-checkbox>
                <el-checkbox v-else v-model="onlyStocktakeDiff" style="color: #facc15;">僅顯示有盤點差異</el-checkbox>
              </div>

              <div class="toolbar-group" v-if="canManageGA">
                <template v-if="stockSubMode === 'overview'">
                  <el-button type="primary" @click="openStockMoveDialog('1-進貨')">➕ 登記進貨 / 入庫</el-button>
                  <el-button type="danger" plain @click="openStockMoveDialog('4-報廢')">🗑️ 登記報廢</el-button>
                  <el-button type="success" plain @click="openBatchImportDialog">📥 批次匯入期初庫存</el-button>
                  <el-button @click="openUpsertItemDialog(null)">🆕 新增品項</el-button>
                </template>
                <template v-else>
                  <el-button @click="resetStocktakeInputs">🔄 重設實盤數為帳面數</el-button>
                  <el-button type="success" :loading="submitting" @click="submitStocktake">
                    ✅ 確認盤點並更新庫存（差異 {{ stocktakeDiffCount }} 項）
                  </el-button>
                </template>
              </div>
            </div>

            <!-- 子模式 A：庫存總覽表格（在可用庫存旁加入「每品項領用上限」欄位） -->
            <el-table
              v-if="stockSubMode === 'overview'"
              :data="filteredStockItems"
              border
              stripe
              size="default"
              height="calc(100vh - 280px)"
            >
              <el-table-column prop="item_code" label="編號" width="90" sortable align="center" />
              <el-table-column prop="category" label="類別" width="115" sortable align="center" />
              <el-table-column prop="item_name" label="品名" min-width="240" />
              <el-table-column prop="unit" label="單位" width="75" align="center" />
              <el-table-column label="現有庫存" width="110" align="right" sortable prop="current_stock">
                <template #default="{ row }">
                  <el-tag :type="row.current_stock <= row.safety_stock ? 'danger' : 'success'" effect="dark">
                    {{ row.current_stock }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="pending_qty" label="待發放預扣" width="110" align="right">
                <template #default="{ row }">
                  <span v-if="row.pending_qty > 0" style="color: #facc15; font-weight: 700;">{{ row.pending_qty }}</span>
                  <span v-else class="text-muted">0</span>
                </template>
              </el-table-column>
              <el-table-column label="可用庫存" width="105" align="right">
                <template #default="{ row }">
                  <strong :style="{ color: row.available_stock > 0 ? '#4ade80' : '#f87171' }">
                    {{ row.available_stock }}
                  </strong>
                </template>
              </el-table-column>
              <el-table-column label="每品項領用上限" width="140" align="center" sortable prop="max_limit">
                <template #default="{ row }">
                  <el-tag v-if="row.max_limit > 0" type="warning" effect="plain">
                    限 {{ row.max_limit }} {{ row.unit }}
                  </el-tag>
                  <span v-else class="text-muted">不限制</span>
                </template>
              </el-table-column>
              <el-table-column prop="safety_stock" label="安全警戒線" width="105" align="right" />
              <el-table-column v-if="canManageGA" label="管理操作" width="150" align="center" fixed="right">
                <template #default="{ row }">
                  <el-button type="primary" link @click="openUpsertItemDialog(row)">修改庫存/上限</el-button>
                </template>
              </el-table-column>
            </el-table>

            <!-- 子模式 B：庫存盤點作業（手機卡片模式 ＋ 電腦表格對帳模式） -->
            <div v-else>
              <div v-if="isMobile" class="mobile-cards-list" style="max-height: calc(100vh - 300px); overflow-y: auto;">
                <div v-for="item in filteredStocktakeItems" :key="item.item_code" class="mobile-item-card">
                  <div class="mic-header">
                    <span class="mic-index">{{ item.item_name }}</span>
                    <el-tag
                      v-if="getStocktakeDiff(item) !== 0"
                      :type="getStocktakeDiff(item) > 0 ? 'success' : 'danger'"
                      effect="dark"
                      size="small"
                    >
                      差異 {{ getStocktakeDiff(item) > 0 ? `+${getStocktakeDiff(item)}` : getStocktakeDiff(item) }}
                    </el-tag>
                  </div>
                  <div style="font-size: 12px; color: #94a3b8; margin-bottom: 8px;">
                    類別：{{ item.category }} ｜ 系統帳面庫存：<strong style="color: #38bdf8;">{{ item.current_stock }} {{ item.unit }}</strong>
                  </div>
                  <div class="mic-grid-2">
                    <div>
                      <label>實盤數量（{{ item.unit }}）</label>
                      <el-input-number
                        v-model="stocktakeMap[item.item_code].actual_stock"
                        :min="0"
                        :max="999999"
                        :disabled="!canManageGA"
                        style="width: 100%;"
                      />
                    </div>
                    <div>
                      <label>盤點備註</label>
                      <el-input
                        v-model="stocktakeMap[item.item_code].remark"
                        :disabled="!canManageGA"
                        placeholder="選填差異原因"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <el-table
                v-else
                :data="filteredStocktakeItems"
                border
                stripe
                size="default"
                height="calc(100vh - 280px)"
              >
                <el-table-column prop="item_code" label="編號" width="95" align="center" />
                <el-table-column prop="category" label="類別" width="120" align="center" />
                <el-table-column prop="item_name" label="品名" min-width="250" />
                <el-table-column prop="unit" label="單位" width="80" align="center" />
                <el-table-column prop="current_stock" label="系統帳面庫存" width="130" align="right">
                  <template #default="{ row }">
                    <span style="color: #38bdf8; font-weight: 700;">{{ row.current_stock }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="實盤數量" width="170" align="center">
                  <template #default="{ row }">
                    <el-input-number
                      v-model="stocktakeMap[row.item_code].actual_stock"
                      :min="0"
                      :max="999999"
                      :disabled="!canManageGA"
                      style="width: 100%;"
                    />
                  </template>
                </el-table-column>
                <el-table-column label="盤盈虧差異" width="120" align="center">
                  <template #default="{ row }">
                    <el-tag
                      v-if="getStocktakeDiff(row) !== 0"
                      :type="getStocktakeDiff(row) > 0 ? 'success' : 'danger'"
                      effect="dark"
                    >
                      {{ getStocktakeDiff(row) > 0 ? `+${getStocktakeDiff(row)}` : getStocktakeDiff(row) }}
                    </el-tag>
                    <span v-else class="text-muted">0 (相符)</span>
                  </template>
                </el-table-column>
                <el-table-column label="盤點差異備註" min-width="200">
                  <template #default="{ row }">
                    <el-input
                      v-model="stocktakeMap[row.item_code].remark"
                      :disabled="!canManageGA"
                      placeholder="若有差異可填寫原因"
                    />
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-tab-pane>

          <!-- ==================== 分頁 4：進銷存明細、每日進貨及領用管理、月度總表 ==================== -->
          <el-tab-pane v-if="!isGuestSelfService" label="📊 進銷存明細與月度總表" name="report">
            <div class="toolbar-row">
              <el-radio-group v-model="reportSubMode">
                <el-radio-button label="daily">📅 每日進貨及領用管理</el-radio-button>
                <el-radio-button label="logs">📋 進銷存流水明細</el-radio-button>
                <el-radio-button label="monthly">📈 年度各組月度領用總表（匯出 Excel）</el-radio-button>
              </el-radio-group>
            </div>

            <!-- 子模式 0：每日進貨及領用管理 -->
            <div v-if="reportSubMode === 'daily'">
              <div class="toolbar-row">
                <div class="toolbar-group">
                  <span class="field-label">查詢日期（預設近 1 個月）：</span>
                  <el-date-picker
                    v-model="dailyDateRange"
                    type="daterange"
                    range-separator="至"
                    start-placeholder="開始日期"
                    end-placeholder="結束日期"
                    value-format="YYYY-MM-DD"
                    style="width: 260px;"
                  />
                  <el-select v-model="dailyDeptFilter" clearable placeholder="全部組別" style="width: 145px;">
                    <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
                  </el-select>
                  <el-select v-model="dailyTypeFilter" clearable placeholder="異動項目" style="width: 140px;">
                    <el-option label="1-進貨" value="1-進貨" />
                    <el-option label="2-領用" value="2-領用" />
                    <el-option label="3-借用" value="3-借用" />
                    <el-option label="4-報廢" value="4-報廢" />
                    <el-option label="5-盤點調整" value="5-盤點調整" />
                  </el-select>
                  <el-button type="primary" @click="fetchDailyLogs">🔍 查詢明細</el-button>
                  <el-button type="success" @click="exportDailyCsv">📥 匯出報表</el-button>
                </div>
              </div>

              <div class="daily-kpi-grid">
                <div class="daily-kpi-card">
                  <span class="kpi-label">📥 區間進貨總筆數 / 總件數</span>
                  <span class="kpi-val text-green">{{ dailyStats.inCount }} 筆 ／ {{ dailyStats.inQty }} 件</span>
                </div>
                <div class="daily-kpi-card">
                  <span class="kpi-label">📤 已發放領用總筆數 / 總件數</span>
                  <span class="kpi-val text-blue">{{ dailyStats.outCount }} 筆 ／ {{ dailyStats.outQty }} 件</span>
                </div>
                <div class="daily-kpi-card">
                  <span class="kpi-label">⏳ 尚待發放申請筆數 / 件數</span>
                  <span class="kpi-val text-yellow">{{ dailyStats.pendingCount }} 筆 ／ {{ dailyStats.pendingQty }} 件</span>
                </div>
                <div class="daily-kpi-card">
                  <span class="kpi-label">🔄 設備借用 / 報廢件數</span>
                  <span class="kpi-val text-purple">借用 {{ dailyStats.borrowQty }} 件 ／ 報廢 {{ dailyStats.scrapQty }} 件</span>
                </div>
              </div>

              <el-table :data="dailyLogs" border stripe size="default" height="calc(100vh - 415px)">
                <el-table-column prop="apply_date" label="日期" width="110" />
                <el-table-column prop="status" label="發放狀態" width="105" align="center">
                  <template #default="{ row }">
                    <el-tag v-if="row.status === 'COMPLETED'" type="success" effect="dark" size="small">已完成</el-tag>
                    <el-tag v-else-if="row.status === 'PENDING'" type="warning" effect="dark" size="small">待發放</el-tag>
                    <el-tag v-else type="info" effect="dark" size="small">已駁回</el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="tx_type" label="項目" width="105" align="center">
                  <template #default="{ row }">
                    <el-tag :type="row.tx_type === '1-進貨' ? 'success' : (row.tx_type === '2-領用' ? 'primary' : 'warning')" size="small">
                      {{ row.tx_type }}
                    </el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="dept_group" label="組別" width="125" />
                <el-table-column prop="item_code" label="編號" width="85" align="center" />
                <el-table-column prop="item_name" label="品名" min-width="220" />
                <el-table-column label="數量" width="105" align="right">
                  <template #default="{ row }">
                    <strong>{{ row.qty }} {{ row.unit }}</strong>
                  </template>
                </el-table-column>
                <el-table-column prop="applicant" label="領用/經辦人" width="145" />
                <el-table-column prop="issuer" label="發放人(總務)" width="135" />
                <el-table-column prop="issued_at" label="確認時間" width="160" />
                <el-table-column prop="remark" label="備註" min-width="140" />
              </el-table>
            </div>

            <!-- 子模式 A：流水明細 -->
            <div v-else-if="reportSubMode === 'logs'">
              <div class="toolbar-row">
                <div class="toolbar-group">
                  <el-select v-model="logFilter.dept_group" clearable placeholder="篩選組別" style="width: 150px;">
                    <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
                  </el-select>
                  <el-select v-model="logFilter.tx_type" clearable placeholder="異動類型" style="width: 135px;">
                    <el-option label="1-進貨" value="1-進貨" />
                    <el-option label="2-領用" value="2-領用" />
                    <el-option label="3-借用" value="3-借用" />
                    <el-option label="4-報廢" value="4-報廢" />
                    <el-option label="5-盤點調整" value="5-盤點調整" />
                  </el-select>
                  <el-select v-model="logFilter.status" clearable placeholder="單據狀態" style="width: 130px;">
                    <el-option label="已發放/完成" value="COMPLETED" />
                    <el-option label="待發放" value="PENDING" />
                    <el-option label="已駁回" value="REJECTED" />
                  </el-select>
                  <el-input v-model="logFilter.keyword" clearable placeholder="搜尋品名/領用人..." style="width: 220px;" />
                  <el-button type="primary" @click="fetchLogs">🔍 查詢</el-button>
                </div>
              </div>

              <el-table :data="logList" border stripe size="default" height="calc(100vh - 335px)">
                <el-table-column prop="apply_date" label="日期" width="115" />
                <el-table-column prop="status" label="狀態" width="100" align="center">
                  <template #default="{ row }">
                    <el-tag v-if="row.status === 'COMPLETED'" type="success" effect="dark" size="small">已完成</el-tag>
                    <el-tag v-else-if="row.status === 'PENDING'" type="warning" effect="dark" size="small">待發放</el-tag>
                    <el-tag v-else type="info" effect="dark" size="small">已駁回</el-tag>
                  </template>
                </el-table-column>
                <el-table-column prop="tx_type" label="項目" width="105" align="center" />
                <el-table-column prop="dept_group" label="組別" width="125" />
                <el-table-column prop="item_name" label="品名" min-width="220" />
                <el-table-column label="數量" width="100" align="right">
                  <template #default="{ row }">{{ row.qty }} {{ row.unit }}</template>
                </el-table-column>
                <el-table-column prop="applicant" label="領用/經辦人" width="145" />
                <el-table-column prop="issuer" label="發放人" width="135" />
                <el-table-column prop="issued_at" label="發放/異動時間" width="165" />
                <el-table-column prop="remark" label="備註" min-width="150" />
              </el-table>
            </div>

            <!-- 子模式 B：年度月度總明細 -->
            <div v-else>
              <div class="toolbar-row">
                <div class="toolbar-group">
                  <span class="field-label">統計年份：</span>
                  <el-date-picker v-model="summaryYear" type="year" value-format="YYYY" style="width: 130px;" />
                  <el-button type="primary" @click="fetchMonthlySummary">產生報表</el-button>
                  <el-button type="success" @click="exportMonthlyCsv">📥 匯出 CSV / Excel 報表</el-button>
                </div>
              </div>

              <el-table :data="monthlyPivotRows" border stripe size="default" height="calc(100vh - 335px)">
                <el-table-column prop="dept_group" label="組別" width="130" fixed />
                <el-table-column prop="item_name" label="品項" min-width="210" fixed />
                <el-table-column v-for="m in 12" :key="m" :label="`${m}月`" align="center">
                  <el-table-column label="進貨" width="68" align="right">
                    <template #default="{ row }">{{ row[`m${m}_in`] || '' }}</template>
                  </el-table-column>
                  <el-table-column label="領用" width="68" align="right">
                    <template #default="{ row }">{{ row[`m${m}_out`] || '' }}</template>
                  </el-table-column>
                </el-table-column>
              </el-table>
            </div>
          </el-tab-pane>

          <!-- ==================== 分頁 5：👥 領用人管理 ==================== -->
          <el-tab-pane v-if="!isGuestSelfService" label="👥 領用人管理" name="employees">
            <div class="dark-notice-bar">
              <span class="notice-icon">💡</span>
              <span>建立於此名單中的人員，<strong>無需在系統控制選單建立系統帳號</strong>，即可直接透過首頁「現場文具領用快速入口」或手機輸入<strong>員編</strong>登入申請文具。</span>
            </div>

            <div class="toolbar-row">
              <div class="toolbar-group">
                <el-select v-model="empGroupFilter" clearable placeholder="篩選組別" style="width: 160px;">
                  <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
                </el-select>
                <el-select v-model="empShiftFilter" clearable placeholder="篩選班別" style="width: 160px;">
                  <el-option v-for="s in meta.shifts" :key="s" :label="s" :value="s" />
                </el-select>
                <el-input v-model="empKeyword" clearable placeholder="搜尋員編或姓名..." style="width: 220px;" />
                <el-tag type="info" effect="plain">共 {{ filteredEmployeesList.length }} 人</el-tag>
              </div>

              <div class="toolbar-group" v-if="canManageGA">
                <el-button type="primary" @click="openEmpDialog(null)">➕ 新增領用人</el-button>
                <el-button type="warning" @click="openOrgImportDialog">📥 Excel 批次匯入名單</el-button>
              </div>
            </div>

            <el-table :data="filteredEmployeesList" border stripe size="default" height="calc(100vh - 335px)">
              <el-table-column prop="emp_id" label="員工編號" width="130" sortable align="center" />
              <el-table-column prop="emp_name" label="姓名" width="150" sortable />
              <el-table-column prop="dept_group" label="所屬領用組別" width="180" sortable>
                <template #default="{ row }">
                  <el-tag v-if="row.dept_group" type="primary" effect="plain">{{ row.dept_group }}</el-tag>
                  <span v-else class="text-muted">未設定</span>
                </template>
              </el-table-column>
              <el-table-column prop="shift" label="班別" width="180" sortable>
                <template #default="{ row }">
                  <el-tag v-if="row.shift" type="success" effect="plain">{{ row.shift }}</el-tag>
                  <span v-else class="text-muted">未設定</span>
                </template>
              </el-table-column>
              <el-table-column prop="full_label" label="申請選單顯示名稱" min-width="200" />
              <el-table-column v-if="canManageGA" label="管理操作" width="170" align="center" fixed="right">
                <template #default="{ row }">
                  <el-button type="primary" link @click="openEmpDialog(row)">編輯</el-button>
                  <el-button type="danger" link @click="deleteEmployee(row)">刪除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>
        </el-tabs>
      </div>
    </template>

    <!-- 彈窗 1：進貨 / 報廢登記 -->
    <el-dialog v-model="stockMoveDialog.visible" :title="stockMoveDialog.title" width="480px">
      <el-form :model="stockMoveDialog" label-width="95px">
        <el-form-item label="異動日期">
          <el-date-picker v-model="stockMoveDialog.apply_date" type="date" value-format="YYYY-MM-DD" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="選擇品項" required>
          <el-select v-model="stockMoveDialog.item_code" filterable placeholder="搜尋編號或品名" style="width: 100%;">
            <el-option
              v-for="it in meta.items"
              :key="it.item_code"
              :label="`${it.item_name}（現有: ${it.current_stock} ${it.unit}）`"
              :value="it.item_code"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="數量" required>
          <el-input-number v-model="stockMoveDialog.qty" :min="1" :max="99999" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="經辦人">
          <el-input v-model="stockMoveDialog.operator" disabled />
        </el-form-item>
        <el-form-item label="備註">
          <el-input v-model="stockMoveDialog.remark" placeholder="例如：廠商採購進貨、期初盤點入庫" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="stockMoveDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="submitStockMove" :loading="submitting">確認送出</el-button>
      </template>
    </el-dialog>

    <!-- 彈窗 2：新增/修改單一品項、庫存與每品項領用上限 -->
    <el-dialog v-model="upsertDialog.visible" :title="upsertDialog.isEdit ? '修改品項庫存、上限與警戒線' : '新增品項'" width="500px">
      <el-form :model="upsertDialog" label-width="115px">
        <el-form-item label="品項編號" required>
          <el-input v-model="upsertDialog.item_code" :disabled="upsertDialog.isEdit" placeholder="例如：A83 或 E01" />
        </el-form-item>
        <el-form-item label="所屬類別" required>
          <el-select v-model="upsertDialog.category" style="width: 100%;">
            <el-option label="A-文具" value="A-文具" />
            <el-option label="B-雜項" value="B-雜項" />
            <el-option label="C-設備" value="C-設備" />
            <el-option label="D-清潔用品" value="D-清潔用品" />
            <el-option label="E-耗材" value="E-耗材" />
          </el-select>
        </el-form-item>
        <el-form-item label="完整品名" required>
          <el-input v-model="upsertDialog.item_name" placeholder="例如：A83-螢光筆(黃)" />
        </el-form-item>
        <el-form-item label="單位">
          <el-select v-model="upsertDialog.unit" style="width: 100%;">
            <el-option v-for="u in meta.units" :key="u" :label="u" :value="u" />
          </el-select>
        </el-form-item>
        <el-form-item label="現有庫存量">
          <el-input-number v-model="upsertDialog.current_stock" :min="0" :max="999999" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="每品項領用上限">
          <el-input-number v-model="upsertDialog.max_limit" :min="0" :max="99999" style="width: 100%;" />
          <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">設為 0 代表不限制單次領用上限</div>
        </el-form-item>
        <el-form-item label="安全警戒線">
          <el-input-number v-model="upsertDialog.safety_stock" :min="0" :max="99999" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="upsertDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="submitUpsertItem">儲存</el-button>
      </template>
    </el-dialog>

    <!-- 彈窗 3：批次貼上匯入期初庫存（支援可選第3欄：領用上限） -->
    <el-dialog v-model="batchImportDialog.visible" title="📥 批次匯入期初庫存與領用上限（直接從 Excel 複製貼上）" width="580px">
      <div class="dark-notice-bar" style="margin-bottom: 12px;">
        <span class="notice-icon">💡</span>
        <span>請從 Excel 複製貼入（第1欄：編號如 <strong>A01</strong>，第2欄：現有庫存，第3欄選填：<strong>每品項領用上限</strong>）！</span>
      </div>
      <el-input
        v-model="batchImportDialog.rawText"
        type="textarea"
        :rows="10"
        placeholder="範例（直接從 Excel 複製貼上）：&#10;A01	50	5&#10;A02	30	5&#10;B05	12	2"
      />
      <template #footer>
        <el-button @click="batchImportDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="submitBatchImport">執行批次更新</el-button>
      </template>
    </el-dialog>

    <!-- 彈窗 4：Excel 檔案匯入或貼上重置「領用組別、班別、領用人」 -->
    <el-dialog v-model="orgImportDialog.visible" title="⚙️ Excel 匯入重置（領用組別・班別・領用人）" width="760px" top="4vh">
      <div class="dark-warn-bar" style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
        <span>⚠️ 匯入後會先清空勾選項目的舊名單，再寫入新資料（已送出的歷史申請與庫存不受影響）。</span>
        <el-button type="success" size="small" @click="downloadOrgExcelTemplate">
          📥 下載標準 Excel 匯入範本 (.xlsx)
        </el-button>
      </div>

      <div style="background: #0f172a; border: 1px dashed #38bdf8; border-radius: 8px; padding: 14px; margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
        <div>
          <div style="font-weight: bold; color: #38bdf8; margin-bottom: 4px;">📂 方式一：直接上傳 Excel 檔案（支援 .xlsx / .xls / .csv）</div>
          <div style="font-size: 12px; color: #94a3b8;">系統會自動讀取 Excel 內的「領用組別」、「班別」與「領用人（員編、姓名、組別、班別）」</div>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <input
            ref="orgExcelInputRef"
            type="file"
            accept=".xlsx,.xls,.csv"
            style="display: none;"
            @change="handleOrgExcelFileChange"
          />
          <el-button type="primary" @click="orgExcelInputRef && orgExcelInputRef.click()">
            選擇 Excel 檔案
          </el-button>
        </div>
      </div>

      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div style="margin-bottom: 6px;">
            <el-checkbox v-model="orgImportDialog.clearGroups" style="color: #38bdf8; font-weight: bold;">
              覆蓋【領用組別】({{ parsedPreviewCounts.groups }} 筆)
            </el-checkbox>
          </div>
          <el-input v-model="orgImportDialog.groupsText" type="textarea" :rows="6" />
        </el-col>
        <el-col :xs="24" :sm="12">
          <div style="margin-bottom: 6px;">
            <el-checkbox v-model="orgImportDialog.clearShifts" style="color: #38bdf8; font-weight: bold;">
              覆蓋【班別】({{ parsedPreviewCounts.shifts }} 筆)
            </el-checkbox>
          </div>
          <el-input v-model="orgImportDialog.shiftsText" type="textarea" :rows="6" />
        </el-col>
      </el-row>

      <div style="margin-top: 14px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <el-checkbox v-model="orgImportDialog.clearEmployees" style="color: #4ade80; font-weight: bold;">
            覆蓋【領用人名單】({{ parsedPreviewCounts.employees }} 筆)
          </el-checkbox>
          <span class="text-muted">欄位順序：員編 ｜ 姓名 ｜ 組別 ｜ 班別</span>
        </div>
        <el-input v-model="orgImportDialog.employeesText" type="textarea" :rows="7" />
      </div>

      <template #footer>
        <el-button @click="orgImportDialog.visible = false">取消</el-button>
        <el-button type="danger" :loading="submitting" @click="submitOrgResetImport">
          🗑️ 確認刪除舊資料並寫入新名單
        </el-button>
      </template>
    </el-dialog>

    <!-- 彈窗 5：單筆新增/編輯領用人 -->
    <el-dialog v-model="empDialog.visible" :title="empDialog.isEdit ? '編輯領用人資料' : '新增領用人'" width="440px">
      <el-form :model="empDialog" label-width="95px">
        <el-form-item label="員工編號" required>
          <el-input v-model="empDialog.emp_id" :disabled="empDialog.isEdit" placeholder="例如：801854" />
        </el-form-item>
        <el-form-item label="姓名" required>
          <el-input v-model="empDialog.emp_name" placeholder="例如：黃勝鴻" />
        </el-form-item>
        <el-form-item label="所屬組別" required>
          <el-select v-model="empDialog.dept_group" filterable allow-create placeholder="選擇或輸入組別" style="width: 100%;">
            <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
          </el-select>
        </el-form-item>
        <el-form-item label="班別" required>
          <el-select v-model="empDialog.shift" filterable allow-create placeholder="選擇或輸入班別" style="width: 100%;">
            <el-option v-for="s in meta.shifts" :key="s" :label="s" :value="s" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="empDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitEmpUpsert">儲存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import axios from 'axios';
import { ElMessage, ElMessageBox } from 'element-plus';

const props = defineProps({
  isAdmin: Boolean,
  isSysAdmin: Boolean,
  isGuestMode: Boolean,
  currentUser: { type: String, default: '' },
  currentUsername: { type: String, default: '' }
});

const windowWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1280);
const isMobile = computed(() => windowWidth.value < 768);
const handleResize = () => { windowWidth.value = window.innerWidth; };

// 登入頁「現場文具領用快速入口」全域開關狀態（預設關閉）
const gaQuickEntryEnabled = ref(false);

const loadGaQuickEntrySetting = async () => {
  try {
    const res = await axios.get('/api/get-column-config?key=ga_quick_entry_config');
    if (res.data?.success && res.data?.data) {
      gaQuickEntryEnabled.value = Boolean(res.data.data.enabled);
    } else {
      gaQuickEntryEnabled.value = false;
    }
  } catch (e) {
    gaQuickEntryEnabled.value = false;
  }
};

const toggleGaQuickEntry = async (val) => {
  try {
    const res = await axios.post('/api/save-column-config', {
      key: 'ga_quick_entry_config',
      config: { enabled: Boolean(val) }
    });
    if (res.data?.success) {
      ElMessage.success(val ? '✅ 已開啟登入頁「現場文具領用快速入口」' : '🔒 已關閉登入頁「現場文具領用快速入口」');
    }
  } catch (err) {
    ElMessage.error('儲存開關設定失敗：' + err.message);
  }
};

// 免系統帳號模式（輸入員編驗證即可）
const isGuestSelfService = computed(() => props.isGuestMode || props.currentUsername === 'guest');
const guestEmpIdInput = ref('');
const verifiedGuestEmp = ref(null);
const verifyingGuest = ref(false);

const verifyGuestEmpId = async () => {
  const empId = guestEmpIdInput.value.trim();
  if (!empId) return ElMessage.warning('請輸入員工編號！');
  verifyingGuest.value = true;
  try {
    const res = await axios.post('/api/ga/verify-applicant', { emp_id: empId });
    if (res.data?.success && res.data.employee) {
      verifiedGuestEmp.value = res.data.employee;
      localStorage.setItem('ga_guest_emp_id', empId);
      applyForm.value.dept_group = res.data.employee.dept_group || '';
      applyForm.value.shift = res.data.employee.shift || '';
      applyForm.value.applicant = res.data.employee.full_label || '';
      ElMessage.success(`歡迎，${res.data.employee.full_label}！`);
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '員編驗證失敗');
  } finally {
    verifyingGuest.value = false;
  }
};

const switchGuestEmp = () => {
  verifiedGuestEmp.value = null;
  guestEmpIdInput.value = '';
  localStorage.removeItem('ga_guest_emp_id');
  applyForm.value.dept_group = '';
  applyForm.value.shift = '';
  applyForm.value.applicant = '';
};

const loading = ref(false);
const submitting = ref(false);
const activeTab = ref('apply');
const reportSubMode = ref('daily');
const stockSubMode = ref('overview');

const meta = ref({
  items: [],
  employees: [],
  deptGroups: [],
  shifts: [],
  units: []
});

const pendingList = ref([]);
const borrowedList = ref([]);
const logList = ref([]);
const selectedPendingIds = ref([]);

const currentUserStaffGroup = ref('');
const issuerName = ref('');

const canManageGA = computed(() => {
  if (isGuestSelfService.value) return false;
  if (props.isSysAdmin) return true;
  return currentUserStaffGroup.value === '行政-總務';
});

const loadCurrentUserGroupAndIssuer = async () => {
  if (isGuestSelfService.value) return;
  try {
    const res = await axios.get('/api/get-users');
    if (res.data?.success && Array.isArray(res.data.users)) {
      const me = res.data.users.find(
        u => u.username === props.currentUsername || u.name === props.currentUser
      );
      if (me) {
        currentUserStaffGroup.value = (me.staff_group || '').trim();
        const label = me.username && me.name && me.username !== me.name
          ? `${me.username}-${me.name}`
          : (me.name || me.username);
        if (currentUserStaffGroup.value === '行政-總務' || props.isSysAdmin) {
          issuerName.value = label;
        } else {
          issuerName.value = '';
        }
      }
    }
  } catch (e) {}
};

const todayStr = new Date().toISOString().slice(0, 10);
const oneMonthAgoStr = (() => {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 10);
})();

const applyForm = ref({
  apply_date: todayStr,
  dept_group: '',
  shift: '',
  applicant: '',
  remark: '',
  items: [
    { categoryFilter: '', item_code: '', item_name: '', category: '', tx_type: '2-領用', qty: 1, unit: '支' }
  ]
});

const filteredEmployeesByGroupAndShift = computed(() => {
  const grp = (applyForm.value.dept_group || '').trim();
  const sh = (applyForm.value.shift || '').trim();
  if (!grp || !sh) return [];
  return (meta.value.employees || []).filter(emp => {
    const empGrp = (emp.dept_group || '').trim();
    const empShift = (emp.shift || '').trim();
    const groupMatch = empGrp === grp;
    const shiftMatch = empShift === sh || sh.startsWith(empShift) || empShift.startsWith(sh);
    return groupMatch && shiftMatch;
  });
});

const applicantPlaceholder = computed(() => {
  if (!applyForm.value.dept_group) return '請先選擇左側「領用組別」';
  if (!applyForm.value.shift) return '請先選擇左側「班別」';
  const count = filteredEmployeesByGroupAndShift.value.length;
  return count > 0
    ? `請選擇領用人（符合條件共 ${count} 人，可輸入工號/姓名搜尋）`
    : '此組別與班別尚無建檔人員';
});

const onGroupOrShiftChange = () => {
  if (!applyForm.value.applicant) return;
  const stillValid = filteredEmployeesByGroupAndShift.value.some(
    emp => emp.full_label === applyForm.value.applicant
  );
  if (!stillValid) {
    applyForm.value.applicant = '';
  }
};

const autoBindApplicantFromLoginUser = () => {
  if (applyForm.value.applicant) return;
  if (verifiedGuestEmp.value) {
    if (verifiedGuestEmp.value.dept_group) applyForm.value.dept_group = verifiedGuestEmp.value.dept_group;
    if (verifiedGuestEmp.value.shift) applyForm.value.shift = verifiedGuestEmp.value.shift;
    applyForm.value.applicant = verifiedGuestEmp.value.full_label;
    return;
  }
  const uId = String(props.currentUsername || '').trim();
  const uName = String(props.currentUser || '').trim();
  if (!uId && !uName) return;

  const matched = (meta.value.employees || []).find(
    emp => (uId && emp.emp_id === uId) || (uName && emp.emp_name === uName)
  );
  if (matched) {
    if (matched.dept_group) applyForm.value.dept_group = matched.dept_group;
    if (matched.shift) applyForm.value.shift = matched.shift;
    applyForm.value.applicant = matched.full_label;
  }
};

const stockCategoryFilter = ref('');
const stockKeyword = ref('');
const onlyLowStock = ref(false);
const onlyStocktakeDiff = ref(false);
const stocktakeMap = ref({});

const initStocktakeMap = (items) => {
  const next = { ...stocktakeMap.value };
  for (const it of items) {
    if (!next[it.item_code]) {
      next[it.item_code] = { actual_stock: Number(it.current_stock || 0), remark: '' };
    }
  }
  stocktakeMap.value = next;
};

const resetStocktakeInputs = () => {
  const next = {};
  for (const it of meta.value.items) {
    next[it.item_code] = { actual_stock: Number(it.current_stock || 0), remark: '' };
  }
  stocktakeMap.value = next;
  ElMessage.info('已將所有實盤數量重設為目前帳面庫存數');
};

const getStocktakeDiff = (item) => {
  const entry = stocktakeMap.value[item.item_code];
  if (!entry) return 0;
  return Number(entry.actual_stock || 0) - Number(item.current_stock || 0);
};

const stocktakeDiffCount = computed(() => {
  return meta.value.items.filter(it => getStocktakeDiff(it) !== 0).length;
});

const filteredStocktakeItems = computed(() => {
  return meta.value.items.filter(item => {
    if (stockCategoryFilter.value) {
      const prefix = stockCategoryFilter.value.charAt(0).toUpperCase();
      const matchCat = item.category === stockCategoryFilter.value || String(item.item_code || '').toUpperCase().startsWith(prefix);
      if (!matchCat) return false;
    }
    if (onlyStocktakeDiff.value && getStocktakeDiff(item) === 0) return false;
    if (stockKeyword.value) {
      const kw = stockKeyword.value.toLowerCase();
      if (!item.item_name.toLowerCase().includes(kw) && !item.item_code.toLowerCase().includes(kw)) return false;
    }
    return true;
  });
});

const submitStocktake = async () => {
  const entries = meta.value.items
    .filter(it => getStocktakeDiff(it) !== 0)
    .map(it => ({
      item_code: it.item_code,
      actual_stock: stocktakeMap.value[it.item_code]?.actual_stock,
      remark: stocktakeMap.value[it.item_code]?.remark || ''
    }));

  if (entries.length === 0) {
    return ElMessage.info('目前沒有任何盤點差異數量需要更新！');
  }

  try {
    await ElMessageBox.confirm(
      `共 ${entries.length} 項品項實盤與帳面有差異，確認要依實盤數量更新庫存並寫入盤點流水嗎？`,
      '確認盤點過帳',
      { type: 'warning' }
    );
  } catch (e) {
    return;
  }

  submitting.value = true;
  try {
    const res = await axios.post('/api/ga/stocktake', {
      apply_date: todayStr,
      operator: issuerName.value || '行政-總務',
      entries
    });
    if (res.data?.success) {
      ElMessage.success(res.data.message);
      stocktakeMap.value = {};
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '盤點更新失敗');
  } finally {
    submitting.value = false;
  }
};

const dailyDateRange = ref([oneMonthAgoStr, todayStr]);
const dailyDeptFilter = ref('');
const dailyTypeFilter = ref('');
const dailyLogs = ref([]);

const dailyStats = computed(() => {
  let inCount = 0, inQty = 0;
  let outCount = 0, outQty = 0;
  let pendingCount = 0, pendingQty = 0;
  let borrowQty = 0, scrapQty = 0;

  for (const r of dailyLogs.value) {
    const q = Number(r.qty || 0);
    if (r.status === 'PENDING') {
      pendingCount++;
      pendingQty += q;
    } else if (r.status === 'COMPLETED') {
      if (r.tx_type === '1-進貨') {
        inCount++;
        inQty += q;
      } else if (r.tx_type === '2-領用') {
        outCount++;
        outQty += q;
      } else if (r.tx_type === '3-借用') {
        borrowQty += q;
      } else if (r.tx_type === '4-報廢') {
        scrapQty += q;
      }
    }
  }
  return { inCount, inQty, outCount, outQty, pendingCount, pendingQty, borrowQty, scrapQty };
});

const logFilter = ref({ dept_group: '', tx_type: '', status: '', keyword: '' });
const summaryYear = ref(String(new Date().getFullYear()));
const monthlyRawRows = ref([]);

const empGroupFilter = ref('');
const empShiftFilter = ref('');
const empKeyword = ref('');
const empDialog = ref({ visible: false, isEdit: false, emp_id: '', emp_name: '', dept_group: '', shift: '' });

const filteredEmployeesList = computed(() => {
  return (meta.value.employees || []).filter(emp => {
    if (empGroupFilter.value && emp.dept_group !== empGroupFilter.value) return false;
    if (empShiftFilter.value && emp.shift !== empShiftFilter.value) return false;
    if (empKeyword.value) {
      const kw = empKeyword.value.toLowerCase();
      if (!String(emp.emp_id).toLowerCase().includes(kw) && !String(emp.emp_name).toLowerCase().includes(kw)) return false;
    }
    return true;
  });
});

const openEmpDialog = (row) => {
  if (row) {
    empDialog.value = { visible: true, isEdit: true, ...row };
  } else {
    empDialog.value = { visible: true, isEdit: false, emp_id: '', emp_name: '', dept_group: '', shift: '' };
  }
};

const submitEmpUpsert = async () => {
  if (!empDialog.value.emp_id || !empDialog.value.emp_name) {
    return ElMessage.warning('請輸入員編與姓名！');
  }
  submitting.value = true;
  try {
    const res = await axios.post('/api/ga/employees/upsert', empDialog.value);
    if (res.data?.success) {
      ElMessage.success(res.data.message);
      empDialog.value.visible = false;
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '儲存失敗');
  } finally {
    submitting.value = false;
  }
};

const deleteEmployee = async (row) => {
  try {
    await ElMessageBox.confirm(`確定要刪除領用人【${row.full_label}】嗎？`, '刪除確認', { type: 'warning' });
    const res = await axios.delete(`/api/ga/employees/${encodeURIComponent(row.emp_id)}`);
    if (res.data?.success) {
      ElMessage.success(res.data.message);
      await refreshAll();
    }
  } catch (e) {}
};

const stockMoveDialog = ref({ visible: false, title: '', tx_type: '1-進貨', apply_date: todayStr, item_code: '', qty: 1, operator: '', remark: '' });
const upsertDialog = ref({ visible: false, isEdit: false, item_code: '', category: 'A-文具', item_name: '', unit: '支', current_stock: 0, safety_stock: 5, max_limit: 0 });
const batchImportDialog = ref({ visible: false, rawText: '' });

const orgExcelInputRef = ref(null);
const orgImportDialog = ref({
  visible: false,
  clearGroups: true,
  groupsText: '',
  clearShifts: true,
  shiftsText: '',
  clearEmployees: true,
  employeesText: ''
});

const parsedPreviewCounts = computed(() => {
  const groups = orgImportDialog.value.groupsText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const shifts = orgImportDialog.value.shiftsText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const empLines = orgImportDialog.value.employeesText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  let empCnt = 0;
  for (const line of empLines) {
    const cols = line.split(/[\t,]+|\s{2,}/).map(c => c.trim()).filter(Boolean);
    if (cols.length >= 2 && !['員編', '工號', 'emp_id'].includes(cols[0])) empCnt++;
  }
  return { groups: groups.length, shifts: shifts.length, employees: empCnt };
});

const validApplyCount = computed(() => applyForm.value.items.filter(i => i.item_code && i.qty > 0 && getEffectiveMaxQty(i.item_code) > 0).length);
const lowStockCount = computed(() => meta.value.items.filter(i => i.current_stock <= i.safety_stock).length);

const filteredItems = (cat) => {
  if (!cat) return [];
  const prefix = cat.charAt(0).toUpperCase();
  return meta.value.items.filter(
    i => i.category === cat || String(i.item_code || '').toUpperCase().startsWith(prefix)
  );
};

const filteredStockItems = computed(() => {
  return meta.value.items.filter(item => {
    if (stockCategoryFilter.value) {
      const prefix = stockCategoryFilter.value.charAt(0).toUpperCase();
      const matchCat = item.category === stockCategoryFilter.value || String(item.item_code || '').toUpperCase().startsWith(prefix);
      if (!matchCat) return false;
    }
    if (onlyLowStock.value && item.current_stock > item.safety_stock) return false;
    if (stockKeyword.value) {
      const kw = stockKeyword.value.toLowerCase();
      if (!item.item_name.toLowerCase().includes(kw) && !item.item_code.toLowerCase().includes(kw)) return false;
    }
    return true;
  });
});

const getItemStock = (code) => {
  const found = meta.value.items.find(i => i.item_code === code);
  return found ? Number(found.current_stock || 0) : 0;
};

const getAvailableStock = (code) => {
  const found = meta.value.items.find(i => i.item_code === code);
  if (!found) return 0;
  return Math.max(0, Number(found.current_stock || 0) - Number(found.pending_qty || 0));
};

const getItemMaxLimit = (code) => {
  const found = meta.value.items.find(i => i.item_code === code);
  return found ? Number(found.max_limit || 0) : 0;
};

const getEffectiveMaxQty = (code) => {
  const avail = getAvailableStock(code);
  const limit = getItemMaxLimit(code);
  if (limit > 0) return Math.min(avail, limit);
  return avail;
};

const formatItemOptionLabel = (it) => {
  const avail = getAvailableStock(it.item_code);
  if (avail <= 0) return `${it.item_name}（⛔ 無可用庫存，無法申請）`;
  const limitStr = Number(it.max_limit || 0) > 0 ? `｜單次上限: ${it.max_limit} ${it.unit}` : '';
  return `${it.item_name}（可用: ${avail} ${it.unit}${limitStr}）`;
};

const addApplyRow = () => {
  if (applyForm.value.items.length >= 10) {
    return ElMessage.warning('單張申請單最多可申請 10 個品項！');
  }
  applyForm.value.items.push({
    categoryFilter: '', item_code: '', item_name: '', category: '', tx_type: '2-領用', qty: 1, unit: '支'
  });
};

const onCategoryFilterChange = (row) => {
  row.item_code = '';
  row.item_name = '';
  row.category = row.categoryFilter || '';
};

const onSelectApplyItem = (row, code) => {
  const found = meta.value.items.find(i => i.item_code === code);
  if (found) {
    const maxAllowed = getEffectiveMaxQty(code);
    if (maxAllowed <= 0) {
      ElMessage.warning(`【${found.item_name}】目前無可用庫存，無法申請！`);
      row.item_code = '';
      return;
    }
    row.item_name = found.item_name;
    row.category = found.category;
    row.unit = found.unit;
    if (row.qty > maxAllowed) row.qty = maxAllowed;
  }
};

// 🖨️ 列印申請物品明細 (A5 橫式滿版 16px 字體・10 列上限・表格外三欄簽名區)
const executeA5PrintWindow = ({ applyDate, deptGroup, shift, applicant, remark, items }) => {
  const MAX_ROWS = 10;
  const paddedRows = [];
  for (let i = 0; i < MAX_ROWS; i++) {
    paddedRows.push(items[i] || null);
  }

  const rowsHtml = paddedRows.map((it, idx) => {
    const bg = idx % 2 === 1 ? 'background-color:#f8fafc;' : '';
    if (!it) {
      return `
        <tr style="${bg}">
          <td>&nbsp;</td>
          <td></td>
          <td></td>
          <td></td>
          <td></td>
        </tr>
      `;
    }
    return `
      <tr style="${bg}">
        <td style="text-align:center;">${it.item_code || ''}</td>
        <td style="text-align:center;">${it.tx_type || '2-領用'}</td>
        <td style="text-align:left; padding-left:6px;">${it.item_name || ''}</td>
        <td style="text-align:right; font-weight:bold; padding-right:8px;">${it.qty || ''}</td>
        <td style="text-align:center;">${it.unit || ''}</td>
      </tr>
    `;
  }).join('');

  const unitAndShift = [deptGroup, shift].filter(Boolean).join(' / ');
  const printWin = window.open('', '_blank', 'width=860,height=640');
  if (!printWin) return ElMessage.warning('瀏覽器封鎖了彈出視窗，請允許彈出視窗以進行 A5 列印！');

  printWin.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>15庫 物品申請登記表 (A5 橫式滿版)</title>
      <style>
        @page { size: A5 landscape; margin: 4mm 6mm; }
        * { box-sizing: border-box; }
        body {
          font-family: "Microsoft JhengHei", Arial, sans-serif;
          color: #0f172a;
          margin: 0;
          padding: 0;
          font-size: 16px;
        }
        .hdr-table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
        .hdr-table td { vertical-align: middle; }
        .pchome-logo-box { display: inline-flex; align-items: baseline; font-family: "Arial Black", Arial, sans-serif; font-weight: 900; font-style: italic; }
        .pchome-blue { color: #0055a5; font-size: 20px; letter-spacing: -0.5px; }
        .pchome-red { color: #e60012; font-size: 22px; margin-left: 2px; }
        .pchome-sub { color: #e60012; font-size: 15px; font-style: normal; font-weight: 900; margin-left: 2px; }
        .form-title { text-align: center; font-size: 20px; font-weight: 900; letter-spacing: 1px; }
        .form-meta-right { text-align: right; font-size: 11px; color: #334155; line-height: 1.3; font-weight: bold; }
        .main-table { width: 100%; border-collapse: collapse; table-layout: fixed; border: 2px solid #0f172a; }
        .main-table th, .main-table td {
          border: 1px solid #475569;
          padding: 2px 5px;
          font-size: 16px;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .info-row td {
          background-color: #ffffff;
          font-weight: bold;
          padding: 4px 6px;
          font-size: 15px;
          border-bottom: 2px solid #0f172a;
        }
        .head-row th {
          background-color: #e2e8f0;
          font-weight: 900;
          text-align: center;
          padding: 4px 2px;
          font-size: 15px;
        }
        .data-rows td { height: 32px; line-height: 28px; }
        .sign-outside { width: 100%; border-collapse: collapse; margin-top: 8px; }
        .sign-outside td { font-weight: bold; font-size: 15px; padding-top: 2px; }
      </style>
    </head>
    <body>
      <table class="hdr-table">
        <tr>
          <td style="width: 27%;">
            <div class="pchome-logo-box">
              <span class="pchome-blue">PChome</span>
              <span class="pchome-red">24h</span>
              <span class="pchome-sub">購物</span>
            </div>
          </td>
          <td style="width: 46%;" class="form-title">15庫 物品申請登記表</td>
          <td style="width: 27%;" class="form-meta-right">
            A5 橫式｜最多 10 項<br/>
            單號：GA-__________
          </td>
        </tr>
      </table>

      <table class="main-table">
        <colgroup>
          <col style="width: 9%;" />
          <col style="width: 11.5%;" />
          <col style="width: 62.5%;" />
          <col style="width: 8.5%;" />
          <col style="width: 8.5%;" />
        </colgroup>
        <tr class="info-row">
          <td colspan="2" style="width: 26%;">領用日期：${applyDate || '2026 /  /  '}</td>
          <td style="width: 48%;">申請單位/班別：${unitAndShift}</td>
          <td colspan="2" style="width: 26%;">申請人：${applicant || ''}</td>
        </tr>
        <tr class="head-row">
          <th>編號</th>
          <th>申請類型</th>
          <th>品名</th>
          <th>數量</th>
          <th>單位</th>
        </tr>
        <tbody class="data-rows">
          ${rowsHtml}
        </tbody>
      </table>

      <table class="sign-outside">
        <tr>
          <td style="width: 34%; text-align: left;">領收人簽名：______________</td>
          <td style="width: 33%; text-align: center;">單位主管確認：______________</td>
          <td style="width: 33%; text-align: right;">總務發放人簽名：____________</td>
        </tr>
      </table>

      <script>
        window.onload = function() { window.print(); };
      <\/script>
    </body>
    </html>
  `);
  printWin.document.close();
};

const printApplySlipA5 = () => {
  const validItems = applyForm.value.items.filter(i => i.item_code && i.qty > 0);
  if (validItems.length === 0) {
    return ElMessage.warning('請至少選擇一項申請物品後再列印 A5 明細單！');
  }
  executeA5PrintWindow({
    applyDate: applyForm.value.apply_date,
    deptGroup: applyForm.value.dept_group,
    shift: applyForm.value.shift,
    applicant: applyForm.value.applicant,
    remark: applyForm.value.remark,
    items: validItems
  });
};

const printSingleRecordA5 = (row) => {
  executeA5PrintWindow({
    applyDate: row.apply_date,
    deptGroup: row.dept_group,
    shift: row.shift,
    applicant: row.applicant,
    remark: row.remark,
    items: [row]
  });
};

const fetchMeta = async () => {
  const res = await axios.get('/api/ga/meta');
  if (res.data.success) {
    meta.value = res.data;
    initStocktakeMap(res.data.items || []);
    autoBindApplicantFromLoginUser();
  }
};

const fetchPendingAndBorrowed = async () => {
  if (isGuestSelfService.value) return;
  const [pRes, bRes] = await Promise.all([
    axios.get('/api/ga/transactions', { params: { status: 'PENDING' } }),
    axios.get('/api/ga/transactions', { params: { borrow_status: 'BORROWED' } })
  ]);
  if (pRes.data.success) pendingList.value = pRes.data.rows;
  if (bRes.data.success) borrowedList.value = bRes.data.rows;
};

const fetchDailyLogs = async () => {
  if (isGuestSelfService.value) return;
  const [start_date, end_date] = Array.isArray(dailyDateRange.value) ? dailyDateRange.value : ['', ''];
  const res = await axios.get('/api/ga/transactions', {
    params: {
      start_date,
      end_date,
      dept_group: dailyDeptFilter.value,
      tx_type: dailyTypeFilter.value
    }
  });
  if (res.data.success) dailyLogs.value = res.data.rows;
};

const fetchLogs = async () => {
  if (isGuestSelfService.value) return;
  const res = await axios.get('/api/ga/transactions', { params: logFilter.value });
  if (res.data.success) logList.value = res.data.rows;
};

const fetchMonthlySummary = async () => {
  if (isGuestSelfService.value) return;
  const res = await axios.get('/api/ga/monthly-summary', { params: { year: summaryYear.value } });
  if (res.data.success) monthlyRawRows.value = res.data.rows;
};

const monthlyPivotRows = computed(() => {
  const map = new Map();
  for (const r of monthlyRawRows.value) {
    const key = `${r.dept_group}__${r.item_code}`;
    if (!map.has(key)) {
      map.set(key, { dept_group: r.dept_group, item_name: r.item_name });
    }
    const obj = map.get(key);
    if (r.tx_type === '1-進貨') obj[`m${r.month}_in`] = (obj[`m${r.month}_in`] || 0) + r.total_qty;
    if (r.tx_type === '2-領用') obj[`m${r.month}_out`] = (obj[`m${r.month}_out`] || 0) + r.total_qty;
  }
  return Array.from(map.values());
});

const refreshAll = async () => {
  loading.value = true;
  try {
    await Promise.all([
      loadGaQuickEntrySetting(),
      loadCurrentUserGroupAndIssuer(),
      fetchMeta(),
      fetchPendingAndBorrowed(),
      fetchDailyLogs(),
      fetchLogs(),
      fetchMonthlySummary()
    ]);
  } finally {
    loading.value = false;
  }
};

const openOrgImportDialog = () => {
  orgImportDialog.value = {
    visible: true,
    clearGroups: true,
    groupsText: (meta.value.deptGroups || []).join('\n'),
    clearShifts: true,
    shiftsText: (meta.value.shifts || []).join('\n'),
    clearEmployees: true,
    employeesText: ''
  };
};

const downloadOrgExcelTemplate = async () => {
  const XLSX = (await import('xlsx')).default || await import('xlsx');
  const wb = XLSX.utils.book_new();

  const empSheetData = [
    { '員編': '800758', '姓名': '周明瑩', '組別': '庫存作業組', '班別': '日班' },
    { '員編': '801705', '姓名': '黃翊婷', '組別': '庫存作業組', '班別': '日班' },
    { '員編': '801881', '姓名': '林家齊', '組別': '還貨作業組', '班別': '日班' }
  ];
  const wsEmp = XLSX.utils.json_to_sheet(empSheetData);
  XLSX.utils.book_append_sheet(wb, wsEmp, '領用人名單');

  const grpSheetData = (meta.value.deptGroups && meta.value.deptGroups.length > 0
    ? meta.value.deptGroups
    : ['庫存作業組', '還貨作業組', '行政-總務']
  ).map(g => ({ '領用組別': g }));
  const wsGrp = XLSX.utils.json_to_sheet(grpSheetData);
  XLSX.utils.book_append_sheet(wb, wsGrp, '領用組別');

  const shiftSheetData = (meta.value.shifts && meta.value.shifts.length > 0
    ? meta.value.shifts
    : ['日班', '夜班', '大夜班']
  ).map(s => ({ '班別': s }));
  const wsShift = XLSX.utils.json_to_sheet(shiftSheetData);
  XLSX.utils.book_append_sheet(wb, wsShift, '班別');

  XLSX.writeFile(wb, '總務領用組別班別人員匯入範本.xlsx');
};

const handleOrgExcelFileChange = async (event) => {
  const file = event.target.files ? event.target.files[0] : null;
  if (!file) return;

  try {
    const XLSX = (await import('xlsx')).default || await import('xlsx');
    const arrayBuffer = await file.arrayBuffer();
    const wb = XLSX.read(arrayBuffer, { type: 'array' });

    const groupSet = new Set();
    const shiftSet = new Set();
    const empLines = [];

    for (const sheetName of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
      for (const r of rows) {
        const grpVal = String(r['領用組別'] || r['組別'] || r['部門'] || '').trim();
        if (grpVal) groupSet.add(grpVal);

        const shiftVal = String(r['班別'] || '').trim();
        if (shiftVal) shiftSet.add(shiftVal);

        const empId = String(r['員編'] || r['工號'] || r['帳號'] || r['emp_id'] || '').trim();
        const empName = String(r['姓名'] || r['領用人'] || r['name'] || '').trim();
        if (empId || empName) {
          if (['員編', '工號'].includes(empId)) continue;
          empLines.push(`${empId || empName}\t${empName || empId}\t${grpVal}\t${shiftVal}`);
        }
      }
    }

    if (groupSet.size > 0) orgImportDialog.value.groupsText = Array.from(groupSet).join('\n');
    if (shiftSet.size > 0) orgImportDialog.value.shiftsText = Array.from(shiftSet).join('\n');
    if (empLines.length > 0) orgImportDialog.value.employeesText = empLines.join('\n');

    ElMessage.success(`✅ 成功讀取 Excel！共解析組別 ${groupSet.size} 筆、班別 ${shiftSet.size} 筆、領用人 ${empLines.length} 筆。`);
  } catch (err) {
    ElMessage.error('讀取 Excel 檔案失敗：' + err.message);
  } finally {
    if (event.target) event.target.value = '';
  }
};

const submitOrgResetImport = async () => {
  const groups = orgImportDialog.value.groupsText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const shifts = orgImportDialog.value.shiftsText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const empLines = orgImportDialog.value.employeesText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);

  const employees = [];
  for (const line of empLines) {
    const cols = line.split(/[\t,]+|\s{2,}/).map(c => c.trim()).filter(Boolean);
    if (cols.length >= 2) {
      if (['員編', '工號', 'emp_id'].includes(cols[0])) continue;
      employees.push({
        emp_id: cols[0] || '',
        emp_name: cols[1] || '',
        dept_group: cols[2] || '',
        shift: cols[3] || ''
      });
    } else if (line.includes('-')) {
      const idx = line.indexOf('-');
      employees.push({
        emp_id: line.slice(0, idx).trim(),
        emp_name: line.slice(idx + 1).trim(),
        dept_group: '',
        shift: ''
      });
    } else {
      employees.push({ emp_id: line, emp_name: line, dept_group: '', shift: '' });
    }
  }

  try {
    await ElMessageBox.confirm(
      `即將寫入：組別 ${groups.length} 筆、班別 ${shifts.length} 筆、領用人 ${employees.length} 筆。確定執行？`,
      '確認清空並覆蓋名單',
      { type: 'warning', confirmButtonText: '確認執行', cancelButtonText: '取消' }
    );
  } catch (e) {
    return;
  }

  submitting.value = true;
  try {
    const res = await axios.post('/api/ga/org-reset-import', {
      clearGroups: orgImportDialog.value.clearGroups,
      groups,
      clearShifts: orgImportDialog.value.clearShifts,
      shifts,
      clearEmployees: orgImportDialog.value.clearEmployees,
      employees
    });
    if (res.data.success) {
      ElMessage.success(res.data.message);
      orgImportDialog.value.visible = false;
      applyForm.value.dept_group = '';
      applyForm.value.shift = '';
      applyForm.value.applicant = '';
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '匯入失敗');
  } finally {
    submitting.value = false;
  }
};

const submitApply = async () => {
  const validItems = applyForm.value.items.filter(i => i.item_code && i.qty > 0);
  if (!applyForm.value.dept_group || !applyForm.value.shift || !applyForm.value.applicant || validItems.length === 0) {
    return ElMessage.warning('請完整選擇領用組別、班別、領用人並至少選擇一項有庫存的物品');
  }
  if (validItems.length > 10) {
    return ElMessage.warning('單張申請單最多可申請 10 個品項！');
  }
  const inList = filteredEmployeesByGroupAndShift.value.some(
    emp => emp.full_label === applyForm.value.applicant
  );
  if (!inList) {
    return ElMessage.warning('領用人必須從清單中選取！');
  }
  for (const row of validItems) {
    const maxAllowed = getEffectiveMaxQty(row.item_code);
    if (maxAllowed <= 0 || row.qty > maxAllowed) {
      return ElMessage.warning(`【${row.item_name}】可申領上限為 ${maxAllowed} ${row.unit}，無法申請 ${row.qty} ${row.unit}！`);
    }
  }

  submitting.value = true;
  try {
    const res = await axios.post('/api/ga/apply', {
      ...applyForm.value,
      items: validItems
    });
    if (res.data.success) {
      ElMessage.success(res.data.message);
      applyForm.value.items = [{ categoryFilter: '', item_code: '', item_name: '', category: '', tx_type: '2-領用', qty: 1, unit: '支' }];
      applyForm.value.remark = '';
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '送出失敗');
  } finally {
    submitting.value = false;
  }
};

const confirmIssueSingle = async (row) => {
  if (!canManageGA.value || !issuerName.value) {
    return ElMessage.warning('限所屬組別為「行政-總務」的人員登入後才能執行發放扣帳！');
  }
  submitting.value = true;
  try {
    const res = await axios.post('/api/ga/issue', { ids: [row.id], issuer: issuerName.value });
    if (res.data.success) {
      ElMessage.success(res.data.message);
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '發放失敗');
  } finally {
    submitting.value = false;
  }
};

const confirmIssueBatch = async () => {
  if (!canManageGA.value || !issuerName.value) {
    return ElMessage.warning('限所屬組別為「行政-總務」的人員登入後才能執行批次發放！');
  }
  submitting.value = true;
  try {
    const res = await axios.post('/api/ga/issue', { ids: selectedPendingIds.value, issuer: issuerName.value });
    if (res.data.success) {
      ElMessage.success(res.data.message);
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '批次發放失敗');
  } finally {
    submitting.value = false;
  }
};

const rejectSingle = async (row) => {
  if (!canManageGA.value) return;
  try {
    const { value } = await ElMessageBox.prompt('請輸入駁回原因（可留空）', '駁回申請單', {
      confirmButtonText: '確認駁回',
      cancelButtonText: '取消'
    });
    const res = await axios.post(`/api/ga/reject/${row.id}`, { issuer: issuerName.value || '行政-總務', reason: value || '' });
    if (res.data.success) {
      ElMessage.success(res.data.message);
      await refreshAll();
    }
  } catch (e) {}
};

const returnBorrowed = async (row) => {
  if (!canManageGA.value) return;
  try {
    await ElMessageBox.confirm(`確認【${row.applicant}】已歸還「${row.item_name} x ${row.qty}」？`, '設備歸還確認');
    const res = await axios.post(`/api/ga/return/${row.id}`);
    if (res.data.success) {
      ElMessage.success(res.data.message);
      await refreshAll();
    }
  } catch (e) {}
};

const openStockMoveDialog = (type) => {
  stockMoveDialog.value = {
    visible: true,
    title: type === '1-進貨' ? '➕ 登記進貨 / 期初入庫' : '🗑️ 登記報廢扣帳',
    tx_type: type,
    apply_date: todayStr,
    item_code: '',
    qty: 1,
    operator: issuerName.value || '行政-總務',
    remark: ''
  };
};

const submitStockMove = async () => {
  if (!stockMoveDialog.value.item_code) return ElMessage.warning('請選擇品項');
  submitting.value = true;
  try {
    const res = await axios.post('/api/ga/stock-move', stockMoveDialog.value);
    if (res.data.success) {
      ElMessage.success(res.data.message);
      stockMoveDialog.value.visible = false;
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '登記失敗');
  } finally {
    submitting.value = false;
  }
};

const openUpsertItemDialog = (row) => {
  if (row) {
    upsertDialog.value = { visible: true, isEdit: true, max_limit: 0, ...row };
  } else {
    upsertDialog.value = { visible: true, isEdit: false, item_code: '', category: 'A-文具', item_name: '', unit: '支', current_stock: 0, safety_stock: 5, max_limit: 0 };
  }
};

const submitUpsertItem = async () => {
  try {
    const res = await axios.post('/api/ga/items/upsert', upsertDialog.value);
    if (res.data.success) {
      ElMessage.success(res.data.message);
      upsertDialog.value.visible = false;
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '儲存失敗');
  }
};

const openBatchImportDialog = () => {
  batchImportDialog.value = { visible: true, rawText: '' };
};

const submitBatchImport = async () => {
  const lines = batchImportDialog.value.rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const rows = [];
  for (const line of lines) {
    const parts = line.split(/[\t,]+/);
    if (parts.length >= 2) {
      rows.push({
        item_code: parts[0].trim(),
        current_stock: Number(parts[1].trim() || 0),
        max_limit: parts[2] != null && parts[2].trim() !== '' ? Number(parts[2].trim()) : null
      });
    }
  }
  if (rows.length === 0) return ElMessage.warning('無法解析有效格式，請確認每行包含「編號」與「庫存數量」');
  try {
    const res = await axios.post('/api/ga/items/batch-import', { rows });
    if (res.data.success) {
      ElMessage.success(res.data.message);
      batchImportDialog.value.visible = false;
      await refreshAll();
    }
  } catch (err) {
    ElMessage.error(err.response?.data?.message || '匯入失敗');
  }
};

const exportDailyCsv = () => {
  const headers = ['日期', '發放狀態', '項目', '組別', '編號', '品名', '數量', '單位', '領用/經辦人', '發放人(總務)', '確認時間', '備註'];
  const csvRows = [headers.join(',')];
  for (const r of dailyLogs.value) {
    const st = r.status === 'COMPLETED' ? '已完成' : (r.status === 'PENDING' ? '待發放' : '已駁回');
    csvRows.push([
      r.apply_date, st, r.tx_type, `"${r.dept_group}"`, r.item_code, `"${r.item_name}"`,
      r.qty, r.unit, `"${r.applicant}"`, `"${r.issuer || ''}"`, `"${r.issued_at || ''}"`, `"${r.remark || ''}"`
    ].join(','));
  }
  const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  const labelDate = Array.isArray(dailyDateRange.value) ? `${dailyDateRange.value[0]}_${dailyDateRange.value[1]}` : todayStr;
  link.download = `每日進貨及領用明細_${labelDate}.csv`;
  link.click();
};

const exportMonthlyCsv = () => {
  const headers = ['年份', '組別', '品項'];
  for (let m = 1; m <= 12; m++) {
    headers.push(`${m}月進貨`, `${m}月領用`);
  }
  const csvRows = [headers.join(',')];
  for (const r of monthlyPivotRows.value) {
    const line = [summaryYear.value, `"${r.dept_group}"`, `"${r.item_name}"`];
    for (let m = 1; m <= 12; m++) {
      line.push(r[`m${m}_in`] || 0, r[`m${m}_out`] || 0);
    }
    csvRows.push(line.join(','));
  }
  const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `各項耗材設備領用總明細_${summaryYear.value}.csv`;
  link.click();
};

onMounted(async () => {
  window.addEventListener('resize', handleResize);
  if (isGuestSelfService.value) {
    const savedId = localStorage.getItem('ga_guest_emp_id');
    if (savedId) {
      guestEmpIdInput.value = savedId;
      await verifyGuestEmpId();
    }
  }
  await refreshAll();
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
});
</script>

<style scoped>
.ga-page {
  padding: 16px 20px;
  height: calc(100vh - 52px);
  box-sizing: border-box;
  overflow-y: auto;
  background-color: #0f172a;
  color: #f8fafc;
}

.guest-verify-overlay {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: calc(100vh - 100px);
}

.guest-verify-card {
  width: 100%;
  max-width: 400px;
  background-color: #1e293b;
  border: 1px solid #38bdf8;
  border-radius: 14px;
  padding: 28px 24px;
  text-align: center;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
}

.gv-icon {
  font-size: 42px;
  margin-bottom: 10px;
}

.guest-verify-card h2 {
  margin: 0 0 8px 0;
  color: #38bdf8;
  font-size: 19px;
}

.gv-desc {
  font-size: 13px;
  color: #94a3b8;
  line-height: 1.5;
  margin-bottom: 18px;
}

.mobile-cards-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}

.mobile-item-card {
  background-color: #0f172a;
  border: 1px solid #334155;
  border-radius: 10px;
  padding: 12px;
}

.mic-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.mic-index {
  font-weight: 700;
  color: #38bdf8;
  font-size: 14px;
}

.mic-row {
  margin-bottom: 10px;
}

.mic-row label,
.mic-grid-2 label {
  display: block;
  font-size: 12px;
  color: #94a3b8;
  margin-bottom: 4px;
}

.mic-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.ga-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  background-color: #1e293b;
  border: 1px solid #334155;
  border-radius: 10px;
  padding: 12px 18px;
  margin-bottom: 14px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.header-title {
  font-size: 17px;
  font-weight: 700;
  color: #38bdf8;
}

.ga-main-card {
  background-color: #1e293b;
  border: 1px solid #334155;
  border-radius: 10px;
  overflow: hidden;
}

.dark-notice-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background-color: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.35);
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 16px;
  font-size: 13px;
  color: #e2e8f0;
  line-height: 1.5;
}

.dark-warn-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background-color: rgba(250, 204, 21, 0.12);
  border: 1px solid rgba(250, 204, 21, 0.4);
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 14px;
  font-size: 13px;
  color: #fef08a;
}

.daily-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 14px;
}

@media (max-width: 1100px) {
  .daily-kpi-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.daily-kpi-card {
  background-color: #0f172a;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-label {
  font-size: 12px;
  color: #94a3b8;
}

.kpi-val {
  font-size: 16px;
  font-weight: 700;
}

.text-green { color: #4ade80; }
.text-blue { color: #38bdf8; }
.text-yellow { color: #facc15; }
.text-purple { color: #c084fc; }

.section-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 10px 0 10px;
  flex-wrap: wrap;
  gap: 8px;
}

.section-title {
  font-size: 14px;
  font-weight: 700;
  color: #38bdf8;
}

.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 10px;
}

.toolbar-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.field-label {
  font-size: 13px;
  color: #cbd5e1;
  font-weight: 600;
}

.text-muted {
  color: #64748b;
  font-size: 12px;
}

.submit-bar {
  display: flex;
  justify-content: flex-start;
  padding-top: 4px;
}

/* 深度覆寫 Element Plus 為系統暗黑主色 */
:deep(.el-tabs--border-card) {
  background-color: #1e293b !important;
  border: none !important;
}

:deep(.el-tabs--border-card > .el-tabs__header) {
  background-color: #0f172a !important;
  border-bottom: 1px solid #334155 !important;
}

:deep(.el-tabs--border-card > .el-tabs__header .el-tabs__item) {
  color: #94a3b8 !important;
  border-right: 1px solid #334155 !important;
  font-weight: 600;
  height: 42px;
  line-height: 42px;
}

:deep(.el-tabs--border-card > .el-tabs__header .el-tabs__item:hover) {
  color: #38bdf8 !important;
}

:deep(.el-tabs--border-card > .el-tabs__header .el-tabs__item.is-active) {
  background-color: #1e293b !important;
  color: #38bdf8 !important;
  border-bottom-color: #1e293b !important;
}

:deep(.el-tabs--border-card > .el-tabs__content) {
  background-color: #1e293b !important;
  padding: 18px !important;
  color: #f8fafc !important;
}

:deep(.el-form-item__label) {
  color: #cbd5e1 !important;
  font-weight: 600;
  padding-bottom: 4px !important;
}

:deep(.el-input__wrapper),
:deep(.el-textarea__inner),
:deep(.el-select__wrapper),
:deep(.el-range-editor.el-input__wrapper) {
  background-color: #0f172a !important;
  box-shadow: 0 0 0 1px #334155 inset !important;
  color: #f8fafc !important;
}

:deep(.el-input__inner),
:deep(.el-select__selected-item),
:deep(.el-select__placeholder),
:deep(.el-range-input) {
  color: #f8fafc !important;
}

:deep(.el-range-separator) {
  color: #94a3b8 !important;
}

:deep(.el-select__placeholder.is-transparent) {
  color: #64748b !important;
}

:deep(.el-input-number__decrease),
:deep(.el-input-number__increase) {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #38bdf8 !important;
}

:deep(.el-radio-button__inner) {
  background-color: #0f172a !important;
  border-color: #334155 !important;
  color: #cbd5e1 !important;
}

:deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
  background-color: #0284c7 !important;
  border-color: #0284c7 !important;
  color: #ffffff !important;
}

:deep(.el-table) {
  background-color: #0f172a !important;
  color: #f8fafc !important;
  --el-table-border-color: #334155;
  --el-table-header-bg-color: #0f172a;
  --el-table-row-hover-bg-color: #1e293b;
}

:deep(.el-table th.el-table__cell) {
  background-color: #0f172a !important;
  color: #38bdf8 !important;
  font-weight: 700;
  border-bottom: 1px solid #334155 !important;
}

:deep(.el-table td.el-table__cell) {
  background-color: #162032 !important;
  color: #f8fafc !important;
  border-bottom: 1px solid #334155 !important;
}

:deep(.el-table--striped .el-table__body tr.el-table__row--striped td.el-table__cell) {
  background-color: #111927 !important;
}
</style>