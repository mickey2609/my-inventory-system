<!-- frontend/src/components/storage/FloorplanInspector.vue -->
<template>
  <div class="panel-card fp-inspector">
    <div class="panel-head row-between">
      <span>
        <template v-if="mapColorMode === 'PLANNING_SANDBOX'">📐 規劃模擬沙盤（大區＋FIFO才數）</template>
        <template v-else>{{ selectedMapRacks.length > 1 ? `⚡ 批次設定已選取 (${selectedMapRacks.length} 段)` : (canEditCurrentZone ? '🔎 儲位屬性與規則設定' : '🔒 儲位屬性與規則檢視（已鎖定）') }}</template>
      </span>
      <button
        type="button"
        class="hide-inspector-btn"
        title="隱藏右側面板以放大平面圖"
        @click="$emit('hide')"
      >
        收合 ▶
      </button>
    </div>

    <!-- ==================== A. 規劃模擬模式專屬沙盤面板 ==================== -->
    <div v-if="mapColorMode === 'PLANNING_SANDBOX'" class="fp-inspector-body">
      <div v-if="isCurrentZoneLocked" class="locked-banner-tip">
        🔒 本區目前處於「防異動鎖定」狀態，僅供沙盤試算，若要「套用為正式規則」請先於上方解除鎖定。
      </div>
      <div class="insp-stat-card" style="border-color: #38bdf8;">
        <div class="row-between" style="margin-bottom: 6px;">
          <span class="insp-sub-title" style="margin: 0;">1️⃣ 選擇要規劃的大區／小區</span>
          <el-radio-group :model-value="sandboxLevel" size="mini" @update:model-value="v => $emit('update:sandboxLevel', v)">
            <el-radio-button label="CAT">大區</el-radio-button>
            <el-radio-button label="ZONE">小區</el-radio-button>
          </el-radio-group>
        </div>
        <el-input
          :model-value="sandboxKeyword"
          size="mini"
          placeholder="搜尋大區或小區代碼/名稱..."
          clearable
          style="margin-bottom: 6px;"
          @update:model-value="v => $emit('update:sandboxKeyword', v)"
        />
        <div class="sandbox-demand-list">
          <div
            v-for="item in sandboxDemandRows"
            :key="item.token"
            class="sandbox-demand-item"
            :class="{ active: sandboxActiveToken === item.token }"
            @click="$emit('update:sandboxActiveToken', sandboxActiveToken === item.token ? '' : item.token)"
          >
            <div class="row-between">
              <span style="display: inline-flex; align-items: center; gap: 5px; font-weight: bold; font-size: 12px;">
                <i class="cat-color-dot" :style="{ background: getCategoryColor(item.catCode) }"></i>
                {{ item.label }}
              </span>
              <span style="font-size: 11px;" :class="item.unassignedCf > 0 ? 'text-yellow' : 'text-green'">
                {{ item.unassignedCf > 0 ? `尚缺 ${item.unassignedCf} 才` : '✔ 已足額' }}
              </span>
            </div>
            <div style="font-size: 11px; color: #94a3b8; margin-top: 3px; display: flex; justify-content: space-between;">
              <span>FIFO需求：<strong>{{ item.fifoRequiredCf }}</strong> 才 ({{ item.requiredSlots }}格)</span>
              <span>已配：<strong class="text-blue">{{ item.allocatedCapCf }}</strong> 才</span>
            </div>
          </div>
        </div>
      </div>

      <div class="insp-rule-form">
        <div class="insp-sub-title">2️⃣ 指派至平面圖選取貨架（已選 {{ selectedMapRacks.length }} 段）</div>
        <div v-if="selectedMapRacks.length === 0" class="text-dim" style="font-size: 11.5px; line-height: 1.5;">
          請在左側平面圖<strong>點擊或左鍵拖曳框選</strong>目標貨架，即可將上方選取的大區／小區指派進來並試算才數。
        </div>
        <div v-else style="display: flex; flex-direction: column; gap: 6px;">
          <div style="font-size: 11.5px; color: #cbd5e1;">
            已選貨架總上限才數：<strong class="text-blue">{{ selectedRacksTotalCapCf }} 才</strong>
          </div>
          <el-button size="mini" type="primary" :disabled="!sandboxActiveToken" @click="$emit('assign-sandbox')">
            ➕ 將【{{ sandboxActiveLabel || '請先在上方選大區' }}】加入這 {{ selectedMapRacks.length }} 段
          </el-button>
          <el-button size="mini" type="warning" plain :disabled="!sandboxActiveToken" @click="$emit('replace-sandbox')">
            🔄 僅限放【{{ sandboxActiveLabel || '請先選大區' }}】（覆蓋原條件）
          </el-button>
          <el-button size="mini" type="danger" plain @click="$emit('clear-sandbox')">
            🧹 清空這 {{ selectedMapRacks.length }} 段的沙盤指派
          </el-button>
        </div>
      </div>

      <div class="insp-stat-card" style="background: rgba(15, 23, 42, 0.9);">
        <div class="insp-sub-title">3️⃣ 沙盤推演操作</div>
        <div style="font-size: 11.5px; color: #cbd5e1; margin-bottom: 8px;">
          目前沙盤已調整段數：<strong class="text-yellow">{{ Object.keys(sandboxDraftMap).length }}</strong> 段
        </div>
        <div style="display: flex; gap: 6px;">
          <el-button size="mini" plain style="flex: 1;" :disabled="Object.keys(sandboxDraftMap).length === 0" @click="$emit('reset-sandbox')">
            ↩️ 重置沙盤
          </el-button>
          <el-button
            v-if="isSysAdmin"
            size="mini"
            type="success"
            style="flex: 1;"
            :disabled="Object.keys(sandboxDraftMap).length === 0 || isCurrentZoneLocked"
            :loading="batchSaving"
            @click="$emit('commit-sandbox')"
          >
            💾 套用為正式規則
          </el-button>
        </div>
      </div>
    </div>

    <!-- ==================== B. 一般模式右側面板 ==================== -->
    <template v-else>
      <div class="inspector-tab-bar">
        <button
          type="button"
          class="insp-tab-btn"
          :class="{ active: inspectorTab === 'STATS' }"
          @click="$emit('update:inspectorTab', 'STATS')"
        >
          📦 庫存/才數
        </button>
        <button
          type="button"
          class="insp-tab-btn"
          :class="{ active: inspectorTab === 'MOTION' }"
          @click="$emit('update:inspectorTab', 'MOTION')"
        >
          🚶 動線距離
        </button>
        <button
          type="button"
          class="insp-tab-btn"
          :class="{ active: inspectorTab === 'RULES' }"
          @click="$emit('update:inspectorTab', 'RULES')"
        >
          🔒 儲位規則
        </button>
      </div>

      <!-- 若未選取貨架，但有跨區／電梯／傳送門預覽路線且在動線分頁 -->
      <div v-if="selectedMapRacks.length === 0 && inspectorTab === 'MOTION' && activeCrossZoneRoute && activeCrossZoneRoute.segments?.length" class="fp-inspector-body">
        <div class="insp-stat-card" style="border-color: #facc15;">
          <div class="row-between" style="margin-bottom: 8px;">
            <span class="insp-sub-title" style="margin: 0; color: #fde047;">🚶 跨區／點位預覽路線</span>
            <el-button size="mini" type="primary" plain @click="$emit('open-full-route')">
              🗺️ 完整步驟
            </el-button>
          </div>
          <div style="font-size: 12px; color: #e2e8f0; margin-bottom: 10px;">
            總單趟：<strong class="text-yellow">{{ activeCrossZoneRoute.totalOneWayM }} m</strong>
            <span style="margin: 0 6px; color: #475569;">｜</span>
            總往返：<strong class="text-blue">{{ activeCrossZoneRoute.totalRoundTripM }} m</strong>
          </div>
          <div class="route-seg-list">
            <button
              v-for="(seg, sIdx) in activeCrossZoneRoute.segments"
              :key="`insp-empty-seg-${sIdx}`"
              type="button"
              class="dark-seg-btn"
              :class="{ 'is-active': activePreviewSegmentIdx === sIdx }"
              @click="$emit('jump-segment', seg, sIdx)"
            >
              <div class="seg-btn-inner">
                <span class="seg-idx-badge">{{ sIdx + 1 }}</span>
                <div class="seg-text">
                  <div class="seg-line-route">
                    <strong>{{ seg.zoneId }}</strong>：{{ seg.fromLabel }} → {{ seg.toLabel }}
                  </div>
                  <div class="seg-line-meta">
                    <span class="text-yellow">📏 {{ seg.distanceM }} m</span>
                    <span class="seg-meta-sep">｜</span>
                    <span class="text-green">⏱️ 約 {{ formatDuration(calcSegWalkSec(seg.distanceM)) }}</span>
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      <!-- 未選取任何貨架，也沒有預覽路線 -->
      <div v-else-if="selectedMapRacks.length === 0" class="fp-inspector-empty">
        <div style="font-size: 28px; margin-bottom: 8px;">👆</div>
        <div>目前檢視：<strong>{{ selectedMapFloor }} {{ currentZoneObj?.label }}</strong></div>
        <div v-if="isCurrentZoneLocked" class="locked-banner-tip" style="margin-top: 10px; text-align: left;">
          🔒 本區已開啟「防異動鎖定」，平面圖與規則總表皆鎖定保護中；若需修改請先於上方工具列關閉鎖定。
        </div>
        <div class="text-dim" style="font-size: 12px; margin-top: 8px; line-height: 1.6;">
          • <strong>單段設定 / 存放健康度 / 動線時間</strong>：點擊任一貨架、電梯或傳送門，於右側檢視或微調<br />
          <template v-if="canEditCurrentZone">
            • <strong>拖曳框選多排</strong>：直接在平面圖上<strong>按住滑鼠左鍵圈選</strong>多段貨架，即可一次批次設定格數、行走距離與規則！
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
          <div style="font-size: 11.5px; color: #fde047; margin-top: 3px; font-weight: bold;">
            🚶 動線距離：{{ selectedRackMotion.roundTripM }} m ｜ ⏱️ 預估時間：{{ formatDuration(selectedRackMotion.roundTripSec) }}（{{ selectedRackMotion.tier }}）
          </div>
        </div>

        <!-- 分頁 1：📦 庫存 / 才數 -->
        <div v-if="inspectorTab === 'STATS'" class="insp-stat-card">
          <div class="row-between" style="margin-bottom: 6px; gap: 4px;">
            <div class="insp-sub-title" style="margin: 0;">📦 目前該段庫存與才數</div>
            <div style="display: flex; align-items: center; gap: 4px; flex-wrap: wrap;">
              <el-button size="mini" type="primary" plain @click="$emit('open-segment-items', selectedMapRacks[0])">
                📦 檢視商品
              </el-button>
              <el-button v-if="selectedRackFilteredExceptions.length > 0" size="mini" type="danger" @click="$emit('open-rack-exceptions', selectedMapRacks[0])">
                🚨 異常商品 ({{ selectedRackFilteredExceptions.length }})
              </el-button>
            </div>
          </div>
          <div v-if="selectedRackStats.total === 0 && Number(mapEditRule.max_cubic_feet || 0) <= 0" class="text-dim" style="font-size: 12px;">
            尚無庫存資料
          </div>
          <div v-else class="insp-stat-grid">
            <div>總儲位數：<strong>{{ selectedRackStats.total }}</strong></div>
            <div>準確率：<strong :class="selectedRackFilteredExceptions.length > 0 ? 'text-red' : 'text-green'">{{ selectedRackStats.accuracyPct }}%</strong></div>
            <div>「借」筆數：<strong class="text-yellow">{{ selectedRackStats.borrowCnt }}</strong></div>
            <div>「採」筆數：<strong class="text-blue">{{ selectedRackStats.buyCnt }}</strong></div>
            <div>品項數：<strong class="text-blue">{{ selectedRackStats.skuCount }} 項</strong></div>
            <div>總庫存：<strong class="text-yellow">{{ selectedRackStats.pcs.toLocaleString() }} PCS</strong></div>

            <div style="grid-column: span 2; background: #1e293b; border: 1px solid #334155; border-radius: 5px; padding: 6px 8px; margin: 2px 0;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <span style="font-size: 11.5px; color: #cbd5e1; font-weight: bold;">📐 存放才數：</span>
                <span style="font-size: 12px; font-weight: bold; color: #38bdf8;">
                  {{ selectedRackStats.usedCf }} / {{ Number(mapEditRule.max_cubic_feet || 0) > 0 ? `${mapEditRule.max_cubic_feet} 才` : '未設定上限' }}
                </span>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center;">
                <span style="font-size: 11.5px; color: #cbd5e1; font-weight: bold;">🩺 存放健康度：</span>
                <span class="health-pill" :class="selectedRackHealth.badgeClass">
                  {{ selectedRackHealth.label }}
                </span>
              </div>
              <div v-if="Number(mapEditRule.max_cubic_feet || 0) > 0" class="st-bar-wrap" style="margin-top: 5px; height: 6px;">
                <div class="st-bar" :class="selectedRackHealth.barClass" :style="{ width: `${Math.min(100, selectedRackHealth.pct)}%` }"></div>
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

        <!-- 分頁 2：🚶 動線距離（多方案比較 + 深色白字 + 第二列距離／幾分幾秒） -->
        <div v-else-if="inspectorTab === 'MOTION'" class="insp-stat-card" style="border-color: #facc15;">
          <div class="row-between" style="margin-bottom: 8px;">
            <span class="insp-sub-title" style="margin: 0; color: #fde047;">🚶 路線分段與距離明細</span>
            <el-button
              v-if="displayRoute && displayRoute.segments?.length"
              size="mini"
              type="primary"
              plain
              @click="$emit('open-full-route')"
            >
              🗺️ 完整步驟
            </el-button>
          </div>

          <!-- 跨樓層多電梯方案比較按鈕 -->
          <div v-if="activeCrossZoneRoute?.alternatives && activeCrossZoneRoute.alternatives.length > 1" class="alt-routes-bar">
            <button
              v-for="(alt, aIdx) in activeCrossZoneRoute.alternatives"
              :key="`alt-${aIdx}`"
              type="button"
              class="alt-route-pill"
              :class="{ active: aIdx === selectedAltIdx }"
              @click="selectedAltIdx = aIdx; $emit('select-alt-route', alt, aIdx)"
            >
              <span>{{ aIdx === 0 ? '🥇' : (aIdx === 1 ? '🥈' : '🥉') }} {{ alt.label }}</span>
              <span class="alt-meta">
                {{ alt.totalRoundTripM }}m
                <template v-if="alt.diffSec > 0">｜+{{ formatDuration(alt.diffSec) }}</template>
                <template v-else>｜最快</template>
              </span>
            </button>
          </div>

          <div v-if="displayRoute && displayRoute.segments?.length">
            <div style="font-size: 12px; color: #e2e8f0; margin-bottom: 10px; background: #1e293b; padding: 6px 8px; border-radius: 5px; border: 1px solid #334155;">
              <div>總單趟距離：<strong class="text-yellow">{{ displayRoute.totalOneWayM }} m</strong></div>
              <div>總往返距離：<strong class="text-blue">{{ displayRoute.totalRoundTripM }} m</strong></div>
              <div>預估時間與分級：<strong class="text-green">{{ formatDuration(selectedRackMotion.roundTripSec + (displayRoute.diffSec || 0)) }}（{{ selectedRackMotion.tier }}）</strong></div>
            </div>

            <div class="route-seg-list">
              <button
                v-for="(seg, sIdx) in displayRoute.segments"
                :key="`insp-seg-${sIdx}`"
                type="button"
                class="dark-seg-btn"
                :class="{ 'is-active': activePreviewSegmentIdx === sIdx }"
                @click="$emit('jump-segment', seg, sIdx)"
              >
                <div class="seg-btn-inner">
                  <span class="seg-idx-badge">{{ sIdx + 1 }}</span>
                  <div class="seg-text">
                    <div class="seg-line-route">
                      <strong>{{ seg.zoneId }}</strong>：{{ seg.fromLabel }} → {{ seg.toLabel }}
                    </div>
                    <div class="seg-line-meta">
                      <span class="text-yellow">📏 {{ seg.distanceM }} m</span>
                      <span class="seg-meta-sep">｜</span>
                      <span class="text-green">⏱️ 約 {{ formatDuration(calcSegWalkSec(seg.distanceM)) }}</span>
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div v-else class="text-dim" style="font-size: 12px; line-height: 1.6;">
            本區目前尚無計算出的動態預覽路線。請確認本區已繪製路線並連接出發地／傳送門／電梯。
          </div>
        </div>

        <!-- 分頁 3：🔒 儲位規則 -->
        <template v-else>
          <div v-if="canEditCurrentZone" class="insp-rule-form">
            <div class="insp-sub-title">⚙️ 設定【{{ selectedMapRacks[0].label }}】屬性與規則</div>

            <div style="margin-bottom: 8px;">
              <label class="m-lbl">🏷️ 儲位標示（同步顯示於平面圖）：</label>
              <el-input v-model="mapEditRule.zone_name" size="mini" placeholder="例如：80E08排-B區" />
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

            <div class="rack-calc-box" style="margin-bottom: 8px;">
              <div class="row-between" style="margin-bottom: 6px;">
                <span style="font-size: 11.5px; font-weight: bold; color: #38bdf8;">🗄️ 層架規格與格數換算</span>
                <el-checkbox v-model="mapEditRule.hasSubRack" size="mini" @change="$emit('toggle-sub-rack', $event)">
                  ＋混合層架
                </el-checkbox>
              </div>

              <label class="m-lbl">主儲位類型：</label>
              <el-select v-model="mapEditRule.storage_type" filterable allow-create clearable size="mini" placeholder="選擇儲位類型..." style="width: 100%; margin-bottom: 6px;" @change="$emit('recalc-cf')">
                <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
              </el-select>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; align-items: center;">
                <div>
                  <label class="m-lbl">主格數 (板)：</label>
                  <el-input-number v-model="mapEditRule.rack_grid_count" :min="0" :max="9999" size="mini" style="width: 100%;" @change="$emit('recalc-cf')" />
                </div>
                <div class="unit-cf-hint">
                  單格：<strong>{{ mapEditMainUnitCf > 0 ? `${mapEditMainUnitCf}才` : '未定義' }}</strong>
                </div>
              </div>

              <div v-if="mapEditRule.hasSubRack" style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #334155;">
                <label class="m-lbl">混合副儲位類型（如紙抽）：</label>
                <el-select v-model="mapEditRule.sub_storage_type" filterable allow-create clearable size="mini" placeholder="選擇副儲位類型..." style="width: 100%; margin-bottom: 6px;" @change="$emit('recalc-cf')">
                  <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
                </el-select>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; align-items: center;">
                  <div>
                    <label class="m-lbl">副格數 (板)：</label>
                    <el-input-number v-model="mapEditRule.sub_rack_grid_count" :min="0" :max="9999" size="mini" style="width: 100%;" @change="$emit('recalc-cf')" />
                  </div>
                  <div class="unit-cf-hint">
                    單格：<strong>{{ mapEditSubUnitCf > 0 ? `${mapEditSubUnitCf}才` : '未定義' }}</strong>
                  </div>
                </div>
              </div>
            </div>

            <label class="m-lbl">🏷️ 區域用途屬性：</label>
            <el-select v-model="mapEditRule.zone_role" size="mini" style="width: 100%; margin-bottom: 8px;">
              <el-option label="🛒 撿貨區" value="PICK" />
              <el-option label="📦 庫區" value="STORAGE" />
              <el-option label="🔄 庫區+撿貨區" value="BOTH" />
              <el-option label="🚫 關閉中" value="CLOSED" />
            </el-select>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
              <div>
                <label class="m-lbl">📐 才數上限 (才)：</label>
                <el-input-number v-model="mapEditRule.max_cubic_feet" :min="0" :max="99999" :step="5" :precision="1" size="mini" style="width: 100%;" />
              </div>
              <div>
                <label class="m-lbl">📏 層架長度 (公尺)：</label>
                <el-input-number v-model="mapEditRule.rack_length_m" :min="0.5" :max="200" :step="0.5" size="mini" style="width: 100%;" />
              </div>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
              <div>
                <label class="m-lbl" title="填 0 代表依出發地/出貨區/手繪路線自動計算">🚶 動線距離 (m｜0=自動)：</label>
                <el-input-number v-model="mapEditRule.walk_distance_m" :min="0" :max="2000" :step="5" :precision="1" size="mini" style="width: 100%;" />
              </div>
              <div>
                <label class="m-lbl" title="填 0 代表依距離÷步速＋電梯秒數自動計算">⏱️ 預估時間 (秒｜0=自動)：</label>
                <el-input-number v-model="mapEditRule.round_trip_sec" :min="0" :max="3600" :step="5" size="mini" style="width: 100%;" />
              </div>
            </div>

            <label class="m-lbl">① 第一順位｜允許借 / 採：</label>
            <el-select v-model="mapEditRule.allowed_trade" size="mini" style="width: 100%; margin-bottom: 8px;">
              <el-option label="借採皆可" value="ALL" />
              <el-option label="僅限「借」" value="借" />
              <el-option label="僅限「採」" value="採" />
            </el-select>

            <label class="m-lbl">② 第二順位｜主條件類別：</label>
            <el-select v-model="mapEditRule.target_type" size="mini" style="width: 100%; margin-bottom: 6px;" @change="mapEditRule.allowed_targets = []">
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
                <el-option v-for="opt in getSubOptionsByType(mapEditRule.target_type)" :key="opt.value" :label="opt.label" :value="opt.value" />
              </el-select>
            </template>

            <label class="m-lbl">③ 第三順位｜允許材積判斷（可多選）：</label>
            <el-select v-model="mapEditRule.allowed_volumes" multiple collapse-tags size="mini" placeholder="暫不設定（不限材積）" style="width: 100%; margin-bottom: 8px;">
              <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
            </el-select>

            <label class="m-lbl">④ 第四順位｜允許月銷量級距（可多選）：</label>
            <el-select v-model="mapEditRule.allowed_sales_tiers" multiple collapse-tags size="mini" placeholder="暫不設定（不限月銷級距）" style="width: 100%; margin-bottom: 10px;">
              <el-option :label="`A級爆品 (≥${modeSettings.tierA_min})`" value="A" />
              <el-option :label="`B級常銷 (${modeSettings.tierB_min}~${modeSettings.tierA_min - 1})`" value="B" />
              <el-option :label="`C級慢銷 (${modeSettings.tierC_min}~${modeSettings.tierB_min - 1})`" value="C" />
              <el-option label="D級滯銷 (0)" value="D" />
            </el-select>

            <el-button type="primary" size="mini" style="width: 100%;" :loading="batchSaving" @click="$emit('save-single-rule')">
              💾 儲存【{{ selectedMapRacks[0].shortLabel || selectedMapRacks[0].xCode }}】設定並重算
            </el-button>
          </div>

          <div v-else class="insp-rule-form">
            <div class="insp-sub-title">
              {{ isCurrentZoneLocked ? '🔒 目前排號規則（已防異動鎖定）' : '🔒 目前排號規則（唯讀檢視）' }}
            </div>
            <div style="font-size: 12px; color: #cbd5e1; line-height: 1.8;">
              <div>
                • 儲位類型：
                <strong>
                  {{ mapEditRule.storage_type || '未設定' }}
                  <template v-if="mapEditRule.rack_grid_count > 0"> ×{{ mapEditRule.rack_grid_count }}格</template>
                  <template v-if="mapEditRule.hasSubRack && mapEditRule.sub_rack_grid_count > 0"> ＋ {{ mapEditRule.sub_storage_type }} ×{{ mapEditRule.sub_rack_grid_count }}格</template>
                </strong>
              </div>
              <div>• 設定存放才數：<strong>{{ Number(mapEditRule.max_cubic_feet || 0) > 0 ? `${mapEditRule.max_cubic_feet} 才` : '未設定' }}</strong></div>
              <div>• 動線距離預估：<strong>{{ selectedRackMotion.roundTripM }}m / {{ formatDuration(selectedRackMotion.roundTripSec) }}（{{ selectedRackMotion.tier }}）</strong></div>
              <div>• 格號範圍：<strong>{{ mapEditRule.y_start }} ~ {{ mapEditRule.y_end }}</strong></div>
              <div>• 層別範圍：<strong>{{ mapEditRule.layer_start }} ~ {{ mapEditRule.layer_end }}</strong></div>
              <div>• 區域用途：<strong>{{ zoneRoleLabelMap[mapEditRule.zone_role] || '撿貨區' }}</strong></div>
              <div>• ① 允許借/採：<strong>{{ mapEditRule.allowed_trade === 'ALL' ? '借採皆可' : '僅限「' + mapEditRule.allowed_trade + '」' }}</strong></div>
              <div>• ② 專區/區名/大區：<strong>{{ mapEditRule.allowed_targets?.length ? mapEditRule.allowed_targets.map(formatTargetToken).join('、') : '不限' }}</strong></div>
              <div>• ③ 材積判斷：<strong>{{ mapEditRule.allowed_volumes?.length ? mapEditRule.allowed_volumes.join('、') : '不限' }}</strong></div>
              <div>• ④ 月銷級距：<strong>{{ mapEditRule.allowed_sales_tiers?.length ? mapEditRule.allowed_sales_tiers.join('、') + '級' : '不限' }}</strong></div>
            </div>
            <div class="text-yellow" style="font-size: 11px; margin-top: 8px;">
              {{ isCurrentZoneLocked ? '※ 本區已開啟「防異動鎖定」，若需修改請先至上方工具列關閉鎖定開關。' : '※ 僅限系統管理員 (admin) 可修改儲位規則。' }}
            </div>
          </div>
        </template>
      </div>

      <!-- 多段批次設定 -->
      <div v-else class="fp-inspector-body">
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

        <div class="insp-stat-card" style="border-color: #38bdf8;">
          <div class="insp-sub-title" style="margin-bottom: 6px;">📊 已選 {{ selectedMapRacks.length }} 段庫存加總（去重統計）</div>
          <div class="insp-stat-grid">
            <div>品項數：<strong class="text-blue" style="font-size: 13px;">{{ selectedMultiRacksSummary.skuCount.toLocaleString() }} 項</strong></div>
            <div>總庫存：<strong class="text-yellow" style="font-size: 13px;">{{ selectedMultiRacksSummary.totalPcs.toLocaleString() }} PCS</strong></div>
            <div>儲位筆數：<strong>{{ selectedMultiRacksSummary.binRows.toLocaleString() }} 筆</strong></div>
            <div>總佔用才數：<strong class="text-green">{{ selectedMultiRacksSummary.usedCf }} 才</strong></div>
          </div>
        </div>

        <template v-if="isSysAdmin">
          <div v-if="isCurrentZoneLocked" class="locked-banner-tip">
            🔒 本區目前處於「防異動鎖定」狀態，無法批次套用修改；請先於上方工具列關閉防異動開關。
          </div>

          <div v-else class="insp-rule-form">
            <div class="insp-sub-title">⚡ 批次套用設定（僅更新有調整的欄位）</div>

            <label class="m-lbl">🗄️ 主儲位類型（實際層架規格）：</label>
            <el-select v-model="mapBatchForm.storage_type" filterable allow-create size="mini" style="width: 100%; margin-bottom: 8px;">
              <el-option :label="`（維持原設定：${selectedRacksCurrentSummary.storage_type}）`" value="KEEP" />
              <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
            </el-select>

            <div class="rack-calc-box" style="margin-bottom: 8px;">
              <div class="row-between" style="margin-bottom: 6px;">
                <el-checkbox v-model="mapBatchForm.applyGridCounts" size="mini">
                  <strong>📐 依格數自動換算才數</strong>
                </el-checkbox>
                <el-checkbox v-if="mapBatchForm.applyGridCounts" v-model="mapBatchForm.hasSubRack" size="mini">
                  ＋混合副層架
                </el-checkbox>
              </div>
              <div v-if="mapBatchForm.applyGridCounts">
                <label class="m-lbl">主層架格數 (板)：</label>
                <el-input-number v-model="mapBatchForm.rack_grid_count" :min="0" :max="9999" size="mini" style="width: 100%; margin-bottom: 6px;" />
                <template v-if="mapBatchForm.hasSubRack">
                  <label class="m-lbl">副儲位類型（如紙抽）：</label>
                  <el-select v-model="mapBatchForm.sub_storage_type" filterable allow-create size="mini" style="width: 100%; margin-bottom: 6px;">
                    <el-option v-for="st in storageTypeOptions" :key="st" :label="st" :value="st" />
                  </el-select>
                  <label class="m-lbl">副層架格數 (板)：</label>
                  <el-input-number v-model="mapBatchForm.sub_rack_grid_count" :min="0" :max="9999" size="mini" style="width: 100%;" />
                </template>
              </div>
            </div>

            <label class="m-lbl">🏷️ 區域用途屬性：</label>
            <el-select v-model="mapBatchForm.zone_role" size="mini" style="width: 100%; margin-bottom: 8px;">
              <el-option :label="`（維持原設定：${selectedRacksCurrentSummary.zone_role}）`" value="KEEP" />
              <el-option label="🛒 撿貨區" value="PICK" />
              <el-option label="📦 庫區" value="STORAGE" />
              <el-option label="🔄 庫區+撿貨區" value="BOTH" />
              <el-option label="🚫 關閉中" value="CLOSED" />
            </el-select>

            <div v-if="!mapBatchForm.applyGridCounts">
              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                <label class="m-lbl" style="margin: 0;">📐 手動才數上限（才）：</label>
                <el-checkbox v-model="mapBatchForm.applyMaxCubicFeet" size="mini">套用此才數</el-checkbox>
              </div>
              <el-input-number v-model="mapBatchForm.max_cubic_feet" :disabled="!mapBatchForm.applyMaxCubicFeet" :min="0" :max="99999" :step="5" :precision="1" size="mini" style="width: 100%; margin-bottom: 8px;" />
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
              <label class="m-lbl" style="margin: 0;">📏 層架長度（公尺）：</label>
              <el-checkbox v-model="mapBatchForm.applyLength" size="mini">套用此長度</el-checkbox>
            </div>
            <el-input-number v-model="mapBatchForm.rack_length_m" :disabled="!mapBatchForm.applyLength" :min="0.5" :max="200" :step="0.5" size="mini" style="width: 100%; margin-bottom: 8px;" />

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px;">
              <div>
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                  <label class="m-lbl" style="margin: 0;">🚶 動線距離(m)：</label>
                  <el-checkbox v-model="mapBatchForm.applyWalkDist" size="mini">套用</el-checkbox>
                </div>
                <el-input-number v-model="mapBatchForm.walk_distance_m" :disabled="!mapBatchForm.applyWalkDist" :min="0" :max="2000" :step="5" :precision="1" size="mini" style="width: 100%;" />
              </div>
              <div>
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                  <label class="m-lbl" style="margin: 0;">⏱️ 預估秒數：</label>
                  <el-checkbox v-model="mapBatchForm.applyRoundTripSec" size="mini">套用</el-checkbox>
                </div>
                <el-input-number v-model="mapBatchForm.round_trip_sec" :disabled="!mapBatchForm.applyRoundTripSec" :min="0" :max="3600" :step="5" size="mini" style="width: 100%;" />
              </div>
            </div>

            <label class="m-lbl">① 第一順位｜允許借 / 採：</label>
            <el-select v-model="mapBatchForm.allowed_trade" size="mini" style="width: 100%; margin-bottom: 8px;">
              <el-option :label="`（維持原設定：${selectedRacksCurrentSummary.allowed_trade}）`" value="KEEP" />
              <el-option label="借採皆可" value="ALL" />
              <el-option label="僅限「借」" value="借" />
              <el-option label="僅限「採」" value="採" />
            </el-select>

            <label class="m-lbl">② 第二順位｜主條件類別：</label>
            <el-select v-model="mapBatchForm.target_type" size="mini" style="width: 100%; margin-bottom: 6px;" @change="mapBatchForm.allowed_targets = []">
              <el-option :label="`（維持原設定：${selectedRacksCurrentSummary.targets}）`" value="KEEP" />
              <el-option label="清除為不限" value="NONE" />
              <el-option label="① 商品ID**區（專區優先）" value="GROUP" />
              <el-option label="② 區名（帶區編）" value="ZONE" />
              <el-option label="③ 大區名（帶大區編）" value="CAT" />
            </el-select>

            <template v-if="['GROUP', 'ZONE', 'CAT'].includes(mapBatchForm.target_type)">
              <label class="m-lbl">② 第二順位｜子條件明細（可多選）：</label>
              <el-select v-model="mapBatchForm.allowed_targets" multiple collapse-tags filterable size="mini" :placeholder="`請搜尋並多選${targetTypeLabelMap[mapBatchForm.target_type]}...`" style="width: 100%; margin-bottom: 8px;">
                <el-option v-for="opt in getSubOptionsByType(mapBatchForm.target_type)" :key="opt.value" :label="opt.label" :value="opt.value" />
              </el-select>
            </template>

            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
              <label class="m-lbl" style="margin: 0;">③ 允許材積判斷（目前：{{ selectedRacksCurrentSummary.volumes }}）：</label>
              <el-checkbox v-model="mapBatchForm.applyVolumes" size="mini">覆蓋材積</el-checkbox>
            </div>
            <el-select v-model="mapBatchForm.allowed_volumes" :disabled="!mapBatchForm.applyVolumes" multiple collapse-tags size="mini" placeholder="勾選右側後選擇材積（留空=不限）" style="width: 100%; margin-bottom: 8px;">
              <el-option v-for="v in volumeTypeOptions" :key="v" :label="v" :value="v" />
            </el-select>

            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
              <label class="m-lbl" style="margin: 0;">④ 允許月銷量級距（目前：{{ selectedRacksCurrentSummary.tiers }}）：</label>
              <el-checkbox v-model="mapBatchForm.applyTiers" size="mini">覆蓋月銷</el-checkbox>
            </div>
            <el-select v-model="mapBatchForm.allowed_sales_tiers" :disabled="!mapBatchForm.applyTiers" multiple collapse-tags size="mini" placeholder="勾選右側後選擇級距（留空=不限）" style="width: 100%; margin-bottom: 10px;">
              <el-option :label="`A級爆品 (≥${modeSettings.tierA_min})`" value="A" />
              <el-option :label="`B級常銷 (${modeSettings.tierB_min}~${modeSettings.tierA_min - 1})`" value="B" />
              <el-option :label="`C級慢銷 (${modeSettings.tierC_min}~${modeSettings.tierB_min - 1})`" value="C" />
              <el-option label="D級滯銷 (0)" value="D" />
            </el-select>

            <el-button type="success" size="mini" style="width: 100%;" :loading="batchSaving" @click="$emit('save-batch-rules')">
              ⚡ 批次套用至這 {{ selectedMapRacks.length }} 段並重算
            </el-button>
          </div>
        </template>
      </div>
    </template>
  </div>
</template>

<script>
export default {
  name: 'FloorplanInspector',
  props: {
    mapColorMode: String,
    isSysAdmin: Boolean,
    isCurrentZoneLocked: Boolean,
    canEditCurrentZone: Boolean,
    batchSaving: Boolean,
    selectedMapFloor: String,
    currentRuleFloorKey: String,
    currentZoneAreaCode: String,
    currentZoneObj: Object,
    selectedMapRacks: { type: Array, default: () => [] },
    selectedRackStats: { type: Object, required: true },
    selectedRackHealth: { type: Object, required: true },
    selectedRackMotion: { type: Object, required: true },
    selectedRackFilteredExceptions: { type: Array, default: () => [] },
    selectedMultiRacksSummary: { type: Object, required: true },
    selectedRacksCurrentSummary: { type: Object, required: true },
    mapEditRule: { type: Object, required: true },
    mapBatchForm: { type: Object, required: true },
    mapEditMainUnitCf: Number,
    mapEditSubUnitCf: Number,
    modeSettings: { type: Object, required: true },
    storageTypeOptions: { type: Array, default: () => [] },
    volumeTypeOptions: { type: Array, default: () => [] },
    targetTypeLabelMap: { type: Object, default: () => ({}) },
    zoneRoleLabelMap: { type: Object, default: () => ({}) },
    activeCrossZoneRoute: { type: Object, default: null },
    activePreviewSegmentIdx: { type: Number, default: -1 },
    inspectorTab: { type: String, default: 'MOTION' },
    sandboxLevel: String,
    sandboxKeyword: String,
    sandboxActiveToken: String,
    sandboxActiveLabel: String,
    sandboxDemandRows: { type: Array, default: () => [] },
    sandboxDraftMap: { type: Object, default: () => ({}) },
    selectedRacksTotalCapCf: Number,
    getCategoryColor: Function,
    getSubOptionsByType: Function,
    formatTargetToken: Function
  },
  emits: [
    'hide',
    'update:inspectorTab',
    'jump-segment',
    'open-full-route',
    'select-alt-route',
    'update:sandboxLevel',
    'update:sandboxKeyword',
    'update:sandboxActiveToken',
    'assign-sandbox',
    'replace-sandbox',
    'clear-sandbox',
    'reset-sandbox',
    'commit-sandbox',
    'open-segment-items',
    'open-rack-exceptions',
    'toggle-sub-rack',
    'recalc-cf',
    'save-single-rule',
    'save-batch-rules'
  ],
  data() {
    return { selectedAltIdx: 0 }
  },
  watch: {
    activeCrossZoneRoute() { this.selectedAltIdx = 0 }
  },
  computed: {
    displayRoute() {
      const alts = this.activeCrossZoneRoute?.alternatives
      if (Array.isArray(alts) && alts.length > 0 && alts[this.selectedAltIdx]) {
        return alts[this.selectedAltIdx]
      }
      return this.activeCrossZoneRoute
    }
  },
  methods: {
    calcSegWalkSec(distanceM) {
      const speed = Math.max(0.2, Number(this.modeSettings?.walk_speed_mps ?? 1.1))
      return Math.round(Number(distanceM || 0) / speed)
    },
    formatDuration(sec) {
      const s = Math.max(0, Math.round(Number(sec || 0)))
      const m = Math.floor(s / 60)
      const r = s % 60
      return m > 0 ? `${m}分${String(r).padStart(2, '0')}秒` : `${r}秒`
    }
  }
}
</script>

<style scoped>
.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; height: 100%; min-height: 0; }
.panel-head { background: #0f172a; padding: 7px 12px; font-size: 13px; font-weight: bold; border-bottom: 1px solid #334155; flex-shrink: 0; }
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.hide-inspector-btn { background: #1e293b; border: 1px solid #475569; color: #cbd5e1; font-size: 11px; padding: 2px 8px; border-radius: 4px; cursor: pointer; }
.inspector-tab-bar { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 4px; padding: 6px 8px; background: #0f172a; border-bottom: 1px solid #334155; flex-shrink: 0; }
.insp-tab-btn { background: #1e293b; border: 1px solid #334155; color: #94a3b8; font-size: 11.5px; font-weight: bold; padding: 5px 4px; border-radius: 5px; cursor: pointer; transition: all 0.15s ease; white-space: nowrap; }
.insp-tab-btn:hover { color: #e2e8f0; border-color: #38bdf8; }
.insp-tab-btn.active { background: #0284c7; border-color: #38bdf8; color: #ffffff; }
.alt-routes-bar { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
.alt-route-pill { width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 5px 8px; border-radius: 5px; background: #1e293b; border: 1px solid #475569; color: #e2e8f0; font-size: 11px; font-weight: bold; cursor: pointer; }
.alt-route-pill:hover { border-color: #38bdf8; }
.alt-route-pill.active { background: rgba(2, 132, 199, 0.28); border-color: #38bdf8; color: #ffffff; }
.alt-meta { color: #fde047; font-size: 10.5px; }
.route-seg-list { display: flex; flex-direction: column; gap: 6px; }
.dark-seg-btn { width: 100%; padding: 7px 9px; border-radius: 6px; background: #1e293b; border: 1px solid #475569; color: #f8fafc; text-align: left; cursor: pointer; transition: all 0.15s ease; }
.dark-seg-btn:hover { border-color: #38bdf8; background: #26354d; }
.dark-seg-btn.is-active { background: rgba(217, 119, 6, 0.26); border-color: #facc15; color: #ffffff; }
.seg-btn-inner { display: flex; align-items: flex-start; gap: 7px; width: 100%; line-height: 1.4; font-size: 11.5px; }
.seg-idx-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 19px; height: 19px; border-radius: 50%; background: rgba(250, 204, 21, 0.2); border: 1px solid #facc15; color: #fde047; font-size: 10.5px; font-weight: bold; flex-shrink: 0; margin-top: 1px; }
.seg-text { flex: 1; word-break: break-word; color: #f8fafc; }
.seg-line-route { line-height: 1.4; color: #f8fafc; }
.seg-line-meta { margin-top: 2px; font-size: 11px; display: flex; align-items: center; gap: 4px; }
.seg-meta-sep { color: #64748b; }
.fp-inspector { height: 100%; min-height: 0; }
.fp-inspector-empty { padding: 36px 16px; text-align: center; color: #cbd5e1; font-size: 13px; flex: 1; overflow-y: auto; }
.fp-inspector-body { flex: 1; min-height: 0; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.insp-title-box { border-bottom: 1px solid #334155; padding-bottom: 6px; flex-shrink: 0; }
.selected-tags-box { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; max-height: 78px; overflow-y: auto; }
.mini-rack-tag { background: rgba(250, 204, 21, 0.18); border: 1px solid rgba(250, 204, 21, 0.45); color: #fde047; font-size: 11px; font-weight: bold; padding: 1px 6px; border-radius: 4px; }
.insp-stat-card, .insp-rule-form { background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 10px; flex-shrink: 0; }
.insp-sub-title { font-size: 12px; font-weight: bold; color: #38bdf8; margin-bottom: 6px; }
.insp-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; font-size: 12px; }
.m-lbl { display: block; font-size: 12px; font-weight: bold; color: #cbd5e1; margin-bottom: 4px; }
.locked-banner-tip { background: rgba(239, 68, 68, 0.16); border: 1px solid rgba(239, 68, 68, 0.5); color: #fca5a5; font-size: 11.5px; font-weight: bold; padding: 8px 10px; border-radius: 6px; line-height: 1.5; flex-shrink: 0; }
.sandbox-demand-list { max-height: 245px; overflow-y: auto; display: flex; flex-direction: column; gap: 5px; }
.sandbox-demand-item { background: #1e293b; border: 1px solid #334155; border-radius: 5px; padding: 6px 8px; cursor: pointer; transition: all 0.15s ease; }
.sandbox-demand-item:hover { border-color: #38bdf8; }
.sandbox-demand-item.active { background: rgba(2, 132, 199, 0.24); border-color: #facc15; box-shadow: 0 0 6px rgba(250, 204, 21, 0.4); }
.cat-color-dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
.rack-calc-box { background: #1e293b; border: 1px solid #38bdf8; border-radius: 6px; padding: 8px 9px; }
.unit-cf-hint { font-size: 11px; color: #fde047; background: rgba(15, 23, 42, 0.75); border: 1px solid #334155; border-radius: 4px; padding: 4px 6px; text-align: center; }
.st-bar-wrap { height: 7px; background: #334155; border-radius: 4px; overflow: hidden; }
.st-bar { height: 100%; }
.bg-green { background: #4ade80; }
.bg-amber { background: #facc15; }
.bg-red { background: #f87171; }
.health-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.health-ok { background: rgba(74, 222, 128, 0.16); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.4); }
.health-low { background: rgba(56, 189, 248, 0.16); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
.health-tight { background: rgba(250, 204, 21, 0.18); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.45); }
.health-overload { background: rgba(239, 68, 68, 0.22); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5); }
.health-unset { background: rgba(148, 163, 184, 0.14); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.3); }
.text-blue { color: #38bdf8; }
.text-green { color: #4ade80; }
.text-yellow { color: #facc15; }
.text-red { color: #f87171; }
.text-dim { color: #94a3b8; }
.font-bold { font-weight: bold; }
</style>