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
        <span v-if="uploadProgressText" class="upload-status-pill">{{ uploadProgressText }}</span>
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
        <el-button size="mini" type="primary" icon="el-icon-refresh" @click="refreshAll">
          重新計算
        </el-button>
      </div>
    </div>

    <!-- ==================== TAB 1: 準確率儀表板與異常清單 ==================== -->
    <div v-if="activeTab === 'dashboard'" class="tab-content" v-loading="loading">
      <div class="kpi-grid">
        <div class="kpi-box">
          <div class="kpi-lbl">📦 總庫存儲位筆數</div>
          <div class="kpi-num text-blue">{{ report.summary.total.toLocaleString() }}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-lbl">🔍 納入規則稽核筆數</div>
          <div class="kpi-num text-purple">{{ report.summary.audited.toLocaleString() }}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-lbl">✅ 擺放合格筆數</div>
          <div class="kpi-num text-green">{{ report.summary.passed.toLocaleString() }}</div>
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
        </div>
      </div>

      <div v-if="!report.hasData" class="empty-guide-card">
        <h4>尚未匯入 80 庫庫存快照資料</h4>
        <p>請由系統管理員匯入 80 庫庫存資料後，系統即可自動產生準確率與異常移庫清單。</p>
      </div>

      <template v-else>
        <div class="breakdown-grid-4">
          <div class="panel-card">
            <div class="panel-head">🏷️ 區域用途 / 借採準確率</div>
            <div class="stat-list">
              <div v-for="zr in report.byZoneRole" :key="zr.role" class="stat-row">
                <span class="st-name font-bold">{{ zr.label }}</span>
                <span class="st-cnt">{{ zr.passed.toLocaleString() }} / {{ zr.total.toLocaleString() }}</span>
                <div class="st-bar-wrap">
                  <div class="st-bar" :style="{ width: `${zr.accuracyPct}%` }" :class="zr.role === 'CLOSED' && zr.failed > 0 ? 'bg-red' : 'bg-green'"></div>
                </div>
                <span class="st-pct">{{ zr.accuracyPct }}%</span>
              </div>
              <div v-for="t in report.byTrade" :key="t.label" class="stat-row">
                <span class="st-name font-bold text-blue">借/採：{{ t.label }}</span>
                <span class="st-cnt">{{ t.passed.toLocaleString() }} / {{ t.total.toLocaleString() }}</span>
                <div class="st-bar-wrap">
                  <div class="st-bar" :style="{ width: `${t.accuracyPct}%` }" :class="t.accuracyPct >= 95 ? 'bg-green' : 'bg-amber'"></div>
                </div>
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
                <div class="st-bar-wrap">
                  <div class="st-bar" :style="{ width: `${s.accuracyPct}%` }" :class="s.accuracyPct >= 95 ? 'bg-green' : 'bg-purple'"></div>
                </div>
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
                <div class="st-bar-wrap">
                  <div class="st-bar" :style="{ width: `${f.accuracyPct}%` }" :class="f.accuracyPct >= 95 ? 'bg-green' : 'bg-amber'"></div>
                </div>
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
                <div class="st-bar-wrap">
                  <div class="st-bar" :style="{ width: `${c.accuracyPct}%` }" :class="c.accuracyPct >= 95 ? 'bg-green' : 'bg-red'"></div>
                </div>
                <span class="st-pct">{{ c.accuracyPct }}%</span>
              </div>
            </div>
          </div>
        </div>

        <div class="panel-card exception-table-card">
          <div class="panel-head row-between">
            <span>🚨 放錯儲位異常移庫清單（共 {{ filteredExceptions.length }} 筆異常｜判斷順位：借/採 ＞ 商品ID專區/區名/大區 ＞ 材積判斷 ＞ 月銷級距）</span>
            <div class="exc-filters">
              <el-input v-model="excKeyword" size="mini" placeholder="搜尋商品ID/名稱/儲位..." style="width: 165px;" clearable />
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
              <el-button size="mini" type="warning" icon="el-icon-download" @click="exportExceptionsExcel">
                匯出移庫單
              </el-button>
            </div>
          </div>

          <div class="table-scroll">
            <table class="dark-table">
              <thead>
                <tr>
                  <th>商品ID</th>
                  <th>商品名稱</th>
                  <th>借/採</th>
                  <th>大區編 / 大區名</th>
                  <th>區編 / 區名</th>
                  <th>材積判斷</th>
                  <th>月銷量</th>
                  <th>樓層</th>
                  <th>目前儲位</th>
                  <th>區域用途</th>
                  <th>庫存數</th>
                  <th>異常原因</th>
                  <th>建議移往區段</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="filteredExceptions.length === 0">
                  <td colspan="13" class="empty-td">🎉 目前篩選條件下無放錯儲位的異常商品！</td>
                </tr>
                <tr v-for="(item, idx) in filteredExceptions.slice(0, 300)" :key="idx">
                  <td
                    class="text-blue font-bold clickable-sku"
                    title="點擊複製商品ID"
                    @click="$copySkuId(item.sku_id)"
                  >
                    {{ item.sku_id }}
                  </td>
                  <td
                    class="text-left clickable-prod-name"
                    title="點擊開啟 PChome 24h 商品網頁"
                    @click="$openProductWeb(item.sku_id)"
                  >
                    {{ item.sku_name }}
                  </td>
                  <td>
                    <span class="trade-pill" :class="item.trade_type === '借' ? 'pill-borrow' : 'pill-buy'">
                      {{ item.trade_type }}
                    </span>
                  </td>
                  <td>{{ item.cat_code ? `${item.cat_code} - ${item.cat_name}` : item.cat_name }}</td>
                  <td>{{ item.zone_id ? `${item.zone_id} - ${item.zone_name}` : item.zone_name }}</td>
                  <td>
                    <span v-if="item.volume_type" class="vol-pill">{{ item.volume_type }}</span>
                    <span v-else class="text-dim">-</span>
                  </td>
                  <td class="font-bold text-yellow">{{ item.monthly_sales }}</td>
                  <td class="font-bold">{{ item.floor }}</td>
                  <td class="text-yellow font-bold">{{ item.bin_code }}</td>
                  <td>
                    <span class="role-pill" :class="`role-${item.zone_role}`">{{ item.zone_role_label }}</span>
                  </td>
                  <td class="font-bold">{{ item.qty }}</td>
                  <td class="text-left text-red">{{ item.reason }}</td>
                  <td class="text-left text-green">{{ item.suggested_zone }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>
    </div>

    <!-- ==================== TAB AI: AI 儲位健檢 ==================== -->
    <div v-if="activeTab === 'ai_diagnosis'" class="tab-content" v-loading="aiLoading" style="overflow-y: auto; padding-right: 4px;">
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
          <el-button size="mini" type="primary" icon="el-icon-refresh" :loading="aiLoading" @click="fetchAiDiagnosis">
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
    
    <!-- ==================== TAB 2: 三模式揀貨動線與找貨效益模擬分析 ==================== -->
    <StorageSimulationTab
      v-if="activeTab === 'simulation'"
      ref="simTab"
      :active-mode="modeSettings.mode"
      :sub-view="simSubView"
      :is-sys-admin="isSysAdmin"
      @apply-mode="applyModeFromSim"
    />

    <!-- ==================== TAB 3: 樓層儲位平面配置圖 ==================== -->
    <div v-if="activeTab === 'floorplan'" class="tab-content" v-loading="loading">
      <div class="panel-card fp-toolbar">
        <div class="row-between">
          <div class="fp-floor-tabs">
            <button
              type="button"
              v-for="fl in ['2F', '3F', '4F', '6F', '7F', '8F']"
              :key="fl"
              class="fp-fl-btn"
              :class="{ active: selectedMapFloor === fl }"
              @click="selectMapFloor(fl)"
            >
              🏢 {{ fl }}
            </button>
          </div>

          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span class="text-dim" style="font-size: 12px;">🎨 著色視角：</span>
            <el-select v-model="mapColorMode" size="mini" style="width: 185px;">
              <el-option label="預設（異常＋借採）" value="DEFAULT" />
              <el-option label="📐 依存放健康度（才數使用率）" value="CUBIC_HEALTH" />
              <el-option label="🏷️ 依區域用途（撿/庫/關）" value="ZONE_ROLE" />
              <el-option label="🗂️ 依專區/區名/大區設定" value="CATEGORY" />
              <el-option label="📦 依材積判斷設定" value="VOLUME_TYPE" />
              <el-option label="🔥 依月銷級距設定" value="SALES_TIER" />
            </el-select>

            <template v-if="isSysAdmin">
              <span class="lasso-guide-pill" title="在平面圖畫布上按住滑鼠左鍵拖曳即可畫框選取多段貨架">
                🖱️ 按住左鍵拖曳框選
              </span>
              <el-checkbox v-model="mapMultiSelectMode" size="mini" border>
                累加多選 (Ctrl)
              </el-checkbox>
              <el-button size="mini" type="info" plain @click="selectAllRacksInZone">
                全選本區
              </el-button>
              <el-button v-if="selectedMapRacks.length > 0" size="mini" plain @click="clearMapSelection">
                清除選取 ({{ selectedMapRacks.length }})
              </el-button>
            </template>
          </div>

          <div class="fp-zoom-controls">
            <span class="text-dim" style="font-size: 12px;">縮放：</span>
            <el-button size="mini" @click="mapZoom = Math.max(0.5, Number((mapZoom - 0.15).toFixed(2)))">－</el-button>
            <span class="font-bold" style="font-size: 12px; min-width: 42px; text-align: center;">{{ Math.round(mapZoom * 100) }}%</span>
            <el-button size="mini" @click="mapZoom = Math.min(2.2, Number((mapZoom + 0.15).toFixed(2)))">＋</el-button>
          </div>
        </div>

        <div class="fp-zone-bar">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span class="zone-bar-title">📍 {{ currentFloorModule?.title || selectedMapFloor }}：</span>
            <div class="fp-zone-tabs">
              <button
                type="button"
                v-for="z in currentFloorZones"
                :key="z.id"
                class="fp-zone-btn"
                :class="{ active: selectedZoneId === z.id }"
                @click="selectMapZone(z.id)"
              >
                {{ selectedMapFloor }} {{ z.label }}
              </button>
            </div>
          </div>

          <div v-if="mapColorMode === 'CUBIC_HEALTH'" class="fp-legend">
            <span class="leg-item"><i class="leg-dot dot-cat"></i> 🟢 健康 (40~85%)</span>
            <span class="leg-item"><i class="leg-dot dot-buy"></i> 🟡 偏低 (&lt;40%)</span>
            <span class="leg-item"><i class="leg-dot dot-borrow"></i> 🟠 緊繃 (85~100%)</span>
            <span class="leg-item"><i class="leg-dot dot-err"></i> 🔴 超載 (&gt;100%)</span>
            <span class="leg-item"><i class="leg-dot dot-closed"></i> ⚪ 未設才數上限</span>
          </div>
          <div v-else-if="mapColorMode === 'ZONE_ROLE'" class="fp-legend">
            <span class="leg-item"><i class="leg-dot dot-cat"></i> 🛒 撿貨區</span>
            <span class="leg-item"><i class="leg-dot dot-buy"></i> 📦 庫區</span>
            <span class="leg-item"><i class="leg-dot dot-borrow"></i> 🔄 庫區+撿貨區</span>
            <span class="leg-item"><i class="leg-dot dot-closed"></i> 🚫 關閉中</span>
          </div>
          <div v-else-if="mapColorMode === 'CATEGORY'" class="fp-legend">
            <span class="leg-item"><i class="leg-dot dot-cat"></i> 已設專區/區名/大區</span>
            <span class="leg-item"><i class="leg-dot dot-closed"></i> 🚫 關閉中</span>
          </div>
          <div v-else-if="mapColorMode === 'VOLUME_TYPE'" class="fp-legend">
            <span class="leg-item"><i class="leg-dot dot-cat"></i> 小材積</span>
            <span class="leg-item"><i class="leg-dot dot-buy"></i> 大材積</span>
            <span class="leg-item"><i class="leg-dot dot-borrow"></i> 超大材</span>
          </div>
          <div v-else-if="mapColorMode === 'SALES_TIER'" class="fp-legend">
            <span class="leg-item"><i class="leg-dot dot-err"></i> A級爆品</span>
            <span class="leg-item"><i class="leg-dot dot-borrow"></i> B級常銷</span>
            <span class="leg-item"><i class="leg-dot dot-buy"></i> C級慢銷</span>
            <span class="leg-item"><i class="leg-dot dot-closed"></i> D級滯銷 / 未設</span>
          </div>
          <div v-else class="fp-legend">
            <span class="leg-item"><i class="leg-dot dot-buy"></i> 僅限「採」</span>
            <span class="leg-item"><i class="leg-dot dot-borrow"></i> 僅限「借」</span>
            <span class="leg-item"><i class="leg-dot dot-closed"></i> 🚫 關閉中</span>
            <span class="leg-item"><i class="leg-dot dot-err"></i> 含異常庫存（右側點檢視異常）</span>
          </div>
        </div>
      </div>

      <div class="fp-workspace" :class="{ 'inspector-hidden': !showInspector }">
        <div class="fp-canvas-wrapper">
          <button
            v-if="!showInspector"
            type="button"
            class="reopen-inspector-btn"
            @click="showInspector = true"
          >
            ◀ 展開右側面板
          </button>

          <div
            class="compass-widget"
            :style="{ right: !showInspector ? '145px' : '16px' }"
            :title="isEastRightOrientation ? '目前視角：東側碼頭朝右、北側(A區)朝上' : '目前視角：東側碼頭朝上、北側(A區)朝左'"
          >
            <div class="compass-ring">
              <span class="cmp-dir cmp-top" :class="{ 'cmp-east': !isEastRightOrientation }">
                {{ isEastRightOrientation ? '北 (A)' : '東 (碼頭)' }}
              </span>
              <span class="cmp-dir cmp-bottom">
                {{ isEastRightOrientation ? '南 (D)' : '西' }}
              </span>
              <span class="cmp-dir cmp-left">
                {{ isEastRightOrientation ? '西' : '北 (A)' }}
              </span>
              <span class="cmp-dir cmp-right" :class="{ 'cmp-east': isEastRightOrientation }">
                {{ isEastRightOrientation ? '東 (碼頭)' : '南 (D)' }}
              </span>
              <div class="compass-needle" :class="isEastRightOrientation ? 'needle-right' : 'needle-up'">
                ▲
              </div>
            </div>
            <div class="compass-caption">
              {{ isEastRightOrientation ? '東側朝右（橫向）' : '東側朝上（夾層）' }}
            </div>
          </div>

          <div class="fp-canvas-scroll">
            <div
              class="fp-canvas"
              :style="{
                width: `${currentFloorCanvas.width * mapZoom}px`,
                height: `${currentFloorCanvas.height * mapZoom}px`
              }"
            >
              <div
                ref="fpScaleInner"
                class="fp-scale-inner"
                :class="{ 'is-lasso-active': dragSelect.isDraggingBox }"
                :style="{
                  width: `${currentFloorCanvas.width}px`,
                  height: `${currentFloorCanvas.height}px`,
                  transform: `scale(${mapZoom})`,
                  transformOrigin: 'top left'
                }"
                @mousedown.left="onCanvasMouseDown"
              >
                <div
                  class="edge-east-banner"
                  :class="isEastRightOrientation ? 'edge-right' : 'edge-top'"
                >
                  ▶ 東側碼頭方向（{{ currentZoneObj?.label || '' }}｜柱心距 12m）
                </div>

                <svg
                  v-if="currentFloorCanvas.outerFrame"
                  class="fp-zone-svg-outline"
                  :style="{
                    left: `${currentFloorCanvas.outerFrame.left}px`,
                    top: `${currentFloorCanvas.outerFrame.top}px`,
                    width: `${currentFloorCanvas.outerFrame.width}px`,
                    height: `${currentFloorCanvas.outerFrame.height}px`
                  }"
                  :viewBox="`0 0 ${currentFloorCanvas.outerFrame.width} ${currentFloorCanvas.outerFrame.height}`"
                >
                  <polygon
                    :points="currentFloorCanvas.outerFrame.points"
                    fill="rgba(15, 23, 42, 0.35)"
                    stroke="#64748b"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                  <g v-for="(dv, dIdx) in currentFloorCanvas.dividers" :key="`dv-${dIdx}`">
                    <line
                      :x1="dv.x1"
                      :y1="dv.y1"
                      :x2="dv.x2"
                      :y2="dv.y2"
                      stroke="#38bdf8"
                      stroke-width="2"
                      stroke-dasharray="6,4"
                    />
                    <text
                      :x="dv.x1"
                      :y="14"
                      fill="#38bdf8"
                      font-size="11"
                      font-weight="bold"
                      text-anchor="middle"
                    >
                      {{ dv.label }}
                    </text>
                  </g>
                </svg>

                <div
                  v-for="(col, cIdx) in currentFloorCanvas.columns"
                  :key="`col-${cIdx}`"
                  class="fp-struct-col"
                  :style="{
                    left: `${col.left}px`,
                    top: `${col.top}px`
                  }"
                  :title="col.title"
                ></div>

                <div
                  v-for="(node, idx) in currentFloorCanvas.nodes"
                  :key="node.uid || idx"
                  class="fp-node"
                  :class="[
                    node.isRack ? 'fp-rack-node' : 'fp-landmark-node',
                    node.statusClass,
                    node.isRack && (isNodeSelected(node) || isNodeInDragBox(node)) ? 'fp-selected' : ''
                  ]"
                  :style="{
                    left: `${node.left}px`,
                    top: `${node.top}px`,
                    width: `${node.width}px`,
                    height: `${node.height}px`
                  }"
                  :title="node.tooltip"
                  @click="node.isRack && handleRackClick(node, $event)"
                >
                  <span class="fp-node-txt" :class="{ 'fp-vertical-txt': node.isVertical }">
                    {{ node.shortLabel }}
                  </span>
                </div>

                <!-- 滑鼠左鍵拖曳框選矩形 -->
                <div
                  v-if="dragSelect.isDraggingBox"
                  class="fp-lasso-box"
                  :style="dragBoxStyle"
                ></div>
              </div>
            </div>
          </div>
        </div>

        <!-- 右側屬性與規則編輯面板 -->
        <div v-if="showInspector" class="panel-card fp-inspector">
          <div class="panel-head row-between">
            <span>{{ selectedMapRacks.length > 1 ? `⚡ 批次設定已選取 (${selectedMapRacks.length} 段)` : (isSysAdmin ? '🔎 儲位屬性與規則設定' : '🔎 儲位屬性與規則檢視') }}</span>
            <button
              type="button"
              class="hide-inspector-btn"
              title="隱藏右側面板以放大平面圖"
              @click="showInspector = false"
            >
              收合 ▶
            </button>
          </div>

          <div v-if="selectedMapRacks.length === 0" class="fp-inspector-empty">
            <div style="font-size: 28px; margin-bottom: 8px;">👆</div>
            <div>目前檢視：<strong>{{ selectedMapFloor }} {{ currentZoneObj?.label }}</strong></div>
            <div class="text-dim" style="font-size: 12px; margin-top: 8px; line-height: 1.6;">
              • <strong>單段設定 / 存放健康度</strong>：點擊任一貨架，於右側檢視該排<strong>存放才數健康度</strong>或調整規則<br />
              <template v-if="isSysAdmin">
                • <strong>拖曳框選多排</strong>：直接在平面圖上<strong>按住滑鼠左鍵圈選</strong>多段貨架，即可一次批次設定存放才數與規則！
              </template>
            </div>
          </div>

          <!-- 單段檢視 / 設定 -->
          <div v-else-if="selectedMapRacks.length === 1" class="fp-inspector-body">
            <div class="insp-title-box">
              <div class="text-blue font-bold" style="font-size: 15px;">
                {{ currentRuleFloorKey }}<span v-if="currentZoneAreaCode"> ({{ currentZoneAreaCode }}區)</span> - {{ selectedMapRacks[0].xCode }} 排
              </div>
              <div class="text-dim" style="font-size: 11px;">完整標示：{{ selectedMapRacks[0].label }}</div>
            </div>

            <!-- 庫存統計 ＋ 存放才數與存放健康度卡片 -->
            <div class="insp-stat-card">
              <div class="row-between" style="margin-bottom: 6px;">
                <div class="insp-sub-title" style="margin: 0;">📦 目前該段庫存與才數健康度</div>
                <el-button
                  v-if="selectedRackStats.failed > 0"
                  size="mini"
                  type="danger"
                  @click="openRackExceptionDialog(selectedMapRacks[0])"
                >
                  🚨 檢視異常 ({{ selectedRackStats.failed }})
                </el-button>
              </div>
              <div v-if="selectedRackStats.total === 0 && Number(mapEditRule.max_cubic_feet || 0) <= 0" class="text-dim" style="font-size: 12px;">
                尚無庫存資料
              </div>
              <div v-else class="insp-stat-grid">
                <div>總儲位數：<strong>{{ selectedRackStats.total }}</strong></div>
                <div>準確率：<strong :class="selectedRackStats.failed > 0 ? 'text-red' : 'text-green'">{{ selectedRackStats.accuracyPct }}%</strong></div>
                <div>「借」筆數：<strong class="text-yellow">{{ selectedRackStats.borrowCnt }}</strong></div>
                <div>「採」筆數：<strong class="text-blue">{{ selectedRackStats.buyCnt }}</strong></div>

                <!-- 📐 存放才數與存放健康度（台灣才數公式 ÷ 27000） -->
                <div style="grid-column: span 2; background: #1e293b; border: 1px solid #334155; border-radius: 5px; padding: 6px 8px; margin: 2px 0;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                    <span style="font-size: 11.5px; color: #cbd5e1; font-weight: bold;">📐 存放才數：</span>
                    <span style="font-size: 12px; font-weight: bold; color: #38bdf8;">
                      {{ selectedRackStats.usedCf }} / {{ Number(mapEditRule.max_cubic_feet || 0) > 0 ? `${mapEditRule.max_cubic_feet} 才` : '未設定上限' }}
                    </span>
                  </div>
                  <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 11.5px; color: #cbd5e1; font-weight: bold;">🩺 存放健康度：</span>
                    <span
                      class="health-pill"
                      :class="selectedRackHealth.badgeClass"
                    >
                      {{ selectedRackHealth.label }}
                    </span>
                  </div>
                  <div v-if="Number(mapEditRule.max_cubic_feet || 0) > 0" class="st-bar-wrap" style="margin-top: 5px; height: 6px;">
                    <div
                      class="st-bar"
                      :class="selectedRackHealth.barClass"
                      :style="{ width: `${Math.min(100, selectedRackHealth.pct)}%` }"
                    ></div>
                  </div>
                </div>

                <div style="grid-column: span 2; font-size: 11px; color: #cbd5e1;">
                  主要大區：{{ selectedRackStats.topCatsText }}
                </div>
                <div style="grid-column: span 2; font-size: 11px; color: #fde047;">
                  月銷分佈：A級({{ selectedRackStats.tiers?.A || 0 }}) / B級({{ selectedRackStats.tiers?.B || 0 }}) / C級({{ selectedRackStats.tiers?.C || 0 }}) / D級({{ selectedRackStats.tiers?.D || 0 }})
                </div>
              </div>
            </div>

            <!-- 系統管理員專屬：可編輯規則表單（含設定存放才數上限） -->
            <div v-if="isSysAdmin" class="insp-rule-form">
              <div class="insp-sub-title">⚙️ 設定【{{ selectedMapRacks[0].label }}】屬性與規則</div>

              <div style="margin-bottom: 8px;">
                <label class="m-lbl">🏷️ 儲位標示（同步顯示於平面圖）：</label>
                <el-input v-model="mapEditRule.zone_name" size="mini" placeholder="例如：80D07059~065A" />
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
                <div>
                  <label class="m-lbl">Y軸起點 (座)：</label>
                  <el-input v-model="mapEditRule.y_start" size="mini" placeholder="001" />
                </div>
                <div>
                  <label class="m-lbl">Y軸終點 (座)：</label>
                  <el-input v-model="mapEditRule.y_end" size="mini" placeholder="999" />
                </div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
                <div>
                  <label class="m-lbl">層別起點：</label>
                  <el-input v-model="mapEditRule.layer_start" size="mini" placeholder="A" />
                </div>
                <div>
                  <label class="m-lbl">層別終點：</label>
                  <el-input v-model="mapEditRule.layer_end" size="mini" placeholder="Z" />
                </div>
              </div>

              <label class="m-lbl">🗄️ 儲位類型（實際層架規格）：</label>
              <el-select
                v-model="mapEditRule.storage_type"
                filterable
                allow-create
                clearable
                size="mini"
                placeholder="選擇或輸入儲位類型..."
                style="width: 100%; margin-bottom: 8px;"
              >
                <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
              </el-select>

              <label class="m-lbl">🏷️ 區域用途屬性：</label>
              <el-select v-model="mapEditRule.zone_role" size="mini" style="width: 100%; margin-bottom: 8px;">
                <el-option label="🛒 撿貨區" value="PICK" />
                <el-option label="📦 庫區" value="STORAGE" />
                <el-option label="🔄 庫區+撿貨區" value="BOTH" />
                <el-option label="🚫 關閉中" value="CLOSED" />
              </el-select>

              <!-- 📐 設定存放才數上限 ＋ 層架長度 -->
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
                <div>
                  <label class="m-lbl">📐 設定存放才數 (才)：</label>
                  <el-input-number
                    v-model="mapEditRule.max_cubic_feet"
                    :min="0"
                    :max="99999"
                    :step="5"
                    :precision="1"
                    size="mini"
                    style="width: 100%;"
                  />
                </div>
                <div>
                  <label class="m-lbl">📏 層架長度 (公尺)：</label>
                  <el-input-number
                    v-model="mapEditRule.rack_length_m"
                    :min="0.5"
                    :max="200"
                    :step="0.5"
                    size="mini"
                    style="width: 100%;"
                  />
                </div>
              </div>

              <label class="m-lbl">① 第一順位｜允許借 / 採：</label>
              <el-select v-model="mapEditRule.allowed_trade" size="mini" style="width: 100%; margin-bottom: 8px;">
                <el-option label="借採皆可" value="ALL" />
                <el-option label="僅限「借」" value="借" />
                <el-option label="僅限「採」" value="採" />
              </el-select>

              <label class="m-lbl">② 第二順位｜主條件類別：</label>
              <el-select
                v-model="mapEditRule.target_type"
                size="mini"
                style="width: 100%; margin-bottom: 6px;"
                @change="mapEditRule.allowed_targets = []"
              >
                <el-option label="不限（跳過第二順位）" value="NONE" />
                <el-option label="① 商品ID**區（專區優先）" value="GROUP" />
                <el-option label="② 區名（帶區編）" value="ZONE" />
                <el-option label="③ 大區名（帶大區編）" value="CAT" />
              </el-select>

              <template v-if="mapEditRule.target_type !== 'NONE'">
                <label class="m-lbl">② 第二順位｜子條件明細（可多選）：</label>
                <el-select
                  v-model="mapEditRule.allowed_targets"
                  multiple
                  collapse-tags
                  filterable
                  size="mini"
                  :placeholder="`請搜尋並多選${targetTypeLabelMap[mapEditRule.target_type]}...`"
                  style="width: 100%; margin-bottom: 8px;"
                >
                  <el-option
                    v-for="opt in getSubOptionsByType(mapEditRule.target_type)"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  />
                </el-select>
              </template>

              <label class="m-lbl">③ 第三順位｜允許材積判斷（可多選）：</label>
              <el-select
                v-model="mapEditRule.allowed_volumes"
                multiple
                collapse-tags
                size="mini"
                placeholder="暫不設定（不限材積）"
                style="width: 100%; margin-bottom: 8px;"
              >
                <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
              </el-select>

              <label class="m-lbl">④ 第四順位｜允許月銷量級距（可多選）：</label>
              <el-select
                v-model="mapEditRule.allowed_sales_tiers"
                multiple
                collapse-tags
                size="mini"
                placeholder="暫不設定（不限月銷級距）"
                style="width: 100%; margin-bottom: 10px;"
              >
                <el-option :label="`A級爆品 (≥${modeSettings.tierA_min})`" value="A" />
                <el-option :label="`B級常銷 (${modeSettings.tierB_min}~${modeSettings.tierA_min - 1})`" value="B" />
                <el-option :label="`C級慢銷 (${modeSettings.tierC_min}~${modeSettings.tierB_min - 1})`" value="C" />
                <el-option label="D級滯銷 (0)" value="D" />
              </el-select>

              <el-button type="primary" size="mini" style="width: 100%;" :loading="batchSaving" @click="saveMapRackRule">
                💾 儲存【{{ selectedMapRacks[0].shortLabel || selectedMapRacks[0].xCode }}】設定並重算
              </el-button>
            </div>

            <!-- 非系統管理員：唯讀規則檢視 -->
            <div v-else class="insp-rule-form">
              <div class="insp-sub-title">🔒 目前排號規則（唯讀檢視）</div>
              <div style="font-size: 12px; color: #cbd5e1; line-height: 1.8;">
                <div>• 儲位類型：<strong>{{ mapEditRule.storage_type || '未設定' }}</strong></div>
                <div>• 設定存放才數：<strong>{{ Number(mapEditRule.max_cubic_feet || 0) > 0 ? `${mapEditRule.max_cubic_feet} 才` : '未設定' }}</strong></div>
                <div>• 格號範圍：<strong>{{ mapEditRule.y_start }} ~ {{ mapEditRule.y_end }}</strong></div>
                <div>• 層別範圍：<strong>{{ mapEditRule.layer_start }} ~ {{ mapEditRule.layer_end }}</strong></div>
                <div>• 區域用途：<strong>{{ zoneRoleLabelMap[mapEditRule.zone_role] || '撿貨區' }}</strong></div>
                <div>• ① 允許借/採：<strong>{{ mapEditRule.allowed_trade === 'ALL' ? '借採皆可' : '僅限「' + mapEditRule.allowed_trade + '」' }}</strong></div>
                <div>
                  • ② 專區/區名/大區：
                  <strong>{{ mapEditRule.allowed_targets?.length ? mapEditRule.allowed_targets.map(formatTargetToken).join('、') : '不限' }}</strong>
                </div>
                <div>
                  • ③ 材積判斷：
                  <strong>{{ mapEditRule.allowed_volumes?.length ? mapEditRule.allowed_volumes.join('、') : '不限' }}</strong>
                </div>
                <div>
                  • ④ 月銷級距：
                  <strong>{{ mapEditRule.allowed_sales_tiers?.length ? mapEditRule.allowed_sales_tiers.join('、') + '級' : '不限' }}</strong>
                </div>
              </div>
              <div class="text-dim" style="font-size: 11px; margin-top: 8px;">
                ※ 僅限系統管理員 (admin) 可修改儲位規則。
              </div>
            </div>
          </div>

          <!-- 多段批次設定（含批次設定存放才數上限） -->
          <div v-else-if="isSysAdmin" class="fp-inspector-body">
            <div class="insp-title-box">
              <div class="text-yellow font-bold" style="font-size: 14px;">
                已選取 {{ selectedMapRacks.length }} 段貨架
              </div>
              <div class="selected-tags-box">
                <span v-for="(rk, idx) in selectedMapRacks" :key="rk.uid || idx" class="mini-rack-tag">
                  {{ rk.shortLabel || rk.xCode }}
                </span>
              </div>
            </div>

            <div class="insp-rule-form">
              <div class="insp-sub-title">⚡ 批次套用設定（僅更新有調整的欄位）</div>

              <label class="m-lbl">🗄️ 儲位類型（實際層架規格）：</label>
              <el-select
                v-model="mapBatchForm.storage_type"
                filterable
                allow-create
                size="mini"
                style="width: 100%; margin-bottom: 8px;"
              >
                <el-option label="（維持各排原設定）" value="KEEP" />
                <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
              </el-select>

              <label class="m-lbl">🏷️ 區域用途屬性：</label>
              <el-select v-model="mapBatchForm.zone_role" size="mini" style="width: 100%; margin-bottom: 8px;">
                <el-option label="（維持各排原設定）" value="KEEP" />
                <el-option label="🛒 撿貨區" value="PICK" />
                <el-option label="📦 庫區" value="STORAGE" />
                <el-option label="🔄 庫區+撿貨區" value="BOTH" />
                <el-option label="🚫 關閉中" value="CLOSED" />
              </el-select>

              <!-- 📐 批次設定存放才數上限 -->
              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                <label class="m-lbl" style="margin: 0;">📐 存放才數上限（才）：</label>
                <el-checkbox v-model="mapBatchForm.applyMaxCubicFeet" size="mini">套用此才數</el-checkbox>
              </div>
              <el-input-number
                v-model="mapBatchForm.max_cubic_feet"
                :disabled="!mapBatchForm.applyMaxCubicFeet"
                :min="0"
                :max="99999"
                :step="5"
                :precision="1"
                size="mini"
                style="width: 100%; margin-bottom: 8px;"
              />

              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                <label class="m-lbl" style="margin: 0;">📏 層架長度（公尺）：</label>
                <el-checkbox v-model="mapBatchForm.applyLength" size="mini">套用此長度</el-checkbox>
              </div>
              <el-input-number
                v-model="mapBatchForm.rack_length_m"
                :disabled="!mapBatchForm.applyLength"
                :min="0.5"
                :max="200"
                :step="0.5"
                size="mini"
                style="width: 100%; margin-bottom: 8px;"
              />

              <label class="m-lbl">① 第一順位｜允許借 / 採：</label>
              <el-select v-model="mapBatchForm.allowed_trade" size="mini" style="width: 100%; margin-bottom: 8px;">
                <el-option label="（維持各排原設定）" value="KEEP" />
                <el-option label="借採皆可" value="ALL" />
                <el-option label="僅限「借」" value="借" />
                <el-option label="僅限「採」" value="採" />
              </el-select>

              <label class="m-lbl">② 第二順位｜主條件類別：</label>
              <el-select
                v-model="mapBatchForm.target_type"
                size="mini"
                style="width: 100%; margin-bottom: 6px;"
                @change="mapBatchForm.allowed_targets = []"
              >
                <el-option label="（維持各排原設定）" value="KEEP" />
                <el-option label="清除為不限" value="NONE" />
                <el-option label="① 商品ID**區（專區優先）" value="GROUP" />
                <el-option label="② 區名（帶區編）" value="ZONE" />
                <el-option label="③ 大區名（帶大區編）" value="CAT" />
              </el-select>

              <template v-if="['GROUP', 'ZONE', 'CAT'].includes(mapBatchForm.target_type)">
                <label class="m-lbl">② 第二順位｜子條件明細（可多選）：</label>
                <el-select
                  v-model="mapBatchForm.allowed_targets"
                  multiple
                  collapse-tags
                  filterable
                  size="mini"
                  :placeholder="`請搜尋並多選${targetTypeLabelMap[mapBatchForm.target_type]}...`"
                  style="width: 100%; margin-bottom: 8px;"
                >
                  <el-option
                    v-for="opt in getSubOptionsByType(mapBatchForm.target_type)"
                    :key="opt.value"
                    :label="opt.label"
                    :value="opt.value"
                  />
                </el-select>
              </template>

              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                <label class="m-lbl" style="margin: 0;">③ 允許材積判斷：</label>
                <el-checkbox v-model="mapBatchForm.applyVolumes" size="mini">覆蓋材積</el-checkbox>
              </div>
              <el-select
                v-model="mapBatchForm.allowed_volumes"
                :disabled="!mapBatchForm.applyVolumes"
                multiple
                collapse-tags
                size="mini"
                placeholder="勾選右側後選擇材積（留空=不限）"
                style="width: 100%; margin-bottom: 8px;"
              >
                <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
              </el-select>

              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                <label class="m-lbl" style="margin: 0;">④ 允許月銷量級距：</label>
                <el-checkbox v-model="mapBatchForm.applyTiers" size="mini">覆蓋月銷</el-checkbox>
              </div>
              <el-select
                v-model="mapBatchForm.allowed_sales_tiers"
                :disabled="!mapBatchForm.applyTiers"
                multiple
                collapse-tags
                size="mini"
                placeholder="勾選右側後選擇級距（留空=不限）"
                style="width: 100%; margin-bottom: 10px;"
              >
                <el-option :label="`A級爆品 (≥${modeSettings.tierA_min})`" value="A" />
                <el-option :label="`B級常銷 (${modeSettings.tierB_min}~${modeSettings.tierA_min - 1})`" value="B" />
                <el-option :label="`C級慢銷 (${modeSettings.tierC_min}~${modeSettings.tierB_min - 1})`" value="C" />
                <el-option label="D級滯銷 (0)" value="D" />
              </el-select>

              <el-button type="success" size="mini" style="width: 100%;" :loading="batchSaving" @click="saveMapBatchRules">
                ⚡ 批次套用至這 {{ selectedMapRacks.length }} 段並重算
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ==================== TAB 4: 儲位規則總表（含存放才數與存放健康度欄位） ==================== -->
    <div v-if="activeTab === 'rules' && isSysAdmin" class="tab-content" v-loading="loading || batchSaving">
      <div class="panel-card rules-toolbar-card">
        <div class="row-between">
          <div class="rule-filters">
            <el-select v-model="ruleFloorFilter" size="mini" style="width: 100px;" @change="rulePage = 1">
              <el-option label="全部樓層" value="ALL" />
              <el-option v-for="fl in floorOptions" :key="fl" :label="fl" :value="fl" />
            </el-select>
            <el-select v-model="ruleAreaFilter" size="mini" style="width: 88px;" @change="rulePage = 1">
              <el-option label="全部區" value="ALL" />
              <el-option label="A區" value="A" />
              <el-option label="B區" value="B" />
              <el-option label="C區" value="C" />
              <el-option label="D區" value="D" />
            </el-select>
            <el-select v-model="ruleStorageTypeFilter" size="mini" style="width: 130px;" @change="rulePage = 1">
              <el-option label="全部儲位類型" value="ALL" />
              <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
            </el-select>
            <el-select v-model="ruleRoleFilter" size="mini" style="width: 120px;" @change="rulePage = 1">
              <el-option label="全部區域用途" value="ALL" />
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
              <el-button
                size="mini"
                type="warning"
                @click="openTableBatchModal"
              >
                ⚡ 批次編輯已選 ({{ selectedRuleIds.length }} 條)
              </el-button>
              <el-button
                size="mini"
                type="danger"
                icon="el-icon-delete"
                @click="batchDeleteSelectedRules"
              >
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
                <th style="width: 105px;">🗄️ 儲位類型</th>
                <th style="width: 102px;">🏷️ 區域用途</th>
                <th style="width: 115px;">📐 已用/設定才數</th>
                <th style="width: 115px;">🩺 存放健康度</th>
                <th style="width: 78px;">① 借/採</th>
                <th>② 商品ID專區 / 區名 / 大區名</th>
                <th style="width: 120px;">③ 材積判斷</th>
                <th style="width: 115px;">④ 月銷級距</th>
                <th style="width: 125px;">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="paginatedRules.length === 0">
                <td colspan="16" class="empty-td">查無符合篩選條件的儲位規則</td>
              </tr>
              <tr
                v-for="r in paginatedRules"
                :key="r.id"
                :class="{ 'closed-rule-row': r.zone_role === 'CLOSED', 'selected-rule-row': selectedRuleIds.includes(r.id) }"
              >
                <td>
                  <input type="checkbox" :value="r.id" v-model="selectedRuleIds" />
                </td>
                <td>
                  <span class="status-dot-txt" :class="r.enabled ? 'text-green' : 'text-dim'">
                    {{ r.enabled ? '● 啟用' : '○ 停用' }}
                  </span>
                </td>
                <td class="font-bold text-blue">{{ r.floor }}</td>
                <td>
                  <span v-if="resolveRuleArea(r)" class="area-badge">{{ resolveRuleArea(r) }}區</span>
                  <span v-else class="text-dim">-</span>
                </td>
                <td class="font-bold text-left">{{ r.zone_name }}</td>
                <td class="font-bold text-yellow">
                  <span v-if="r.x_start === r.x_end">{{ r.x_start }}</span>
                  <span v-else>{{ r.x_start }} ~ {{ r.x_end }}</span>
                </td>
                <td style="font-size: 11px;">{{ r.y_start }}~{{ r.y_end }} ({{ r.layer_start }}~{{ r.layer_end }})</td>
                <td>
                  <span v-if="r.storage_type" class="stype-badge">{{ r.storage_type }}</span>
                  <span v-else class="text-dim">-</span>
                </td>
                <td>
                  <span class="role-pill" :class="`role-${r.zone_role || 'PICK'}`">
                    {{ zoneRoleLabelMap[r.zone_role || 'PICK'] }}
                  </span>
                </td>
                <td style="white-space: nowrap; font-size: 11.5px;">
                  <span class="text-blue font-bold">{{ getRuleCubicMetric(r).usedCf }}</span>
                  <span class="text-dim"> / {{ Number(r.max_cubic_feet || 0) > 0 ? `${r.max_cubic_feet}才` : '未設' }}</span>
                </td>
                <td style="white-space: nowrap;">
                  <span class="health-pill" :class="getRuleCubicMetric(r).health.badgeClass">
                    {{ getRuleCubicMetric(r).health.label }}
                  </span>
                </td>
                <td>
                  <span v-if="r.allowed_trade === '借'" class="trade-pill pill-borrow">僅限借</span>
                  <span v-else-if="r.allowed_trade === '採'" class="trade-pill pill-buy">僅限採</span>
                  <span v-else class="text-dim">皆可</span>
                </td>
                <td class="text-left">
                  <template v-if="r.allowed_targets && r.allowed_targets.length">
                    <span
                      v-for="tok in r.allowed_targets"
                      :key="tok"
                      class="cat-chip"
                      :class="getTargetChipClass(tok)"
                    >
                      {{ formatTargetToken(tok) }}
                    </span>
                  </template>
                  <span v-else class="text-dim">不限</span>
                </td>
                <td>
                  <template v-if="r.allowed_volumes && r.allowed_volumes.length">
                    <span
                      v-for="vol in r.allowed_volumes"
                      :key="vol"
                      class="vol-pill"
                      style="margin-right: 3px;"
                    >
                      {{ vol }}
                    </span>
                  </template>
                  <span v-else class="text-dim">不限</span>
                </td>
                <td>
                  <template v-if="r.allowed_sales_tiers && r.allowed_sales_tiers.length">
                    <span
                      v-for="tr in r.allowed_sales_tiers"
                      :key="tr"
                      class="tier-pill"
                      :class="`tier-${tr}`"
                      style="margin-right: 3px;"
                    >
                      {{ tr }}級
                    </span>
                  </template>
                  <span v-else class="text-dim">不限</span>
                </td>
                <td style="white-space: nowrap;">
                  <button type="button" class="expand-rule-btn" @click="openEditRuleModal(r)">編輯</button>
                  <button
                    v-if="r.x_start !== r.x_end"
                    type="button"
                    class="expand-rule-btn"
                    @click="expandSingleRangeRule(r)"
                  >
                    展開
                  </button>
                  <button type="button" class="del-rule-btn" @click="deleteRule(r)">刪除</button>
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
            :page-sizes="[30, 50, 100]"
            @current-change="val => rulePage = val"
            @size-change="val => { rulePageSize = val; rulePage = 1; }"
          />
        </div>
      </div>
    </div>

    <!-- ==================== TAB 5: 參數設定 ==================== -->
    <StorageSettingsTab
      v-if="activeTab === 'settings' && isSysAdmin"
      :mode-settings="modeSettings"
      :skus="lookupOptions.skus"
      @save="saveModeSettings"
    />

    <!-- Modal 1: 新增 / 編輯單條規則（含設定存放才數） -->
    <el-dialog
      v-model="showRuleModal"
      :title="ruleForm.id ? `✏️ 編輯儲位規則（${ruleForm.floor} - ${ruleForm.x_start}）` : '➕ 新增儲位擺放規則'"
      width="650px"
      append-to-body
      class="dark-dialog"
    >
      <div class="modal-grid-2">
        <div>
          <label class="m-lbl">樓層 *</label>
          <el-select v-model="ruleForm.floor" size="mini" style="width: 100%;">
            <el-option v-for="fl in floorOptions" :key="fl" :label="fl" :value="fl" />
          </el-select>
        </div>
        <div>
          <label class="m-lbl">所屬分區 (A~D)</label>
          <el-select v-model="ruleForm.area" size="mini" clearable placeholder="選擇 A~D 區" style="width: 100%;">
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
        <div>
          <label class="m-lbl">🗄️ 儲位類型（實際層架規格）</label>
          <el-select
            v-model="ruleForm.storage_type"
            filterable
            allow-create
            clearable
            size="mini"
            placeholder="選擇或輸入儲位類型..."
            style="width: 100%;"
          >
            <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
          </el-select>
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
          <label class="m-lbl">📐 設定存放才數上限 (才)</label>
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
        <div>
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
        <div style="grid-column: span 2;">
          <label class="m-lbl">② 第二順位｜子條件明細（可多選）</label>
          <el-select
            v-model="ruleForm.allowed_targets"
            :disabled="ruleForm.target_type === 'NONE'"
            multiple
            collapse-tags
            filterable
            size="mini"
            :placeholder="ruleForm.target_type === 'NONE' ? '請先於上方選擇主條件' : '請搜尋並多選子條件...'"
            style="width: 100%;"
          >
            <el-option
              v-for="opt in getSubOptionsByType(ruleForm.target_type)"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>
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

    <!-- Modal 2: 規則總表勾選批次編輯（含批次設定存放才數） -->
    <el-dialog
      v-model="showTableBatchModal"
      :title="`⚡ 批次修改已勾選的 ${selectedRuleIds.length} 條規則`"
      width="550px"
      append-to-body
      class="dark-dialog"
    >
      <div style="display: flex; flex-direction: column; gap: 10px;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <div>
            <label class="m-lbl">📍 所屬分區 (A~D)：</label>
            <el-select v-model="tableBatchForm.area" size="mini" style="width: 100%;">
              <el-option label="（維持原分區）" value="KEEP" />
              <el-option label="A區" value="A" />
              <el-option label="B區" value="B" />
              <el-option label="C區" value="C" />
              <el-option label="D區" value="D" />
            </el-select>
          </div>
          <div>
            <label class="m-lbl">🗄️ 儲位類型：</label>
            <el-select
              v-model="tableBatchForm.storage_type"
              filterable
              allow-create
              size="mini"
              style="width: 100%;"
            >
              <el-option label="（維持原設定）" value="KEEP" />
              <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
            </el-select>
          </div>
        </div>
        <div>
          <label class="m-lbl">🏷️ 區域用途屬性：</label>
          <el-select v-model="tableBatchForm.zone_role" size="mini" style="width: 100%;">
            <el-option label="（維持原設定）" value="KEEP" />
            <el-option label="🛒 撿貨區" value="PICK" />
            <el-option label="📦 庫區" value="STORAGE" />
            <el-option label="🔄 庫區+撿貨區" value="BOTH" />
            <el-option label="🚫 關閉中" value="CLOSED" />
          </el-select>
        </div>
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <label class="m-lbl">📐 設定存放才數上限（才）：</label>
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
            <el-option label="（維持原設定）" value="KEEP" />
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
            <el-option label="（維持原設定）" value="KEEP" />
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
        </div>
        <div>
          <div style="display: flex; justify-content: space-between;">
            <label class="m-lbl">③ 第三順位｜允許材積判斷：</label>
            <el-checkbox v-model="tableBatchForm.applyVolumes" size="mini">覆蓋材積設定</el-checkbox>
          </div>
          <el-select v-model="tableBatchForm.allowed_volumes" :disabled="!tableBatchForm.applyVolumes" multiple collapse-tags size="mini" style="width: 100%;">
            <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
          </el-select>
        </div>
        <div>
          <div style="display: flex; justify-content: space-between;">
            <label class="m-lbl">④ 第四順位｜允許月銷量級距：</label>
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

    <!-- Modal 4: 點擊右側「🚨 檢視異常」按鈕彈出的視窗 -->
    <el-dialog
      v-model="showRackExceptionModal"
      :title="`🚨 儲位異常明細與層架配置建議（${rackExceptionTitle}｜共 ${rackExceptionList.length} 筆）`"
      width="94%"
      top="5vh"
      append-to-body
      class="dark-dialog"
    >
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
        <span class="text-dim" style="font-size: 12px;">
          ※ 層架類型係依據「儲位材積設定表」之單格才數上限，按該儲位商品<strong>總才數</strong>自動判定最適合規格，並同步核對建議樓層是否具備該層架。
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
              <td colspan="15" class="empty-td">此段目前無異常明細資料</td>
            </tr>
            <tr v-for="(item, idx) in rackExceptionList" :key="idx">
              <td
                class="text-blue font-bold clickable-sku"
                title="點擊複製商品ID"
                @click="$copySkuId(item.sku_id)"
              >
                {{ item.sku_id }}
              </td>
              <td
                class="text-left clickable-prod-name"
                title="點擊開啟 PChome 24h 商品網頁"
                @click="$openProductWeb(item.sku_id)"
              >
                {{ item.sku_name }}
              </td>
              <td class="text-yellow font-bold">{{ item.bin_code }}</td>
              <td class="font-bold">{{ item.qty }}</td>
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
        <el-button size="mini" type="primary" @click="showRackExceptionModal = false">關閉視窗</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as XLSX from 'xlsx'
import { FLOOR_MODULES } from '../utils/floorLayoutData.js'
import StorageSimulationTab from '../components/StorageSimulationTab.vue'
import StorageSettingsTab from '../components/StorageSettingsTab.vue'

export default {
  name: 'StorageAccuracy',
  components: {
    StorageSimulationTab,
    StorageSettingsTab
  },
  data() {
    return {
      activeTab: 'dashboard',
      simSubView: 'ROUTE',
      loading: false,
      uploading: false,
      batchSaving: false,
      uploadProgressText: '',
      detectedAuth: {
        username: '',
        role: ''
      },

      modeSettings: {
        mode: 'CAT_TRADE',
        tierA_min: 50,
        tierB_min: 10,
        tierC_min: 1,
        sku_groups: [
          { name: '商品ID溫度區', skus: [] },
          { name: '商品ID貴重區', skus: [] },
          { name: '商品ID票卷區', skus: [] },
          { name: '商品ID清倉區', skus: [] }
        ]
      },

      lookupOptions: {
        skus: [],
        zones: [],
        categories: []
      },

      storageTypeOptions: [
        'AGV層架',
        '重型層架',
        '重型層架-低',
        '落地儲位',
        '自動化板式',
        '鐵櫃',
        '中型層架(格)',
        '小藍格'
      ],

      volumeTypeOptions: ['小材積', '大材積', '超大材'],

      targetTypeLabelMap: {
        GROUP: '商品ID**區',
        ZONE: '區編 - 區名',
        CAT: '大區編 - 大區名'
      },

      zoneRoleLabelMap: {
        STORAGE: '庫區',
        PICK: '撿貨區',
        BOTH: '庫區+撿貨區',
        CLOSED: '關閉中'
      },

      floorOptions: ['1F', '2F東', '2F西', '3F', '4F', '6F', '7F', '8F'],

      rules: [],
      ruleFloorFilter: 'ALL',
      ruleAreaFilter: 'ALL',
      ruleStorageTypeFilter: 'ALL',
      ruleRoleFilter: 'ALL',
      ruleKeyword: '',
      rulePage: 1,
      rulePageSize: 30,
      selectedRuleIds: [],

      selectedMapFloor: '2F',
      selectedZoneId: '2F-E-A',
      mapZoom: 1.15,
      mapColorMode: 'DEFAULT',
      mapMultiSelectMode: false,
      selectedMapRacks: [],
      showInspector: true,

      dragSelect: {
        active: false,
        isDraggingBox: false,
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        appendMode: false
      },

      showRackExceptionModal: false,
      rackExceptionTitle: '',
      rackExceptionList: [],

      mapEditRule: {
        id: null,
        zone_name: '',
        floor: '2F東',
        storage_type: '',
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
        allowed_trade: 'ALL',
        target_type: 'NONE',
        allowed_targets: [],
        allowed_volumes: [],
        allowed_sales_tiers: []
      },

      mapBatchForm: {
        storage_type: 'KEEP',
        zone_role: 'KEEP',
        applyMaxCubicFeet: false,
        max_cubic_feet: 60,
        applyLength: false,
        rack_length_m: 20,
        allowed_trade: 'KEEP',
        target_type: 'KEEP',
        allowed_targets: [],
        applyVolumes: false,
        allowed_volumes: [],
        applyTiers: false,
        allowed_sales_tiers: []
      },

      report: {
        hasData: false,
        summary: { total: 0, audited: 0, passed: 0, failed: 0, accuracyPct: 0 },
        byTrade: [],
        byFloor: [],
        byCategory: [],
        bySalesTier: [],
        byZoneRole: [],
        byXRow: {},
        bySlot: {},
        exceptions: []
      },

      excKeyword: '',
      excRoleFilter: 'ALL',
      excTradeFilter: 'ALL',
      excTierFilter: 'ALL',
      excFloorFilter: 'ALL',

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
        applyMaxCubicFeet: false,
        max_cubic_feet: 60,
        allowed_trade: 'KEEP',
        target_type: 'KEEP',
        allowed_targets: [],
        applyVolumes: false,
        allowed_volumes: [],
        applyTiers: false,
        allowed_sales_tiers: []
      },

      aiLoading: false,
      aiZoneView: 'BIG',
      aiVolFilter: 'ALL',
      aiOnlyHasStock: true,
      aiZoneKeyword: '',
      aiReport: {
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
      }
    }
  },
  computed: {
    dragBoxRect() {
      const left = Math.min(this.dragSelect.startX, this.dragSelect.currentX)
      const top = Math.min(this.dragSelect.startY, this.dragSelect.currentY)
      const width = Math.abs(this.dragSelect.currentX - this.dragSelect.startX)
      const height = Math.abs(this.dragSelect.currentY - this.dragSelect.startY)
      return { left, top, right: left + width, bottom: top + height, width, height }
    },
    dragBoxStyle() {
      const r = this.dragBoxRect
      return {
        left: `${r.left}px`,
        top: `${r.top}px`,
        width: `${r.width}px`,
        height: `${r.height}px`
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
    },
    filteredRules() {
      const kw = this.ruleKeyword.trim().toLowerCase()
      return this.rules.filter(r => {
        const okFloor = this.ruleFloorFilter === 'ALL' || r.floor === this.ruleFloorFilter
        const okArea = this.ruleAreaFilter === 'ALL' || this.resolveRuleArea(r) === this.ruleAreaFilter
        const okSt = this.ruleStorageTypeFilter === 'ALL' || (r.storage_type || '') === this.ruleStorageTypeFilter
        const okRole = this.ruleRoleFilter === 'ALL' || (r.zone_role || 'PICK') === this.ruleRoleFilter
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
    isAllPageRulesSelected() {
      return this.paginatedRules.length > 0 &&
        this.paginatedRules.every(r => this.selectedRuleIds.includes(r.id))
    },
    filteredExceptions() {
      const kw = this.excKeyword.trim().toLowerCase()
      return (this.report.exceptions || []).filter(item => {
        const okRole = this.excRoleFilter === 'ALL' || item.zone_role === this.excRoleFilter
        const okTrade = this.excTradeFilter === 'ALL' || item.trade_type === this.excTradeFilter
        const okTier = this.excTierFilter === 'ALL' || item.sales_tier === this.excTierFilter
        const okFloor = this.excFloorFilter === 'ALL' || item.floor === this.excFloorFilter
        const okKw = !kw ||
          item.sku_id.toLowerCase().includes(kw) ||
          item.sku_name.toLowerCase().includes(kw) ||
          item.bin_code.toLowerCase().includes(kw)
        return okRole && okTrade && okTier && okFloor && okKw
      })
    },
    currentFloorModule() {
      return FLOOR_MODULES[this.selectedMapFloor] || null
    },
    currentFloorZones() {
      return this.currentFloorModule?.zones || []
    },
    currentZoneObj() {
      return this.currentFloorZones.find(z => z.id === this.selectedZoneId) || this.currentFloorZones[0] || null
    },
    currentRuleFloorKey() {
      return this.currentZoneObj?.ruleFloor || this.selectedMapFloor
    },
    currentZoneAreaCode() {
      const parts = String(this.currentZoneObj?.id || '').split('-')
      return parts.find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''
    },
    isEastRightOrientation() {
      return this.currentFloorModule?.orientation === 'east-right'
    },
    currentFloorCanvas() {
      const floorData = this.currentFloorModule
      const zoneObj = this.currentZoneObj
      if (!floorData || !zoneObj) return { width: 900, height: 550, nodes: [], outerFrame: null, dividers: [], columns: [] }

      const isEastRight = floorData.orientation === 'east-right'
      const ruleFl = zoneObj.ruleFloor || this.selectedMapFloor
      const floorRules = this.rules
        .filter(r => r.enabled && (r.floor === ruleFl || r.floor === this.selectedMapFloor))
        .sort((a, b) => {
          const aSingle = a.x_start === a.x_end ? 1 : 0
          const bSingle = b.x_start === b.x_end ? 1 : 0
          if (bSingle !== aSingle) return bSingle - aSingle
          const aSpan = Math.abs(parseInt(a.y_end || '999', 10) - parseInt(a.y_start || '0', 10))
          const bSpan = Math.abs(parseInt(b.y_end || '999', 10) - parseInt(b.y_start || '0', 10))
          if (aSpan !== bSpan) return aSpan - bSpan
          return (b.id || 0) - (a.id || 0)
        })

      const targetRole = zoneObj.defaultRole
      const isRoleSplitView = targetRole === 'PICK' || targetRole === 'STORAGE'

      const findRuleForSegment = (xCode, label) => {
        if (!xCode) return null
        const range = this.parseRackYRange(label, xCode)
        const matchX = (r) => (r.x_start === r.x_end)
          ? (r.x_start === xCode || xCode.startsWith(r.x_start))
          : (xCode >= r.x_start && xCode <= r.x_end)

        const matchY = (r) => {
          if (!range.hasYRange) return true
          const raw1 = parseInt(r.y_start || '0', 10)
          const raw2 = parseInt(r.y_end || '999', 10)
          const rY1 = Math.min(raw1, raw2)
          const rY2 = Math.max(raw1, raw2)
          return range.yStart <= rY2 && range.yEnd >= rY1
        }

        if (isRoleSplitView) {
          return floorRules.find(r => matchX(r) && matchY(r) && r.zone_role === targetRole) || null
        }
        return floorRules.find(r => matchX(r) && matchY(r)) || null
      }

      const resolveEffectiveLabel = (xCode, rawLabel) => {
        const range = this.parseRackYRange(rawLabel, xCode)
        const matched = findRuleForSegment(xCode, rawLabel)
        if (matched && matched.x_start === xCode && matched.x_end === xCode) {
          const raw1 = parseInt(matched.y_start || '0', 10)
          const raw2 = parseInt(matched.y_end || '999', 10)
          const rY1 = Math.min(raw1, raw2)
          const rY2 = Math.max(raw1, raw2)
          const isSegmentRule = !range.hasYRange || (rY2 - rY1 < 100 && rY1 <= range.yEnd && rY2 >= range.yStart)
          if (isSegmentRule) {
            const cleanName = String(matched.zone_name || '').replace(/\s*\(.*\)$/, '').trim()
            if (/^80[A-Z0-9]{3}\d{2,3}/.test(cleanName)) {
              return cleanName
            }
          }
        }
        return rawLabel
      }

      const decorateRack = (xCode, label, widthPx = 0) => {
        const rule = findRuleForSegment(xCode, label)
        const xStat = this.computeSegmentStats(xCode, label)
        const zRole = rule?.zone_role || zoneObj.defaultRole || 'PICK'
        const targets = rule?.allowed_targets || []
        const vols = rule?.allowed_volumes || []
        const maxCf = Number(rule?.max_cubic_feet || 0)
        const usedCf = Number(xStat?.usedCf || 0)
        const health = this.evaluateCubicHealth(usedCf, maxCf)

        let statusClass = 'fp-status-unset'
        if (this.mapColorMode === 'CUBIC_HEALTH') {
          statusClass = health.mapClass
        } else if (this.mapColorMode === 'ZONE_ROLE') {
          if (zRole === 'CLOSED') statusClass = 'fp-status-closed'
          else if (zRole === 'STORAGE') statusClass = 'fp-status-buy'
          else if (zRole === 'BOTH') statusClass = 'fp-status-borrow'
          else statusClass = 'fp-status-cat'
        } else if (this.mapColorMode === 'CATEGORY') {
          if (zRole === 'CLOSED') statusClass = 'fp-status-closed'
          else if (targets.length > 0) statusClass = 'fp-status-cat'
        } else if (this.mapColorMode === 'VOLUME_TYPE') {
          if (vols.includes('超大材')) statusClass = 'fp-status-borrow'
          else if (vols.includes('大材積')) statusClass = 'fp-status-buy'
          else if (vols.includes('小材積')) statusClass = 'fp-status-cat'
        } else if (this.mapColorMode === 'SALES_TIER') {
          const tiers = rule?.allowed_sales_tiers || []
          if (tiers.includes('A')) statusClass = 'fp-status-err'
          else if (tiers.includes('B')) statusClass = 'fp-status-borrow'
          else if (tiers.includes('C')) statusClass = 'fp-status-buy'
        } else {
          if (xStat && xStat.failed > 0) statusClass = 'fp-status-err'
          else if (zRole === 'CLOSED') statusClass = 'fp-status-closed'
          else if (rule && rule.allowed_trade === '借') statusClass = 'fp-status-borrow'
          else if (rule && rule.allowed_trade === '採') statusClass = 'fp-status-buy'
        }

        const roleLabel = this.zoneRoleLabelMap[zRole] || '撿貨區'
        const stTypeText = rule?.storage_type ? `｜層架：${rule.storage_type}` : ''
        const layerText = rule ? `（${rule.layer_start || 'A'}~${rule.layer_end || 'Z'}層）` : ''
        const targetText = targets.length ? `｜限定：${targets.map(this.formatTargetToken).join('、')}` : ''
        const volText = vols.length ? `｜材積：${vols.join('/')}` : ''
        const cfText = `\n存放才數：${usedCf} / ${maxCf > 0 ? maxCf + ' 才' : '未設定'}（${health.label}）`
        const ruleText = rule
          ? `用途：【${roleLabel}】${layerText}${stTypeText}｜借採：${rule.allowed_trade === 'ALL' ? '皆可' : '僅限' + rule.allowed_trade}${targetText}${volText}${rule.allowed_sales_tiers?.length ? '｜月銷：' + rule.allowed_sales_tiers.join('/') + '級' : ''}`
          : `預設用途：【${roleLabel}】（尚未建立獨立規則）`
        const statText = xStat ? `\n現況：共 ${xStat.total} 筆（合格 ${xStat.passed} / 異常 ${xStat.failed}）${cfText}` : cfText
        const m = String(label).match(/80([A-Z0-9]{2,4}\d{2,3})/)
        return {
          statusClass,
          hasError: Boolean(xStat && xStat.failed > 0),
          tooltip: `${label}（排號 ${xCode}）\n${ruleText}${statText}`,
          shortLabel: widthPx >= 110 ? label : (m ? m[1] : xCode)
        }
      }

      if (zoneObj.meterMode && zoneObj.shell) {
        const px = zoneObj.pxPerM || 20
        const padLeft = 36
        const padTop = 36
        const { widthM, depthM, rooms = [], columns = [], cutouts = [], dividers = [] } = zoneObj.shell
        const racks = floorData.zoneRacks?.[zoneObj.id] || []

        const nodes = []
        rooms.forEach((rm, rIdx) => {
          nodes.push({
            uid: `${zoneObj.id}-rm-${rIdx}`,
            left: padLeft + rm.x * px,
            top: padTop + rm.y * px,
            width: rm.w * px,
            height: rm.h * px,
            label: rm.label,
            shortLabel: rm.label,
            xCode: '',
            isRack: false,
            isVertical: false,
            statusClass: '',
            hasError: false,
            tooltip: `${rm.label} (${rm.w}m × ${rm.h}m)`
          })
        })

        racks.forEach((rk, rkIdx) => {
          const w = rk.w * px - 1
          const h = rk.h * px - 1
          const effectiveLabel = resolveEffectiveLabel(rk.xCode, rk.label)
          const dec = decorateRack(rk.xCode, effectiveLabel, w)
          nodes.push({
            uid: `${zoneObj.id}-rk-${rkIdx}`,
            left: padLeft + rk.x * px,
            top: padTop + rk.y * px,
            width: w,
            height: h,
            label: effectiveLabel,
            shortLabel: dec.shortLabel,
            xCode: rk.xCode,
            isRack: true,
            isVertical: h > w * 1.4,
            statusClass: dec.statusClass,
            hasError: dec.hasError,
            tooltip: dec.tooltip
          })
        })

        const colMarkers = columns.map(c => ({
          left: padLeft + c.x * px - 5,
          top: padTop + c.y * px - 5,
          title: `結構柱位 (${c.x}m, ${c.y}m)`
        }))

        const nwCut = cutouts.find(ct => ct.x === 0 && ct.y === 0)
        const swCut = cutouts.find(ct => ct.x === 0 && ct.y > 0)
        const pts = []
        pts.push(nwCut ? `${nwCut.w * px},0` : '0,0')
        pts.push(`${widthM * px},0`)
        pts.push(`${widthM * px},${depthM * px}`)
        if (swCut) {
          pts.push(`${swCut.w * px},${depthM * px}`)
          pts.push(`${swCut.w * px},${swCut.y * px}`)
          pts.push(`0,${swCut.y * px}`)
        } else {
          pts.push(`0,${depthM * px}`)
        }
        if (nwCut) {
          pts.push(`0,${nwCut.h * px}`)
          pts.push(`${nwCut.w * px},${nwCut.h * px}`)
        }
        const outlinePoints = pts.join(' ')

        const dividerLines = dividers.map(dv => ({
          x1: dv.x1 * px,
          y1: dv.y1 * px,
          x2: dv.x2 * px,
          y2: dv.y2 * px,
          label: dv.label || ''
        }))

        return {
          width: padLeft * 2 + widthM * px,
          height: padTop + depthM * px + 24,
          outerFrame: {
            left: padLeft,
            top: padTop,
            width: widthM * px,
            height: depthM * px,
            points: outlinePoints
          },
          dividers: dividerLines,
          columns: colMarkers,
          nodes
        }
      }

      const [rMin, rMax, cMin, cMax] = zoneObj.crop
      const cellW = zoneObj.cellW || (isEastRight ? 9 : 14)
      const cellH = zoneObj.cellH || (isEastRight ? 11 : 14)
      const pad = 36

      const croppedItems = floorData.i.filter(([r, c, sr, sc]) => {
        const rEnd = r + sr
        const cEnd = c + sc
        return rEnd >= rMin && r <= rMax && cEnd >= cMin && c <= cMax
      })

      const nodes = croppedItems.map(([r, c, sr, sc, label, xCode], cIdx) => {
        const isRack = Boolean(xCode)
        let left, top, w, h
        if (isEastRight) {
          left = (rMax - (r + sr)) * cellW + pad
          top = (c - cMin) * cellH + pad
          w = Math.max(14, sr * cellW - (isRack ? 1 : 0))
          h = Math.max(14, sc * cellH - (isRack ? 1 : 0))
        } else {
          left = (c - cMin) * cellW + pad
          top = (r - rMin) * cellH + pad
          w = Math.max(16, sc * cellW - (isRack ? 1 : 0))
          h = Math.max(18, sr * cellH - (isRack ? 1 : 0))
        }

        const effectiveLabel = isRack ? resolveEffectiveLabel(xCode, label) : label
        const dec = isRack ? decorateRack(xCode, effectiveLabel, w) : { statusClass: '', hasError: false, tooltip: label, shortLabel: label }
        return {
          uid: `${zoneObj.id}-c-${cIdx}`,
          left,
          top,
          width: w,
          height: h,
          label: effectiveLabel,
          shortLabel: dec.shortLabel,
          xCode,
          isRack,
          isVertical: h > w * 1.4 && isRack,
          statusClass: dec.statusClass,
          hasError: dec.hasError,
          tooltip: dec.tooltip
        }
      })

      const canvasWidth = isEastRight
        ? (rMax - rMin + 4) * cellW + pad * 2
        : (cMax - cMin + 4) * cellW + pad * 2
      const canvasHeight = isEastRight
        ? (cMax - cMin + 4) * cellH + pad * 2
        : (rMax - rMin + 4) * cellH + pad * 2

      return {
        width: Math.max(640, canvasWidth),
        height: Math.max(460, canvasHeight),
        outerFrame: null,
        dividers: [],
        columns: [],
        nodes
      }
    },
    selectedRackStats() {
      if (this.selectedMapRacks.length !== 1) {
        return { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, usedCf: 0, accuracyPct: 100, topCatsText: '-', tiers: {} }
      }
      const rk = this.selectedMapRacks[0]
      const st = this.computeSegmentStats(rk.xCode, rk.label)
      if (!st || st.total === 0) {
        return { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, usedCf: 0, accuracyPct: 100, topCatsText: '-', tiers: {} }
      }
      const topCats = Object.entries(st.cats || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([k, v]) => `${k}(${v})`)
        .join('、') || '-'
      return {
        ...st,
        usedCf: Number((st.usedCf || 0).toFixed(2)),
        accuracyPct: st.total > 0 ? Number(((st.passed / st.total) * 100).toFixed(1)) : 100,
        topCatsText: topCats
      }
    },
    selectedRackHealth() {
      return this.evaluateCubicHealth(
        this.selectedRackStats.usedCf,
        this.mapEditRule.max_cubic_feet
      )
    },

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
  },
  mounted() {
    this.syncAuthFromDomAndStorage()
    this.initLoadWithRetry()
    window.addEventListener('mousemove', this.onCanvasMouseMove)
    window.addEventListener('mouseup', this.onCanvasMouseUp)
  },
  beforeUnmount() {
    window.removeEventListener('mousemove', this.onCanvasMouseMove)
    window.removeEventListener('mouseup', this.onCanvasMouseUp)
  },
  activated() {
    this.syncAuthFromDomAndStorage()
    if (this.rules.length === 0 || !this.report.hasData) {
      this.initLoadWithRetry()
    }
  },
  methods: {
    // 存放健康度計算（才數使用率 = 已佔用才數 / 設定存放才數 × 100%）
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
      if (cap <= 0) {
        return {
          pct: 0,
          label: '⚪ 未設定才數上限',
          badgeClass: 'health-unset',
          barClass: 'bg-amber',
          mapClass: 'fp-status-unset'
        }
      }
      const pct = Number(((used / cap) * 100).toFixed(1))
      if (pct > 100) {
        return {
          pct,
          label: `🔴 超載 (${pct}%)`,
          badgeClass: 'health-overload',
          barClass: 'bg-red',
          mapClass: 'fp-status-err'
        }
      }
      if (pct >= 85) {
        return {
          pct,
          label: `🟠 緊繃 (${pct}%)`,
          badgeClass: 'health-tight',
          barClass: 'bg-amber',
          mapClass: 'fp-status-borrow'
        }
      }
      if (pct >= 40) {
        return {
          pct,
          label: `🟢 健康 (${pct}%)`,
          badgeClass: 'health-ok',
          barClass: 'bg-green',
          mapClass: 'fp-status-cat'
        }
      }
      return {
        pct,
        label: `🟡 偏低 (${pct}%)`,
        badgeClass: 'health-low',
        barClass: 'bg-amber',
        mapClass: 'fp-status-buy'
      }
    },

    getRuleCubicMetric(r) {
      const fl = String(r.floor || '').trim()
      const baseFl = fl.startsWith('2F') ? '2F' : fl
      const xList = this.expandXRange(r.x_start, r.x_end)
      const y1 = Math.min(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10))
      const y2 = Math.max(parseInt(r.y_start || '0', 10), parseInt(r.y_end || '999', 10))
      const bySlot = this.report.bySlot || {}
      const byXRow = this.report.byXRow || {}

      let usedCf = 0
      if (y2 - y1 < 900 && Object.keys(bySlot).length > 0) {
        xList.forEach(xCode => {
          for (let y = y1; y <= y2; y++) {
            const st = bySlot[`${baseFl}|${xCode}|${y}`]
            if (st) usedCf += Number(st.usedCf || 0)
          }
        })
      } else {
        xList.forEach(xCode => {
          const st = byXRow[`${baseFl}|${xCode}`]
          if (st) usedCf += Number(st.usedCf || 0)
        })
      }
      usedCf = Number(usedCf.toFixed(2))
      return {
        usedCf,
        health: this.evaluateCubicHealth(usedCf, r.max_cubic_feet)
      }
    },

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

    getCanvasUnscaledPoint(event) {
      const el = this.$refs.fpScaleInner
      if (!el) return { x: 0, y: 0 }
      const rect = el.getBoundingClientRect()
      const zoom = this.mapZoom || 1
      return {
        x: (event.clientX - rect.left) / zoom,
        y: (event.clientY - rect.top) / zoom
      }
    },
    onCanvasMouseDown(event) {
      if (!this.isSysAdmin || event.button !== 0) return
      const pt = this.getCanvasUnscaledPoint(event)
      this.dragSelect.active = true
      this.dragSelect.isDraggingBox = false
      this.dragSelect.startX = pt.x
      this.dragSelect.startY = pt.y
      this.dragSelect.currentX = pt.x
      this.dragSelect.currentY = pt.y
      this.dragSelect.appendMode = Boolean(this.mapMultiSelectMode || event.ctrlKey || event.metaKey || event.shiftKey)
    },
    onCanvasMouseMove(event) {
      if (!this.dragSelect.active) return
      const pt = this.getCanvasUnscaledPoint(event)
      this.dragSelect.currentX = pt.x
      this.dragSelect.currentY = pt.y
      if (!this.dragSelect.isDraggingBox) {
        const dist = Math.hypot(pt.x - this.dragSelect.startX, pt.y - this.dragSelect.startY)
        if (dist > 6) {
          this.dragSelect.isDraggingBox = true
        }
      }
    },
    onCanvasMouseUp() {
      if (!this.dragSelect.active) return
      const wasDraggingBox = this.dragSelect.isDraggingBox
      const box = this.dragBoxRect
      const appendMode = this.dragSelect.appendMode

      this.dragSelect.active = false
      this.dragSelect.isDraggingBox = false

      if (wasDraggingBox) {
        this._justDraggedBox = true
        setTimeout(() => {
          this._justDraggedBox = false
        }, 60)

        const hitNodes = (this.currentFloorCanvas.nodes || []).filter(n => {
          if (!n.isRack) return false
          const nRight = n.left + n.width
          const nBottom = n.top + n.height
          return n.left <= box.right && nRight >= box.left && n.top <= box.bottom && nBottom >= box.top
        })

        if (appendMode) {
          const map = new Map(this.selectedMapRacks.map(r => [r.uid, r]))
          hitNodes.forEach(n => map.set(n.uid, n))
          this.selectedMapRacks = Array.from(map.values())
        } else {
          this.selectedMapRacks = hitNodes
        }

        if (this.selectedMapRacks.length > 0) {
          this.showInspector = true
          if (this.selectedMapRacks.length === 1) {
            this.loadSingleRackRule(this.selectedMapRacks[0])
          } else {
            this.resetMapBatchForm()
          }
        }
      }
    },
    isNodeInDragBox(node) {
      if (!this.dragSelect.isDraggingBox || !node.isRack) return false
      const box = this.dragBoxRect
      const nRight = node.left + node.width
      const nBottom = node.top + node.height
      return node.left <= box.right && nRight >= box.left && node.top <= box.bottom && nBottom >= box.top
    },

    parseRackYRange(label, xCode) {
      const str = String(label || '').trim().toUpperCase()
      const mRange = str.match(/80([A-Z0-9]{2,5}?)(\d{2,3})([A-Z])?~(\d{2,3})(?:([A-Z])(?:~([A-Z]))?)?/)
      if (mRange) {
        const n1 = parseInt(mRange[2], 10)
        const n2 = parseInt(mRange[4], 10)
        const l1 = mRange[3] && mRange[5] && !mRange[6]
          ? mRange[3]
          : (mRange[5] || mRange[3] || '')
        const l2 = mRange[3] && mRange[5] && !mRange[6]
          ? mRange[5]
          : (mRange[6] || l1)
        return {
          hasYRange: true,
          yStart: Math.min(n1, n2),
          yEnd: Math.max(n1, n2),
          hasLayerRange: Boolean(l1),
          layerStart: l1 && l2 ? (l1 <= l2 ? l1 : l2) : '',
          layerEnd: l1 && l2 ? (l1 <= l2 ? l2 : l1) : ''
        }
      }
      const mLayerOnly = str.match(/80([A-Z0-9]{2,5})([A-Z])~([A-Z])/)
      if (mLayerOnly) {
        const l1 = mLayerOnly[2]
        const l2 = mLayerOnly[3]
        return {
          hasYRange: false,
          yStart: 0,
          yEnd: 999,
          hasLayerRange: true,
          layerStart: l1 <= l2 ? l1 : l2,
          layerEnd: l1 <= l2 ? l2 : l1
        }
      }
      if (String(xCode || '').length <= 3) {
        const mSingle = str.match(/(?:80)?([A-Z0-9]{3})(\d{2,3})([A-Z])?(?:$|[^A-Z0-9~])/)
        if (mSingle) {
          const yVal = parseInt(mSingle[2], 10)
          const l1 = mSingle[3] || ''
          return {
            hasYRange: true,
            yStart: yVal,
            yEnd: yVal,
            hasLayerRange: Boolean(l1),
            layerStart: l1,
            layerEnd: l1
          }
        }
      }
      return { hasYRange: false, yStart: 0, yEnd: 999, hasLayerRange: false, layerStart: '', layerEnd: '' }
    },
    getEffectiveLayerBounds(rackObj) {
      const range = this.parseRackYRange(rackObj.label, rackObj.xCode)
      const ruleFl = this.currentRuleFloorKey
      const defaultRole = this.currentZoneObj?.defaultRole

      if (defaultRole === 'PICK') {
        return { hasLayer: true, layerStart: 'A', layerEnd: 'B' }
      }
      if (defaultRole === 'STORAGE') {
        return { hasLayer: true, layerStart: 'C', layerEnd: ruleFl === '6F' ? 'C' : 'E' }
      }
      return {
        hasLayer: range.hasLayerRange,
        layerStart: range.layerStart,
        layerEnd: range.layerEnd
      }
    },
    filterRackExceptions(rackObj) {
      const xCode = rackObj.xCode
      const range = this.parseRackYRange(rackObj.label, xCode)
      const fl = this.selectedMapFloor
      const ruleFl = this.currentRuleFloorKey
      const { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds(rackObj)

      return (this.report.exceptions || []).filter(item => {
        const itemFl = String(item.floor || '').trim()
        const floorMatch = itemFl === fl || itemFl === ruleFl || (fl === '2F' && itemFl.startsWith('2F'))
        const binStr = String(item.bin_code || '').trim().toUpperCase()
        const m = binStr.match(/^80([A-Z0-9]{3,5}?)(\d{2,3})([A-Z])/)
        const itemX = item.x_code || (m ? m[1] : '')
        const itemSubX = item.sub_x_code || (m ? `${m[1]}${String(parseInt(m[2], 10)).padStart(2, '0')}` : '')
        const itemY = Number(item.y_code || (m ? parseInt(m[2], 10) : 0))
        const itemLayer = String(item.layer_code || (m ? m[3] : '')).trim().toUpperCase()

        if (!floorMatch || (itemX !== xCode && itemSubX !== xCode)) return false
        if (range.hasYRange && itemY > 0 && (itemY < range.yStart || itemY > range.yEnd)) return false
        if (hasLayer && itemLayer && (itemLayer < layerStart || itemLayer > layerEnd)) return false
        return true
      })
    },
    computeSegmentStats(xCode, label) {
      const fl = this.selectedMapFloor
      const ruleFl = this.currentRuleFloorKey
      const range = this.parseRackYRange(label, xCode)
      const { hasLayer, layerStart, layerEnd } = this.getEffectiveLayerBounds({ xCode, label })
      const bySlot = this.report.bySlot || {}

      if (range.hasYRange && Object.keys(bySlot).length > 0) {
        const agg = { total: 0, passed: 0, failed: 0, borrowCnt: 0, buyCnt: 0, usedCf: 0, cats: {}, tiers: { A: 0, B: 0, C: 0, D: 0 } }
        for (let y = range.yStart; y <= range.yEnd; y++) {
          const st = bySlot[`${fl}|${xCode}|${y}`] || bySlot[`${ruleFl}|${xCode}|${y}`]
          if (!st) continue
          agg.total += st.total
          agg.passed += st.passed
          agg.failed += st.failed
          agg.borrowCnt += st.borrowCnt
          agg.buyCnt += st.buyCnt

          if (hasLayer && st.layerCf) {
            Object.entries(st.layerCf).forEach(([lc, lcf]) => {
              if (lc >= layerStart && lc <= layerEnd) {
                agg.usedCf += Number(lcf || 0)
              }
            })
          } else {
            agg.usedCf += Number(st.usedCf || 0)
          }

          Object.entries(st.cats || {}).forEach(([k, v]) => {
            agg.cats[k] = (agg.cats[k] || 0) + v
          })
          ;['A', 'B', 'C', 'D'].forEach(t => {
            agg.tiers[t] += st.tiers?.[t] || 0
          })
        }
        agg.usedCf = Number(agg.usedCf.toFixed(2))
        if (hasLayer) {
          const layerFailed = this.filterRackExceptions({ xCode, label }).length
          agg.failed = layerFailed
          agg.passed = Math.max(0, agg.total - layerFailed)
        }
        return agg
      }

      const base = this.report.byXRow?.[`${fl}|${xCode}`] || this.report.byXRow?.[`${ruleFl}|${xCode}`] || null
      if (base && hasLayer) {
        const layerFailed = this.filterRackExceptions({ xCode, label }).length
        return { ...base, failed: layerFailed, passed: Math.max(0, base.total - layerFailed) }
      }
      return base
    },
    getSubOptionsByType(targetType) {
      if (targetType === 'GROUP') {
        return (this.modeSettings.sku_groups || [])
          .filter(g => g && g.name)
          .map(g => ({
            value: `GROUP:${g.name}`,
            label: `${g.name} (${(g.skus || []).length}品)`
          }))
      }
      if (targetType === 'ZONE') {
        return (this.lookupOptions.zones || []).map(z => ({
          value: z.token,
          label: z.label
        }))
      }
      if (targetType === 'CAT') {
        return (this.lookupOptions.categories || []).map(c => ({
          value: c.token,
          label: c.label
        }))
      }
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
      if (r.area && ['A', 'B', 'C', 'D'].includes(String(r.area).trim().toUpperCase())) {
        return String(r.area).trim().toUpperCase()
      }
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
    selectMapFloor(fl) {
      this.selectedMapFloor = fl
      this.selectedMapRacks = []
      const zones = FLOOR_MODULES[fl]?.zones || []
      this.selectedZoneId = zones[0]?.id || ''
      this.mapZoom = 1.15
    },
    selectMapZone(zoneId) {
      this.selectedZoneId = zoneId
      this.selectedMapRacks = []
    },
    isNodeSelected(node) {
      return this.selectedMapRacks.some(r => r.uid === node.uid)
    },
    clearMapSelection() {
      this.selectedMapRacks = []
    },
    selectAllRacksInZone() {
      if (!this.isSysAdmin) return
      const racks = (this.currentFloorCanvas.nodes || []).filter(n => n.isRack)
      const uniqueMap = new Map()
      racks.forEach(r => {
        const uid = r.uid || `${r.xCode}|${r.label}`
        if (!uniqueMap.has(uid)) uniqueMap.set(uid, r)
      })
      this.selectedMapRacks = Array.from(uniqueMap.values())
      if (this.selectedMapRacks.length > 0) {
        this.showInspector = true
      }
      if (this.selectedMapRacks.length === 1) {
        this.loadSingleRackRule(this.selectedMapRacks[0])
      } else if (this.selectedMapRacks.length > 1) {
        this.resetMapBatchForm()
      }
    },
    openRackExceptionDialog(target) {
      const rackObj = typeof target === 'object' ? target : { xCode: target, label: target }
      const ruleFl = this.currentRuleFloorKey
      this.rackExceptionTitle = `${ruleFl} - ${rackObj.label || rackObj.xCode}`
      this.rackExceptionList = this.filterRackExceptions(rackObj)
      this.showRackExceptionModal = true
    },
    exportRackExceptionsExcel() {
      const rows = [
        ['商品ID', '商品名稱', '儲位', 'PCS數', '大區編', '大區名', '區編', '區名', '材積判斷', '總才數', '月銷量', '建議擺放樓層', '區域', '層架類型(依總才數判斷)', '異常原因']
      ]
      this.rackExceptionList.forEach(item => {
        rows.push([
          item.sku_id,
          item.sku_name,
          item.bin_code,
          item.qty,
          item.cat_code || '',
          item.cat_name || '',
          item.zone_id || '',
          item.zone_name || '',
          item.volume_type || item.vol_type || '',
          item.total_cubic_feet ?? 0,
          item.monthly_sales,
          item.suggested_floor || '',
          item.suggested_area || '',
          item.suggested_rack_type || '',
          item.reason
        ])
      })
      const ws = XLSX.utils.aoa_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '排號異常明細')
      const today = new Date().toISOString().slice(0, 10)
      XLSX.writeFile(wb, `異常儲位明細_${this.rackExceptionTitle}_${today}.xlsx`)
      ElMessage.success('🎉 已匯出本排異常清單 Excel！')
    },
    handleRackClick(node, event) {
      if (this._justDraggedBox) return
      this.showInspector = true
      const isMulti = this.isSysAdmin && (this.mapMultiSelectMode || event.ctrlKey || event.metaKey || event.shiftKey)
      if (isMulti) {
        const existsIdx = this.selectedMapRacks.findIndex(r => r.uid === node.uid)
        if (existsIdx !== -1) {
          this.selectedMapRacks.splice(existsIdx, 1)
        } else {
          this.selectedMapRacks.push(node)
        }
      } else {
        this.selectedMapRacks = [node]
      }

      if (this.selectedMapRacks.length === 1) {
        this.loadSingleRackRule(this.selectedMapRacks[0])
      } else if (this.selectedMapRacks.length > 1) {
        this.resetMapBatchForm()
      }
    },
    resetMapBatchForm() {
      this.mapBatchForm = {
        storage_type: 'KEEP',
        zone_role: 'KEEP',
        applyMaxCubicFeet: false,
        max_cubic_feet: 60,
        applyLength: false,
        rack_length_m: 20,
        allowed_trade: 'KEEP',
        target_type: 'KEEP',
        allowed_targets: [],
        applyVolumes: false,
        allowed_volumes: [],
        applyTiers: false,
        allowed_sales_tiers: []
      }
    },
    buildRulePayloadForX(rackNode) {
      const node = typeof rackNode === 'object' ? rackNode : { xCode: rackNode, label: rackNode }
      const xCode = node.xCode
      const range = this.parseRackYRange(node.label, xCode)
      const segYStart = range.hasYRange ? String(range.yStart).padStart(3, '0') : '001'
      const segYEnd = range.hasYRange ? String(range.yEnd).padStart(3, '0') : '999'

      const ruleFl = this.currentRuleFloorKey
      const zoneArea = this.currentZoneAreaCode
      const targetRole = this.currentZoneObj?.defaultRole
      const isRoleSplitView = targetRole === 'PICK' || targetRole === 'STORAGE'
      const defaultRole = targetRole || 'PICK'

      const exactRule = this.rules.find(r => {
        if (!(r.floor === ruleFl || r.floor === this.selectedMapFloor)) return false
        if (r.x_start !== xCode || r.x_end !== xCode) return false
        if (isRoleSplitView && r.zone_role !== targetRole) return false
        if (range.hasYRange) {
          const raw1 = parseInt(r.y_start || '0', 10)
          const raw2 = parseInt(r.y_end || '999', 10)
          return Math.min(raw1, raw2) === range.yStart && Math.max(raw1, raw2) === range.yEnd
        }
        return true
      })

      if (exactRule) {
        const targets = [...(exactRule.allowed_targets || [])]
        return {
          ...exactRule,
          area: exactRule.area || zoneArea,
          storage_type: exactRule.storage_type || '',
          zone_role: exactRule.zone_role || defaultRole,
          rack_length_m: Number(exactRule.rack_length_m || 20),
          max_cubic_feet: Number(exactRule.max_cubic_feet || 0),
          target_type: this.detectTargetType(targets),
          allowed_targets: targets,
          allowed_volumes: [...(exactRule.allowed_volumes || [])],
          allowed_sales_tiers: [...(exactRule.allowed_sales_tiers || [])]
        }
      }

      const rangeRule = this.rules.find(r => {
        if (!(r.floor === ruleFl || r.floor === this.selectedMapFloor)) return false
        if (isRoleSplitView && r.zone_role !== targetRole) return false
        const matchX = (r.x_start === r.x_end && xCode.startsWith(r.x_start)) || (xCode >= r.x_start && xCode <= r.x_end)
        if (!matchX) return false
        if (range.hasYRange) {
          const raw1 = parseInt(r.y_start || '0', 10)
          const raw2 = parseInt(r.y_end || '999', 10)
          const rY1 = Math.min(raw1, raw2)
          const rY2 = Math.max(raw1, raw2)
          return range.yStart >= rY1 && range.yEnd <= rY2
        }
        return true
      })

      const defaultLayerStart = isRoleSplitView ? (targetRole === 'PICK' ? 'A' : 'C') : (rangeRule ? rangeRule.layer_start : 'A')
      const defaultLayerEnd = isRoleSplitView
        ? (targetRole === 'PICK' ? 'B' : (ruleFl === '6F' ? 'C' : 'E'))
        : (rangeRule ? rangeRule.layer_end : 'Z')
      const roleSuffix = isRoleSplitView ? (targetRole === 'PICK' ? ' (撿貨區)' : ' (庫區)') : ''
      const rangeTargets = rangeRule ? [...(rangeRule.allowed_targets || [])] : []

      return {
        id: null,
        zone_name: `${node.label || xCode + ' 排'}${roleSuffix}`,
        floor: ruleFl,
        storage_type: rangeRule ? (rangeRule.storage_type || '') : '',
        area: zoneArea || (rangeRule ? rangeRule.area : ''),
        x_start: xCode,
        x_end: xCode,
        y_start: range.hasYRange ? segYStart : (rangeRule ? rangeRule.y_start : '001'),
        y_end: range.hasYRange ? segYEnd : (rangeRule ? rangeRule.y_end : '999'),
        layer_start: defaultLayerStart,
        layer_end: defaultLayerEnd,
        zone_role: defaultRole,
        rack_length_m: rangeRule ? Number(rangeRule.rack_length_m || 20) : 20,
        max_cubic_feet: rangeRule ? Number(rangeRule.max_cubic_feet || 0) : 0,
        allowed_trade: rangeRule ? rangeRule.allowed_trade : 'ALL',
        target_type: this.detectTargetType(rangeTargets),
        allowed_targets: rangeTargets,
        allowed_volumes: rangeRule ? [...(rangeRule.allowed_volumes || [])] : [],
        allowed_sales_tiers: rangeRule ? [...(rangeRule.allowed_sales_tiers || [])] : [],
        enabled: true
      }
    },
    loadSingleRackRule(node) {
      this.mapEditRule = this.buildRulePayloadForX(node)
    },
    async saveMapRackRule() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可修改儲位規則')
      this.batchSaving = true
      try {
        const payload = {
          ...this.mapEditRule,
          allowed_targets: this.mapEditRule.target_type === 'NONE' ? [] : [...(this.mapEditRule.allowed_targets || [])]
        }
        await axios.post('/api/storage-accuracy/rules/save', { rule: payload }, this.getAdminHeaders())
        ElMessage.success(`🎉 已儲存【${payload.floor} - ${payload.zone_name || payload.x_start}】設定！`)
        await this.refreshAll()
        if (this.selectedMapRacks.length === 1) {
          this.selectedMapRacks[0].label = payload.zone_name || this.selectedMapRacks[0].label
          this.loadSingleRackRule(this.selectedMapRacks[0])
        }
      } catch (e) {
        ElMessage.error('儲存規則失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.batchSaving = false
      }
    },
    async saveMapBatchRules() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可修改儲位規則')
      const f = this.mapBatchForm
      if (f.storage_type === 'KEEP' && f.zone_role === 'KEEP' && !f.applyMaxCubicFeet && !f.applyLength && f.allowed_trade === 'KEEP' && f.target_type === 'KEEP' && !f.applyVolumes && !f.applyTiers) {
        return ElMessage.warning('請至少選擇一項要批次套用的屬性！')
      }
      this.batchSaving = true
      try {
        const payloads = this.selectedMapRacks.map(rk => {
          const base = this.buildRulePayloadForX(rk)
          if (f.storage_type !== 'KEEP') base.storage_type = f.storage_type
          if (f.zone_role !== 'KEEP') base.zone_role = f.zone_role
          if (f.applyMaxCubicFeet) base.max_cubic_feet = f.max_cubic_feet
          if (f.applyLength) base.rack_length_m = f.rack_length_m
          if (f.allowed_trade !== 'KEEP') base.allowed_trade = f.allowed_trade
          if (f.target_type === 'NONE') {
            base.allowed_targets = []
          } else if (['GROUP', 'ZONE', 'CAT'].includes(f.target_type)) {
            base.allowed_targets = [...f.allowed_targets]
          }
          if (f.applyVolumes) base.allowed_volumes = [...f.allowed_volumes]
          if (f.applyTiers) base.allowed_sales_tiers = [...f.allowed_sales_tiers]
          return base
        })

        for (let i = 0; i < payloads.length; i += 10) {
          const chunk = payloads.slice(i, i + 10)
          await Promise.all(chunk.map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.getAdminHeaders())))
        }

        ElMessage.success(`🎉 已成功批次套用至 ${payloads.length} 段貨架！`)
        await this.refreshAll()
      } catch (e) {
        ElMessage.error('批次套用失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.batchSaving = false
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
      await this.refreshAll()
      if (this.rules.length === 0 && !this.report.hasData && attempt < 25) {
        setTimeout(() => {
          this.initLoadWithRetry(attempt + 1)
        }, 500)
      }
    },

    async refreshAll() {
      this.loading = true
      try {
        const [modeRes, ruleRes, lookupRes] = await Promise.all([
          axios.get('/api/storage-accuracy/mode-settings'),
          axios.get('/api/storage-accuracy/rules'),
          axios.get('/api/storage-accuracy/lookup-options')
        ])
        if (modeRes.data?.success && modeRes.data?.settings) {
          this.modeSettings = {
            ...this.modeSettings,
            ...modeRes.data.settings
          }
        }
        if (ruleRes.data?.success) this.rules = ruleRes.data.rules || []
        if (lookupRes.data?.success) {
          this.lookupOptions = {
            skus: lookupRes.data.skus || [],
            zones: lookupRes.data.zones || [],
            categories: lookupRes.data.categories || []
          }
        }

        const repRes = await axios.get(`/api/storage-accuracy/audit/report?mode=${this.modeSettings.mode}`)
        if (repRes.data?.success) this.report = repRes.data

        if (this.activeTab === 'simulation' && this.$refs.simTab) {
          await this.$refs.simTab.fetchSimulation()
        }
        if (this.activeTab === 'ai_diagnosis') {
          await this.fetchAiDiagnosis()
        }
      } catch (e) {
        ElMessage.error('載入儲位準確率資料失敗：' + e.message)
      } finally {
        this.loading = false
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
          this.aiReport = {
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
          }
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
          await this.refreshAll()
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

    toggleSelectAllPageRules(e) {
      const checked = e.target.checked
      const pageIds = this.paginatedRules.map(r => r.id)
      if (checked) {
        const set = new Set([...this.selectedRuleIds, ...pageIds])
        this.selectedRuleIds = Array.from(set)
      } else {
        this.selectedRuleIds = this.selectedRuleIds.filter(id => !pageIds.includes(id))
      }
    },
    openNewRuleModal() {
      this.ruleForm = {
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
      const targets = [...(r.allowed_targets || [])]
      this.ruleForm = {
        ...r,
        area: this.resolveRuleArea(r),
        storage_type: r.storage_type || '',
        zone_role: r.zone_role || 'PICK',
        rack_length_m: Number(r.rack_length_m || 20),
        max_cubic_feet: Number(r.max_cubic_feet || 0),
        target_type: this.detectTargetType(targets),
        allowed_targets: targets,
        allowed_volumes: [...(r.allowed_volumes || [])],
        allowed_sales_tiers: [...(r.allowed_sales_tiers || [])]
      }
      this.showRuleModal = true
    },
    async submitRuleForm() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可修改儲位規則')
      if (!this.ruleForm.zone_name || !this.ruleForm.x_start) {
        return ElMessage.warning('請填寫區域名稱與 X 軸排號！')
      }
      const payload = {
        ...this.ruleForm,
        x_end: this.ruleForm.x_end || this.ruleForm.x_start,
        allowed_targets: this.ruleForm.target_type === 'NONE' ? [] : [...(this.ruleForm.allowed_targets || [])]
      }
      try {
        await axios.post('/api/storage-accuracy/rules/save', { rule: payload }, this.getAdminHeaders())
        this.showRuleModal = false
        await this.refreshAll()
        ElMessage.success('🎉 已儲存儲位規則並同步更新平面圖！')
      } catch (e) {
        ElMessage.error('儲存規則失敗：' + (e.response?.data?.message || e.message))
      }
    },
    openTableBatchModal() {
      this.tableBatchForm = {
        area: 'KEEP',
        storage_type: 'KEEP',
        zone_role: 'KEEP',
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
      if (f.area === 'KEEP' && f.storage_type === 'KEEP' && f.zone_role === 'KEEP' && !f.applyMaxCubicFeet && f.allowed_trade === 'KEEP' && f.target_type === 'KEEP' && !f.applyVolumes && !f.applyTiers) {
        return ElMessage.warning('請至少選擇一項要修改的屬性！')
      }
      this.batchSaving = true
      try {
        const targets = this.rules.filter(r => this.selectedRuleIds.includes(r.id))
        const payloads = targets.map(r => {
          const copy = { ...r }
          if (f.area !== 'KEEP') copy.area = f.area
          if (f.storage_type !== 'KEEP') copy.storage_type = f.storage_type
          if (f.zone_role !== 'KEEP') copy.zone_role = f.zone_role
          if (f.applyMaxCubicFeet) copy.max_cubic_feet = f.max_cubic_feet
          if (f.allowed_trade !== 'KEEP') copy.allowed_trade = f.allowed_trade
          if (f.target_type === 'NONE') {
            copy.allowed_targets = []
          } else if (['GROUP', 'ZONE', 'CAT'].includes(f.target_type)) {
            copy.allowed_targets = [...f.allowed_targets]
          }
          if (f.applyVolumes) copy.allowed_volumes = [...f.allowed_volumes]
          if (f.applyTiers) copy.allowed_sales_tiers = [...f.allowed_sales_tiers]
          return copy
        })

        for (let i = 0; i < payloads.length; i += 10) {
          const chunk = payloads.slice(i, i + 10)
          await Promise.all(chunk.map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.getAdminHeaders())))
        }

        this.showTableBatchModal = false
        this.selectedRuleIds = []
        await this.refreshAll()
        ElMessage.success(`🎉 已批次更新 ${payloads.length} 條規則！`)
      } catch (e) {
        ElMessage.error('批次更新失敗：' + (e.response?.data?.message || e.message))
      } finally {
        this.batchSaving = false
      }
    },
    batchDeleteSelectedRules() {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可批次刪除規則')
      const count = this.selectedRuleIds.length
      if (count === 0) return
      ElMessageBox.confirm(`確定要永久刪除已勾選的 ${count} 條儲位規則嗎？此操作無法復原。`, '批次刪除規則確認', {
        confirmButtonText: `確定刪除 (${count} 條)`,
        cancelButtonText: '取消',
        type: 'warning'
      }).then(async () => {
        this.batchSaving = true
        try {
          const res = await axios.post('/api/storage-accuracy/rules/batch-delete', { ids: this.selectedRuleIds }, this.getAdminHeaders())
          if (res.data?.success) {
            this.selectedRuleIds = []
            await this.refreshAll()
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
      try {
        const res = await axios.post('/api/storage-accuracy/rules/expand', { ruleId: rule.id }, this.getAdminHeaders())
        if (res.data?.success) {
          ElMessage.success(res.data.message)
          await this.refreshAll()
        }
      } catch (e) {
        ElMessage.error('展開失敗：' + (e.response?.data?.message || e.message))
      }
    },
    deleteRule(rule) {
      if (!this.isSysAdmin) return ElMessage.warning('僅限系統管理員可刪除規則')
      ElMessageBox.confirm(`確定要刪除「${rule.floor} - ${rule.zone_name} (${rule.x_start})」嗎？`, '刪除規則確認', {
        confirmButtonText: '確定刪除',
        cancelButtonText: '取消',
        type: 'warning'
      }).then(async () => {
        await axios.post('/api/storage-accuracy/rules/delete', { id: rule.id }, this.getAdminHeaders())
        this.selectedRuleIds = this.selectedRuleIds.filter(id => id !== rule.id)
        await this.refreshAll()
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

        if (definitions.length === 0) {
          throw new Error('未讀取到有效的「材積、樓層、區編、區名、大區編、大區名」欄位')
        }

        const res = await axios.post('/api/storage-accuracy/category-definitions/save', { definitions }, this.getAdminHeaders())
        if (res.data?.success) {
          await this.refreshAll()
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
        ['規則ID(勿改)', '啟用(1/0)', '樓層', '區(A~D)', '區域名稱', 'X軸起點', 'X軸終點', 'Y軸起點', 'Y軸終點', '層別起點', '層別終點', '儲位類型', '區域用途(PICK/STORAGE/BOTH/CLOSED)', '設定存放才數(才)', '層架長度(m)', '允許借採(ALL/借/採)', '第二順位專區/區名/大區代碼', '第三順位材積判斷(逗號分隔)', '第四順位月銷級距(逗號分隔)']
      ]
      this.filteredRules.forEach(r => {
        rows.push([
          r.id || '',
          r.enabled ? 1 : 0,
          r.floor,
          this.resolveRuleArea(r),
          r.zone_name,
          r.x_start,
          r.x_end,
          r.y_start || '001',
          r.y_end || '999',
          r.layer_start || 'A',
          r.layer_end || 'Z',
          r.storage_type || '',
          r.zone_role || 'PICK',
          Number(r.max_cubic_feet || 0),
          r.rack_length_m || 20,
          r.allowed_trade || 'ALL',
          (r.allowed_targets || []).join(','),
          (r.allowed_volumes || []).join(','),
          (r.allowed_sales_tiers || []).join(',')
        ])
      })
      const ws = XLSX.utils.aoa_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '80庫儲位規則')
      const today = new Date().toISOString().slice(0, 10)
      XLSX.writeFile(wb, `80庫儲位規則設定_${today}.xlsx`)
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

        const payloads = rows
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
              zone_role: String(row['區域用途(PICK/STORAGE/BOTH/CLOSED)'] || 'PICK').trim(),
              max_cubic_feet: Number(row['設定存放才數(才)'] || 0),
              rack_length_m: Number(row['層架長度(m)'] || 20),
              allowed_trade: String(row['允許借採(ALL/借/採)'] || 'ALL').trim(),
              allowed_targets: targetsRaw ? targetsRaw.split(/[,，]/).map(s => s.trim()).filter(Boolean) : [],
              allowed_volumes: volsRaw ? volsRaw.split(/[,，]/).map(s => s.trim()).filter(Boolean) : [],
              allowed_sales_tiers: tiersRaw ? tiersRaw.split(/[,，]/).map(s => s.trim()).filter(Boolean) : []
            }
          })

        for (let i = 0; i < payloads.length; i += 10) {
          const chunk = payloads.slice(i, i + 10)
          await Promise.all(chunk.map(rule => axios.post('/api/storage-accuracy/rules/save', { rule }, this.getAdminHeaders())))
        }

        await this.refreshAll()
        ElMessage.success(`🎉 成功匯入並更新 ${payloads.length} 條儲位規則！`)
      } catch (err) {
        ElMessage.error('匯入規則 Excel 失敗：' + (err.response?.data?.message || err.message))
      } finally {
        this.batchSaving = false
      }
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
        await this.refreshAll()
        ElMessage.success(`🎉 成功匯入 ${parsedRows.length.toLocaleString()} 筆 80 庫儲位明細並完成準確率稽核！`)
      } catch (err) {
        ElMessage.error('上傳 80 庫 CSV 失敗：' + (err.response?.data?.message || err.message))
      } finally {
        this.uploading = false
        this.uploadProgressText = ''
      }
    },
    exportExceptionsExcel() {
      const rows = [
        ['商品ID', '商品名稱', '借/採', '大區編', '商品大區', '區編', '區名', '材積判斷', '總才數', '月銷量', '月銷級距', '樓層', '目前儲位', '區域用途', '庫存數', '建議擺放樓層', '建議區域', '層架類型(依總才數判斷)', '異常原因']
      ]
      this.filteredExceptions.forEach(item => {
        rows.push([
          item.sku_id,
          item.sku_name,
          item.trade_type,
          item.cat_code || '',
          item.cat_name,
          item.zone_id || '',
          item.zone_name,
          item.volume_type || item.vol_type || '',
          item.total_cubic_feet ?? 0,
          item.monthly_sales,
          item.sales_tier_label,
          item.floor,
          item.bin_code,
          item.zone_role_label,
          item.qty,
          item.suggested_floor || '',
          item.suggested_area || '',
          item.suggested_rack_type || '',
          item.reason
        ])
      })
      const ws = XLSX.utils.aoa_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '儲位異常移庫清單')
      const today = new Date().toISOString().slice(0, 10)
      XLSX.writeFile(wb, `80庫儲位異常移庫單_${today}.xlsx`)
      ElMessage.success('🎉 已成功匯出儲位異常移庫單！')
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

.tab-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; overflow: hidden; }

.kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; flex-shrink: 0; }
.kpi-box { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 10px 14px; }
.highlight-kpi { border-color: #38bdf8; background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); }
.kpi-lbl { font-size: 12px; color: #94a3b8; margin-bottom: 4px; }
.kpi-num { font-size: 22px; font-weight: 800; }

.empty-guide-card {
  background: #1e293b;
  border: 1px dashed #475569;
  border-radius: 8px;
  padding: 40px 20px;
  text-align: center;
  color: #cbd5e1;
}

.breakdown-grid-4 { display: grid; grid-template-columns: 1.15fr 1fr 1fr 1.3fr; gap: 10px; height: 215px; flex-shrink: 0; }
.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.panel-head { background: #0f172a; padding: 7px 12px; font-size: 13px; font-weight: bold; border-bottom: 1px solid #334155; flex-shrink: 0; }
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.stat-list { flex: 1; overflow-y: auto; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.stat-row { display: grid; grid-template-columns: 95px 84px 1fr 46px; align-items: center; gap: 6px; font-size: 12px; }
.st-cnt { color: #94a3b8; font-size: 11px; text-align: right; }
.st-bar-wrap { height: 7px; background: #334155; border-radius: 4px; overflow: hidden; }
.st-bar { height: 100%; }
.st-pct { font-weight: bold; text-align: right; }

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

.stype-badge {
  display: inline-block;
  background: rgba(14, 165, 233, 0.16);
  border: 1px solid rgba(14, 165, 233, 0.4);
  color: #7dd3fc;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  white-space: nowrap;
}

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

.area-badge {
  display: inline-block;
  background: rgba(168, 85, 247, 0.18);
  border: 1px solid rgba(168, 85, 247, 0.45);
  color: #d8b4fe;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
}

.closed-rule-row td { background: rgba(239, 68, 68, 0.06) !important; }
.selected-rule-row td { background: rgba(56, 189, 248, 0.12) !important; }
.status-dot-txt { font-size: 11px; font-weight: bold; }
.cat-chip {
  display: inline-block;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #7dd3fc;
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  margin: 1px 3px 1px 0;
}
.cat-chip.chip-group {
  background: rgba(250, 204, 21, 0.18);
  border-color: rgba(250, 204, 21, 0.45);
  color: #fde047;
  font-weight: bold;
}
.cat-chip.chip-zone {
  background: rgba(168, 85, 247, 0.18);
  border-color: rgba(168, 85, 247, 0.45);
  color: #d8b4fe;
}

.tier-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; }
.tier-A { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); }
.tier-B { background: rgba(250, 204, 21, 0.2); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.4); }
.tier-C { background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
.tier-D { background: rgba(148, 163, 184, 0.2); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.4); }

.fp-toolbar { padding: 8px 12px; flex-shrink: 0; gap: 8px; }
.fp-floor-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.fp-fl-btn {
  background: #0f172a;
  border: 1px solid #334155;
  color: #cbd5e1;
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: bold;
  cursor: pointer;
}
.fp-fl-btn.active { background: #2563eb; border-color: #60a5fa; color: #ffffff; }

.lasso-guide-pill {
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.45);
  color: #fde047;
  font-size: 11px;
  font-weight: bold;
  padding: 4px 9px;
  border-radius: 5px;
  white-space: nowrap;
}

.fp-zone-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  background: #0f172a;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid #334155;
}
.zone-bar-title { font-size: 12px; font-weight: bold; color: #38bdf8; white-space: nowrap; }
.fp-zone-tabs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fp-zone-btn {
  background: #1e293b;
  border: 1px solid #475569;
  color: #e2e8f0;
  padding: 4px 11px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.12s;
}
.fp-zone-btn:hover { border-color: #38bdf8; color: #ffffff; }
.fp-zone-btn.active {
  background: linear-gradient(90deg, #0284c7, #0d9488);
  border-color: #38bdf8;
  color: #ffffff;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.35);
}

.fp-legend { display: flex; align-items: center; gap: 12px; font-size: 12px; color: #cbd5e1; flex-wrap: wrap; }
.leg-item { display: inline-flex; align-items: center; gap: 5px; }
.leg-dot { width: 11px; height: 11px; border-radius: 3px; display: inline-block; }
.dot-buy { background: #2563eb; border: 1px solid #60a5fa; }
.dot-borrow { background: #d97706; border: 1px solid #fbbf24; }
.dot-cat { background: #059669; border: 1px solid #34d399; }
.dot-closed { background: #334155; border: 1px dashed #94a3b8; }
.dot-err { background: #dc2626; border: 1px solid #f87171; }
.fp-zoom-controls { display: flex; align-items: center; gap: 6px; }

.fp-workspace { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 335px; gap: 10px; }
.fp-workspace.inspector-hidden { grid-template-columns: 1fr; }

.hide-inspector-btn {
  background: #1e293b;
  border: 1px solid #475569;
  color: #cbd5e1;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  cursor: pointer;
}
.hide-inspector-btn:hover {
  border-color: #38bdf8;
  color: #38bdf8;
}

.reopen-inspector-btn {
  position: absolute;
  top: 12px;
  right: 16px;
  z-index: 45;
  background: rgba(30, 41, 59, 0.95);
  border: 1px solid #38bdf8;
  color: #38bdf8;
  font-size: 12px;
  font-weight: bold;
  padding: 7px 12px;
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
}
.reopen-inspector-btn:hover {
  background: #0284c7;
  color: #ffffff;
}

.fp-canvas-wrapper { position: relative; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.fp-canvas-scroll { flex: 1; background: #090e1a; border: 1px solid #334155; border-radius: 8px; overflow: auto; position: relative; }
.fp-canvas { position: relative; }
.fp-scale-inner { position: relative; user-select: none; }
.fp-scale-inner.is-lasso-active { cursor: crosshair; }

.fp-lasso-box {
  position: absolute;
  background: rgba(250, 204, 21, 0.16);
  border: 2px dashed #facc15;
  box-shadow: 0 0 12px rgba(250, 204, 21, 0.45);
  pointer-events: none;
  z-index: 50;
}

.compass-widget {
  position: absolute;
  top: 12px;
  right: 16px;
  z-index: 40;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid #38bdf8;
  border-radius: 10px;
  padding: 6px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55);
}
.compass-ring { position: relative; width: 82px; height: 64px; display: flex; align-items: center; justify-content: center; }
.cmp-dir { position: absolute; font-size: 10px; font-weight: bold; color: #94a3b8; white-space: nowrap; }
.cmp-east { color: #facc15; text-shadow: 0 0 6px rgba(250, 204, 21, 0.45); }
.cmp-top { top: 0; left: 50%; transform: translateX(-50%); }
.cmp-bottom { bottom: 0; left: 50%; transform: translateX(-50%); }
.cmp-left { left: 0; top: 50%; transform: translateY(-50%); }
.cmp-right { right: 0; top: 50%; transform: translateY(-50%); }
.compass-needle { font-size: 16px; color: #facc15; font-weight: bold; line-height: 1; transition: transform 0.25s ease; }
.needle-up { transform: rotate(0deg); }
.needle-right { transform: rotate(90deg); }
.compass-caption { font-size: 10px; color: #38bdf8; font-weight: bold; }

.edge-east-banner {
  position: absolute;
  background: rgba(250, 204, 21, 0.14);
  border: 1px dashed rgba(250, 204, 21, 0.6);
  color: #fde047;
  font-size: 11px;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  pointer-events: none;
}
.edge-top { top: 4px; left: 34px; right: 34px; height: 22px; }
.edge-right { top: 34px; bottom: 34px; right: 4px; width: 24px; writing-mode: vertical-rl; }

.fp-zone-svg-outline {
  position: absolute;
  overflow: visible;
  pointer-events: none;
  z-index: 1;
}

.fp-struct-col {
  position: absolute;
  width: 10px;
  height: 10px;
  background: #020617;
  border: 1.5px solid #94a3b8;
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.85);
  z-index: 6;
  pointer-events: none;
}

.fp-node {
  position: absolute;
  box-sizing: border-box;
  border-radius: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  user-select: none;
  transition: transform 0.1s, box-shadow 0.1s;
  z-index: 2;
}
.fp-landmark-node {
  background: rgba(51, 65, 85, 0.35);
  border: 1px dashed #475569;
  color: #94a3b8;
  font-size: 11px;
  font-weight: bold;
  pointer-events: none;
}
.fp-rack-node { cursor: pointer; font-size: 10px; font-weight: bold; color: #ffffff; }
.fp-rack-node:hover { z-index: 20; transform: scale(1.12); box-shadow: 0 0 10px rgba(56, 189, 248, 0.85); }
.fp-selected { outline: 2px solid #facc15 !important; box-shadow: 0 0 10px rgba(250, 204, 21, 0.8); z-index: 25; }

.fp-status-unset { background: #1e293b; border: 1px solid #64748b; color: #cbd5e1; }
.fp-status-buy { background: #1d4ed8; border: 1px solid #60a5fa; }
.fp-status-borrow { background: #b45309; border: 1px solid #fbbf24; }
.fp-status-cat { background: #047857; border: 1px solid #34d399; }
.fp-status-closed {
  background: repeating-linear-gradient(45deg, #1e293b, #1e293b 4px, #334155 4px, #334155 8px);
  border: 1px dashed #94a3b8;
  color: #94a3b8;
}
.fp-status-err { background: #b91c1c; border: 1px solid #f87171; }

.fp-node-txt { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; padding: 0 2px; }
.fp-vertical-txt { writing-mode: vertical-rl; text-orientation: mixed; }

.fp-inspector { overflow-y: auto; }
.fp-inspector-empty { padding: 36px 16px; text-align: center; color: #cbd5e1; font-size: 13px; }
.fp-inspector-body { padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.insp-title-box { border-bottom: 1px solid #334155; padding-bottom: 6px; }
.selected-tags-box { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; max-height: 78px; overflow-y: auto; }
.mini-rack-tag { background: rgba(250, 204, 21, 0.18); border: 1px solid rgba(250, 204, 21, 0.45); color: #fde047; font-size: 11px; font-weight: bold; padding: 1px 6px; border-radius: 4px; }
.insp-stat-card, .insp-rule-form { background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 10px; }
.insp-sub-title { font-size: 12px; font-weight: bold; color: #38bdf8; margin-bottom: 6px; }
.insp-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; font-size: 12px; }

.exception-table-card, .rules-table-card { flex: 1; min-height: 0; }
.exc-filters, .rule-filters, .rule-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.rules-toolbar-card { padding: 8px 12px; flex-shrink: 0; }

.pagination-bar {
  background: #0f172a;
  border-top: 1px solid #334155;
  padding: 6px 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}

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
.empty-td { padding: 30px !important; color: #94a3b8; }

.trade-pill { padding: 2px 7px; border-radius: 4px; font-weight: bold; font-size: 11px; }
.pill-borrow { background: rgba(250, 204, 21, 0.2); color: #facc15; }
.pill-buy { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }
.expand-rule-btn {
  background: rgba(56, 189, 248, 0.15);
  border: 1px solid #38bdf8;
  color: #38bdf8;
  border-radius: 4px;
  padding: 2px 7px;
  font-size: 11px;
  font-weight: bold;
  cursor: pointer;
  margin-right: 4px;
}
.expand-rule-btn:hover { background: #0284c7; color: #ffffff; }
.del-rule-btn {
  background: transparent;
  border: 1px solid #475569;
  color: #f87171;
  border-radius: 4px;
  padding: 2px 7px;
  font-size: 11px;
  cursor: pointer;
}
.del-rule-btn:hover { background: rgba(248, 113, 113, 0.15); border-color: #f87171; }

.modal-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.m-lbl { display: block; font-size: 12px; font-weight: bold; color: #cbd5e1; margin-bottom: 4px; }

.bg-green { background: #4ade80; }
.bg-amber { background: #facc15; }
.bg-purple { background: #c084fc; }
.bg-red { background: #f87171; }
.text-blue { color: #38bdf8; }
.text-purple { color: #c084fc; }
.text-green { color: #4ade80; }
.text-yellow { color: #facc15; }
.text-red { color: #f87171; }
.text-dim { color: #94a3b8; }
.font-bold { font-weight: bold; }
.clickable-sku { cursor: pointer; transition: color 0.15s; }
.clickable-sku:hover { color: #7dd3fc; text-decoration: underline; }
.clickable-prod-name { cursor: pointer; transition: color 0.15s; }
.clickable-prod-name:hover { color: #38bdf8; text-decoration: underline; }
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