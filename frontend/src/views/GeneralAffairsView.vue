<!-- frontend/src/views/GeneralAffairsView.vue -->
<template>
  <div class="ga-page dark-bg">
    <!-- 頂部標題與狀態列（對齊 HomeDashboard 風格） -->
    <div class="ga-header">
      <div class="header-left">
        <span class="header-title">📎 總務文具與耗材設備管理</span>
        <el-tag v-if="pendingList.length > 0" type="danger" effect="dark" round>
          待發放申請：{{ pendingList.length }} 筆
        </el-tag>
        <el-tag v-else type="success" effect="dark" round>
          ✓ 目前無待發放申請
        </el-tag>
        <el-tag v-if="lowStockCount > 0" type="warning" effect="dark" round>
          ⚠️ 低庫存警戒：{{ lowStockCount }} 項
        </el-tag>
      </div>

      <div class="header-right">
        <el-button type="primary" size="small" @click="refreshAll" :loading="loading">
          🔄 重新整理資料
        </el-button>
      </div>
    </div>

    <!-- 主分頁容器 -->
    <div class="ga-main-card">
      <el-tabs v-model="activeTab" type="border-card" class="dark-tabs">
        <!-- ==================== 分頁 1：現場幹部填單申請 ==================== -->
        <el-tab-pane label="📝 現場領用 / 借用申請" name="apply">
          <div class="dark-notice-bar">
            <span class="notice-icon">ℹ️</span>
            <span>現場幹部填單送出後，系統會先建立「待發放」申請單（<strong>暫不扣庫存</strong>）；待總務人員實際點交發放並按下「確認已發放」後才正式扣減庫存。</span>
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
                  <el-select v-model="applyForm.dept_group" filterable placeholder="請選擇組別" style="width: 100%;">
                    <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="6" :md="5">
                <el-form-item label="班別">
                  <el-select v-model="applyForm.shift" clearable placeholder="請選擇班別" style="width: 100%;">
                    <el-option v-for="s in meta.shifts" :key="s" :label="s" :value="s" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="6" :md="9">
                <el-form-item label="領用人（輸入工號或姓名搜尋）" required>
                  <el-select
                    v-model="applyForm.applicant"
                    filterable
                    allow-create
                    default-first-option
                    placeholder="輸入工號或姓名（如 800590）"
                    style="width: 100%;"
                  >
                    <el-option
                      v-for="emp in meta.employees"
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

            <!-- 多筆品項清單 -->
            <div class="section-toolbar">
              <span class="section-title">📋 申請物品明細（可一次新增多項，同批送出）</span>
              <el-button type="success" size="small" @click="addApplyRow">➕ 新增一列品項</el-button>
            </div>

            <el-table :data="applyForm.items" border size="default" style="width: 100%; margin-bottom: 18px;">
              <el-table-column label="類別篩選" width="160">
                <template #default="{ row }">
                  <el-select v-model="row.categoryFilter" clearable placeholder="全部類別" style="width: 100%;">
                    <el-option label="A-文具" value="A-文具" />
                    <el-option label="B-雜項" value="B-雜項" />
                    <el-option label="C-設備" value="C-設備" />
                    <el-option label="D-清潔用品" value="D-清潔用品" />
                    <el-option label="E-耗材" value="E-耗材" />
                  </el-select>
                </template>
              </el-table-column>

              <el-table-column label="品項（輸入編號或品名關鍵字搜尋）" min-width="340">
                <template #default="{ row }">
                  <el-select
                    v-model="row.item_code"
                    filterable
                    placeholder="搜尋 A01 或 原子筆..."
                    style="width: 100%;"
                    @change="(val) => onSelectApplyItem(row, val)"
                  >
                    <el-option
                      v-for="it in filteredItems(row.categoryFilter)"
                      :key="it.item_code"
                      :label="`${it.item_name}（現有庫存: ${it.current_stock} ${it.unit}）`"
                      :value="it.item_code"
                    />
                  </el-select>
                </template>
              </el-table-column>

              <el-table-column label="現有庫存" width="120" align="center">
                <template #default="{ row }">
                  <template v-if="row.item_code">
                    <el-tag :type="getItemStock(row.item_code) >= row.qty ? 'success' : 'danger'" effect="dark">
                      {{ getItemStock(row.item_code) }} {{ row.unit }}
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
                  <el-input-number v-model="row.qty" :min="1" :max="9999" style="width: 100%;" />
                </template>
              </el-table-column>

              <el-table-column label="單位" width="105">
                <template #default="{ row }">
                  <el-select v-model="row.unit" style="width: 100%;">
                    <el-option v-for="u in meta.units" :key="u" :label="u" :value="u" />
                  </el-select>
                </template>
              </el-table-column>

              <el-table-column label="操作" width="80" align="center">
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

            <div class="submit-bar">
              <el-button type="primary" size="large" @click="submitApply" :loading="submitting" style="padding: 12px 28px; font-weight: bold;">
                📤 送出領用申請單（共 {{ validApplyCount }} 項）
              </el-button>
            </div>
          </el-form>
        </el-tab-pane>

        <!-- ==================== 分頁 2：總務待發放審核 & 確認扣庫存 ==================== -->
        <el-tab-pane name="issue">
          <template #label>
            <span>
              ✅ 總務確認發放作業
              <el-badge v-if="pendingList.length > 0" :value="pendingList.length" style="margin-left: 6px;" />
            </span>
          </template>

          <div class="toolbar-row">
            <div class="toolbar-group">
              <span class="field-label">發放人（總務）：</span>
              <el-select
                v-model="issuerName"
                filterable
                allow-create
                default-first-option
                placeholder="選擇或輸入發放人姓名"
                style="width: 240px;"
              >
                <el-option
                  v-for="emp in meta.employees"
                  :key="emp.emp_id"
                  :label="emp.full_label"
                  :value="emp.full_label"
                />
              </el-select>
            </div>

            <el-button
              type="success"
              :disabled="selectedPendingIds.length === 0"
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
            <el-table-column type="selection" width="48" align="center" />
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
            <el-table-column label="發放確認" width="175" fixed="right" align="center">
              <template #default="{ row }">
                <el-button type="success" size="small" @click="confirmIssueSingle(row)">確認已發放</el-button>
                <el-button type="danger" link size="small" @click="rejectSingle(row)">駁回</el-button>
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
                  <el-button type="warning" size="small" @click="returnBorrowed(row)">確認歸還</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>

        <!-- ==================== 分頁 3：庫存總覽、進貨登記與期初盤點匯入 ==================== -->
        <el-tab-pane label="📦 庫存總覽 / 進貨與期初匯入" name="stock">
          <div class="toolbar-row">
            <div class="toolbar-group">
              <el-select v-model="stockCategoryFilter" clearable placeholder="全部類別" style="width: 150px;">
                <el-option label="A-文具" value="A-文具" />
                <el-option label="B-雜項" value="B-雜項" />
                <el-option label="C-設備" value="C-設備" />
                <el-option label="D-清潔用品" value="D-清潔用品" />
                <el-option label="E-耗材" value="E-耗材" />
              </el-select>
              <el-input v-model="stockKeyword" clearable placeholder="搜尋編號或品名..." style="width: 240px;" />
              <el-checkbox v-model="onlyLowStock" style="color: #e2e8f0;">僅顯示低於安全存量</el-checkbox>
            </div>

            <div class="toolbar-group">
              <el-button type="primary" @click="openStockMoveDialog('1-進貨')">➕ 登記進貨 / 入庫</el-button>
              <el-button type="danger" plain @click="openStockMoveDialog('4-報廢')">🗑️ 登記報廢</el-button>
              <el-button type="success" plain @click="openBatchImportDialog">📥 批次匯入期初庫存</el-button>
              <el-button @click="openUpsertItemDialog(null)">🆕 新增品項</el-button>
            </div>
          </div>

          <el-table :data="filteredStockItems" border stripe size="default" height="calc(100vh - 280px)">
            <el-table-column prop="item_code" label="編號" width="100" sortable align="center" />
            <el-table-column prop="category" label="類別" width="125" sortable align="center" />
            <el-table-column prop="item_name" label="品名" min-width="260" />
            <el-table-column prop="unit" label="單位" width="85" align="center" />
            <el-table-column label="現有庫存" width="125" align="right" sortable prop="current_stock">
              <template #default="{ row }">
                <el-tag :type="row.current_stock <= row.safety_stock ? 'danger' : 'success'" effect="dark">
                  {{ row.current_stock }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="pending_qty" label="待發放預扣" width="120" align="right">
              <template #default="{ row }">
                <span v-if="row.pending_qty > 0" style="color: #facc15; font-weight: 700;">{{ row.pending_qty }}</span>
                <span v-else class="text-muted">0</span>
              </template>
            </el-table-column>
            <el-table-column prop="safety_stock" label="安全警戒線" width="115" align="right" />
            <el-table-column label="管理操作" width="150" align="center" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link @click="openUpsertItemDialog(row)">修改庫存/警戒線</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- ==================== 分頁 4：進銷存流水與月度領用總明細 ==================== -->
        <el-tab-pane label="📊 進銷存明細與月度總表" name="report">
          <div class="toolbar-row">
            <el-radio-group v-model="reportSubMode">
              <el-radio-button label="logs">進銷存流水明細</el-radio-button>
              <el-radio-button label="monthly">年度各組月度領用總表（匯出 Excel）</el-radio-button>
            </el-radio-group>
          </div>

          <!-- 子模式 A：流水明細 -->
          <div v-if="reportSubMode === 'logs'">
            <div class="toolbar-row">
              <div class="toolbar-group">
                <el-select v-model="logFilter.dept_group" clearable placeholder="篩選組別" style="width: 150px;">
                  <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
                </el-select>
                <el-select v-model="logFilter.tx_type" clearable placeholder="異動類型" style="width: 130px;">
                  <el-option label="1-進貨" value="1-進貨" />
                  <el-option label="2-領用" value="2-領用" />
                  <el-option label="3-借用" value="3-借用" />
                  <el-option label="4-報廢" value="4-報廢" />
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
              <el-table-column prop="tx_type" label="項目" width="95" align="center" />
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
      </el-tabs>
    </div>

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
          <el-input v-model="stockMoveDialog.operator" placeholder="例如：總務" />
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

    <!-- 彈窗 2：新增/修改單一品項與庫存 -->
    <el-dialog v-model="upsertDialog.visible" :title="upsertDialog.isEdit ? '修改品項庫存與警戒線' : '新增品項'" width="480px">
      <el-form :model="upsertDialog" label-width="100px">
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
        <el-form-item label="安全警戒線">
          <el-input-number v-model="upsertDialog.safety_stock" :min="0" :max="99999" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="upsertDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="submitUpsertItem">儲存</el-button>
      </template>
    </el-dialog>

    <!-- 彈窗 3：批次貼上匯入期初庫存 -->
    <el-dialog v-model="batchImportDialog.visible" title="📥 批次匯入期初庫存（直接從 Excel 複製貼上）" width="560px">
      <div class="dark-notice-bar" style="margin-bottom: 12px;">
        <span class="notice-icon">💡</span>
        <span>請直接從 Excel 複製兩欄（第1欄：品項編號如 <strong>A01</strong>，第2欄：現有庫存數量），貼入下方框內即可一鍵更新！</span>
      </div>
      <el-input
        v-model="batchImportDialog.rawText"
        type="textarea"
        :rows="10"
        placeholder="範例（直接從 Excel 複製貼上）：&#10;A01	50&#10;A02	30&#10;B05	12"
      />
      <template #footer>
        <el-button @click="batchImportDialog.visible = false">取消</el-button>
        <el-button type="primary" @click="submitBatchImport">執行批次更新庫存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import axios from 'axios';
import { ElMessage, ElMessageBox } from 'element-plus';

const loading = ref(false);
const submitting = ref(false);
const activeTab = ref('apply');
const reportSubMode = ref('logs');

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
const issuerName = ref('');

// 申請表單
const todayStr = new Date().toISOString().slice(0, 10);
const applyForm = ref({
  apply_date: todayStr,
  dept_group: '',
  shift: '日班 8:00-17:00',
  applicant: '',
  remark: '',
  items: [
    { categoryFilter: '', item_code: '', item_name: '', category: '', tx_type: '2-領用', qty: 1, unit: '支' }
  ]
});

// 庫存篩選
const stockCategoryFilter = ref('');
const stockKeyword = ref('');
const onlyLowStock = ref(false);

// 流水篩選
const logFilter = ref({ dept_group: '', tx_type: '', status: '', keyword: '' });
const summaryYear = ref(String(new Date().getFullYear()));
const monthlyRawRows = ref([]);

// 彈窗狀態
const stockMoveDialog = ref({ visible: false, title: '', tx_type: '1-進貨', apply_date: todayStr, item_code: '', qty: 1, operator: '總務', remark: '' });
const upsertDialog = ref({ visible: false, isEdit: false, item_code: '', category: 'A-文具', item_name: '', unit: '支', current_stock: 0, safety_stock: 5 });
const batchImportDialog = ref({ visible: false, rawText: '' });

const validApplyCount = computed(() => applyForm.value.items.filter(i => i.item_code && i.qty > 0).length);
const lowStockCount = computed(() => meta.value.items.filter(i => i.current_stock <= i.safety_stock).length);

const filteredItems = (cat) => {
  if (!cat) return meta.value.items;
  return meta.value.items.filter(i => i.category === cat);
};

const filteredStockItems = computed(() => {
  return meta.value.items.filter(item => {
    if (stockCategoryFilter.value && item.category !== stockCategoryFilter.value) return false;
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
  return found ? found.current_stock : 0;
};

const addApplyRow = () => {
  applyForm.value.items.push({
    categoryFilter: '', item_code: '', item_name: '', category: '', tx_type: '2-領用', qty: 1, unit: '支'
  });
};

const onSelectApplyItem = (row, code) => {
  const found = meta.value.items.find(i => i.item_code === code);
  if (found) {
    row.item_name = found.item_name;
    row.category = found.category;
    row.unit = found.unit;
  }
};

const fetchMeta = async () => {
  const res = await axios.get('/api/ga/meta');
  if (res.data.success) {
    meta.value = res.data;
  }
};

const fetchPendingAndBorrowed = async () => {
  const [pRes, bRes] = await Promise.all([
    axios.get('/api/ga/transactions', { params: { status: 'PENDING' } }),
    axios.get('/api/ga/transactions', { params: { borrow_status: 'BORROWED' } })
  ]);
  if (pRes.data.success) pendingList.value = pRes.data.rows;
  if (bRes.data.success) borrowedList.value = bRes.data.rows;
};

const fetchLogs = async () => {
  const res = await axios.get('/api/ga/transactions', { params: logFilter.value });
  if (res.data.success) logList.value = res.data.rows;
};

const fetchMonthlySummary = async () => {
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
    await Promise.all([fetchMeta(), fetchPendingAndBorrowed(), fetchLogs(), fetchMonthlySummary()]);
  } finally {
    loading.value = false;
  }
};

const submitApply = async () => {
  const validItems = applyForm.value.items.filter(i => i.item_code && i.qty > 0);
  if (!applyForm.value.dept_group || !applyForm.value.applicant || validItems.length === 0) {
    return ElMessage.warning('請填寫組別、領用人並至少選擇一項物品');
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
  if (!issuerName.value) return ElMessage.warning('請先在上方選擇或輸入「發放人（總務）」');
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
  if (!issuerName.value) return ElMessage.warning('請先在上方選擇或輸入「發放人（總務）」');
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
  try {
    const { value } = await ElMessageBox.prompt('請輸入駁回原因（可留空）', '駁回申請單', {
      confirmButtonText: '確認駁回',
      cancelButtonText: '取消'
    });
    const res = await axios.post(`/api/ga/reject/${row.id}`, { issuer: issuerName.value || '總務', reason: value || '' });
    if (res.data.success) {
      ElMessage.success(res.data.message);
      await refreshAll();
    }
  } catch (e) {}
};

const returnBorrowed = async (row) => {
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
    operator: issuerName.value || '總務',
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
    upsertDialog.value = { visible: true, isEdit: true, ...row };
  } else {
    upsertDialog.value = { visible: true, isEdit: false, item_code: '', category: 'A-文具', item_name: '', unit: '支', current_stock: 0, safety_stock: 5 };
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
      rows.push({ item_code: parts[0].trim(), current_stock: Number(parts[1].trim() || 0) });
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

onMounted(() => {
  refreshAll();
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

.section-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 10px 0 10px;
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
}

.submit-bar {
  display: flex;
  justify-content: flex-start;
  padding-top: 4px;
}

/* ==================== 深度覆寫 Element Plus 為系統暗黑主色 ==================== */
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
:deep(.el-select__wrapper) {
  background-color: #0f172a !important;
  box-shadow: 0 0 0 1px #334155 inset !important;
  color: #f8fafc !important;
}

:deep(.el-input__inner),
:deep(.el-select__selected-item),
:deep(.el-select__placeholder) {
  color: #f8fafc !important;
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