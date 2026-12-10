<!-- frontend/src/views/StorageAccuracy.vue -->
<template>
  <div class="storage-accuracy-page">
    <input
      type="file"
      ref="csvInput"
      style="display: none;"
      accept=".csv"
      @change="handleCsvUpload"
    />

    <!-- 頂部控制列 -->
    <div class="header-card">
      <div class="header-left">
        <h3 class="page-title">📍 80庫儲位擺放準確率稽核系統</h3>
        <div class="sub-tabs">
          <button
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'dashboard' }"
            @click="activeTab = 'dashboard'"
          >
            📊 準確率儀表板與異常清單
          </button>
          <button
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'ai_diagnosis' }"
            @click="openAiDiagnosisTab"
          >
            🤖 AI 儲位健檢（大區/小區分析）
          </button>
          <button
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'simulation' && simSubView === 'MODES' }"
            @click="activeTab = 'simulation'; simSubView = 'MODES'"
          >
            🧠 三模式揀貨動線與找貨分析
          </button>
          <button
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'floorplan' }"
            @click="activeTab = 'floorplan'"
          >
            🗺️ 樓層儲位平面配置圖
          </button>
          <button
            v-if="isSysAdmin"
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'rules' }"
            @click="activeTab = 'rules'"
          >
            ⚙️ 儲位規則總表 ({{ rules.length }} 條)
          </button>
          <button
            v-if="isSysAdmin"
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'settings' }"
            @click="activeTab = 'settings'"
          >
            🛠️ 參數設定
          </button>
          <button
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'simulation' && simSubView === 'ROUTE' }"
            @click="activeTab = 'simulation'; simSubView = 'ROUTE'"
          >
            🎬 模擬下單＋動態路線
          </button>
          <button
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'simulation' && simSubView === 'GOLDEN' }"
            @click="activeTab = 'simulation'; simSubView = 'GOLDEN'"
          >
            🗺️ 黃金區域配置建議
          </button>
          <button
            type="button"
            class="sub-tab-btn"
            :class="{ active: activeTab === 'simulation' && simSubView === 'STATS' }"
            @click="activeTab = 'simulation'; simSubView = 'STATS'"
          >
            📊 銷量級距與移庫表
          </button>
        </div>
      </div>

      <div class="header-right">
        <span v-if="uploadProgressText || bgSyncing" class="upload-status-pill">
          {{ uploadProgressText || '背景同步重算中...' }}
        </span>
        <el-button
          v-if="isSysAdmin"
          size="mini"
          type="success"
          icon="el-icon-upload2"
          :loading="uploading"
          @click="triggerCsvInput"
        >
          上傳 80庫 CSV
        </el-button>
        <el-button size="mini" type="primary" icon="el-icon-refresh" @click="refreshAll({ silent: false, force: true })">
          重新計算
        </el-button>
      </div>
    </div>

    <!-- 分頁內容區 -->
    <keep-alive>
      <component
        :is="activeTabComponent"
        ref="activeTabRef"
        v-bind="activeTabProps"
        @refresh="handleSilentRefresh"
        @toggle-zone-lock="handleToggleZoneLock"
        @apply-mode="applyModeFromSim"
        @save="saveModeSettings"
      />
    </keep-alive>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage } from 'element-plus'
import StorageDashboardTab from '../components/storage/StorageDashboardTab.vue'
import StorageAiDiagnosisTab from '../components/storage/StorageAiDiagnosisTab.vue'
import StorageFloorplanTab from '../components/storage/StorageFloorplanTab.vue'
import StorageRulesTab from '../components/storage/StorageRulesTab.vue'
import StorageSimulationTab from '../components/StorageSimulationTab.vue'
import StorageSettingsTab from '../components/StorageSettingsTab.vue'

export default {
  name: 'StorageAccuracy',
  components: {
    StorageDashboardTab,
    StorageAiDiagnosisTab,
    StorageFloorplanTab,
    StorageRulesTab,
    StorageSimulationTab,
    StorageSettingsTab
  },
  data() {
    return {
      activeTab: 'dashboard',
      simSubView: 'ROUTE',
      loading: false,
      bgSyncing: false,
      uploading: false,
      uploadProgressText: '',
      detectedAuth: {
        username: '',
        role: ''
      },

      // 各樓層各分區（撿貨區／庫區獨立）防異動鎖定狀態表：{ '6F-B': true, '6F-B-STORAGE': false, ... }
      zoneLocks: {},

      modeSettings: {
        mode: 'CAT_TRADE',
        tierA_min: 50,
        tierB_min: 10,
        tierC_min: 1,
        health_low_max: 40,
        health_tight_min: 85,
        health_overload_min: 100,
        sku_groups: [
          { name: '商品ID溫度區', skus: [] },
          { name: '商品ID貴重區', skus: [] },
          { name: '商品ID票卷區', skus: [] },
          { name: '商品ID清倉區', skus: [] }
        ]
      },

      lookupOptions: Object.freeze({
        skus: [],
        zones: [],
        categories: []
      }),

      unitCfCatalog: Object.freeze({
        exactMap: {},
        floorTypeMap: {},
        globalTypeMap: {}
      }),

      rules: Object.freeze([]),

      report: Object.freeze({
        hasData: false,
        summary: { total: 0, audited: 0, passed: 0, failed: 0, fifoMixedBins: 0, accuracyPct: 0 },
        byTrade: [],
        byFloor: [],
        byCategory: [],
        bySalesTier: [],
        byZoneRole: [],
        byXRow: {},
        bySlot: {},
        exceptions: []
      }),

      aiLoading: false,
      aiReport: Object.freeze({
        hasData: false,
        engineUsed: '',
        generatedAt: '',
        kpis: {
          totalUsedCf: 0,
          mislocatedCfTotal: 0,
          closedZoneCount: 0,
          hotInStorageCount: 0
        },
        floorSummary: [],
        bigZoneAnalysis: [],
        smallZoneAnalysis: [],
        aiReportText: ''
      })
    }
  },
  computed: {
    activeTabComponent() {
      if (this.activeTab === 'dashboard') return 'StorageDashboardTab'
      if (this.activeTab === 'ai_diagnosis') return 'StorageAiDiagnosisTab'
      if (this.activeTab === 'simulation') return 'StorageSimulationTab'
      if (this.activeTab === 'floorplan') return 'StorageFloorplanTab'
      if (this.activeTab === 'rules' && this.isSysAdmin) return 'StorageRulesTab'
      if (this.activeTab === 'settings' && this.isSysAdmin) return 'StorageSettingsTab'
      return 'StorageDashboardTab'
    },
    activeTabProps() {
      if (this.activeTab === 'ai_diagnosis') {
        return {
          loading: this.aiLoading,
          aiReport: this.aiReport
        }
      }
      if (this.activeTab === 'simulation') {
        return {
          activeMode: this.modeSettings.mode,
          subView: this.simSubView,
          isSysAdmin: this.isSysAdmin
        }
      }
      if (this.activeTab === 'floorplan' || (this.activeTab === 'rules' && this.isSysAdmin)) {
        return {
          loading: this.loading,
          isSysAdmin: this.isSysAdmin,
          rules: this.rules,
          report: this.report,
          modeSettings: this.modeSettings,
          lookupOptions: this.lookupOptions,
          unitCfCatalog: this.unitCfCatalog,
          zoneLocks: this.zoneLocks,
          adminHeaders: this.getAdminHeaders()
        }
      }
      if (this.activeTab === 'settings' && this.isSysAdmin) {
        return {
          modeSettings: this.modeSettings,
          skus: this.lookupOptions.skus
        }
      }
      return {
        loading: this.loading,
        report: this.report
      }
    },
    currentUserInfo() {
      let username = this.detectedAuth.username || ''
      let role = this.detectedAuth.role || ''

      const storages = [window.localStorage, window.sessionStorage]
      for (const st of storages) {
        if (!st) continue
        for (let i = 0; i < st.length; i++) {
          const key = st.key(i)
          const raw = st.getItem(key)
          if (!raw) continue
          if (raw === 'sys_admin') {
            role = 'sys_admin'
            continue
          }
          if (raw.startsWith('{') && raw.endsWith('}')) {
            try {
              const obj = JSON.parse(raw)
              if (obj && typeof obj === 'object') {
                if (obj.role === 'sys_admin' || obj.user_role === 'sys_admin' || obj.is_sys_admin) {
                  role = 'sys_admin'
                } else if (!role && (obj.role || obj.user_role)) {
                  role = obj.role || obj.user_role
                }
                if (!username && (obj.username || obj.account || obj.user_id)) {
                  username = String(obj.username || obj.account || obj.user_id)
                }
              }
            } catch (e) {}
          }
        }
      }

      if (!username) {
        username = localStorage.getItem('username') || sessionStorage.getItem('username') || ''
      }
      if (!role && username.toLowerCase() === 'admin') {
        role = 'sys_admin'
      }

      return { username, role }
    },
    isSysAdmin() {
      const u = this.currentUserInfo
      const uname = String(u.username || '').trim().toLowerCase()
      return uname === 'admin' || u.role === 'sys_admin'
    }
  },
  mounted() {
    this.syncAuthFromDomAndStorage()
    this.initLoadWithRetry()
  },
  activated() {
    this.syncAuthFromDomAndStorage()
    if (this.rules.length === 0 || !this.report.hasData) {
      this.initLoadWithRetry()
    }
  },
  methods: {
    syncAuthFromDomAndStorage() {
      const headerText = document.body ? document.body.innerText || '' : ''
      if (headerText.includes('系統管理員，歡迎登入')) {
        this.detectedAuth.username = 'admin'
        this.detectedAuth.role = 'sys_admin'
      }
    },
    getAdminHeaders() {
      const u = this.currentUserInfo
      return {
        headers: {
          'x-username': u.username || (this.isSysAdmin ? 'admin' : ''),
          'x-user-role': u.role || (this.isSysAdmin ? 'sys_admin' : '')
        }
      }
    },
    async initLoadWithRetry(attempt = 0) {
      this.syncAuthFromDomAndStorage()
      const hasBaseUrl = Boolean(axios.defaults.baseURL)
      if (!hasBaseUrl && attempt < 25) {
        setTimeout(() => {
          this.initLoadWithRetry(attempt + 1)
        }, 400)
        return
      }
      await this.refreshAll({ silent: false, force: false })
      if (this.rules.length === 0 && !this.report.hasData && attempt < 25) {
        setTimeout(() => {
          this.initLoadWithRetry(attempt + 1)
        }, 500)
      }
    },
    handleSilentRefresh() {
      this.refreshAll({ silent: true, force: false })
    },
    async handleToggleZoneLock({ zoneId, zoneLabel, locked }) {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可切換防異動鎖定')
      const nextLocks = { ...this.zoneLocks }
      if (locked) nextLocks[zoneId] = true
      else delete nextLocks[zoneId]
      this.zoneLocks = nextLocks
      try {
        await axios.post('/api/save-column-config', {
          key: 'storage_floor_zone_locks',
          config: nextLocks
        }, this.getAdminHeaders())
        ElMessage.success(locked ? `🔒 已鎖定【${zoneLabel}】，平面圖與儲位規則總表均無法異動！` : `🔓 已解除【${zoneLabel}】鎖定，現在可編輯規則`)
      } catch (e) {
        ElMessage.error('儲存防異動開關失敗：' + (e.response?.data?.message || e.message))
      }
    },
    async refreshAll(options = {}) {
      const isSilent = Boolean(options && options.silent)
      const isForce = Boolean(options && options.force)

      if (this.activeTab === 'ai_diagnosis' && !isSilent) {
        await this.fetchAiDiagnosis()
        return
      }

      if (isSilent) this.bgSyncing = true
      else this.loading = true

      try {
        const forceQuery = isForce ? '?force=1' : ''
        const needLookup = !isSilent || this.lookupOptions.skus.length === 0
        const reqs = [
          axios.get('/api/storage-accuracy/mode-settings'),
          axios.get('/api/storage-accuracy/rules'),
          axios.get('/api/get-column-config?key=storage_floor_zone_locks')
        ]
        if (needLookup) {
          reqs.push(axios.get(`/api/storage-accuracy/lookup-options${forceQuery}`))
        }

        const [modeRes, ruleRes, lockRes, lookupRes] = await Promise.all(reqs)

        if (modeRes.data?.success && modeRes.data?.settings) {
          this.modeSettings = {
            ...this.modeSettings,
            ...modeRes.data.settings
          }
        }
        if (ruleRes.data?.success) {
          this.rules = Object.freeze(ruleRes.data.rules || [])
          if (ruleRes.data.unitCfCatalog) {
            this.unitCfCatalog = Object.freeze(ruleRes.data.unitCfCatalog)
          }
        }
        if (lockRes?.data?.success && lockRes.data?.data && typeof lockRes.data.data === 'object') {
          this.zoneLocks = { ...lockRes.data.data }
        }
        if (lookupRes && lookupRes.data?.success) {
          this.lookupOptions = Object.freeze({
            skus: lookupRes.data.skus || [],
            zones: lookupRes.data.zones || [],
            categories: lookupRes.data.categories || []
          })
        }

        const repUrl = `/api/storage-accuracy/audit/report?mode=${this.modeSettings.mode}${isForce ? '&force=1' : ''}`
        const repRes = await axios.get(repUrl)
        if (repRes.data?.success) {
          this.report = Object.freeze(repRes.data)
        }

        if (this.activeTab === 'simulation' && this.$refs.activeTabRef?.fetchSimulation) {
          await this.$refs.activeTabRef.fetchSimulation()
        }
      } catch (e) {
        ElMessage.error('載入儲位準確率資料失敗：' + e.message)
      } finally {
        if (isSilent) this.bgSyncing = false
        else this.loading = false
      }
    },
    openAiDiagnosisTab() {
      this.activeTab = 'ai_diagnosis'
      if (!this.aiReport.hasData) {
        this.fetchAiDiagnosis()
      }
    },
    async fetchAiDiagnosis() {
      this.aiLoading = true
      try {
        const res = await axios.get('/api/storage-accuracy/ai-diagnosis')
        if (res.data?.success) {
          this.aiReport = Object.freeze({
            hasData: Boolean(res.data.hasData),
            engineUsed: res.data.engineUsed || '地端智慧診斷引擎',
            generatedAt: res.data.generatedAt || new Date().toLocaleString('zh-TW', { hour12: false }),
            kpis: res.data.kpis || {
              totalUsedCf: 0,
              mislocatedCfTotal: 0,
              closedZoneCount: 0,
              hotInStorageCount: 0
            },
            floorSummary: res.data.floorSummary || [],
            bigZoneAnalysis: res.data.bigZoneAnalysis || [],
            smallZoneAnalysis: res.data.smallZoneAnalysis || [],
            aiReportText: res.data.aiReportText || res.data.message || ''
          })
        }
      } catch (e) {
        ElMessage.error('載入 AI 儲位健檢報告失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.aiLoading = false
      }
    },
    async saveModeSettings() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可儲存參數設定')
      try {
        const res = await axios.post('/api/storage-accuracy/mode-settings/save', { settings: this.modeSettings }, this.getAdminHeaders())
        if (res.data?.success) {
          this.modeSettings = res.data.settings
          ElMessage.success(res.data.message)
          await this.refreshAll({ silent: true, force: false })
        }
      } catch (e) {
        ElMessage.error('儲存參數設定失敗：' + (e.response?.data?.message || e.message))
      }
    },
    async applyModeFromSim(mode) {
      if (!this.isSysAdmin) return
      this.modeSettings.mode = mode
      await this.saveModeSettings()
    },
    triggerCsvInput() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可上傳 80 庫 CSV')
      if (this.$refs.csvInput) {
        this.$refs.csvInput.value = ''
        this.$refs.csvInput.click()
      }
    },
    parseCsvLine(line) {
      const result = []
      let cur = ''
      let inQuotes = false
      for (let i = 0; i < line.length; i++) {
        const ch = line[i]
        if (ch === '"') {
          inQuotes = !inQuotes
        } else if (ch === ',' && !inQuotes) {
          result.push(cur.trim())
          cur = ''
        } else {
          cur += ch
        }
      }
      result.push(cur.trim())
      return result
    },
    async handleCsvUpload(e) {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可上傳 80 庫 CSV')
      const file = e.target.files?.[0]
      if (!file) return
      this.uploading = true
      this.uploadProgressText = '讀取 CSV 檔案中...'

      try {
        const text = await file.text()
        const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0)
        if (lines.length < 2) throw new Error('CSV 內容為空')

        const headers = this.parseCsvLine(lines[0]).map(h => h.replace(/^\uFEFF/, ''))
        const idxSku = headers.indexOf('商品ID')
        const idxName = headers.indexOf('商品名稱')
        const idxTrade = headers.indexOf('借/採')
        const idxBin = headers.indexOf('儲位')
        const idxQty = headers.indexOf('儲位庫存數')
        const idxAge = headers.indexOf('庫齡') !== -1 ? headers.indexOf('庫齡') : 5
        const idxFloor = headers.indexOf('樓層')
        const idxArea = headers.indexOf('樓層區域')
        const idxType = headers.indexOf('儲位型態')
        const idxCatCode = headers.indexOf('大區編')
        const idxCatName = headers.indexOf('大區名')
        const idxZoneId = headers.indexOf('區編')
        const idxZoneName = headers.indexOf('區名')
        const idxVolType = headers.indexOf('材積別')
        const idxVol = headers.indexOf('材積判斷')
        const idxLen = headers.indexOf('長(cm)')
        const idxWid = headers.indexOf('寬(cm)')
        const idxHei = headers.indexOf('高(cm)')
        const idxCubicFeet = headers.indexOf('才數')
        const idxTotalCubicFeet = headers.indexOf('總才數')
        const idxMonthlySales = headers.indexOf('(近)月銷量')
        const idxPickDaysM = headers.indexOf('(近)月-有揀貨單天數')
        const idxNote = headers.indexOf('備註')

        if (idxSku === -1 || idxBin === -1) {
          throw new Error('CSV 缺少「商品ID」或「儲位」欄位，請確認為 80 庫匯出檔')
        }

        const parsedRows = []
        for (let i = 1; i < lines.length; i++) {
          const cols = this.parseCsvLine(lines[i])
          const sku = cols[idxSku]
          const bin = cols[idxBin]
          if (!sku || !bin) continue

          const qtyVal = idxQty !== -1 ? Number(cols[idxQty] || 0) : 0
          const ageVal = idxAge !== -1 ? parseInt(String(cols[idxAge] || 0).replace(/,/g, ''), 10) || 0 : 0
          const unitCf = idxCubicFeet !== -1 ? Number(String(cols[idxCubicFeet] || 0).replace(/,/g, '')) : 0
          const rawTotalCf = idxTotalCubicFeet !== -1 ? Number(String(cols[idxTotalCubicFeet] || 0).replace(/,/g, '')) : 0
          const lVal = idxLen !== -1 ? Number(String(cols[idxLen] || 0).replace(/,/g, '')) : 0
          const wVal = idxWid !== -1 ? Number(String(cols[idxWid] || 0).replace(/,/g, '')) : 0
          const hVal = idxHei !== -1 ? Number(String(cols[idxHei] || 0).replace(/,/g, '')) : 0
          const dimCf = lVal > 0 && wVal > 0 && hVal > 0 ? Number((((lVal * wVal * hVal) / 27000) * qtyVal).toFixed(4)) : 0
          const totalCf = rawTotalCf > 0 ? rawTotalCf : (unitCf > 0 ? Number((unitCf * qtyVal).toFixed(4)) : dimCf)

          parsedRows.push({
            sku_id: sku,
            sku_name: idxName !== -1 ? cols[idxName] : '',
            trade_type: idxTrade !== -1 ? cols[idxTrade] : '',
            bin_code: bin,
            qty: qtyVal,
            age: ageVal,
            floor: idxFloor !== -1 ? cols[idxFloor] : '',
            area: idxArea !== -1 ? cols[idxArea] : '',
            storage_type: idxType !== -1 ? cols[idxType] : '',
            cat_code: idxCatCode !== -1 ? cols[idxCatCode] : '',
            cat_name: idxCatName !== -1 ? cols[idxCatName] : '',
            zone_id: idxZoneId !== -1 ? cols[idxZoneId] : '',
            zone_name: idxZoneName !== -1 ? cols[idxZoneName] : '',
            vol_type: idxVolType !== -1 ? cols[idxVolType] : '',
            volume_type: idxVol !== -1 ? cols[idxVol] : '',
            total_cubic_feet: totalCf,
            monthly_sales: idxMonthlySales !== -1 ? Number(String(cols[idxMonthlySales] || 0).replace(/,/g, '')) : 0,
            pick_days_m: idxPickDaysM !== -1 ? Number(String(cols[idxPickDaysM] || 0).replace(/,/g, '')) : 0,
            note: idxNote !== -1 ? cols[idxNote] : ''
          })
        }

        const batchId = `batch_${Date.now()}`
        const chunkSize = 5000
        for (let offset = 0; offset < parsedRows.length; offset += chunkSize) {
          const chunk = parsedRows.slice(offset, offset + chunkSize)
          this.uploadProgressText = `寫入資料庫中 (${Math.min(offset + chunkSize, parsedRows.length).toLocaleString()} / ${parsedRows.length.toLocaleString()})...`
          await axios.post('/api/storage-accuracy/audit/upload-chunk', {
            batchId,
            isFirstChunk: offset === 0,
            rows: chunk
          }, this.getAdminHeaders())
        }

        this.uploadProgressText = '計算擺放準確率與動線分析中...'
        await this.refreshAll({ silent: false, force: true })
        ElMessage.success(`🎉 成功匯入 ${parsedRows.length.toLocaleString()} 筆 80 庫儲位明細並完成準確率稽核！`)
      } catch (err) {
        ElMessage.error('上傳 80 庫 CSV 失敗：' + (err.response?.data?.message || err.message))
      } finally {
        this.uploading = false
        this.uploadProgressText = ''
      }
    }
  }
}
</script>

<style scoped>
.storage-accuracy-page {
  padding: 12px 14px;
  height: calc(100vh - 52px);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: #0b1120;
  color: #f8fafc;
  overflow: hidden;
}

.header-card {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 10px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  flex-shrink: 0;
}
.header-left { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.page-title { margin: 0; font-size: 16px; font-weight: bold; color: #38bdf8; }
.sub-tabs {
  display: inline-flex;
  background: #0f172a;
  padding: 3px;
  border-radius: 6px;
  border: 1px solid #334155;
  gap: 4px;
  flex-wrap: wrap;
}
.sub-tab-btn {
  background: transparent;
  border: none;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: bold;
  padding: 5px 11px;
  border-radius: 5px;
  cursor: pointer;
}
.sub-tab-btn.active { background: #2563eb; color: #ffffff; }
.header-right { display: flex; align-items: center; gap: 8px; }
.upload-status-pill {
  background: rgba(250, 204, 21, 0.15);
  color: #facc15;
  padding: 4px 10px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: bold;
}
</style>

<style>
.el-dialog.dark-dialog {
  background: #0f172a !important;
  border: 1px solid #475569 !important;
  border-radius: 8px !important;
}
.el-dialog.dark-dialog .el-dialog__header {
  background: #1e293b !important;
  border-bottom: 1px solid #334155 !important;
  padding: 12px 16px !important;
  margin-right: 0 !important;
  border-radius: 8px 8px 0 0 !important;
}
.el-dialog.dark-dialog .el-dialog__title {
  color: #38bdf8 !important;
  font-weight: bold !important;
  font-size: 15px !important;
}
.el-dialog.dark-dialog .el-dialog__headerbtn .el-dialog__close {
  color: #e2e8f0 !important;
}
.el-dialog.dark-dialog .el-dialog__body {
  background: #0f172a !important;
  color: #f8fafc !important;
  padding: 16px !important;
}
.el-dialog.dark-dialog .el-dialog__footer {
  background: #1e293b !important;
  border-top: 1px solid #334155 !important;
  padding: 10px 16px !important;
  border-radius: 0 0 8px 8px !important;
}
.el-dialog.dark-dialog .m-lbl {
  color: #f1f5f9 !important;
  font-weight: bold !important;
}
.el-dialog.dark-dialog .el-switch__label {
  color: #cbd5e1 !important;
}
.el-dialog.dark-dialog .el-switch__label.is-active {
  color: #38bdf8 !important;
}
.el-dialog.dark-dialog .el-checkbox__label {
  color: #f1f5f9 !important;
}
</style>