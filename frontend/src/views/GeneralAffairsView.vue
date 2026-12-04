<template>
  <div class="ga-container" style="padding: 16px;">
    <el-card shadow="never">
      <template #header>
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 18px; font-weight: 700;">📎 總務文具與耗材設備管理</span>
            <el-tag v-if="pendingList.length > 0" type="danger" effect="dark">
              待發放申請：{{ pendingList.length }} 筆
            </el-tag>
            <el-tag v-else type="success">目前無待發放申請</el-tag>
          </div>
          <el-button type="primary" plain size="small" @click="refreshAll" :loading="loading">
            🔄 重新整理資料
          </el-button>
        </div>
      </template>

      <el-tabs v-model="activeTab" type="border-card">
        <!-- ==================== 分頁 1：現場幹部填單申請 ==================== -->
        <el-tab-pane label="📝 現場領用 / 借用申請" name="apply">
          <el-alert
            title="現場幹部填單送出後，系統會先建立「待發放」申請單（暫不扣庫存）；待總務人員實際點交發放並按下「確認已發放」後才正式扣減庫存。"
            type="info"
            show-icon
            :closable="false"
            style="margin-bottom: 16px;"
          />

          <el-form :model="applyForm" label-width="90px" style="max-width: 980px;">
            <el-row :gutter="16">
              <el-col :xs="24" :sm="8">
                <el-form-item label="申請日期" required>
                  <el-date-picker
                    v-model="applyForm.apply_date"
                    type="date"
                    value-format="YYYY-MM-DD"
                    style="width: 100%;"
                  />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="8">
                <el-form-item label="領用組別" required>
                  <el-select v-model="applyForm.dept_group" filterable placeholder="請選擇組別" style="width: 100%;">
                    <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="8">
                <el-form-item label="班別">
                  <el-select v-model="applyForm.shift" clearable placeholder="請選擇班別" style="width: 100%;">
                    <el-option v-for="s in meta.shifts" :key="s" :label="s" :value="s" />
                  </el-select>
                </el-form-item>
              </el-col>
            </el-row>

            <el-row :gutter="16">
              <el-col :xs="24" :sm="12">
                <el-form-item label="領用人" required>
                  <el-select
                    v-model="applyForm.applicant"
                    filterable
                    allow-create
                    default-first-option
                    placeholder="輸入工號或姓名搜尋（如 800590）"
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
              <el-col :xs="24" :sm="12">
                <el-form-item label="整單備註">
                  <el-input v-model="applyForm.remark" placeholder="選填（例如：現場作業補充、活動支援）" />
                </el-form-item>
              </el-col>
            </el-row>

            <!-- 多筆品項清單 -->
            <div style="margin: 12px 0 8px; display: flex; justify-content: space-between; align-items: center;">
              <span style="font-weight: 600;">申請物品明細（可一次新增多項）</span>
              <el-button type="success" size="small" @click="addApplyRow">+ 新增一列品項</el-button>
            </div>

            <el-table :data="applyForm.items" border size="small" style="margin-bottom: 16px;">
              <el-table-column label="類別篩選" width="140">
                <template #default="{ row }">
                  <el-select v-model="row.categoryFilter" clearable placeholder="全部類別" size="small">
                    <el-option label="A-文具" value="A-文具" />
                    <el-option label="B-雜項" value="B-雜項" />
                    <el-option label="C-設備" value="C-設備" />
                    <el-option label="D-清潔用品" value="D-清潔用品" />
                  </el-select>
                </template>
              </el-table-column>

              <el-table-column label="品項（輸入編號或品名搜尋）" min-width="260">
                <template #default="{ row }">
                  <el-select
                    v-model="row.item_code"
                    filterable
                    placeholder="搜尋 A01 或 原子筆..."
                    size="small"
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

              <el-table-column label="類型" width="115">
                <template #default="{ row }">
                  <el-select v-model="row.tx_type" size="small">
                    <el-option label="2-領用" value="2-領用" />
                    <el-option label="3-借用" value="3-借用" />
                  </el-select>
                </template>
              </el-table-column>

              <el-table-column label="申請數量" width="120">
                <template #default="{ row }">
                  <el-input-number v-model="row.qty" :min="1" :max="9999" size="small" style="width: 100%;" />
                </template>
              </el-table-column>

              <el-table-column label="單位" width="90">
                <template #default="{ row }">
                  <el-select v-model="row.unit" size="small">
                    <el-option v-for="u in meta.units" :key="u" :label="u" :value="u" />
                  </el-select>
                </template>
              </el-table-column>

              <el-table-column label="操作" width="70" align="center">
                <template #default="{ $index }">
                  <el-button
                    type="danger"
                    link
                    size="small"
                    :disabled="applyForm.items.length === 1"
                    @click="applyForm.items.splice($index, 1)"
                  >
                    刪除
                  </el-button>
                </template>
              </el-table-column>
            </el-table>

            <el-button type="primary" size="large" @click="submitApply" :loading="submitting">
              📤 送出領用申請單
            </el-button>
          </el-form>
        </el-tab-pane>

        <!-- ==================== 分頁 2：總務待發放審核 & 確認扣庫存 ==================== -->
        <el-tab-pane name="issue">
          <template #label>
            <span>
              ✅ 總務確認發放作業
              <el-badge v-if="pendingList.length > 0" :value="pendingList.length" style="margin-left: 4px;" />
            </span>
          </template>

          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 10px;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span>發放人（總務）：</span>
              <el-select
                v-model="issuerName"
                filterable
                allow-create
                default-first-option
                placeholder="選擇或輸入發放人姓名"
                style="width: 220px;"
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
              ✔️ 批次確認已發放並扣庫存（已選 {{ selectedPendingIds.length }} 筆）
            </el-button>
          </div>

          <el-table
            :data="pendingList"
            border
            stripe
            size="small"
            @selection-change="(rows) => selectedPendingIds = rows.map(r => r.id)"
          >
            <el-table-column type="selection" width="45" />
            <el-table-column prop="apply_date" label="申請日期" width="105" />
            <el-table-column prop="dept_group" label="申請組別" width="120" />
            <el-table-column prop="shift" label="班別" width="130" />
            <el-table-column prop="applicant" label="領用人" width="140" />
            <el-table-column prop="tx_type" label="項目" width="90">
              <template #default="{ row }">
                <el-tag :type="row.tx_type === '3-借用' ? 'warning' : 'primary'" size="small">{{ row.tx_type }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="item_name" label="品名" min-width="200" />
            <el-table-column label="申請數量" width="100" align="right">
              <template #default="{ row }">
                <strong style="font-size: 14px;">{{ row.qty }} {{ row.unit }}</strong>
              </template>
            </el-table-column>
            <el-table-column label="現有庫存" width="100" align="right">
              <template #default="{ row }">
                <el-tag :type="getItemStock(row.item_code) >= row.qty ? 'success' : 'danger'" size="small">
                  {{ getItemStock(row.item_code) }} {{ row.unit }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="備註" min-width="130" />
            <el-table-column label="操作" width="170" fixed="right" align="center">
              <template #default="{ row }">
                <el-button type="success" size="small" @click="confirmIssueSingle(row)">確認已發放</el-button>
                <el-button type="danger" link size="small" @click="rejectSingle(row)">駁回</el-button>
              </template>
            </el-table-column>
          </el-table>

          <!-- 外借中未歸還設備清單 -->
          <div style="margin-top: 24px;">
            <h4 style="margin-bottom: 10px;">🔄 外借中設備追蹤（歸還後自動加回庫存）</h4>
            <el-table :data="borrowedList" border size="small">
              <el-table-column prop="apply_date" label="借用日期" width="110" />
              <el-table-column prop="dept_group" label="借用組別" width="120" />
              <el-table-column prop="applicant" label="借用人" width="140" />
              <el-table-column prop="item_name" label="設備名稱" min-width="200" />
              <el-table-column label="數量" width="90">
                <template #default="{ row }">{{ row.qty }} {{ row.unit }}</template>
              </el-table-column>
              <el-table-column prop="issuer" label="發放人" width="130" />
              <el-table-column label="操作" width="120" align="center">
                <template #default="{ row }">
                  <el-button type="warning" size="small" @click="returnBorrowed(row)">確認歸還</el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>

        <!-- ==================== 分頁 3：庫存總覽、進貨登記與期初盤點匯入 ==================== -->
        <el-tab-pane label="📦 庫存總覽 / 進貨與期初匯入" name="stock">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 10px;">
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <el-select v-model="stockCategoryFilter" clearable placeholder="全部類別" style="width: 140px;">
                <el-option label="A-文具" value="A-文具" />
                <el-option label="B-雜項" value="B-雜項" />
                <el-option label="C-設備" value="C-設備" />
                <el-option label="D-清潔用品" value="D-清潔用品" />
                <el-option label="E-耗材" value="E-耗材" />
              </el-select>
              <el-input v-model="stockKeyword" clearable placeholder="搜尋編號或品名..." style="width: 220px;" />
              <el-checkbox v-model="onlyLowStock">僅顯示低於安全存量</el-checkbox>
            </div>

            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <el-button type="primary" @click="openStockMoveDialog('1-進貨')">➕ 登記進貨 / 入庫</el-button>
              <el-button type="danger" plain @click="openStockMoveDialog('4-報廢')">🗑️ 登記報廢</el-button>
              <el-button type="success" plain @click="openBatchImportDialog">📥 批次匯入期初庫存</el-button>
              <el-button @click="openUpsertItemDialog(null)">🆕 新增品項</el-button>
            </div>
          </div>

          <el-table :data="filteredStockItems" border stripe size="small" max-height="560">
            <el-table-column prop="item_code" label="編號" width="90" sortable />
            <el-table-column prop="category" label="類別" width="110" sortable />
            <el-table-column prop="item_name" label="品名" min-width="220" />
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
                <span v-if="row.pending_qty > 0" style="color: #e6a23c; font-weight: 700;">{{ row.pending_qty }}</span>
                <span v-else style="color: #909399;">0</span>
              </template>
            </el-table-column>
            <el-table-column prop="safety_stock" label="安全警戒線" width="105" align="right" />
            <el-table-column label="操作" width="130" align="center" fixed="right">
              <template #default="{ row }">
                <el-button type="primary" link size="small" @click="openUpsertItemDialog(row)">修改庫存/警戒線</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- ==================== 分頁 4：進銷存流水與月度領用總明細 ==================== -->
        <el-tab-pane label="📊 進銷存明細與月度總表" name="report">
          <el-radio-group v-model="reportSubMode" style="margin-bottom: 14px;">
            <el-radio-button label="logs">進銷存流水明細</el-radio-button>
            <el-radio-button label="monthly">年度各組月度領用總表（匯出 Excel）</el-radio-button>
          </el-radio-group>

          <!-- 子模式 A：流水明細 -->
          <div v-if="reportSubMode === 'logs'">
            <div style="display: flex; gap: 8px; margin-bottom: 12px; flex-wrap: wrap;">
              <el-select v-model="logFilter.dept_group" clearable placeholder="篩選組別" style="width: 140px;">
                <el-option v-for="g in meta.deptGroups" :key="g" :label="g" :value="g" />
              </el-select>
              <el-select v-model="logFilter.tx_type" clearable placeholder="異動類型" style="width: 120px;">
                <el-option label="1-進貨" value="1-進貨" />
                <el-option label="2-領用" value="2-領用" />
                <el-option label="3-借用" value="3-借用" />
                <el-option label="4-報廢" value="4-報廢" />
              </el-select>
              <el-select v-model="logFilter.status" clearable placeholder="單據狀態" style="width: 120px;">
                <el-option label="已發放/完成" value="COMPLETED" />
                <el-option label="待發放" value="PENDING" />
                <el-option label="已駁回" value="REJECTED" />
              </el-select>
              <el-input v-model="logFilter.keyword" clearable placeholder="搜尋品名/領用人..." style="width: 200px;" />
              <el-button type="primary" @click="fetchLogs">查詢</el-button>
            </div>

            <el-table :data="logList" border stripe size="small" max-height="520">
              <el-table-column prop="apply_date" label="日期" width="105" />
              <el-table-column prop="status" label="狀態" width="95">
                <template #default="{ row }">
                  <el-tag v-if="row.status === 'COMPLETED'" type="success" size="small">已完成</el-tag>
                  <el-tag v-else-if="row.status === 'PENDING'" type="warning" size="small">待發放</el-tag>
                  <el-tag v-else type="info" size="small">已駁回</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="tx_type" label="項目" width="85" />
              <el-table-column prop="dept_group" label="組別" width="115" />
              <el-table-column prop="item_name" label="品名" min-width="190" />
              <el-table-column label="數量" width="90" align="right">
                <template #default="{ row }">{{ row.qty }} {{ row.unit }}</template>
              </el-table-column>
              <el-table-column prop="applicant" label="領用/經辦人" width="135" />
              <el-table-column prop="issuer" label="發放人" width="125" />
              <el-table-column prop="issued_at" label="發放/異動時間" width="155" />
              <el-table-column prop="remark" label="備註" min-width="130" />
            </el-table>
          </div>

          <!-- 子模式 B：年度月度總明細 -->
          <div v-else>
            <div style="display: flex; gap: 10px; margin-bottom: 12px; align-items: center;">
              <span>統計年份：</span>
              <el-date-picker v-model="summaryYear" type="year" value-format="YYYY" style="width: 120px;" />
              <el-button type="primary" @click="fetchMonthlySummary">產生報表</el-button>
              <el-button type="success" @click="exportMonthlyCsv">📥 匯出 CSV / Excel 報表</el-button>
            </div>

            <el-table :data="monthlyPivotRows" border stripe size="small" max-height="520">
              <el-table-column prop="dept_group" label="組別" width="120" fixed />
              <el-table-column prop="item_name" label="品項" min-width="190" fixed />
              <el-table-column v-for="m in 12" :key="m" :label="`${m}月`" align="center">
                <el-table-column label="進貨" width="60" align="right">
                  <template #default="{ row }">{{ row[`m${m}_in`] || '' }}</template>
                </el-table-column>
                <el-table-column label="領用" width="60" align="right">
                  <template #default="{ row }">{{ row[`m${m}_out`] || '' }}</template>
                </el-table-column>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 彈窗 1：進貨 / 報廢登記 -->
    <el-dialog v-model="stockMoveDialog.visible" :title="stockMoveDialog.title" width="460px">
      <el-form :model="stockMoveDialog" label-width="90px">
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
    <el-dialog v-model="upsertDialog.visible" :title="upsertDialog.isEdit ? '修改品項庫存與警戒線' : '新增品項'" width="460px">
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
    <el-dialog v-model="batchImportDialog.visible" title="📥 批次匯入期初庫存（直接從 Excel 複製貼上）" width="540px">
      <el-alert
        title="請直接從 Excel 複製兩欄（第1欄：品項編號如 A01，第2欄：現有庫存數量），貼入下方框內即可一鍵更新！"
        type="info"
        :closable="false"
        style="margin-bottom: 10px;"
      />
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