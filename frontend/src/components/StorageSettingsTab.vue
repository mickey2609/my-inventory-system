<!-- frontend/src/components/StorageSettingsTab.vue -->
<template>
  <div class="tab-content">
    <input
      type="file"
      ref="skuGroupImportInput"
      style="display: none;"
      accept=".xlsx,.xls,.csv"
      @change="handleSkuGroupImport"
    />

    <!-- 頂部分頁切換列 -->
    <div class="settings-top-bar">
      <div class="sub-tabs">
        <button
          type="button"
          class="sub-tab-btn"
          :class="{ active: activeSubTab === 'PARAMS' }"
          @click="activeSubTab = 'PARAMS'"
        >
          ⚙️ 參數設定（動線 / T1~T4 / 保留量 / 格寬方向）
        </button>
        <button
          type="button"
          class="sub-tab-btn"
          :class="{ active: activeSubTab === 'WAYPOINTS' }"
          @click="activeSubTab = 'WAYPOINTS'"
        >
          📍 關鍵座標節點 ({{ (modeSettings.waypoint_nodes || []).length }})
        </button>
        <button
          type="button"
          class="sub-tab-btn"
          :class="{ active: activeSubTab === 'SKU_GROUPS' }"
          @click="activeSubTab = 'SKU_GROUPS'"
        >
          🏷️ 區域品項設定（「商品ID**區」專區管理）
        </button>
      </div>
      <el-button size="mini" type="success" @click="$emit('save')">💾 儲存所有參數並重算</el-button>
    </div>

    <!-- 分頁 1：參數設定（2 欄寬敞版，不用長捲動） -->
    <div v-show="activeSubTab === 'PARAMS'" class="params-grid-2">
      <!-- 欄位 1：步速/電梯 ＋ 黃金區門檻 ＋ 撿貨區保留量 -->
      <div class="params-col">
        <div class="section-box" style="border-color: #38bdf8;">
          <div class="row-between" style="margin-bottom: 8px;">
            <span class="text-blue font-bold" style="font-size: 13px;">🚶 步行速度與各樓層電梯時間</span>
            <el-button size="mini" plain @click="resetMotionDefaults">↩️ 還原</el-button>
          </div>
          <div class="motion-grid-2">
            <div class="motion-field"><span class="mf-lbl">步速 (m/s)：</span><el-input-number v-model="modeSettings.walk_speed_mps" :controls="false" :min="0.3" :max="4.0" :step="0.1" :precision="1" size="mini" style="width: 78px;" /></div>
            <div class="motion-field"><span class="mf-lbl">單筆撿貨 (秒)：</span><el-input-number v-model="modeSettings.pick_sec_per_item" :controls="false" :min="0" :max="180" size="mini" style="width: 78px;" /></div>
            <div class="motion-field"><span class="mf-lbl">7F 電梯 (秒)：</span><el-input-number v-model="modeSettings.elev_sec_7F" :controls="false" :min="0" :max="600" :step="5" size="mini" style="width: 78px;" /></div>
            <div class="motion-field"><span class="mf-lbl">6F 單趟 (秒)：</span><el-input-number v-model="modeSettings.elev_sec_6F" :controls="false" :min="0" :max="600" :step="5" size="mini" style="width: 78px;" /></div>
            <div class="motion-field"><span class="mf-lbl">8F 單趟 (秒)：</span><el-input-number v-model="modeSettings.elev_sec_8F" :controls="false" :min="0" :max="600" :step="5" size="mini" style="width: 78px;" /></div>
            <div class="motion-field"><span class="mf-lbl">4F 單趟 (秒)：</span><el-input-number v-model="modeSettings.elev_sec_4F" :controls="false" :min="0" :max="600" :step="5" size="mini" style="width: 78px;" /></div>
            <div class="motion-field"><span class="mf-lbl">3F 單趟 (秒)：</span><el-input-number v-model="modeSettings.elev_sec_3F" :controls="false" :min="0" :max="600" :step="5" size="mini" style="width: 78px;" /></div>
            <div class="motion-field"><span class="mf-lbl">2F 單趟 (秒)：</span><el-input-number v-model="modeSettings.elev_sec_2F" :controls="false" :min="0" :max="600" :step="5" size="mini" style="width: 78px;" /></div>
            <div class="motion-field"><span class="mf-lbl">1F 單趟 (秒)：</span><el-input-number v-model="modeSettings.elev_sec_1F" :controls="false" :min="0" :max="600" :step="5" size="mini" style="width: 78px;" /></div>
          </div>
        </div>

        <div class="section-box" style="border-color: #facc15;">
          <div class="row-between" style="margin-bottom: 8px;">
            <span class="text-yellow font-bold" style="font-size: 13px;">🏆 黃金區分級（往返總秒數門檻）</span>
            <el-button size="mini" plain @click="resetMotionTierDefaults">↩️ 還原</el-button>
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-A" style="width: 96px; text-align: center;">T1 頂級黃金</span>
            <span>往返 &lt;</span>
            <el-input-number v-model="modeSettings.tier_t1_max" :controls="false" :min="10" :max="1800" :step="5" size="mini" style="width: 78px;" />
            <span class="text-dim">秒</span>
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-B" style="width: 96px; text-align: center;">T2 次級黃金</span>
            <span><strong>{{ modeSettings.tier_t1_max ?? 60 }}</strong> ~</span>
            <el-input-number v-model="modeSettings.tier_t2_max" :controls="false" :min="20" :max="2400" :step="5" size="mini" style="width: 78px;" />
            <span class="text-dim">秒</span>
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-C" style="width: 96px; text-align: center;">T3 一般區</span>
            <span><strong>{{ modeSettings.tier_t2_max ?? 120 }}</strong> ~</span>
            <el-input-number v-model="modeSettings.tier_t3_max" :controls="false" :min="30" :max="3600" :step="5" size="mini" style="width: 78px;" />
            <span class="text-dim">秒</span>
          </div>
          <div class="tier-cfg-item">
            <span class="tier-pill tier-D" style="width: 96px; text-align: center;">T4 遠端區</span>
            <span class="text-dim">≥ <strong>{{ modeSettings.tier_t3_max ?? 180 }}</strong> 秒</span>
          </div>
        </div>

        <div class="section-box" style="border-color: #a78bfa;">
          <div class="row-between" style="margin-bottom: 8px;">
            <span style="color: #c4b5fd; font-weight: bold; font-size: 13px;">📦 撿貨區建議保留量（T1 多 → T4 少）</span>
            <el-button size="mini" plain @click="resetPickKeepDefaults">↩️ 還原</el-button>
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-A" style="width: 88px; text-align: center;">T1 / A級</span>
            <el-radio-group v-model="modeSettings.pick_keep_mode_t1" size="mini">
              <el-radio-button label="DAYS">天</el-radio-button>
              <el-radio-button label="PCS">PCS</el-radio-button>
            </el-radio-group>
            <el-input-number v-model="modeSettings.pick_keep_val_t1" :controls="false" :min="1" :max="999" size="mini" style="width: 68px;" />
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-B" style="width: 88px; text-align: center;">T2 / B級</span>
            <el-radio-group v-model="modeSettings.pick_keep_mode_t2" size="mini">
              <el-radio-button label="DAYS">天</el-radio-button>
              <el-radio-button label="PCS">PCS</el-radio-button>
            </el-radio-group>
            <el-input-number v-model="modeSettings.pick_keep_val_t2" :controls="false" :min="1" :max="999" size="mini" style="width: 68px;" />
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-C" style="width: 88px; text-align: center;">T3 / C級</span>
            <el-radio-group v-model="modeSettings.pick_keep_mode_t3" size="mini">
              <el-radio-button label="DAYS">天</el-radio-button>
              <el-radio-button label="PCS">PCS</el-radio-button>
            </el-radio-group>
            <el-input-number v-model="modeSettings.pick_keep_val_t3" :controls="false" :min="1" :max="999" size="mini" style="width: 68px;" />
          </div>
          <div class="tier-cfg-item">
            <span class="tier-pill tier-D" style="width: 88px; text-align: center;">T4 / D級</span>
            <el-radio-group v-model="modeSettings.pick_keep_mode_t4" size="mini">
              <el-radio-button label="PCS">PCS</el-radio-button>
              <el-radio-button label="DAYS">天</el-radio-button>
            </el-radio-group>
            <el-input-number v-model="modeSettings.pick_keep_val_t4" :controls="false" :min="1" :max="99" size="mini" style="width: 68px;" />
          </div>
        </div>
      </div>

      <!-- 欄位 2：單格寬度與座號遞增方向 ＋ 儲位格數精算 ＋ 才數健康度 ＋ 月銷量級距門檻 -->
      <div class="params-col">
        <div class="section-box" style="border-color: #2dd4bf;">
          <div class="row-between" style="margin-bottom: 8px;">
            <span style="color: #5eead4; font-weight: bold; font-size: 13px;">📏 單格寬度 (cm) 與座號遞增方向</span>
            <el-button size="mini" plain @click="resetSlotWidthDefaults">↩️ 還原</el-button>
          </div>
          <div style="margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 12px;">
            <span class="mf-lbl">座號遞增方向 (001→052)：</span>
            <el-select v-model="modeSettings.slot_numbering_dir" size="mini" style="width: 155px;">
              <el-option label="由東向西 (E→W)" value="E_TO_W" />
              <el-option label="由西向東 (W→E)" value="W_TO_E" />
              <el-option label="由北向南 (N→S)" value="N_TO_S" />
              <el-option label="由南向北 (S→N)" value="S_TO_N" />
            </el-select>
          </div>
          <div class="motion-grid-2">
            <div v-for="st in slotWidthTypes" :key="st" class="motion-field">
              <span class="mf-lbl">{{ st }}：</span>
              <el-input-number
                v-model="modeSettings.slot_width_cm_map[st]"
                :controls="false"
                :min="10"
                :max="500"
                :step="5"
                size="mini"
                style="width: 72px;"
              />
            </div>
          </div>
        </div>

        <div class="section-box">
          <div class="text-blue font-bold" style="margin-bottom: 8px; font-size: 13px;">📦 應放儲位數精算參數</div>
          <el-checkbox v-model="modeSettings.agv_single_sku_per_slot" size="mini" style="margin-bottom: 8px;">
            <strong>純 AGV 層架「1 格限放 1 品」</strong>
          </el-checkbox>
          <div class="motion-grid-2">
            <div class="motion-field"><span class="mf-lbl">AGV 基準(才)：</span><el-input-number v-model="modeSettings.agv_slot_cf" :controls="false" :min="0.5" :max="30" :step="0.5" :precision="1" size="mini" style="width: 72px;" /></div>
            <div class="motion-field"><span class="mf-lbl">紙抽/小格(才)：</span><el-input-number v-model="modeSettings.drawer_slot_cf" :controls="false" :min="0.2" :max="10" :step="0.2" :precision="1" size="mini" style="width: 72px;" /></div>
            <div class="motion-field"><span class="mf-lbl">重型架(才)：</span><el-input-number v-model="modeSettings.heavy_slot_cf" :controls="false" :min="5" :max="100" :precision="1" size="mini" style="width: 72px;" /></div>
            <div class="motion-field"><span class="mf-lbl">安全係數(%)：</span><el-input-number v-model="modeSettings.slot_fill_rate_pct" :controls="false" :min="30" :max="100" :step="5" size="mini" style="width: 72px;" /></div>
          </div>
        </div>

        <div class="section-box">
          <div class="text-blue font-bold" style="margin-bottom: 8px; font-size: 13px;">🩺 才數健康度門檻（已用才數 ÷ 才數上限）</div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="health-pill health-low" style="width: 76px; text-align: center;">🟡 偏低</span>
            <span>&lt;</span>
            <el-input-number v-model="modeSettings.health_low_max" :controls="false" :min="1" :max="Math.max(2, Number(modeSettings.health_tight_min || 85) - 1)" size="mini" style="width: 72px;" />
            <span class="text-dim">%</span>
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="health-pill health-ok" style="width: 76px; text-align: center;">🟢 健康</span>
            <span><strong>{{ modeSettings.health_low_max ?? 40 }}%</strong> ~ <strong>{{ Number((Number(modeSettings.health_tight_min ?? 85) - 0.1).toFixed(1)) }}%</strong></span>
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="health-pill health-tight" style="width: 76px; text-align: center;">🟠 緊繃</span>
            <span>≥</span>
            <el-input-number v-model="modeSettings.health_tight_min" :controls="false" :min="Math.min(99, Number(modeSettings.health_low_max || 40) + 1)" :max="100" size="mini" style="width: 72px;" />
            <span class="text-dim">% ~ 100%</span>
          </div>
          <div class="tier-cfg-item">
            <span class="health-pill health-overload" style="width: 76px; text-align: center;">🔴 超載</span>
            <span>&gt; <strong>100%</strong></span>
          </div>
        </div>

        <div class="section-box">
          <div class="text-blue font-bold" style="margin-bottom: 8px; font-size: 13px;">🔥 第四順位｜月銷量級距門檻</div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-A" style="width: 78px; text-align: center;">A級爆品</span>
            <span>≥</span>
            <el-input-number v-model="modeSettings.tierA_min" :controls="false" :min="2" size="mini" style="width: 72px;" />
            <span class="text-dim">件/月</span>
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-B" style="width: 78px; text-align: center;">B級常銷</span>
            <span>≥</span>
            <el-input-number v-model="modeSettings.tierB_min" :controls="false" :min="1" size="mini" style="width: 72px;" />
            <span class="text-dim">~ {{ modeSettings.tierA_min - 1 }}</span>
          </div>
          <div class="tier-cfg-item" style="margin-bottom: 6px;">
            <span class="tier-pill tier-C" style="width: 78px; text-align: center;">C級慢銷</span>
            <span>≥</span>
            <el-input-number v-model="modeSettings.tierC_min" :controls="false" :min="1" size="mini" style="width: 72px;" />
            <span class="text-dim">~ {{ modeSettings.tierB_min - 1 }}</span>
          </div>
          <div class="tier-cfg-item">
            <span class="tier-pill tier-D" style="width: 78px; text-align: center;">D級滯銷</span>
            <span class="text-dim">= 0 件/月</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 分頁 2：關鍵座標節點（獨立寬敞分頁，含清楚欄位單位與跨區傳送點） -->
    <div v-show="activeSubTab === 'WAYPOINTS'" class="panel-card" style="flex: 1; min-height: 0;">
      <div class="panel-head row-between">
        <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
          <span>📍 關鍵座標節點管理（共 {{ (modeSettings.waypoint_nodes || []).length }} 個點位）</span>
          <el-radio-group v-model="modeSettings.route_calc_mode" size="mini">
            <el-radio-button label="TRIP">出發➔儲位➔出貨</el-radio-button>
            <el-radio-button label="LOOP">含返回出發地一圈</el-radio-button>
          </el-radio-group>
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          <el-select v-model="wpTypeFilter" size="mini" style="width: 135px;">
            <el-option label="全部類型" value="ALL" />
            <el-option label="🚩 出發地" value="START" />
            <el-option label="🏁 小線出貨" value="PACK_SMALL" />
            <el-option label="📦 大線出貨" value="PACK_LARGE" />
            <el-option label="📥 集貨場地" value="STAGING" />
            <el-option label="🛗 電梯點位" value="ELEVATOR" />
            <el-option label="🚪 跨區傳送點" value="PORTAL" />
          </el-select>
          <el-input v-model="wpKeyword" size="mini" placeholder="搜尋點位名稱/分區..." style="width: 170px;" clearable />
          <el-button size="mini" type="primary" icon="el-icon-plus" @click="addWaypointNode">新增節點</el-button>
        </div>
      </div>

      <div class="table-scroll">
        <table class="dark-table">
          <thead>
            <tr>
              <th style="width: 55px;">序號</th>
              <th style="width: 150px;">點位類型</th>
              <th>點位名稱</th>
              <th style="width: 160px;">所屬分區</th>
              <th style="width: 120px;">X 座標 (m)</th>
              <th style="width: 120px;">Y 座標 (m)</th>
              <th style="width: 130px;">停留作業 (秒)</th>
              <th style="width: 75px;">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="filteredWaypoints.length === 0">
              <td colspan="8" class="empty-td">目前沒有符合篩選條件的關鍵座標節點</td>
            </tr>
            <tr v-for="(wp, wIdx) in filteredWaypoints" :key="wp.id || wIdx">
              <td>{{ wIdx + 1 }}</td>
              <td>
                <el-select v-model="wp.type" size="mini" style="width: 132px;">
                  <el-option label="🚩 出發地" value="START" />
                  <el-option label="🏁 小線出貨" value="PACK_SMALL" />
                  <el-option label="📦 大線出貨" value="PACK_LARGE" />
                  <el-option label="📥 集貨場地" value="STAGING" />
                  <el-option label="🛗 電梯點位" value="ELEVATOR" />
                  <el-option label="🚪 跨區傳送點" value="PORTAL" />
                </el-select>
              </td>
              <td>
                <el-input v-model="wp.name" size="mini" placeholder="請輸入點位名稱" />
              </td>
              <td>
                <el-select v-model="wp.zoneId" size="mini" placeholder="分區" style="width: 100%;" @change="onWaypointZoneChange(wp)">
                  <el-option v-for="z in allZoneOptions" :key="z.zoneId" :label="z.label" :value="z.zoneId" />
                </el-select>
              </td>
              <td>
                <div class="unit-input-wrap">
                  <el-input-number v-model="wp.x" :controls="false" :min="0" :max="250" :precision="1" size="mini" style="width: 72px;" />
                  <span class="unit-tag">m</span>
                </div>
              </td>
              <td>
                <div class="unit-input-wrap">
                  <el-input-number v-model="wp.y" :controls="false" :min="0" :max="250" :precision="1" size="mini" style="width: 72px;" />
                  <span class="unit-tag">m</span>
                </div>
              </td>
              <td>
                <div class="unit-input-wrap">
                  <el-input-number v-model="wp.dwellSec" :controls="false" :min="0" :max="600" size="mini" style="width: 72px;" />
                  <span class="unit-tag">秒</span>
                </div>
              </td>
              <td>
                <button type="button" class="del-rule-btn" @click="removeWaypointByObj(wp)">刪除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 分頁 3：商品ID**區 專區管理（整頁寬敞操作） -->
    <div v-show="activeSubTab === 'SKU_GROUPS'" class="panel-card" style="flex: 1; min-height: 0;">
      <div class="panel-head row-between">
        <span>🏷️ 第二順位｜「商品ID**區」專區管理（共 {{ (modeSettings.sku_groups || []).length }} 區）</span>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          <el-button size="mini" type="info" plain icon="el-icon-download" @click="exportSkuGroupTemplate">下載範本</el-button>
          <el-button size="mini" type="success" plain icon="el-icon-document" @click="exportAllSkuGroups">匯出目前專區</el-button>
          <el-button size="mini" type="warning" icon="el-icon-upload2" @click="triggerSkuGroupImport">匯入清單</el-button>
          <el-button size="mini" type="primary" icon="el-icon-plus" @click="addNewSkuGroup">新增專區</el-button>
        </div>
      </div>

      <div class="sku-group-workspace">
        <div class="sku-group-list">
          <div
            v-for="(grp, gIdx) in modeSettings.sku_groups"
            :key="gIdx"
            class="sku-group-item"
            :class="{ active: activeSkuGroupIdx === gIdx }"
            @click="selectGroup(gIdx)"
          >
            <div class="font-bold" style="font-size: 13px;">{{ grp.name }}</div>
            <div class="text-dim" style="font-size: 11px;">已綁定 {{ (grp.skus || []).length }} 個商品</div>
          </div>
        </div>

        <div v-if="currentSkuGroup" class="sku-group-editor">
          <div class="row-between" style="margin-bottom: 10px;">
            <div style="display: flex; align-items: center; gap: 8px; flex: 1;">
              <span class="font-bold text-blue" style="white-space: nowrap;">專區名稱：</span>
              <el-input v-model="currentSkuGroup.name" size="mini" style="max-width: 260px;" placeholder="例如：商品ID貴重區" />
            </div>
            <el-button size="mini" type="danger" plain @click="deleteCurrentSkuGroup">刪除此專區</el-button>
          </div>

          <div class="batch-paste-box">
            <div class="row-between" style="margin-bottom: 6px;">
              <label class="m-lbl" style="margin: 0;">📋 批次貼上商品ID（可從 Excel 直接複製整欄貼上，支援換行 / 逗號 / 空白分隔）：</label>
              <el-button size="mini" type="primary" icon="el-icon-plus" @click="appendPastedSkus">加入【{{ currentSkuGroup.name }}】</el-button>
            </div>
            <el-input
              v-model="batchPasteText"
              type="textarea"
              :rows="3"
              placeholder="請貼上多筆商品ID，例如：&#10;DSAE8V-A71933364-000&#10;DAAA01-123456789-001"
            />
          </div>

          <div class="row-between" style="margin: 10px 0 6px;">
            <span class="text-dim" style="font-size: 12px;">
              目前已納入【{{ currentSkuGroup.name }}】的商品明細（共 <strong>{{ (currentSkuGroup.skus || []).length }}</strong> 筆）：
            </span>
            <div style="display: flex; align-items: center; gap: 8px;">
              <el-input v-model="skuFilterKeyword" size="mini" placeholder="篩選本區商品ID或名稱..." style="width: 190px;" clearable />
              <el-button
                v-if="(currentSkuGroup.skus || []).length > 0"
                size="mini"
                type="text"
                class="text-red"
                @click="clearCurrentGroupSkus"
              >
                清空本區商品
              </el-button>
            </div>
          </div>

          <div class="table-scroll" style="border: 1px solid #334155; border-radius: 6px;">
            <table class="dark-table">
              <thead>
                <tr>
                  <th style="width: 55px;">序號</th>
                  <th style="width: 185px;">商品ID</th>
                  <th>商品名稱（自動帶出）</th>
                  <th style="width: 70px;">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="filteredGroupSkus.length === 0">
                  <td colspan="4" class="empty-td">
                    {{ (currentSkuGroup.skus || []).length === 0 ? '尚未加入任何商品ID，可由上方批次貼上或點選「匯入清單」' : '查無符合關鍵字的商品' }}
                  </td>
                </tr>
                <tr v-for="(skuId, sIdx) in filteredGroupSkus.slice(0, 500)" :key="skuId">
                  <td>{{ sIdx + 1 }}</td>
                  <td class="text-blue font-bold">{{ skuId }}</td>
                  <td class="text-left">{{ getSkuNameById(skuId) }}</td>
                  <td><button type="button" class="del-rule-btn" @click="removeSkuFromCurrentGroup(skuId)">移除</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ElMessage, ElMessageBox } from 'element-plus'
import * as XLSX from 'xlsx'
import { FLOOR_MODULES } from '../utils/floorLayoutData.js'

const DEFAULT_SLOT_WIDTH_CM_MAP = {
  'AGV層架': 90,
  'AGV層架-紙抽': 45,
  '重型層架': 120,
  '重型層架-低': 120,
  '中型層架(格)': 60,
  '小藍格': 30,
  '落地儲位': 120,
  '鐵櫃': 90
}

export default {
  name: 'StorageSettingsTab',
  props: {
    modeSettings: { type: Object, required: true },
    skus: { type: Array, default: () => [] }
  },
  emits: ['save'],
  data() {
    return {
      activeSubTab: 'PARAMS',
      activeSkuGroupIdx: 0,
      batchPasteText: '',
      skuFilterKeyword: '',
      wpTypeFilter: 'ALL',
      wpKeyword: '',
      slotWidthTypes: Object.keys(DEFAULT_SLOT_WIDTH_CM_MAP)
    }
  },
  watch: {
    modeSettings: {
      immediate: true,
      handler(ms) {
        if (!ms) return
        if (!ms.slot_numbering_dir) ms.slot_numbering_dir = 'E_TO_W'
        if (!ms.slot_width_cm_map || typeof ms.slot_width_cm_map !== 'object') {
          ms.slot_width_cm_map = { ...DEFAULT_SLOT_WIDTH_CM_MAP }
        } else {
          Object.entries(DEFAULT_SLOT_WIDTH_CM_MAP).forEach(([k, v]) => {
            if (ms.slot_width_cm_map[k] === undefined || ms.slot_width_cm_map[k] === null) {
              ms.slot_width_cm_map[k] = v
            }
          })
        }
      }
    }
  },
  computed: {
    allZoneOptions() {
      const list = []
      Object.entries(FLOOR_MODULES).forEach(([fl, mod]) => {
        ;(mod.zones || []).forEach(z => {
          if (!z.id.endsWith('-STORAGE')) {
            list.push({ zoneId: z.id, floor: z.ruleFloor || fl, label: `${fl} ${z.label.replace(/\s*\(.*?\)/, '')}` })
          }
        })
      })
      return list
    },
    filteredWaypoints() {
      const list = this.modeSettings.waypoint_nodes || []
      const kw = (this.wpKeyword || '').trim().toLowerCase()
      return list.filter(wp => {
        const okType = this.wpTypeFilter === 'ALL' || wp.type === this.wpTypeFilter
        const okKw = !kw ||
          String(wp.name || '').toLowerCase().includes(kw) ||
          String(wp.zoneId || '').toLowerCase().includes(kw)
        return okType && okKw
      })
    },
    currentSkuGroup() {
      const list = this.modeSettings.sku_groups || []
      return list[this.activeSkuGroupIdx] || list[0] || null
    },
    skuNameMap() {
      const map = new Map()
      ;(this.skus || []).forEach(s => { if (s && s.sku_id) map.set(s.sku_id, s.sku_name || '') })
      return map
    },
    filteredGroupSkus() {
      if (!this.currentSkuGroup) return []
      const list = this.currentSkuGroup.skus || []
      const kw = this.skuFilterKeyword.trim().toLowerCase()
      if (!kw) return list
      return list.filter(id => id.toLowerCase().includes(kw) || (this.skuNameMap.get(id) || '').toLowerCase().includes(kw))
    }
  },
  methods: {
    addWaypointNode() {
      if (!Array.isArray(this.modeSettings.waypoint_nodes)) this.modeSettings.waypoint_nodes = []
      this.modeSettings.waypoint_nodes.push({
        id: `wp_${Date.now()}`, type: 'PORTAL', name: `跨區傳送點 #${this.modeSettings.waypoint_nodes.length + 1}`,
        floor: '7F', zoneId: '7F-B', x: 30.0, y: 30.0, dwellSec: 10
      })
    },
    removeWaypointByObj(wp) {
      const idx = (this.modeSettings.waypoint_nodes || []).indexOf(wp)
      if (idx !== -1) this.modeSettings.waypoint_nodes.splice(idx, 1)
    },
    onWaypointZoneChange(wp) {
      const found = this.allZoneOptions.find(z => z.zoneId === wp.zoneId)
      if (found) wp.floor = found.floor
    },
    resetMotionDefaults() {
      this.modeSettings.walk_speed_mps = 1.1; this.modeSettings.pick_sec_per_item = 12
      this.modeSettings.elev_sec_7F = 0; this.modeSettings.elev_sec_6F = 135; this.modeSettings.elev_sec_8F = 135
      this.modeSettings.elev_sec_4F = 225; this.modeSettings.elev_sec_3F = 270; this.modeSettings.elev_sec_2F = 315; this.modeSettings.elev_sec_1F = 360
      ElMessage.info('已還原為預設步行速度與電梯秒數，請記得點擊「儲存所有參數並重算」')
    },
    resetMotionTierDefaults() {
      this.modeSettings.tier_t1_max = 60; this.modeSettings.tier_t2_max = 120; this.modeSettings.tier_t3_max = 180
      ElMessage.info('已還原為預設 T1~T4 黃金區分級秒數（60 / 120 / 180），請記得點擊「儲存所有參數並重算」')
    },
    resetPickKeepDefaults() {
      this.modeSettings.pick_keep_mode_t1 = 'DAYS'; this.modeSettings.pick_keep_val_t1 = 14
      this.modeSettings.pick_keep_mode_t2 = 'DAYS'; this.modeSettings.pick_keep_val_t2 = 7
      this.modeSettings.pick_keep_mode_t3 = 'DAYS'; this.modeSettings.pick_keep_val_t3 = 3
      this.modeSettings.pick_keep_mode_t4 = 'PCS'; this.modeSettings.pick_keep_val_t4 = 2
      ElMessage.info('已還原為預設撿貨區保留量（T1:14天 / T2:7天 / T3:3天 / T4:2PCS），請記得儲存')
    },
    resetSlotWidthDefaults() {
      this.modeSettings.slot_numbering_dir = 'E_TO_W'
      this.modeSettings.slot_width_cm_map = { ...DEFAULT_SLOT_WIDTH_CM_MAP }
      ElMessage.info('已還原為預設單格寬度與由東向西 (E→W) 遞增，請記得儲存')
    },
    selectGroup(idx) { this.activeSkuGroupIdx = idx; this.skuFilterKeyword = '' },
    getSkuNameById(skuId) { return this.skuNameMap.get(skuId) || '（尚未在目前庫存檔中，儲存後仍會自動套用稽核）' },
    appendPastedSkus() {
      if (!this.currentSkuGroup) return
      const tokens = String(this.batchPasteText || '').split(/[\r\n,\t\s;；]+/).map(s => s.trim()).filter(Boolean)
      if (tokens.length === 0) return ElMessage.warning('請先在上方輸入框貼上至少一筆商品ID！')
      if (!Array.isArray(this.currentSkuGroup.skus)) this.currentSkuGroup.skus = []
      const existing = new Set(this.currentSkuGroup.skus)
      let addedCount = 0
      tokens.forEach(sku => { if (!existing.has(sku)) { existing.add(sku); this.currentSkuGroup.skus.push(sku); addedCount++ } })
      this.batchPasteText = ''
      ElMessage.success(`已新增 ${addedCount} 筆商品ID至【${this.currentSkuGroup.name}】，請記得點擊「儲存所有參數並重算」！`)
    },
    addNewSkuGroup() {
      const idx = (this.modeSettings.sku_groups || []).length + 1
      if (!Array.isArray(this.modeSettings.sku_groups)) this.modeSettings.sku_groups = []
      this.modeSettings.sku_groups.push({ name: `商品ID自訂區${idx}`, skus: [] })
      this.activeSkuGroupIdx = this.modeSettings.sku_groups.length - 1
      this.skuFilterKeyword = ''
    },
    deleteCurrentSkuGroup() {
      if (!this.currentSkuGroup) return
      ElMessageBox.confirm(`確定要刪除專區「${this.currentSkuGroup.name}」嗎？`, '刪除專區確認', { confirmButtonText: '確定刪除', cancelButtonText: '取消', type: 'warning' })
        .then(() => { this.modeSettings.sku_groups.splice(this.activeSkuGroupIdx, 1); this.activeSkuGroupIdx = Math.max(0, this.activeSkuGroupIdx - 1) }).catch(() => {})
    },
    clearCurrentGroupSkus() {
      if (!this.currentSkuGroup) return
      ElMessageBox.confirm(`確定要清空【${this.currentSkuGroup.name}】的所有商品ID嗎？`, '清空確認', { confirmButtonText: '確定清空', cancelButtonText: '取消', type: 'warning' })
        .then(() => { this.currentSkuGroup.skus = [] }).catch(() => {})
    },
    removeSkuFromCurrentGroup(skuId) {
      if (!this.currentSkuGroup) return
      this.currentSkuGroup.skus = (this.currentSkuGroup.skus || []).filter(id => id !== skuId)
    },
    exportSkuGroupTemplate() {
      const rows = [['專區名稱(必填)', '商品ID(必填)', '商品名稱(選填參考)'], ['商品ID貴重區', '示例商品ID001', '範例商品名稱'], ['商品ID溫度區', '示例商品ID002', '範例商品名稱']]
      const ws = XLSX.utils.aoa_to_sheet(rows), wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '商品ID專區匯入範本')
      XLSX.writeFile(wb, '商品ID專區匯入範本.xlsx')
    },
    exportAllSkuGroups() {
      const rows = [['專區名稱(必填)', '商品ID(必填)', '商品名稱(選填參考)']]
      ;(this.modeSettings.sku_groups || []).forEach(grp => {
        if (!grp.skus || grp.skus.length === 0) rows.push([grp.name, '', ''])
        else grp.skus.forEach(skuId => rows.push([grp.name, skuId, this.skuNameMap.get(skuId) || '']))
      })
      const ws = XLSX.utils.aoa_to_sheet(rows), wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, '商品ID專區設定')
      XLSX.writeFile(wb, `商品ID專區設定備份_${new Date().toISOString().slice(0, 10)}.xlsx`)
      ElMessage.success('🎉 已匯出目前所有商品ID專區設定！')
    },
    triggerSkuGroupImport() {
      if (this.$refs.skuGroupImportInput) { this.$refs.skuGroupImportInput.value = ''; this.$refs.skuGroupImportInput.click() }
    },
    async handleSkuGroupImport(e) {
      const file = e.target.files?.[0]; if (!file) return
      try {
        const buf = await file.arrayBuffer(), wb = XLSX.read(buf, { type: 'array' })
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
        if (rows.length === 0) throw new Error('檔案內容為空')
        if (!Array.isArray(this.modeSettings.sku_groups)) this.modeSettings.sku_groups = []
        let importedCnt = 0
        rows.forEach(row => {
          const sku = String(row['商品ID(必填)'] || row['商品ID'] || row['sku_id'] || '').trim(); if (!sku) return
          const groupName = String(row['專區名稱(必填)'] || row['專區名稱'] || row['區域名稱'] || (this.currentSkuGroup ? this.currentSkuGroup.name : '商品ID貴重區')).trim()
          let targetGrp = this.modeSettings.sku_groups.find(g => g.name === groupName)
          if (!targetGrp) { targetGrp = { name: groupName, skus: [] }; this.modeSettings.sku_groups.push(targetGrp) }
          if (!targetGrp.skus.includes(sku)) { targetGrp.skus.push(sku); importedCnt++ }
        })
        ElMessage.success(`🎉 已匯入 ${importedCnt} 筆新商品ID至專區，請記得點擊「儲存所有參數並重算」！`)
      } catch (err) { ElMessage.error('匯入商品ID清單失敗：' + err.message) }
    }
  }
}
</script>

<style scoped>
.tab-content { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
.settings-top-bar { display: flex; justify-content: space-between; align-items: center; background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 6px 12px; flex-shrink: 0; }
.sub-tabs { display: inline-flex; background: #0f172a; padding: 3px; border-radius: 6px; border: 1px solid #334155; gap: 4px; flex-wrap: wrap; }
.sub-tab-btn { background: transparent; border: none; color: #cbd5e1; font-size: 12.5px; font-weight: bold; padding: 5px 14px; border-radius: 5px; cursor: pointer; }
.sub-tab-btn.active { background: #2563eb; color: #ffffff; }

.params-grid-2 { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; overflow: hidden; }
.params-col { display: flex; flex-direction: column; gap: 10px; min-height: 0; overflow-y: auto; }

.panel-card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; display: flex; flex-direction: column; overflow: hidden; }
.panel-head { background: #0f172a; padding: 7px 12px; font-size: 13px; font-weight: bold; border-bottom: 1px solid #334155; flex-shrink: 0; }
.row-between { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.section-box { background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 10px 12px; }
.motion-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 7px 14px; }
.motion-field { display: flex; align-items: center; justify-content: space-between; gap: 4px; font-size: 12px; color: #e2e8f0; }
.mf-lbl { white-space: nowrap; }
.tier-cfg-item { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #f8fafc; flex-wrap: wrap; }
.health-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.health-ok { background: rgba(74, 222, 128, 0.16); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.4); }
.health-low { background: rgba(56, 189, 248, 0.16); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
.health-tight { background: rgba(250, 204, 21, 0.18); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.45); }
.health-overload { background: rgba(239, 68, 68, 0.22); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5); }

.unit-input-wrap { display: inline-flex; align-items: center; gap: 4px; justify-content: center; }
.unit-tag { font-size: 11px; color: #94a3b8; font-weight: bold; min-width: 14px; text-align: left; }

.sku-group-workspace { flex: 1; min-height: 0; display: grid; grid-template-columns: 210px 1fr; }
.sku-group-list { background: #0f172a; border-right: 1px solid #334155; padding: 8px; display: flex; flex-direction: column; gap: 6px; overflow-y: auto; }
.sku-group-item { padding: 9px 10px; border-radius: 6px; border: 1px solid #334155; background: #1e293b; cursor: pointer; }
.sku-group-item:hover { border-color: #38bdf8; }
.sku-group-item.active { background: rgba(37, 99, 235, 0.25); border-color: #38bdf8; color: #ffffff; }
.sku-group-editor { padding: 12px; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.batch-paste-box { background: #0f172a; border: 1px solid #334155; border-radius: 6px; padding: 8px 10px; flex-shrink: 0; }
.m-lbl { display: block; font-size: 12px; font-weight: bold; color: #cbd5e1; margin-bottom: 4px; }
.table-scroll { flex: 1; overflow: auto; }
.dark-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dark-table th { position: sticky; top: 0; z-index: 10; background: #0f172a; color: #cbd5e1; padding: 8px 6px; border-bottom: 1px solid #475569; border-right: 1px solid #334155; white-space: nowrap; }
.dark-table td { padding: 6px 8px; border-bottom: 1px solid #334155; border-right: 1px solid #334155; text-align: center; }
.dark-table tbody tr:hover td { background: rgba(56, 189, 248, 0.08); }
.text-left { text-align: left !important; }
.empty-td { padding: 30px !important; color: #94a3b8; }
.del-rule-btn { background: transparent; border: 1px solid #475569; color: #f87171; border-radius: 4px; padding: 2px 7px; font-size: 11px; cursor: pointer; }
.del-rule-btn:hover { background: rgba(248, 113, 113, 0.15); border-color: #f87171; }
.tier-pill { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; }
.tier-A { background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); }
.tier-B { background: rgba(250, 204, 21, 0.2); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.4); }
.tier-C { background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
.tier-D { background: rgba(148, 163, 184, 0.2); color: #94a3b8; border: 1px solid rgba(148, 163, 184, 0.4); }
.text-blue { color: #38bdf8; } .text-green { color: #4ade80; } .text-yellow { color: #facc15; } .text-red { color: #f87171; } .text-dim { color: #94a3b8; } .font-bold { font-weight: bold; }
</style>