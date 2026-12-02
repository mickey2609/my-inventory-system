<!-- frontend/src/views/StaffCompetency.vue -->
<template>
  <div class="staff-competency-dark-page">
    <input
      type="file"
      ref="excelInput"
      style="display: none;"
      accept=".xlsx, .xls, .csv"
      @change="handleExcelImport"
    />

    <!-- 1. 頂部控制列 -->
    <div class="control-header-panel">
      <!-- 第一排：左上倉別頁籤 + 中間 KPI + 記名備份快照切換 + 右上角地端同步 -->
      <div class="top-row">
        <div class="wh-tabs-group">
          <button
            type="button"
            v-for="wh in warehouses"
            :key="wh"
            class="wh-tab-btn"
            :class="{ active: currentWarehouse === wh }"
            @click="switchWarehouse(wh)"
          >
            <span>{{ getWhIcon(wh) }} {{ wh }}</span>
            <span class="wh-count-badge">{{ (activeDataSource[wh]?.employees || []).length }}</span>
            <span
              v-if="!viewingSnapshotId && overdueCountByWh[wh] > 0"
              class="overdue-dot"
              :title="`有 ${overdueCountByWh[wh]} 位逾 30 天未更新`"
            ></span>
          </button>

          <button
            v-if="!viewingSnapshotId"
            type="button"
            class="wh-tab-btn overdue-filter-btn"
            :class="{ 'overdue-active': updateStatusFilter === 'overdue' }"
            @click="toggleFilterOverdueOnly"
          >
            🔔 逾30天未更新
            <span class="overdue-pill">{{ currentOverdueCount }}</span>
          </button>
        </div>

        <div class="kpi-strip">
          <div class="kpi-chip">
            <span class="k-lbl">總人數</span>
            <span class="k-val text-blue">{{ currentEmployees.length }} 人</span>
          </div>
          <div class="kpi-chip">
            <span class="k-lbl">能力項數</span>
            <span class="k-val text-purple">{{ currentSkills.length }} 項</span>
          </div>
          <div class="kpi-chip" :title="`目前篩選名單 (${filteredRows.length} 人) 之平均完成率`">
            <span class="k-lbl">該組平均掌握度</span>
            <span class="k-val text-cyan">{{ filteredGroupMasteryPct }}%</span>
          </div>
          <div class="kpi-chip" title="全倉所有人員跨全倉所有項目的整體平均完成率">
            <span class="k-lbl">全倉平均掌握度</span>
            <span class="k-val text-green">{{ avgMasteryPct }}%</span>
          </div>
          <div v-if="!viewingSnapshotId" class="kpi-chip clickable" @click="toggleFilterOverdueOnly">
            <span class="k-lbl text-red">逾1月未更</span>
            <span class="k-val text-red">{{ currentOverdueCount }} 人</span>
          </div>
        </div>

        <!-- 記名分組備份快照檢視下拉 -->
        <div class="snapshot-bar">
          <span class="text-dim" style="font-size: 12px;">📅 備份紀錄：</span>
          <el-select
            v-model="viewingSnapshotId"
            size="mini"
            style="width: 250px;"
            @change="onSnapshotSelectChange"
          >
            <el-option label="🟢 目前即時線上資料（可編輯）" :value="null" />
            <el-option
              v-for="sn in visibleSnapshotsList"
              :key="sn.id"
              :label="`📸 ${sn.snapshot_name}`"
              :value="sn.id"
            />
          </el-select>
        </div>

        <!-- 右上角：地端已同步狀態標籤 -->
        <span class="sync-badge top-right-sync" :class="`sync-${syncState}`">{{ syncStatusText }}</span>
      </div>

      <!-- 歷史快照檢視與分組還原橫幅 -->
      <div v-if="viewingSnapshotId" class="snapshot-mode-banner">
        <span>
          🕰️ 正在檢視備份快照（<strong>唯讀模式</strong>）：<strong>{{ currentSnapshotTitle }}</strong>
        </span>
        <div style="display: flex; gap: 8px; align-items: center;">
          <el-button
            v-if="staffGroupFilter !== 'all' && canEditStaffGroup(staffGroupFilter)"
            size="mini"
            type="warning"
            @click="restoreGroupFromSnapshot(staffGroupFilter)"
          >
            ↩️ 還原【{{ staffGroupFilter }}】可管人員至此備份
          </el-button>
          <el-button size="mini" type="primary" @click="viewingSnapshotId = null; onSnapshotSelectChange(null)">
            返回目前即時資料
          </el-button>
        </div>
      </div>

      <!-- 第二排：左側功能按鈕群 + 同一排右側「逾 30 天未更新」警告橫幅 -->
      <div v-else class="second-action-row">
        <div class="action-btns-left">
          <el-button size="mini" type="warning" icon="el-icon-plus" @click="openAddEmployeeModal">新增人員</el-button>
          <el-button v-if="isStrictlySysAdmin" size="mini" type="info" plain icon="el-icon-setting" @click="openManageSkillsModal">管理項目</el-button>
          <el-button
            v-if="canImport"
            size="mini"
            type="success"
            icon="el-icon-upload2"
            @click="triggerExcelPicker"
            title="最高管理員可匯入「主檔」或「各組檔」；現場幹部可匯入所屬組別與班別的「組檔」"
          >
            匯入 Excel
          </el-button>
          <el-button
            v-if="canExport"
            size="mini"
            type="primary"
            icon="el-icon-download"
            @click="exportToExcel"
          >
            匯出 Excel
          </el-button>
          <el-button
            size="mini"
            type="warning"
            plain
            @click="createManualSnapshot"
            :title="`將以「${currentOperatorDisplay}」名義獨立備份您負責的組別，不影響他組`"
          >
            📸 立即備份{{ backupButtonScopeSuffix }}
          </el-button>
          <el-button
            size="mini"
            type="danger"
            @click="openAiWorkforceModal"
          >
            🤖 AI 人力值分析報表
          </el-button>
          <el-button size="mini" type="info" icon="el-icon-refresh" @click="resetWarehouseSkillsToLatest">重新整理</el-button>
        </div>

        <div v-if="currentOverdueCount > 0" class="overdue-banner-inline">
          <span class="overdue-txt">
            ⚠️ <strong>【{{ currentWarehouse }}】</strong>目前共有 <strong>{{ currentOverdueCount }}</strong> 位人員超過 1 個月（30 天）尚未更新能力紀錄！
          </span>
          <el-button size="mini" type="danger" plain @click="toggleFilterOverdueOnly">
            {{ updateStatusFilter === 'overdue' ? '顯示全部人員' : `只顯示逾 30 天未更新 (${currentOverdueCount}人)` }}
          </el-button>
        </div>
      </div>

      <!-- 第三排：全下拉選單篩選與搜尋列 -->
      <div class="filter-row">
        <el-input
          v-model="searchTerm"
          size="mini"
          placeholder="🔍 搜尋員編 / 姓名 / 備註..."
          style="width: 165px;"
          clearable
          @input="changePage(1)"
        />

        <el-select
          v-model="staffGroupFilter"
          size="mini"
          style="width: 150px;"
          @change="onStaffGroupChange"
        >
          <el-option :label="`全部人員組別 (${currentEmployees.length}人)`" value="all" />
          <el-option
            v-for="(cnt, grp) in staffGroupCounts"
            :key="grp"
            :label="`${grp} (${cnt}人)${canEditStaffGroup(grp) ? '' : ' 🔒'}`"
            :value="grp"
          />
        </el-select>

        <el-select v-model="shiftFilter" size="mini" style="width: 125px;" @change="changePage(1)">
          <el-option :label="`全部班別 (${totalFilteredInSelectedGroup}人)`" value="all" />
          <el-option
            v-for="(cnt, sh) in shiftCounts"
            :key="sh"
            :label="`${sh} (${cnt}人)${canEditShift(sh) ? '' : ' 🔒'}`"
            :value="sh"
          />
        </el-select>

        <el-select v-model="jobTitleFilter" size="mini" style="width: 112px;" @change="changePage(1)">
          <el-option label="全部職務" value="all" />
          <el-option label="現場人員" value="現場人員" />
          <el-option label="幹部" value="幹部" />
        </el-select>

        <el-select
          v-model="groupFilter"
          size="mini"
          style="width: 165px;"
          placeholder="選擇能力項目"
          @change="onSkillGroupChange"
        >
          <el-option :label="`全部能力項目 (${currentSkills.length}項)`" value="all" />
          <el-option
            v-for="g in orderedSkillGroups"
            :key="g"
            :label="`${g} (${skillGroupCounts[g] || 0}項)`"
            :value="g"
          />
        </el-select>

        <el-select
          v-model="skillTypeFilter"
          size="mini"
          style="width: 115px;"
          @change="resetFocus"
        >
          <el-option label="全部性質" value="all" />
          <el-option label="現場能力" value="field" />
          <el-option label="異動單人員" value="special" />
          <el-option label="幹部能力" value="cadre" />
        </el-select>

        <el-select v-model="updateStatusFilter" size="mini" style="width: 145px;" @change="changePage(1)">
          <el-option label="全部更新狀態" value="all" />
          <el-option label="逾 30 天未更新 / 未建檔" value="overdue" />
          <el-option label="30 天內已更新" value="fresh" />
        </el-select>

        <el-select v-model="sortBy" size="mini" style="width: 145px;" @change="sortSnapshotVersion++; changePage(1)">
          <el-option label="預設順序" value="default" />
          <el-option label="同組同職排名優先" value="roleRankAsc" />
          <el-option label="組內掌握度排名優先" value="groupRankAsc" />
          <el-option label="綜合戰力分高到低" value="powerDesc" />
          <el-option label="總分高到低" value="rankAsc" />
          <el-option label="總分低到高" value="rankDesc" />
          <el-option label="最久未更新優先" value="staleFirst" />
          <el-option label="員編順序" value="idAsc" />
        </el-select>

        <el-select v-model="pageSize" size="mini" style="width: 100px;" @change="changePage(1)">
          <el-option label="每頁 50 筆" :value="50" />
          <el-option label="每頁 100 筆" :value="100" />
          <el-option label="每頁 200 筆" :value="200" />
          <el-option label="每頁 500 筆" :value="500" />
        </el-select>

        <div class="kbd-guide">
          <span v-if="!isFullAccessAdmin" class="perm-scope-pill">
            🔑 可編輯範圍：<strong>{{ myEditableScopeLabel }}</strong>
          </span>
          <span v-else>🖱️ <strong>按住左鍵拖曳</strong>批量勾選 ｜ ⌨️ <kbd>↑↓←→</kbd>+<kbd>Space</kbd></span>
          <span v-if="activeCellText" class="active-cell-lbl">{{ activeCellText }}</span>
        </div>
      </div>
    </div>

    <!-- 2. 主能力矩陣表格區 -->
    <div class="matrix-wrapper" v-loading="loading">
      <div
        class="table-scroll-container"
        ref="tableScrollContainer"
        tabindex="0"
        @keydown="handleMatrixKeydown"
      >
        <table class="competency-table" :class="{ 'info-expanded': expandStaffInfo }">
          <thead>
            <tr>
              <!-- 第一區：人員資訊（預設精簡 3 欄，點擊按鈕展開全部 7 欄） -->
              <th v-if="expandStaffInfo" rowspan="2" class="sticky-col-1 th-base">所屬組別</th>
              <th v-if="expandStaffInfo" rowspan="2" class="sticky-col-2 th-base">班別</th>
              <th rowspan="2" :class="expandStaffInfo ? 'sticky-col-3' : 'sticky-compact-1'" class="th-base">員編</th>
              <th rowspan="2" :class="expandStaffInfo ? 'sticky-col-4' : 'sticky-compact-2'" class="th-base">姓名</th>
              <th v-if="expandStaffInfo" rowspan="2" class="sticky-col-5 th-base">職務</th>
              <th
                rowspan="2"
                :class="[expandStaffInfo ? 'sticky-col-6' : 'sticky-compact-3', !expandStaffInfo ? 'sticky-right-edge' : '']"
                class="th-base"
                title="點擊右側按鈕可展開／隱藏「組別、班別、職務、全能進度」"
              >
                <div class="th-toggle-wrap">
                  <span>該組進度</span>
                  <button
                    type="button"
                    class="section-toggle-btn"
                    :title="expandStaffInfo ? '隱藏人員詳細資訊' : '展開組別、班別、職務、全能進度'"
                    @click.stop="expandStaffInfo = !expandStaffInfo"
                  >
                    {{ expandStaffInfo ? '◀ 收合' : '▶ 詳細' }}
                  </button>
                </div>
              </th>
              <th
                v-if="expandStaffInfo"
                rowspan="2"
                class="sticky-col-7 sticky-right-edge th-base"
                title="計算全倉所有工作項目的完成比例"
              >
                全能進度
              </th>

              <!-- 第二區：能力表介面 -->
              <th
                v-for="(seg, idx) in mergedHeaderSegments"
                :key="'seg_' + idx"
                :colspan="seg.count"
                class="th-merged-group"
                :class="`th-sub-${seg.type}`"
              >
                {{ seg.mergedTitle }} ({{ seg.count }})
              </th>

              <!-- 第三區：總分、三方案多維度排名、狀態、更新時間、操作 -->
              <th v-if="expandSummaryCols" rowspan="2" class="th-sum-field border-left-heavy">現場</th>
              <th v-if="expandSummaryCols" rowspan="2" class="th-sum-special">異動</th>
              <th v-if="expandSummaryCols" rowspan="2" class="th-sum-cadre">幹部</th>
              <th rowspan="2" class="th-sum-total" :class="{ 'border-left-heavy': !expandSummaryCols }">
                <div class="th-toggle-wrap">
                  <span>總分</span>
                  <button
                    type="button"
                    class="section-toggle-btn btn-sum-toggle"
                    :title="expandSummaryCols ? '收合細項分數、三維排名與備註更新欄' : '展開現場/異動/幹部細項、組內/同職/戰力三維排名、備註與更新時間'"
                    @click.stop="expandSummaryCols = !expandSummaryCols"
                  >
                    {{ expandSummaryCols ? '◀ 收合' : '▶ 明細' }}
                  </button>
                </div>
              </th>

              <!-- 收合時：顯示「同職排名」單欄（Hover 顯示三方案完整成績） -->
              <th
                v-if="!expandSummaryCols"
                rowspan="2"
                class="th-base"
                style="width: 72px; min-width: 72px;"
                title="預設顯示「同組同職排名」（避免各組項目數不同與幹部/現場基準差異），展開明細可同時檢視三種排名"
              >
                同職排名
              </th>

              <!-- 展開時：同時呈現方案 A（組內排名）、方案 C（同職排名）、方案 B（綜合戰力分） -->
              <th
                v-if="expandSummaryCols"
                rowspan="2"
                class="th-rank-group"
                title="【方案A】依「該組掌握度%」在所屬組別內排名（拉平各組題數差異，同分比跨組總分）"
              >
                組內排名
              </th>
              <th
                v-if="expandSummaryCols"
                rowspan="2"
                class="th-rank-role"
                title="【方案C】同組且同職務（現場比現場、幹部比幹部）之公平排名"
              >
                同職排名
              </th>
              <th
                v-if="expandSummaryCols"
                rowspan="2"
                class="th-rank-power"
                title="【方案B】綜合戰力分 ＝ 該組掌握度(%) ＋ 跨組學會項目數 × 1分（鼓勵跨組支援多能工）"
              >
                綜合戰力
              </th>

              <th v-if="expandSummaryCols" rowspan="2" class="th-base" style="width: 112px; min-width: 112px;">狀態備註</th>
              <th v-if="expandSummaryCols" rowspan="2" class="th-base" style="width: 116px; min-width: 116px;">最後更新</th>
              <th rowspan="2" class="th-base" style="width: 110px; min-width: 110px;">操作</th>
            </tr>

            <tr>
              <th
                v-for="s in visibleSkills"
                :key="s.id"
                class="skill-col-th"
                :class="`th-skill-${s.type}`"
                :title="`${s.group} - ${s.name}`"
              >
                {{ s.name }}
              </th>
            </tr>
          </thead>

          <tbody
            @mousedown.prevent="onTbodyMouseDown"
            @mouseover="onTbodyMouseOver"
          >
            <tr v-if="pagedRows.length === 0">
              <td :colspan="visibleSkills.length + leftColCount + rightColCount" class="empty-cell">
                {{ currentEmployees.length === 0 ? '尚無人員資料，請點擊「匯入 Excel」上傳人員能力表！' : '找不到符合條件的人員資料' }}
              </td>
            </tr>
            <tr
              v-for="(row, rIdx) in pagedRows"
              :key="`${currentWarehouse}_${viewingSnapshotId || 'live'}_${currentPage}_${row.emp.id}`"
              :class="[
                rIdx % 2 === 0 ? 'row-even' : 'row-odd',
                !row.canEdit ? 'row-locked' : ''
              ]"
            >
              <!-- 第一區儲存格 -->
              <td v-if="expandStaffInfo" class="sticky-col-1">
                <span class="staff-grp-badge">{{ row.emp.staffGroup || '未分組' }}</span>
              </td>
              <td v-if="expandStaffInfo" class="sticky-col-2">
                <span v-if="row.emp.shiftName" class="shift-badge">{{ row.emp.shiftName }}</span>
                <span v-else class="text-dim" style="font-size: 11px;">-</span>
              </td>
              <td :class="expandStaffInfo ? 'sticky-col-3' : 'sticky-compact-1'" class="font-bold text-blue">
                {{ row.emp.id }}
              </td>
              <td :class="expandStaffInfo ? 'sticky-col-4' : 'sticky-compact-2'" class="font-bold">
                {{ row.emp.name }}
                <span v-if="!row.canEdit" title="您無此組別/班別編輯權限（唯讀）" style="font-size: 10px;">🔒</span>
              </td>
              <td v-if="expandStaffInfo" class="sticky-col-5" @mousedown.stop>
                <span
                  class="job-title-badge"
                  :class="[
                    (row.emp.jobTitle || '現場人員') === '幹部' ? 'job-cadre' : 'job-field',
                    row.canEdit ? 'clickable-job' : ''
                  ]"
                  :title="row.canEdit ? '點擊快速切換「現場人員 / 幹部」' : (row.emp.jobTitle || '現場人員')"
                  @click="row.canEdit && toggleQuickJobTitle(row.emp)"
                >
                  {{ row.emp.jobTitle || '現場人員' }}
                </span>
              </td>
              <td
                :class="[expandStaffInfo ? 'sticky-col-6' : 'sticky-compact-3', !expandStaffInfo ? 'sticky-right-edge' : '']"
                :title="(row.emp.jobTitle || '現場人員') === '幹部'
                  ? `幹部標準（現場＋幹部能力）：${row.roleGrpDone} / ${row.roleGrpTotal} 項`
                  : `現場人員標準（僅現場能力）：${row.roleGrpDone} / ${row.roleGrpTotal} 項`"
              >
                <div class="pct-box">
                  <div class="pct-track">
                    <div
                      class="pct-fill"
                      :class="row.groupPct === 100 ? 'fill-full' : (row.groupPct >= 60 ? 'fill-group-mid' : 'fill-group-low')"
                      :style="{ width: `${row.groupPct}%` }"
                    ></div>
                  </div>
                  <span class="pct-txt text-cyan">{{ row.groupPct }}%</span>
                </div>
              </td>
              <td v-if="expandStaffInfo" class="sticky-col-7 sticky-right-edge">
                <div class="pct-box">
                  <div class="pct-track">
                    <div
                      class="pct-fill"
                      :class="row.pct === 100 ? 'fill-full' : (row.pct >= 60 ? 'fill-mid' : 'fill-low')"
                      :style="{ width: `${row.pct}%` }"
                    ></div>
                  </div>
                  <span class="pct-txt">{{ row.pct }}%</span>
                </div>
              </td>

              <!-- 第二區：能力矩陣儲存格 -->
              <td
                v-for="(s, cIdx) in visibleSkills"
                :key="s.id"
                v-memo="[row.emp.id, row.emp.skills[s.id] === 1, row.canEdit, focusedRowIdx === rIdx && focusedColIdx === cIdx]"
                :data-r="rIdx"
                :data-c="cIdx"
                class="skill-cell"
                :class="[
                  row.emp.skills[s.id] === 1 ? `cell-checked-${s.type}` : '',
                  !row.canEdit ? 'cell-readonly' : '',
                  focusedRowIdx === rIdx && focusedColIdx === cIdx ? 'cell-focused' : ''
                ]"
              >
                <span
                  class="skill-box"
                  :class="row.emp.skills[s.id] === 1 ? `box-${s.type}` : 'box-empty'"
                >
                  {{ row.emp.skills[s.id] === 1 ? '✓' : '-' }}
                </span>
              </td>

              <!-- 第三區儲存格 -->
              <td v-if="expandSummaryCols" class="font-bold text-blue border-left-heavy">{{ row.fieldScore }}</td>
              <td v-if="expandSummaryCols" class="font-bold text-yellow">{{ row.specialScore }}</td>
              <td v-if="expandSummaryCols" class="font-bold text-purple">{{ row.cadreScore }}</td>
              <td
                class="font-bold text-green"
                :class="{ 'border-left-heavy': !expandSummaryCols }"
                style="font-size: 13px;"
              >
                {{ row.totalScore }}
              </td>

              <!-- 收合時：單一「同職排名」欄（Hover 顯示方案 A / B / C 完整成績） -->
              <td
                v-if="!expandSummaryCols"
                :title="`【三維度排名明細】\n• 同職排名（${row.emp.staffGroup || '未分組'}-${row.emp.jobTitle || '現場人員'}）：第 ${row.roleRank} / ${row.roleTotalCount} 名\n• 組內排名（${row.emp.staffGroup || '未分組'}全組）：第 ${row.groupRank} / ${row.groupTotalCount} 名\n• 綜合戰力分：${row.powerScore} 分（本組 ${row.groupPct}% + 跨組 ${row.crossGroupDone} 項｜全倉第 ${row.powerRank} 名）`"
              >
                <span class="rank-badge" :class="row.roleGrpDone > 0 && row.roleRank <= 3 ? `rank-${row.roleRank}` : ''">
                  {{ row.roleRank }}
                </span>
              </td>

              <!-- 展開時：三方案同時獨立呈現 -->
              <template v-if="expandSummaryCols">
                <!-- 方案 A：組內排名 -->
                <td :title="`${row.emp.staffGroup || '未分組'} 組內掌握度排名：第 ${row.groupRank} / ${row.groupTotalCount} 名（掌握度 ${row.groupPct}%）`">
                  <div class="rank-detail-cell">
                    <span class="rank-badge" :class="row.roleGrpDone > 0 && row.groupRank <= 3 ? `rank-${row.groupRank}` : ''">
                      {{ row.groupRank }}
                    </span>
                    <span class="rank-sub-txt">/{{ row.groupTotalCount }}</span>
                  </div>
                </td>

                <!-- 方案 C：同職排名 -->
                <td :title="`${row.emp.staffGroup || '未分組'}【${row.emp.jobTitle || '現場人員'}】同職排名：第 ${row.roleRank} / ${row.roleTotalCount} 名`">
                  <div class="rank-detail-cell">
                    <span class="rank-badge" :class="row.roleGrpDone > 0 && row.roleRank <= 3 ? `rank-${row.roleRank}` : ''">
                      {{ row.roleRank }}
                    </span>
                    <span class="rank-sub-txt">/{{ row.roleTotalCount }}</span>
                  </div>
                </td>

                <!-- 方案 B：綜合戰力分（本組掌握度% + 跨組支援加分） -->
                <td :title="`綜合戰力分 = 本組掌握度 ${row.groupPct}% + 跨組學會 ${row.crossGroupDone} 項（全倉戰力第 ${row.powerRank} 名）`">
                  <div class="power-score-cell">
                    <span class="font-bold text-cyan">{{ row.powerScore }}</span>
                    <span v-if="row.crossGroupDone > 0" class="cross-bonus-tag" :title="`跨組多學 ${row.crossGroupDone} 項`">+{{ row.crossGroupDone }}</span>
                    <span class="rank-sub-txt">#{{ row.powerRank }}</span>
                  </div>
                </td>
              </template>

              <!-- 人員狀態備註欄 -->
              <td v-if="expandSummaryCols" class="remark-cell" @mousedown.stop>
                <el-popover
                  v-if="row.canEdit"
                  placement="top"
                  width="270"
                  trigger="click"
                  popper-class="dark-remark-popover"
                  @show="openRemarkPopover(row.emp)"
                >
                  <div class="remark-pop-box">
                    <div class="remark-pop-title">📝 設定【{{ row.emp.name }}】目前狀態備註</div>
                    <div class="remark-presets">
                      <button
                        v-for="preset in remarkPresets"
                        :key="preset"
                        type="button"
                        class="preset-tag-btn"
                        :class="{ active: remarkDraft === preset }"
                        @click="remarkDraft = preset"
                      >
                        {{ preset }}
                      </button>
                    </div>
                    <el-input
                      v-model="remarkDraft"
                      size="mini"
                      placeholder="輸入狀態備註（例：留職停薪）..."
                      clearable
                      @keyup.enter="saveQuickRemark(row.emp)"
                    />
                    <div class="remark-pop-actions">
                      <el-button size="mini" type="info" plain @click="remarkDraft = ''; saveQuickRemark(row.emp)">清除</el-button>
                      <el-button size="mini" type="primary" @click="saveQuickRemark(row.emp)">儲存備註</el-button>
                    </div>
                  </div>
                  <template #reference>
                    <span
                      v-if="row.emp.remark"
                      class="remark-pill"
                      :class="getRemarkPillClass(row.emp.remark)"
                      :title="`點擊修改備註：${row.emp.remark}`"
                    >
                      {{ row.emp.remark }}
                    </span>
                    <span v-else class="remark-add-placeholder" title="點擊新增狀態備註（如：留職停薪）">+ 備註</span>
                  </template>
                </el-popover>
                <template v-else>
                  <span
                    v-if="row.emp.remark"
                    class="remark-pill"
                    :class="getRemarkPillClass(row.emp.remark)"
                    :title="row.emp.remark"
                  >
                    {{ row.emp.remark }}
                  </span>
                  <span v-else class="text-dim" style="font-size: 11px;">-</span>
                </template>
              </td>

              <!-- 最後更新時間 + 最後更新帳號 -->
              <td v-if="expandSummaryCols" class="upd-cell">
                <div
                  class="upd-wrap"
                  :title="`${row.emp.lastUpdated || '尚未更新'}${row.emp.lastUpdatedBy ? ' ｜ 更新帳號：' + row.emp.lastUpdatedBy : ''}`"
                >
                  <span class="upd-badge" :class="getUpdateBadgeClass(row.emp.lastUpdated)">
                    {{ getUpdateBadgeLabel(row.emp.lastUpdated) }}
                  </span>
                  <span v-if="row.emp.lastUpdatedBy" class="upd-by-txt">
                    {{ row.emp.lastUpdatedBy }}
                  </span>
                </div>
              </td>

              <td class="row-actions-cell">
                <template v-if="viewingSnapshotId">
                  <button
                    v-if="canEditEmployeeRecord(row.emp)"
                    type="button"
                    class="mini-icon-btn btn-restore"
                    title="將此組員的能力勾選還原至此備份快照狀態"
                    @mousedown.stop
                    @click.stop="restoreSingleEmployeeFromSnapshot(row.emp)"
                  >
                    ↩️ 還原此人
                  </button>
                  <span v-else class="text-dim" style="font-size: 11px;">🔒 唯讀</span>
                </template>

                <template v-else-if="row.canEdit">
                  <button
                    type="button"
                    class="mini-icon-btn btn-check-all"
                    :title="isAllVisibleChecked(row.emp) ? '一鍵取消目前篩選能力' : '一鍵全勾選目前篩選能力'"
                    @mousedown.stop
                    @click.stop="toggleAllSkillsForEmployee(row.emp)"
                  >
                    ✓✓
                  </button>
                  <button type="button" class="mini-icon-btn btn-edit" title="編輯人員" @mousedown.stop @click.stop="openEditEmployeeModal(row.emp)">✎</button>
                  <button type="button" class="mini-icon-btn btn-del" title="刪除人員" @mousedown.stop @click.stop="confirmDeleteEmployee(row.emp)">✕</button>
                </template>
                <span v-else class="text-dim" style="font-size: 11px;">🔒 跨組/班唯讀</span>
              </td>
            </tr>
          </tbody>

          <tfoot v-if="visibleSkills.length > 0">
            <tr>
              <td v-if="expandStaffInfo" class="sticky-col-1 tfoot-cell"></td>
              <td v-if="expandStaffInfo" class="sticky-col-2 tfoot-cell"></td>
              <td :class="expandStaffInfo ? 'sticky-col-3' : 'sticky-compact-1'" class="tfoot-title">各項目</td>
              <td :class="expandStaffInfo ? 'sticky-col-4' : 'sticky-compact-2'" class="tfoot-title">會做人數</td>
              <td v-if="expandStaffInfo" class="sticky-col-5 tfoot-cell"></td>
              <td
                :class="[expandStaffInfo ? 'sticky-col-6' : 'sticky-compact-3', !expandStaffInfo ? 'sticky-right-edge' : '']"
                class="tfoot-title"
              >
                / 覆蓋率
              </td>
              <td v-if="expandStaffInfo" class="sticky-col-7 sticky-right-edge tfoot-cell"></td>

              <td v-for="s in visibleSkills" :key="'foot_' + s.id" class="tfoot-cell">
                <div :class="getSkillPct(s.id) === 0 ? 'text-red' : (getSkillPct(s.id) >= 80 ? 'text-green' : 'text-yellow')">
                  {{ skillCapableCounts[s.id] || 0 }}人
                </div>
                <div class="text-dim" style="font-size: 10px;">{{ getSkillPct(s.id) }}%</div>
              </td>
              <td :colspan="rightColCount" class="tfoot-goal border-left-heavy">目標：全倉全能覆蓋 100%</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- 底部分頁列 -->
      <div class="pagination-bar">
        <span>
          顯示第 <strong>{{ totalFiltered === 0 ? 0 : (currentPage - 1) * pageSize + 1 }} - {{ Math.min(currentPage * pageSize, totalFiltered) }}</strong> 筆，共 <strong>{{ totalFiltered }}</strong> 筆人員資料
        </span>
        <div class="page-btns">
          <button type="button" class="nav-page-btn" :disabled="currentPage <= 1" @click="changePage(1)">首頁</button>
          <button type="button" class="nav-page-btn" :disabled="currentPage <= 1" @click="changePage(currentPage - 1)">上一頁</button>
          <span class="page-indicator">第 {{ currentPage }} / {{ totalPages }} 頁</span>
          <button type="button" class="nav-page-btn" :disabled="currentPage >= totalPages" @click="changePage(currentPage + 1)">下一頁</button>
          <button type="button" class="nav-page-btn" :disabled="currentPage >= totalPages" @click="changePage(totalPages)">末頁</button>
        </div>
      </div>
    </div>

    <!-- 3. 新增 / 編輯人員 Modal -->
    <el-dialog
      v-model="showEmpModal"
      :title="editingOriginalEmp ? `編輯人員能力 - ${empForm.name} (${empForm.id})` : '新增人員與能力登記'"
      width="820px"
      top="4vh"
      append-to-body
      custom-class="dark-dialog"
    >
      <div class="emp-modal-body">
        <div class="emp-form-grid-6">
          <div>
            <label class="f-lbl">所屬倉別 *</label>
            <el-select v-model="empForm.warehouse" size="mini" style="width: 100%;">
              <el-option v-for="w in warehouses" :key="w" :label="w" :value="w" />
            </el-select>
          </div>
          <div>
            <label class="f-lbl">所屬組別 *</label>
            <el-select
              v-model="empForm.staffGroup"
              size="mini"
              :filterable="isFullAccessAdmin"
              :allow-create="isFullAccessAdmin"
              placeholder="選擇組別"
              style="width: 100%;"
              @change="onEmpFormGroupChange"
            >
              <el-option v-for="g in editableGroupOptionsForForm" :key="g" :label="g" :value="g" />
            </el-select>
          </div>
          <div>
            <label class="f-lbl">班別 *</label>
            <el-select
              v-model="empForm.shiftName"
              size="mini"
              :filterable="isFullAccessAdmin"
              :allow-create="isFullAccessAdmin"
              placeholder="選擇班別"
              style="width: 100%;"
            >
              <el-option v-for="sh in editableShiftOptionsForForm" :key="sh" :label="sh" :value="sh" />
            </el-select>
          </div>
          <div>
            <label class="f-lbl">員工編號 *</label>
            <el-input v-model="empForm.id" size="mini" placeholder="例如: 801824" />
          </div>
          <div>
            <label class="f-lbl">員工姓名 *</label>
            <el-input v-model="empForm.name" size="mini" placeholder="例如: 張紘瑋" />
          </div>
          <div>
            <label class="f-lbl">職務 *</label>
            <el-select v-model="empForm.jobTitle" size="mini" style="width: 100%;">
              <el-option label="現場人員" value="現場人員" />
              <el-option label="幹部" value="幹部" />
            </el-select>
          </div>
        </div>

        <!-- 狀態備註輸入列 -->
        <div class="emp-remark-edit-row">
          <label class="f-lbl" style="margin: 0; white-space: nowrap;">📝 人員目前狀態備註：</label>
          <el-input
            v-model="empForm.remark"
            size="mini"
            placeholder="選填，例如：留職停薪、育嬰假、跨組支援、新進訓練中..."
            clearable
            style="flex: 1;"
          />
          <div class="remark-presets-inline">
            <button
              v-for="preset in remarkPresets"
              :key="'m_' + preset"
              type="button"
              class="preset-tag-btn"
              :class="{ active: empForm.remark === preset }"
              @click="empForm.remark = preset"
            >
              {{ preset }}
            </button>
          </div>
        </div>

        <div class="review-check-bar">
          <el-checkbox v-model="empForm.markReviewed">
            <span class="text-green font-bold">儲存時同時更新該員「能力最後更新時間」為現在，並記錄更新帳號（{{ currentOperatorDisplay }}）</span>
          </el-checkbox>
        </div>

        <div class="quick-skill-toolbar">
          <span class="font-bold text-dim">快速勾選能力：</span>
          <el-button size="mini" type="success" plain @click="toggleModalSkills('field', true)">全選現場</el-button>
          <el-button size="mini" type="warning" plain @click="toggleModalSkills('special', true)">全選異動</el-button>
          <el-button size="mini" type="primary" plain @click="toggleModalSkills('cadre', true)">全選幹部</el-button>
          <el-button size="mini" type="info" plain @click="toggleModalSkills('all', false)">全部清除</el-button>
        </div>

        <div class="modal-skills-scroll">
          <div
            v-for="grp in getWarehouseGroups(empForm.warehouse)"
            :key="grp"
            class="modal-skill-group-box"
          >
            <div class="msg-title">{{ grp }}</div>
            <div class="msg-grid">
              <label
                v-for="s in (appData[empForm.warehouse]?.skills || []).filter(x => x.group === grp)"
                :key="s.id"
                class="msg-item"
                :class="{ 'msg-checked': empForm.skills[s.id] === 1 }"
              >
                <input
                  type="checkbox"
                  :checked="empForm.skills[s.id] === 1"
                  @change="e => toggleModalSingleSkill(s.id, e.target.checked)"
                />
                <span class="msg-tag" :class="`tag-${s.type}`">
                  {{ s.type === 'cadre' ? '幹部' : (s.type === 'special' ? '異動' : '現場') }}
                </span>
                <span class="msg-name">{{ s.name }}</span>
              </label>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button size="mini" @click="showEmpModal = false">取消</el-button>
        <el-button size="mini" type="primary" @click="saveEmployee">儲存人員資料</el-button>
      </template>
    </el-dialog>

    <!-- 4. 管理能力項目 Modal（僅限系統管理員 sys_admin 可新增 / 修改 / 刪除） -->
    <el-dialog
      v-model="showSkillsModal"
      :title="`⚙️ 管理能力項目（限系統管理員） - ${manageWh}`"
      width="760px"
      top="5vh"
      append-to-body
      custom-class="dark-dialog"
    >
      <div class="skills-modal-body">
        <div class="sysadmin-only-tip">
          👑 <strong>系統管理員專屬權限</strong>：現場人員能力會自動排列在幹部能力左側；<strong>直接點擊任一能力項目</strong>或右側 <kbd>✎</kbd> 可修改名稱、組別或性質（既有員工打勾紀錄會自動保留），點擊 <kbd>✕</kbd> 可刪除項目。
        </div>

        <!-- 新增能力項目列 -->
        <div class="add-skill-bar">
          <el-select v-model="manageWh" size="mini" style="width: 110px;">
            <el-option v-for="w in warehouses" :key="w" :label="w" :value="w" />
          </el-select>
          <el-select v-model="newSkillGroup" size="mini" filterable allow-create placeholder="選擇或輸入組別" style="width: 145px;">
            <el-option v-for="g in getWarehouseGroups(manageWh)" :key="g" :label="g" :value="g" />
          </el-select>
          <el-select v-model="newSkillType" size="mini" style="width: 145px;">
            <el-option label="現場人員所需能力" value="field" />
            <el-option label="異動單人員" value="special" />
            <el-option label="幹部所需能力" value="cadre" />
          </el-select>
          <el-input
            v-model="newSkillName"
            size="mini"
            placeholder="輸入新能力名稱..."
            style="flex: 1;"
            @keyup.enter="addNewSkill"
          />
          <el-button size="mini" type="primary" @click="addNewSkill">➕ 新增</el-button>
        </div>

        <!-- 修改能力項目橫幅 -->
        <div v-if="editingSkillTarget" class="edit-skill-panel">
          <div class="edit-skill-title">
            ✎ 正在修改能力項目：<strong>{{ editingSkillTarget.group }} - {{ editingSkillTarget.name }}</strong>
          </div>
          <div class="add-skill-bar" style="margin-top: 6px;">
            <el-select v-model="editSkillForm.group" size="mini" filterable allow-create placeholder="所屬組別" style="width: 150px;">
              <el-option v-for="g in getWarehouseGroups(manageWh)" :key="g" :label="g" :value="g" />
            </el-select>
            <el-select v-model="editSkillForm.type" size="mini" style="width: 150px;">
              <el-option label="現場人員所需能力" value="field" />
              <el-option label="異動單人員" value="special" />
              <el-option label="幹部所需能力" value="cadre" />
            </el-select>
            <el-input
              v-model="editSkillForm.name"
              size="mini"
              placeholder="輸入修改後的能力名稱..."
              style="flex: 1;"
              @keyup.enter="saveEditedSkill"
            />
            <el-button size="mini" type="success" @click="saveEditedSkill">💾 儲存修改</el-button>
            <el-button size="mini" @click="editingSkillTarget = null">取消</el-button>
          </div>
        </div>

        <div class="modal-skills-scroll">
          <div
            v-for="grp in getWarehouseGroups(manageWh)"
            :key="'m_' + grp"
            class="modal-skill-group-box"
          >
            <div class="msg-title">{{ grp }}（左：現場人員 ➔ 中：異動單 ➔ 右：幹部）</div>
            <div class="skill-pills-wrap">
              <div
                v-for="s in (appData[manageWh]?.skills || []).filter(x => x.group === grp)"
                :key="s.id"
                class="manage-skill-pill"
                :class="[
                  `pill-${s.type}`,
                  editingSkillTarget && editingSkillTarget.id === s.id ? 'pill-editing' : ''
                ]"
                title="點擊可修改此能力名稱、組別或性質"
                @click="startEditSkill(s)"
              >
                <span class="pill-text">[{{ s.type === 'cadre' ? '幹部' : (s.type === 'special' ? '異動' : '現場') }}] {{ s.name }}</span>
                <button
                  type="button"
                  class="pill-act-btn edit-x"
                  title="修改此能力項目"
                  @click.stop="startEditSkill(s)"
                >
                  ✎
                </button>
                <button
                  type="button"
                  class="pill-act-btn del-x"
                  title="刪除此能力項目"
                  @click.stop="removeSkill(s)"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-dialog>

    <!-- 5. 🤖 AI 各組各班人力值分析報表 Modal -->
    <el-dialog
      v-model="showAiReportModal"
      :title="`🤖 AI 各組各班人力值與戰力分析報表（${currentWarehouse}）`"
      width="92%"
      top="4vh"
      append-to-body
      custom-class="dark-dialog"
    >
      <div class="ai-report-body" v-loading="aiReportLoading">
        <div class="ai-report-toolbar">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span class="f-lbl" style="margin: 0;">分析範圍：</span>
            <el-select v-model="aiReportTargetGroup" size="mini" style="width: 170px;" @change="generateAiWorkforceReport">
              <el-option :label="`全倉所有組別 (${currentEmployees.length}人)`" value="all" />
              <el-option v-for="(cnt, grp) in staffGroupCounts" :key="'ai_' + grp" :label="`${grp} (${cnt}人)`" :value="grp" />
            </el-select>
            <el-button size="mini" type="primary" icon="el-icon-refresh" @click="generateAiWorkforceReport">
              重新分析
            </el-button>
            <span v-if="aiReportData" class="text-dim" style="font-size: 11px;">
              分析引擎：{{ aiReportData.engine === 'gemini-2.5-flash' ? '✨ Gemini AI 深度診斷' : '🧠 智慧戰力精算引擎' }} ｜ 產出時間：{{ aiReportData.generatedAt }}
            </span>
          </div>

          <div v-if="aiReportData" style="display: flex; gap: 8px;">
            <el-button size="mini" type="info" plain @click="copyAiNarrativeText">📋 複製 AI 報告文字</el-button>
            <el-button size="mini" type="success" icon="el-icon-download" @click="exportAiReportExcel">匯出人力分析 Excel</el-button>
          </div>
        </div>

        <template v-if="aiReportData">
          <div class="ai-kpi-grid">
            <div class="ai-kpi-card">
              <div class="ai-kpi-lbl">編制總人數</div>
              <div class="ai-kpi-val text-blue">{{ aiReportData.summary.totalHeadcount }} 人</div>
            </div>
            <div class="ai-kpi-card">
              <div class="ai-kpi-lbl">留停 / 長假折損</div>
              <div class="ai-kpi-val text-red">-{{ aiReportData.summary.totalLeaveCount }} 人</div>
            </div>
            <div class="ai-kpi-card">
              <div class="ai-kpi-lbl">實際有效可排班人力</div>
              <div class="ai-kpi-val text-green">{{ aiReportData.summary.totalEffectiveCount }} 人</div>
            </div>
            <div class="ai-kpi-card">
              <div class="ai-kpi-lbl">依職務有效組平均掌握度</div>
              <div class="ai-kpi-val text-cyan">{{ aiReportData.summary.overallActiveMasteryPct }}%</div>
            </div>
            <div class="ai-kpi-card">
              <div class="ai-kpi-lbl">全倉有效人力戰力值</div>
              <div class="ai-kpi-val text-yellow">{{ aiReportData.summary.totalPowerScore }} 分</div>
            </div>
          </div>

          <div class="ai-report-split">
            <div class="ai-narrative-panel">
              <div class="ai-panel-head">🧠 AI 顧問戰力診斷與排班調度建議</div>
              <pre class="ai-narrative-pre">{{ aiReportData.aiNarrative }}</pre>
            </div>

            <div class="ai-table-panel">
              <div class="ai-panel-head">📊 各組各班有效人力與單點斷層風險明細（共 {{ aiReportData.breakdown.length }} 個班組）</div>
              <div class="ai-table-scroll">
                <table class="ai-dark-table">
                  <thead>
                    <tr>
                      <th>組別</th>
                      <th>班別</th>
                      <th>編制</th>
                      <th>幹部/現場</th>
                      <th>留停/假</th>
                      <th>有效人力</th>
                      <th>職務掌握度</th>
                      <th>人力戰力值</th>
                      <th>風險等級</th>
                      <th>單點斷層 / 無人會做技能預警</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, idx) in aiReportData.breakdown" :key="idx">
                      <td class="font-bold text-blue">{{ row.staffGroup }}</td>
                      <td><span class="shift-badge">{{ row.shiftName }}</span></td>
                      <td>{{ row.headcount }}</td>
                      <td style="font-size: 11px;">
                        <span class="text-purple font-bold">{{ row.cadreCount || 0 }}</span> / <span class="text-green">{{ row.fieldStaffCount ?? row.effectiveCount }}</span>
                      </td>
                      <td :class="row.leaveCount > 0 ? 'text-red font-bold' : 'text-dim'">{{ row.leaveCount }}</td>
                      <td class="text-green font-bold">{{ row.effectiveCount }}</td>
                      <td class="text-cyan font-bold">{{ row.avgActiveMasteryPct }}%</td>
                      <td class="text-yellow font-bold">{{ row.powerIndex }}</td>
                      <td>
                        <span class="risk-pill" :class="row.riskLevel === '高風險' ? 'risk-high' : (row.riskLevel === '中風險' ? 'risk-mid' : 'risk-ok')">
                          {{ row.riskLevel }}
                        </span>
                      </td>
                      <td style="text-align: left; font-size: 11px; line-height: 1.45;">
                        <div v-if="row.zeroSkills.length > 0" class="text-red">
                          🚫 無人會做：{{ row.zeroSkills.slice(0, 4).join('、') }}<span v-if="row.zeroSkills.length > 4"> 等{{ row.zeroSkills.length }}項</span>
                        </div>
                        <div v-if="row.singleSkills.length > 0" class="text-yellow">
                          ⚠️ 僅1人會做：{{ row.singleSkills.slice(0, 4).join('、') }}<span v-if="row.singleSkills.length > 4"> 等{{ row.singleSkills.length }}項</span>
                        </div>
                        <div v-if="row.zeroSkills.length === 0 && row.singleSkills.length === 0" class="text-green">
                          ✅ 技能備援充足
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </template>
      </div>
      <template #footer>
        <el-button size="mini" type="primary" @click="showAiReportModal = false">關閉報表</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import * as XLSX from 'xlsx'

const OVERDUE_DAYS_LIMIT = 30;
const SKILL_TYPE_ORDER = { field: 1, special: 2, cadre: 3 };

export default {
  name: 'StaffCompetency',
  props: {
    isAdmin: { type: Boolean, default: false },
    isSysAdmin: { type: Boolean, default: false }
  },
  data() {
    return {
      loading: false,
      warehouses: ['林口倉', '3PL一組'],
      currentWarehouse: '林口倉',
      appData: {
        '林口倉': { skills: [], employees: [] },
        '3PL一組': { skills: [], employees: [] }
      },
      renderTick: 0,

      // 第一區（人員資訊）與第三區（總分與三維排名/管理）展開／隱藏控制
      expandStaffInfo: false,
      expandSummaryCols: false,

      currentUsername: '',
      currentUserRealName: '',
      currentUserRole: '',
      liveUserPermissions: null,

      snapshotsList: [],
      viewingSnapshotId: null,
      snapshotDataCache: null,
      currentSnapshotTitle: '',

      searchTerm: '',
      staffGroupFilter: 'all',
      shiftFilter: 'all',
      jobTitleFilter: 'all',
      updateStatusFilter: 'all',
      skillTypeFilter: 'all',
      groupFilter: 'all',
      sortBy: 'default',
      sortSnapshotVersion: 0,
      currentPage: 1,
      pageSize: 100,

      focusedRowIdx: -1,
      focusedColIdx: -1,

      syncState: 'synced',
      syncStatusText: '✅ 地端已同步',

      remarkPresets: ['留職停薪', '育嬰假', '跨組支援', '新進訓練中', '長假/病假'],
      remarkDraft: '',

      showAiReportModal: false,
      aiReportLoading: false,
      aiReportTargetGroup: 'all',
      aiReportData: null,

      showEmpModal: false,
      editingOriginalEmp: null,
      empForm: {
        warehouse: '林口倉',
        staffGroup: '',
        shiftName: '',
        jobTitle: '現場人員',
        id: '',
        name: '',
        remark: '',
        markReviewed: true,
        skills: {}
      },

      showSkillsModal: false,
      manageWh: '林口倉',
      newSkillGroup: '',
      newSkillType: 'field',
      newSkillName: '',

      editingSkillTarget: null,
      editSkillForm: {
        group: '',
        type: 'field',
        name: ''
      }
    }
  },
  created() {
    this._rawPendingMap = new Map();
    this._syncTimer = null;
    this._pollTimer = null;
    this._isFlushing = false;
    this._isPolling = false;
    this._localVersion = 0;

    this._isMouseDragging = false;
    this._dragTargetVal = 1;

    try {
      const sess = JSON.parse(localStorage.getItem('auth_session') || '{}');
      this.currentUsername = sess.username || '';
      this.currentUserRealName = sess.name || sess.username || '';
      this.currentUserRole = sess.role || '';
    } catch (e) {}
  },
  computed: {
    leftColCount() {
      return this.expandStaffInfo ? 7 : 3;
    },
    rightColCount() {
      return this.expandSummaryCols ? 10 : 3;
    },
    stickyLeftTotalPx() {
      return this.expandStaffInfo ? 556 : 280;
    },
    isStrictlySysAdmin() {
      return this.isSysAdmin || this.currentUserRole === 'sys_admin' || this.currentUsername === 'admin';
    },
    currentOperatorDisplay() {
      if (this.currentUserRealName && this.currentUsername && this.currentUserRealName !== this.currentUsername) {
        return `${this.currentUserRealName}(${this.currentUsername})`;
      }
      return this.currentUserRealName || this.currentUsername || '管理員';
    },
    parsedPermissionTokens() {
      try {
        const sess = JSON.parse(localStorage.getItem('auth_session') || '{}');
        const rawPerms = this.liveUserPermissions !== null ? this.liveUserPermissions : sess.permissions;
        return Array.isArray(rawPerms)
          ? rawPerms.map(s => String(s).trim())
          : String(rawPerms || '').split(',').map(s => s.trim()).filter(Boolean);
      } catch (e) {
        return [];
      }
    },
    myGroupShiftPermMap() {
      const map = new Map();
      if (this.isStrictlySysAdmin) {
        map.set('*', new Set(['*']));
        return map;
      }

      const explicitGroups = new Set();
      this.parsedPermissionTokens.forEach(p => {
        if (p.startsWith('staff_competency:gs:')) {
          const rest = p.replace('staff_competency:gs:', '');
          const sepIdx = rest.indexOf(':');
          if (sepIdx !== -1) {
            const grp = rest.slice(0, sepIdx).trim();
            const sh = rest.slice(sepIdx + 1).trim();
            if (!map.has(grp)) map.set(grp, new Set());
            map.get(grp).add(sh);
            explicitGroups.add(grp);
          }
        } else if (p.startsWith('staff_competency:group:')) {
          explicitGroups.add(p.replace('staff_competency:group:', '').trim());
        }
      });

      explicitGroups.forEach(grp => {
        if (!map.has(grp)) {
          map.set(grp, new Set(['*']));
        }
      });

      if (map.size > 0) return map;

      if (this.isAdmin || this.currentUserRole === 'admin') {
        map.set('*', new Set(['*']));
      }
      return map;
    },
    myAllowedGroups() {
      return Array.from(this.myGroupShiftPermMap.keys());
    },
    isFullAccessAdmin() {
      return this.myGroupShiftPermMap.has('*');
    },
    myEditableScopeLabel() {
      if (this.isFullAccessAdmin) return '全部組別與班別';
      if (this.myGroupShiftPermMap.size === 0) return '無編輯權限（僅唯讀）';
      const parts = [];
      this.myGroupShiftPermMap.forEach((shiftSet, grp) => {
        const shList = shiftSet.has('*') ? '全班別' : Array.from(shiftSet).join('/');
        parts.push(`${grp}[${shList}]`);
      });
      return parts.join('、');
    },
    targetGroupsForBackup() {
      if (this.isFullAccessAdmin) {
        return this.staffGroupFilter !== 'all' ? [this.staffGroupFilter] : [];
      }
      if (this.staffGroupFilter !== 'all' && this.myAllowedGroups.includes(this.staffGroupFilter)) {
        return [this.staffGroupFilter];
      }
      return this.myAllowedGroups;
    },
    backupButtonScopeSuffix() {
      if (this.targetGroupsForBackup.length === 0) return '（全倉）';
      if (this.targetGroupsForBackup.length === 1) return `（${this.targetGroupsForBackup[0]}）`;
      return `（${this.targetGroupsForBackup.length}組）`;
    },
    visibleSnapshotsList() {
      return this.snapshotsList;
    },
    canImport() {
      if (this.isFullAccessAdmin || this.myAllowedGroups.length > 0) return true;
      return typeof this.$canImport === 'function' ? this.$canImport('staff_competency') : false;
    },
    canExport() {
      if (this.isFullAccessAdmin) return true;
      return typeof this.$canExport === 'function' ? this.$canExport('staff_competency') : true;
    },
    editableGroupOptionsForForm() {
      const all = this.getWarehouseGroups(this.empForm.warehouse);
      if (this.isFullAccessAdmin) return all;
      return all.filter(g => this.myAllowedGroups.includes(g));
    },
    editableShiftOptionsForForm() {
      const defaults = ['日班', '早半', '夜班', '夜半', '大夜班'];
      if (this.isFullAccessAdmin) return defaults;
      const targetGrp = String(this.empForm.staffGroup || '').trim();
      const shiftSet = this.myGroupShiftPermMap.get(targetGrp);
      if (!shiftSet || shiftSet.has('*')) return defaults;
      return Array.from(shiftSet);
    },
    activeDataSource() {
      return this.viewingSnapshotId && this.snapshotDataCache ? this.snapshotDataCache : this.appData;
    },
    currentSkills() {
      return this.activeDataSource[this.currentWarehouse]?.skills || [];
    },
    currentEmployees() {
      return this.activeDataSource[this.currentWarehouse]?.employees || [];
    },
    orderedSkillGroups() {
      const list = [];
      this.currentSkills.forEach(s => {
        if (!list.includes(s.group)) list.push(s.group);
      });
      return list;
    },
    skillGroupCounts() {
      const map = {};
      this.currentSkills.forEach(s => {
        map[s.group] = (map[s.group] || 0) + 1;
      });
      return map;
    },
    skillGroupRoleTotals() {
      const map = {};
      this.currentSkills.forEach(s => {
        if (!map[s.group]) map[s.group] = { field: 0, cadre: 0, special: 0, total: 0 };
        map[s.group].total++;
        if (s.type === 'field') map[s.group].field++;
        else if (s.type === 'cadre') map[s.group].cadre++;
        else if (s.type === 'special') map[s.group].special++;
      });
      return map;
    },
    staffGroupCounts() {
      const map = {};
      this.currentEmployees.forEach(e => {
        const g = e.staffGroup || '未分組';
        map[g] = (map[g] || 0) + 1;
      });
      return map;
    },
    shiftCounts() {
      const map = {};
      const targetEmps = this.staffGroupFilter === 'all'
        ? this.currentEmployees
        : this.currentEmployees.filter(e => (e.staffGroup || '未分組') === this.staffGroupFilter);

      targetEmps.forEach(e => {
        const sh = e.shiftName || '未設定班別';
        map[sh] = (map[sh] || 0) + 1;
      });
      return map;
    },
    totalFilteredInSelectedGroup() {
      return Object.values(this.shiftCounts).reduce((a, b) => a + b, 0);
    },
    overdueCountByWh() {
      void this.renderTick;
      const res = {};
      this.warehouses.forEach(wh => {
        res[wh] = (this.activeDataSource[wh]?.employees || []).filter(e => this.isEmployeeOverdue(e)).length;
      });
      return res;
    },
    currentOverdueCount() {
      return this.overdueCountByWh[this.currentWarehouse] || 0;
    },
    visibleSkills() {
      return this.currentSkills.filter(s => {
        const okType = this.skillTypeFilter === 'all' || s.type === this.skillTypeFilter;
        const okGrp = this.groupFilter === 'all' || s.group === this.groupFilter;
        return okType && okGrp;
      });
    },
    mergedHeaderSegments() {
      const segs = [];
      this.visibleSkills.forEach(s => {
        const roleLabel = s.type === 'cadre'
          ? '幹部人員'
          : (s.type === 'special' ? '異動單人員' : '現場人員');
        const mergedTitle = `${s.group}-${roleLabel}`;
        const last = segs[segs.length - 1];
        if (last && last.mergedTitle === mergedTitle && last.type === s.type) {
          last.count++;
        } else {
          segs.push({ mergedTitle, type: s.type, count: 1 });
        }
      });
      return segs;
    },
    scoredRows() {
      void this.renderTick;
      const totalSkillCnt = this.currentSkills.length;
      const grpCntMap = this.skillGroupCounts;

      const rows = this.currentEmployees.map(emp => {
        const f = emp._f || 0;
        const sp = emp._sp || 0;
        const ca = emp._ca || 0;
        const totalScore = f + sp + ca;
        const pct = totalSkillCnt > 0 ? Math.round((totalScore / totalSkillCnt) * 100) : 0;

        const grpName = emp.staffGroup || '未分組';
        const jobName = emp.jobTitle || '現場人員';
        const grpTotal = grpCntMap[grpName] || 0;
        const grpDone = emp._grpDone || 0;
        const groupPct = grpTotal > 0 ? Math.round((grpDone / grpTotal) * 100) : 0;

        // 方案 B：跨組學會項目數與綜合戰力分（本組掌握度% + 跨組學會項目數 × 1分）
        const crossGroupDone = Math.max(0, totalScore - grpDone);
        const powerScore = groupPct + crossGroupDone;
        const canEdit = !this.viewingSnapshotId && this.canEditEmployeeRecord(emp);

        return {
          emp,
          grpName,
          jobName,
          fieldScore: f,
          specialScore: sp,
          cadreScore: ca,
          totalScore,
          pct,
          groupPct,
          roleGrpDone: grpDone,
          roleGrpTotal: grpTotal,
          crossGroupDone,
          powerScore,
          rank: 1,
          groupRank: 1,
          groupTotalCount: 1,
          roleRank: 1,
          roleTotalCount: 1,
          powerRank: 1,
          canEdit
        };
      });

      // 1. 全倉總分排名（舊基準保留備用）
      const sortedTotals = [...rows].map(r => r.totalScore).sort((a, b) => b - a);
      const totalRankLookup = new Map();
      sortedTotals.forEach((sc, idx) => {
        if (!totalRankLookup.has(sc)) totalRankLookup.set(sc, idx + 1);
      });

      // 2. 方案 B：全倉綜合戰力排名（powerScore 由高到低，同分比 groupPct 與 totalScore）
      const powerKey = (r) => r.powerScore * 100000 + r.groupPct * 100 + r.totalScore;
      const sortedPowers = [...rows].map(powerKey).sort((a, b) => b - a);
      const powerRankLookup = new Map();
      sortedPowers.forEach((pk, idx) => {
        if (!powerRankLookup.has(pk)) powerRankLookup.set(pk, idx + 1);
      });

      // 3. 方案 A（組內排名）與 方案 C（同組同職排名）
      const groupBuckets = new Map();
      const roleBuckets = new Map();
      rows.forEach(r => {
        if (!groupBuckets.has(r.grpName)) groupBuckets.set(r.grpName, []);
        groupBuckets.get(r.grpName).push(r);

        const rKey = `${r.grpName}|||${r.jobName}`;
        if (!roleBuckets.has(rKey)) roleBuckets.set(rKey, []);
        roleBuckets.get(rKey).push(r);
      });

      const fairKey = (r) => r.groupPct * 100000 + r.totalScore;

      groupBuckets.forEach(list => {
        const sorted = [...list].map(fairKey).sort((a, b) => b - a);
        const lookup = new Map();
        sorted.forEach((k, idx) => {
          if (!lookup.has(k)) lookup.set(k, idx + 1);
        });
        list.forEach(r => {
          r.groupRank = lookup.get(fairKey(r)) || 1;
          r.groupTotalCount = list.length;
        });
      });

      roleBuckets.forEach(list => {
        const sorted = [...list].map(fairKey).sort((a, b) => b - a);
        const lookup = new Map();
        sorted.forEach((k, idx) => {
          if (!lookup.has(k)) lookup.set(k, idx + 1);
        });
        list.forEach(r => {
          r.roleRank = lookup.get(fairKey(r)) || 1;
          r.roleTotalCount = list.length;
        });
      });

      rows.forEach(r => {
        r.rank = totalRankLookup.get(r.totalScore) || 1;
        r.powerRank = powerRankLookup.get(powerKey(r)) || 1;
      });
      return rows;
    },
    skillCapableCounts() {
      void this.renderTick;
      const counts = {};
      const rows = this.filteredRows;
      for (let i = 0; i < rows.length; i++) {
        const sk = rows[i].emp?.skills;
        if (!sk) continue;
        for (const k in sk) {
          if (sk[k] === 1) counts[k] = (counts[k] || 0) + 1;
        }
      }
      return counts;
    },
    lockedOrderedIds() {
      void this.sortSnapshotVersion;
      const wh = this.currentWarehouse;
      const sortMode = this.sortBy;
      const snapId = this.viewingSnapshotId;
      void wh;
      void snapId;

      const rowMap = new Map(this.scoredRows.map(r => [r.emp.id, r]));
      const emps = this.currentEmployees;
      const enriched = emps.map((emp, idx) => {
        const r = rowMap.get(emp.id);
        const total = r ? r.totalScore : ((emp._f || 0) + (emp._sp || 0) + (emp._ca || 0));
        const groupPct = r ? r.groupPct : 0;
        const powerScore = r ? r.powerScore : 0;
        const roleRank = r ? r.roleRank : 9999;
        const groupRank = r ? r.groupRank : 9999;
        const days = emp.lastUpdated ? this.getDaysSince(emp.lastUpdated) : 99999;
        return { id: emp.id, idx, total, groupPct, powerScore, roleRank, groupRank, days };
      });

      if (sortMode === 'roleRankAsc') {
        enriched.sort((a, b) => (a.roleRank - b.roleRank) || (b.groupPct - a.groupPct) || (b.total - a.total) || (a.idx - b.idx));
      } else if (sortMode === 'groupRankAsc') {
        enriched.sort((a, b) => (a.groupRank - b.groupRank) || (b.groupPct - a.groupPct) || (b.total - a.total) || (a.idx - b.idx));
      } else if (sortMode === 'powerDesc') {
        enriched.sort((a, b) => (b.powerScore - a.powerScore) || (b.groupPct - a.groupPct) || (b.total - a.total) || (a.idx - b.idx));
      } else if (sortMode === 'rankAsc') {
        enriched.sort((a, b) => (b.total - a.total) || (a.idx - b.idx));
      } else if (sortMode === 'rankDesc') {
        enriched.sort((a, b) => (a.total - b.total) || (a.idx - b.idx));
      } else if (sortMode === 'idAsc') {
        enriched.sort((a, b) => a.id.localeCompare(b.id));
      } else if (sortMode === 'staleFirst') {
        enriched.sort((a, b) => (b.days - a.days) || (a.idx - b.idx));
      }

      const orderMap = new Map();
      enriched.forEach((item, pos) => orderMap.set(item.id, pos));
      return orderMap;
    },
    filteredRows() {
      void this.renderTick;
      const kw = this.searchTerm.trim().toLowerCase();
      const orderMap = this.lockedOrderedIds;

      const list = this.scoredRows.filter(item => {
        const okKw = !kw ||
          item.emp.id.toLowerCase().includes(kw) ||
          item.emp.name.toLowerCase().includes(kw) ||
          String(item.emp.remark || '').toLowerCase().includes(kw);
        const okGrp = this.staffGroupFilter === 'all' || (item.emp.staffGroup || '未分組') === this.staffGroupFilter;
        const empShift = item.emp.shiftName || '未設定班別';
        const okShift = this.shiftFilter === 'all' || empShift === this.shiftFilter;
        const empJob = item.emp.jobTitle || '現場人員';
        const okJob = this.jobTitleFilter === 'all' || empJob === this.jobTitleFilter;
        let okUpd = true;
        if (this.updateStatusFilter === 'overdue') okUpd = this.isEmployeeOverdue(item.emp);
        else if (this.updateStatusFilter === 'fresh') okUpd = !this.isEmployeeOverdue(item.emp);
        return okKw && okGrp && okShift && okJob && okUpd;
      });

      return [...list].sort((a, b) => {
        const pa = orderMap.has(a.emp.id) ? orderMap.get(a.emp.id) : 999999;
        const pb = orderMap.has(b.emp.id) ? orderMap.get(b.emp.id) : 999999;
        return pa - pb;
      });
    },
    totalFiltered() {
      return this.filteredRows.length;
    },
    totalPages() {
      return Math.max(1, Math.ceil(this.totalFiltered / this.pageSize));
    },
    pagedRows() {
      const safePage = Math.max(1, Math.min(this.currentPage, this.totalPages));
      const start = (safePage - 1) * this.pageSize;
      return this.filteredRows.slice(start, start + this.pageSize);
    },
    filteredGroupMasteryPct() {
      void this.renderTick;
      const rows = this.filteredRows;
      if (!rows || rows.length === 0) return 0;
      let sumGroupPct = 0;
      for (let i = 0; i < rows.length; i++) {
        sumGroupPct += rows[i].groupPct || 0;
      }
      return Math.round(sumGroupPct / rows.length);
    },
    avgMasteryPct() {
      void this.renderTick;
      const staffCnt = this.currentEmployees.length;
      const skillCnt = this.currentSkills.length;
      if (!staffCnt || !skillCnt) return 0;
      let sumChecked = 0;
      for (let i = 0; i < staffCnt; i++) {
        const e = this.currentEmployees[i];
        sumChecked += (e._f || 0) + (e._sp || 0) + (e._ca || 0);
      }
      return Math.round((sumChecked / (staffCnt * skillCnt)) * 100);
    },
    activeCellText() {
      if (this.focusedRowIdx < 0 || this.focusedColIdx < 0) return '';
      const r = this.pagedRows[this.focusedRowIdx];
      const s = this.visibleSkills[this.focusedColIdx];
      if (!r || !s) return '';
      return `聚焦：${r.emp.name} (${r.emp.id}) ｜ ${s.group} - ${s.name}`;
    }
  },
  mounted() {
    this.fetchAllData(true);
    this.fetchSnapshotsList();
    window.addEventListener('mouseup', this.handleGlobalMouseUp);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.startAutoSyncPoll();
  },
  beforeUnmount() {
    window.removeEventListener('mouseup', this.handleGlobalMouseUp);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.stopAutoSyncPoll();
    this.flushUpdates();
  },
  methods: {
    canEditStaffGroup(staffGrp) {
      if (this.isFullAccessAdmin) return true;
      const g = String(staffGrp || '未分組').trim();
      return this.myGroupShiftPermMap.has(g);
    },
    canEditShiftForGroup(staffGrp, shiftName) {
      if (this.isFullAccessAdmin) return true;
      const g = String(staffGrp || '未分組').trim();
      const shiftSet = this.myGroupShiftPermMap.get(g);
      if (!shiftSet) return false;
      if (shiftSet.has('*')) return true;
      const sh = String(shiftName || '').trim();
      if (!sh) return true;
      return shiftSet.has(sh);
    },
    canEditShift(shiftName) {
      if (this.isFullAccessAdmin) return true;
      const sh = String(shiftName || '').trim();
      if (!sh || sh === '未設定班別') return true;
      if (this.staffGroupFilter !== 'all') {
        return this.canEditShiftForGroup(this.staffGroupFilter, sh);
      }
      for (const shiftSet of this.myGroupShiftPermMap.values()) {
        if (shiftSet.has('*') || shiftSet.has(sh)) return true;
      }
      return false;
    },
    canEditEmployeeRecord(emp) {
      if (!emp) return false;
      if (this.isFullAccessAdmin) return true;
      return this.canEditShiftForGroup(emp.staffGroup, emp.shiftName);
    },
    startAutoSyncPoll() {
      this.stopAutoSyncPoll();
      this._pollTimer = setInterval(() => {
        this.checkVersionAndSilentSync();
      }, 5000);
    },
    stopAutoSyncPoll() {
      if (this._pollTimer) {
        clearInterval(this._pollTimer);
        this._pollTimer = null;
      }
    },
    handleVisibilityChange() {
      if (!document.hidden) {
        this.checkVersionAndSilentSync();
      }
    },
    isUserActivelyEditing() {
      return (
        this._isMouseDragging ||
        this._isFlushing ||
        (this._rawPendingMap && this._rawPendingMap.size > 0) ||
        this.showEmpModal ||
        this.showSkillsModal ||
        this.showAiReportModal ||
        this.loading
      );
    },
    async checkVersionAndSilentSync() {
      if (document.hidden || this._isPolling || this.isUserActivelyEditing()) return;
      this._isPolling = true;
      try {
        const verRes = await axios.get('/api/staff-competency/version');
        const remoteVer = verRes.data?.version || 0;
        if (remoteVer && remoteVer !== this._localVersion) {
          if (this.isUserActivelyEditing()) return;
          const allRes = await axios.get('/api/staff-competency/all');
          if (allRes.data?.success && allRes.data.data && !this.isUserActivelyEditing()) {
            this.appData = this.normalizeWarehouseData(allRes.data.data);
            this.renderTick++;
            this._localVersion = allRes.data.version || remoteVer;
            await this.fetchSnapshotsList();
            this.syncState = 'synced';
            this.syncStatusText = '✅ 地端已同步';
          }
        }
      } catch (e) {
      } finally {
        this._isPolling = false;
      }
    },

    normalizeWarehouseData(rawData) {
      const result = {};
      this.warehouses.forEach(wh => {
        const block = rawData?.[wh] || { skills: [], employees: [] };
        const rawSkills = [...(block.skills || [])];
        const groupOrder = [];
        rawSkills.forEach(s => {
          if (!groupOrder.includes(s.group)) groupOrder.push(s.group);
        });

        const skills = rawSkills
          .map((s, idx) => ({ ...s, _origIdx: idx }))
          .sort((a, b) => {
            const gA = groupOrder.indexOf(a.group);
            const gB = groupOrder.indexOf(b.group);
            if (gA !== gB) return gA - gB;
            const tA = SKILL_TYPE_ORDER[a.type] || 9;
            const tB = SKILL_TYPE_ORDER[b.type] || 9;
            if (tA !== tB) return tA - tB;
            return a._origIdx - b._origIdx;
          })
          .map(({ _origIdx, ...rest }) => rest);

        const skillMetaMap = new Map(skills.map(s => [s.id, { type: s.type, group: s.group }]));

        const employees = (block.employees || []).map(emp => {
          const empSkills = { ...(emp.skills || {}) };
          let f = 0, sp = 0, ca = 0, grpDone = 0, grpFieldDone = 0, grpCadreDone = 0;
          for (const sid in empSkills) {
            if (empSkills[sid] === 1) {
              const meta = skillMetaMap.get(sid);
              if (meta) {
                if (meta.type === 'field') f++;
                else if (meta.type === 'special') sp++;
                else if (meta.type === 'cadre') ca++;
                if (meta.group === emp.staffGroup) {
                  grpDone++;
                  if (meta.type === 'field') grpFieldDone++;
                  else if (meta.type === 'cadre') grpCadreDone++;
                }
              }
            }
          }
          return {
            ...emp,
            shiftName: emp.shiftName || '',
            jobTitle: emp.jobTitle || '現場人員',
            remark: emp.remark || '',
            lastUpdatedBy: emp.lastUpdatedBy || '',
            skills: empSkills,
            _f: f,
            _sp: sp,
            _ca: ca,
            _grpDone: grpDone,
            _grpFieldDone: grpFieldDone,
            _grpCadreDone: grpCadreDone
          };
        });

        result[wh] = { skills, employees };
      });
      return result;
    },

    hydrateAppData(rawData) {
      this.appData = this.normalizeWarehouseData(rawData);
      this.renderTick++;
      this.sortSnapshotVersion++;

      if (!this.isFullAccessAdmin) {
        if (this.staffGroupFilter === 'all' && this.myAllowedGroups.length === 1) {
          const myGrp = this.myAllowedGroups[0];
          if (this.staffGroupCounts[myGrp]) {
            this.staffGroupFilter = myGrp;
            this.onStaffGroupChange(myGrp);
          }
          const shiftSet = this.myGroupShiftPermMap.get(myGrp);
          if (this.shiftFilter === 'all' && shiftSet && !shiftSet.has('*') && shiftSet.size === 1) {
            const onlyShift = Array.from(shiftSet)[0];
            if (this.shiftCounts[onlyShift]) {
              this.shiftFilter = onlyShift;
            }
          }
        }
      }
    },

    getWhIcon(wh) {
      return wh === '林口倉' ? '🏢' : '📦';
    },
    formatNow() {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    },
    getDaysSince(dateStr) {
      if (!dateStr) return null;
      const parsed = new Date(String(dateStr).replace(/-/g, '/'));
      if (isNaN(parsed.getTime())) return null;
      return Math.max(0, Math.floor((Date.now() - parsed.getTime()) / (1000 * 3600 * 24)));
    },
    isEmployeeOverdue(emp) {
      if (!emp || !emp.lastUpdated) return true;
      const days = this.getDaysSince(emp.lastUpdated);
      return days === null || days >= OVERDUE_DAYS_LIMIT;
    },
    getUpdateBadgeLabel(lastUpdated) {
      if (!lastUpdated) return '尚未更新';
      const days = this.getDaysSince(lastUpdated);
      if (days === null) return lastUpdated.split(' ')[0];
      if (days >= OVERDUE_DAYS_LIMIT) return `逾${days}天`;
      return days === 0 ? '今天已更' : `${days}天前`;
    },
    getUpdateBadgeClass(lastUpdated) {
      if (!lastUpdated) return 'upd-warn';
      const days = this.getDaysSince(lastUpdated);
      if (days === null || days >= OVERDUE_DAYS_LIMIT) return 'upd-danger';
      return 'upd-ok';
    },
    async toggleQuickJobTitle(emp) {
      if (!this.canEditEmployeeRecord(emp)) return;
      const currentTitle = emp.jobTitle || '現場人員';
      const nextTitle = currentTitle === '幹部' ? '現場人員' : '幹部';
      const nowStr = this.formatNow();
      const updater = this.currentOperatorDisplay;

      emp.jobTitle = nextTitle;
      emp.lastUpdated = nowStr;
      emp.lastUpdatedBy = updater;
      this.renderTick++;

      this.syncState = 'syncing';
      this.syncStatusText = '⏳ 同步寫入中...';
      try {
        const res = await axios.post('/api/staff-competency/employee/job-title', {
          warehouse: this.currentWarehouse,
          empId: emp.id,
          jobTitle: nextTitle,
          lastUpdated: nowStr,
          updatedBy: updater
        });
        if (res.data?.version) this._localVersion = res.data.version;
        this.syncState = 'synced';
        this.syncStatusText = '✅ 地端已同步';
        ElMessage.success(`已將「${emp.name}」職務切換為：${nextTitle}`);
      } catch (e) {
        this.syncState = 'error';
        this.syncStatusText = '⚠️ 同步失敗';
        ElMessage.error('切換職務失敗：' + e.message);
      }
    },
    getRemarkPillClass(remark) {
      const r = String(remark || '');
      if (r.includes('留職停薪') || r.includes('育嬰') || r.includes('長假') || r.includes('病假')) return 'remark-leave';
      if (r.includes('支援')) return 'remark-support';
      if (r.includes('新進') || r.includes('訓練')) return 'remark-train';
      return 'remark-default';
    },
    openRemarkPopover(emp) {
      this.remarkDraft = emp.remark || '';
    },
    async saveQuickRemark(emp) {
      if (!this.canEditEmployeeRecord(emp)) return;
      const cleanRemark = String(this.remarkDraft || '').trim();
      const nowStr = this.formatNow();
      const updater = this.currentOperatorDisplay;

      emp.remark = cleanRemark;
      emp.lastUpdated = nowStr;
      emp.lastUpdatedBy = updater;
      this.renderTick++;

      document.body.click();

      this.syncState = 'syncing';
      this.syncStatusText = '⏳ 同步寫入中...';
      try {
        const res = await axios.post('/api/staff-competency/employee/remark', {
          warehouse: this.currentWarehouse,
          empId: emp.id,
          remark: cleanRemark,
          lastUpdated: nowStr,
          updatedBy: updater
        });
        if (res.data?.version) this._localVersion = res.data.version;
        this.syncState = 'synced';
        this.syncStatusText = '✅ 地端已同步';
        ElMessage.success(cleanRemark ? `已更新「${emp.name}」狀態備註：${cleanRemark}` : `已清除「${emp.name}」狀態備註`);
      } catch (e) {
        this.syncState = 'error';
        this.syncStatusText = '⚠️ 同步失敗';
        ElMessage.error('儲存狀態備註失敗：' + e.message);
      }
    },
    getSkillPct(skillId) {
      const tot = this.filteredRows.length;
      if (!tot) return 0;
      const cnt = this.skillCapableCounts[skillId] || 0;
      return Math.round((cnt / tot) * 100);
    },
    isAllVisibleChecked(emp) {
      if (this.visibleSkills.length === 0) return false;
      return this.visibleSkills.every(s => emp.skills && emp.skills[s.id] === 1);
    },
    getWarehouseGroups(wh) {
      const set = new Set();
      (this.activeDataSource[wh]?.skills || []).forEach(s => { if (s.group) set.add(s.group); });
      (this.activeDataSource[wh]?.employees || []).forEach(e => { if (e.staffGroup) set.add(e.staffGroup); });
      return Array.from(set);
    },

    resetFocus() {
      this.focusedRowIdx = -1;
      this.focusedColIdx = -1;
    },
    changePage(targetPage) {
      const clamped = Math.max(1, Math.min(targetPage, this.totalPages));
      this.currentPage = clamped;
      this.resetFocus();
      this.$nextTick(() => {
        const container = this.$refs.tableScrollContainer;
        if (container) {
          container.scrollTop = 0;
          container.focus();
        }
      });
    },
    switchWarehouse(wh) {
      this.flushUpdates();
      this.currentWarehouse = wh;
      this.groupFilter = 'all';
      this.staffGroupFilter = 'all';
      this.shiftFilter = 'all';
      this.jobTitleFilter = 'all';
      this.sortSnapshotVersion++;
      this.changePage(1);
    },
    onStaffGroupChange(grp) {
      if (grp === 'all') {
        this.groupFilter = 'all';
      } else if (this.skillGroupCounts[grp]) {
        this.groupFilter = grp;
      } else {
        this.groupFilter = 'all';
      }

      if (this.shiftFilter !== 'all') {
        const hasShiftInGroup = this.currentEmployees.some(e => {
          const okGrp = grp === 'all' || (e.staffGroup || '未分組') === grp;
          return okGrp && (e.shiftName || '未設定班別') === this.shiftFilter;
        });
        if (!hasShiftInGroup) {
          this.shiftFilter = 'all';
        }
      }

      this.changePage(1);
    },
    onSkillGroupChange() {
      this.resetFocus();
    },
    toggleFilterOverdueOnly() {
      this.updateStatusFilter = this.updateStatusFilter === 'overdue' ? 'all' : 'overdue';
      this.changePage(1);
    },

    triggerExcelPicker() {
      if (this.$refs.excelInput) {
        this.$refs.excelInput.value = '';
        this.$refs.excelInput.click();
      }
    },

    async fetchAllData(showSpinner = true) {
      if (showSpinner) this.loading = true;
      try {
        const [res, usersRes] = await Promise.all([
          axios.get('/api/staff-competency/all'),
          this.currentUsername ? axios.get('/api/get-users').catch(() => null) : Promise.resolve(null)
        ]);

        if (usersRes?.data?.users && this.currentUsername) {
          const me = usersRes.data.users.find(u => u.username === this.currentUsername);
          if (me) {
            this.liveUserPermissions = me.permissions || '';
            this.currentUserRole = me.role || this.currentUserRole;
            if (me.name) this.currentUserRealName = me.name;
            try {
              const sess = JSON.parse(localStorage.getItem('auth_session') || '{}');
              sess.permissions = me.permissions;
              sess.role = me.role;
              if (me.name) sess.name = me.name;
              localStorage.setItem('auth_session', JSON.stringify(sess));
            } catch (e) {}
          }
        }

        if (res.data?.success && res.data.data) {
          this.hydrateAppData(res.data.data);
          if (res.data.version) this._localVersion = res.data.version;
        }
      } catch (e) {
        ElMessage.error('載入人員綜合能力資料失敗：' + e.message);
      } finally {
        if (showSpinner) this.loading = false;
      }
    },

    async fetchSnapshotsList() {
      try {
        const res = await axios.get('/api/staff-competency/snapshots');
        if (res.data?.success) {
          this.snapshotsList = res.data.snapshots || [];
        }
      } catch (e) {}
    },

    async onSnapshotSelectChange(snapId) {
      this.resetFocus();
      if (!snapId) {
        this.viewingSnapshotId = null;
        this.snapshotDataCache = null;
        this.currentSnapshotTitle = '';
        this.renderTick++;
        this.sortSnapshotVersion++;
        return;
      }
      this.loading = true;
      try {
        const res = await axios.get(`/api/staff-competency/snapshots/${snapId}`);
        if (res.data?.success) {
          this.snapshotDataCache = this.normalizeWarehouseData(res.data.data);
          this.currentSnapshotTitle = res.data.snapshot?.snapshot_name || '';
          this.renderTick++;
          this.sortSnapshotVersion++;
        }
      } catch (e) {
        ElMessage.error('載入歷史快照失敗：' + e.message);
        this.viewingSnapshotId = null;
      } finally {
        this.loading = false;
      }
    },

    async createManualSnapshot() {
      if (!this.isFullAccessAdmin && this.myAllowedGroups.length === 0) {
        return ElMessage.warning('您尚未被指派可管理的作業組別，無法建立組別備份！');
      }
      try {
        const res = await axios.post('/api/staff-competency/snapshots/create', {
          operatorName: this.currentUserRealName,
          operatorId: this.currentUsername,
          targetGroups: this.targetGroupsForBackup
        });
        if (res.data?.success) {
          ElMessage.success(res.data.message);
          await this.fetchSnapshotsList();
        }
      } catch (e) {
        ElMessage.error('建立備份失敗：' + (e.response?.data?.message || e.message));
      }
    },

    restoreSingleEmployeeFromSnapshot(emp) {
      if (!this.canEditEmployeeRecord(emp)) {
        return ElMessage.warning(`您無權限還原【${emp.staffGroup} - ${emp.shiftName || '全班'}】的組員資料！`);
      }
      ElMessageBox.confirm(
        `確定要將【${emp.name} (${emp.id})】的能力勾選紀錄還原成此備份快照的狀態嗎？`,
        '還原單一組員能力確認',
        { confirmButtonText: '確定還原', cancelButtonText: '取消', type: 'warning' }
      ).then(async () => {
        const res = await axios.post('/api/staff-competency/snapshots/restore', {
          snapshotId: this.viewingSnapshotId,
          warehouse: this.currentWarehouse,
          empId: emp.id,
          allowedGroups: this.myAllowedGroups,
          updatedBy: this.currentOperatorDisplay
        });
        if (res.data?.success) {
          ElMessage.success(res.data.message);
          this.viewingSnapshotId = null;
          this.snapshotDataCache = null;
          await this.fetchAllData(true);
        }
      }).catch(() => {});
    },

    restoreGroupFromSnapshot(grpName) {
      if (!this.canEditStaffGroup(grpName)) {
        return ElMessage.warning(`您無權限還原【${grpName}】的資料！`);
      }
      ElMessageBox.confirm(
        `確定要將【${this.currentWarehouse} - ${grpName}】中您有權限管理的人員能力勾選紀錄還原至此備份快照狀態嗎？`,
        '還原組別能力確認',
        { confirmButtonText: '確定還原', cancelButtonText: '取消', type: 'warning' }
      ).then(async () => {
        const res = await axios.post('/api/staff-competency/snapshots/restore', {
          snapshotId: this.viewingSnapshotId,
          warehouse: this.currentWarehouse,
          staffGroup: grpName,
          allowedGroups: this.myAllowedGroups,
          updatedBy: this.currentOperatorDisplay
        });
        if (res.data?.success) {
          ElMessage.success(res.data.message);
          this.viewingSnapshotId = null;
          this.snapshotDataCache = null;
          await this.fetchAllData(true);
        }
      }).catch(() => {});
    },

    async resetWarehouseSkillsToLatest() {
      await this.flushUpdates();
      await this.fetchAllData(true);
      await this.fetchSnapshotsList();
      ElMessage.success(`已重新整理【${this.currentWarehouse}】最新資料並更新排序！`);
    },

    ensureFocusedCellVisible() {
      this.$nextTick(() => {
        const container = this.$refs.tableScrollContainer;
        if (!container || this.focusedRowIdx < 0 || this.focusedColIdx < 0) return;

        const cell = container.querySelector(
          `tbody td.skill-cell[data-r="${this.focusedRowIdx}"][data-c="${this.focusedColIdx}"]`
        );
        if (!cell) return;

        const stickyLeft = this.stickyLeftTotalPx;
        const cellLeft = cell.offsetLeft;
        const cellRight = cellLeft + cell.offsetWidth;
        const viewLeft = container.scrollLeft + stickyLeft;
        const viewRight = container.scrollLeft + container.clientWidth - 16;

        if (cellLeft < viewLeft) {
          container.scrollLeft = Math.max(0, cellLeft - stickyLeft - 8);
        } else if (cellRight > viewRight) {
          container.scrollLeft = cellRight - container.clientWidth + 24;
        }

        const stickyTopHeight = 80;
        const stickyBottomHeight = 40;
        const cellTop = cell.offsetTop;
        const cellBottom = cellTop + cell.offsetHeight;
        const viewTop = container.scrollTop + stickyTopHeight;
        const viewBottom = container.scrollTop + container.clientHeight - stickyBottomHeight;

        if (cellTop < viewTop) {
          container.scrollTop = Math.max(0, cellTop - stickyTopHeight - 8);
        } else if (cellBottom > viewBottom) {
          container.scrollTop = cellBottom - container.clientHeight + stickyBottomHeight + 8;
        }
      });
    },

    onTbodyMouseDown(e) {
      if (e.button !== 0 || this.viewingSnapshotId) return;
      const td = e.target.closest('td.skill-cell');
      if (!td) return;
      const rIdx = Number(td.dataset.r);
      const cIdx = Number(td.dataset.c);
      if (isNaN(rIdx) || isNaN(cIdx)) return;

      const row = this.pagedRows[rIdx];
      const skill = this.visibleSkills[cIdx];
      if (!row || !skill) return;

      if (!row.canEdit) {
        ElMessage.warning(`🔒 您無權限修改【${row.emp.staffGroup || '他組'} - ${row.emp.shiftName || '未設班別'}】組員「${row.emp.name}」的能力紀錄`);
        return;
      }

      const curVal = row.emp.skills?.[skill.id] === 1 ? 1 : 0;
      const targetVal = curVal === 1 ? 0 : 1;

      this._isMouseDragging = true;
      this._dragTargetVal = targetVal;
      this.focusedRowIdx = rIdx;
      this.focusedColIdx = cIdx;
      this.setCellExplicitValue(rIdx, cIdx, targetVal);

      if (this.$refs.tableScrollContainer) {
        this.$refs.tableScrollContainer.focus({ preventScroll: true });
      }
    },

    onTbodyMouseOver(e) {
      if (!this._isMouseDragging || this.viewingSnapshotId) return;
      const td = e.target.closest('td.skill-cell');
      if (!td) return;
      const rIdx = Number(td.dataset.r);
      const cIdx = Number(td.dataset.c);
      if (isNaN(rIdx) || isNaN(cIdx)) return;

      const row = this.pagedRows[rIdx];
      if (!row || !row.canEdit) return;

      this.focusedRowIdx = rIdx;
      this.focusedColIdx = cIdx;
      this.setCellExplicitValue(rIdx, cIdx, this._dragTargetVal);
    },

    handleGlobalMouseUp() {
      this._isMouseDragging = false;
    },

    handleMatrixKeydown(e) {
      if (this.pagedRows.length === 0 || this.visibleSkills.length === 0) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        if (this.focusedRowIdx < 0 || this.focusedColIdx < 0) {
          this.focusedRowIdx = 0;
          this.focusedColIdx = 0;
          this.ensureFocusedCellVisible();
          return;
        }
        if (e.key === 'ArrowUp') this.focusedRowIdx = Math.max(0, this.focusedRowIdx - 1);
        if (e.key === 'ArrowDown') this.focusedRowIdx = Math.min(this.pagedRows.length - 1, this.focusedRowIdx + 1);
        if (e.key === 'ArrowLeft') this.focusedColIdx = Math.max(0, this.focusedColIdx - 1);
        if (e.key === 'ArrowRight') this.focusedColIdx = Math.min(this.visibleSkills.length - 1, this.focusedColIdx + 1);
        this.ensureFocusedCellVisible();
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (this.focusedRowIdx >= 0 && this.focusedColIdx >= 0 && !this.viewingSnapshotId) {
          e.preventDefault();
          const row = this.pagedRows[this.focusedRowIdx];
          if (row && row.canEdit) {
            this.toggleCell(this.focusedRowIdx, this.focusedColIdx);
          }
        }
      }
    },

    setCellExplicitValue(rIdx, cIdx, targetVal) {
      const row = this.pagedRows[rIdx];
      const skill = this.visibleSkills[cIdx];
      if (!row || !skill || !row.canEdit) return;

      const emp = row.emp;
      if (!emp.skills) emp.skills = {};
      const curVal = emp.skills[skill.id] === 1 ? 1 : 0;
      if (curVal === targetVal) return;

      const delta = targetVal === 1 ? 1 : -1;
      const nowStr = this.formatNow();
      const updater = this.currentOperatorDisplay;

      if (targetVal === 1) emp.skills[skill.id] = 1;
      else delete emp.skills[skill.id];

      if (skill.type === 'field') emp._f = Math.max(0, (emp._f || 0) + delta);
      else if (skill.type === 'special') emp._sp = Math.max(0, (emp._sp || 0) + delta);
      else if (skill.type === 'cadre') emp._ca = Math.max(0, (emp._ca || 0) + delta);

      if (skill.group === emp.staffGroup) {
        emp._grpDone = Math.max(0, (emp._grpDone || 0) + delta);
        if (skill.type === 'field') emp._grpFieldDone = Math.max(0, (emp._grpFieldDone || 0) + delta);
        else if (skill.type === 'cadre') emp._grpCadreDone = Math.max(0, (emp._grpCadreDone || 0) + delta);
      }

      emp.lastUpdated = nowStr;
      emp.lastUpdatedBy = updater;
      this.renderTick++;

      this.queueUpdate(this.currentWarehouse, emp.id, skill.id, targetVal, nowStr, updater);
    },

    toggleCell(rIdx, cIdx) {
      const row = this.pagedRows[rIdx];
      const skill = this.visibleSkills[cIdx];
      if (!row || !skill || !row.canEdit) return;
      const newVal = row.emp.skills?.[skill.id] === 1 ? 0 : 1;
      this.setCellExplicitValue(rIdx, cIdx, newVal);
    },

    toggleAllSkillsForEmployee(emp) {
      if (!this.canEditEmployeeRecord(emp)) return;
      if (this.visibleSkills.length === 0) return;
      if (!emp.skills) emp.skills = {};
      const targetVal = this.isAllVisibleChecked(emp) ? 0 : 1;
      const nowStr = this.formatNow();
      const updater = this.currentOperatorDisplay;

      this.visibleSkills.forEach(s => {
        const wasChecked = emp.skills[s.id] === 1;
        if (targetVal === 1 && !wasChecked) {
          emp.skills[s.id] = 1;
          if (s.type === 'field') emp._f = (emp._f || 0) + 1;
          else if (s.type === 'special') emp._sp = (emp._sp || 0) + 1;
          else if (s.type === 'cadre') emp._ca = (emp._ca || 0) + 1;
          if (s.group === emp.staffGroup) {
            emp._grpDone = (emp._grpDone || 0) + 1;
            if (s.type === 'field') emp._grpFieldDone = (emp._grpFieldDone || 0) + 1;
            else if (s.type === 'cadre') emp._grpCadreDone = (emp._grpCadreDone || 0) + 1;
          }
          this.queueUpdate(this.currentWarehouse, emp.id, s.id, 1, nowStr, updater);
        } else if (targetVal === 0 && wasChecked) {
          delete emp.skills[s.id];
          if (s.type === 'field') emp._f = Math.max(0, (emp._f || 0) - 1);
          else if (s.type === 'special') emp._sp = Math.max(0, (emp._sp || 0) - 1);
          else if (s.type === 'cadre') emp._ca = Math.max(0, (emp._ca || 0) - 1);
          if (s.group === emp.staffGroup) {
            emp._grpDone = Math.max(0, (emp._grpDone || 0) - 1);
            if (s.type === 'field') emp._grpFieldDone = Math.max(0, (emp._grpFieldDone || 0) - 1);
            else if (s.type === 'cadre') emp._grpCadreDone = Math.max(0, (emp._grpCadreDone || 0) - 1);
          }
          this.queueUpdate(this.currentWarehouse, emp.id, s.id, 0, nowStr, updater);
        }
      });
      emp.lastUpdated = nowStr;
      emp.lastUpdatedBy = updater;
      this.renderTick++;
      ElMessage.success(targetVal === 1 ? `已全勾選「${emp.name}」目前顯示能力` : `已取消「${emp.name}」目前顯示能力`);
    },

    queueUpdate(whName, empId, skillId, val, lastUpdated, updatedBy) {
      const key = `${whName}|||${empId}|||${skillId}`;
      this._rawPendingMap.set(key, { whName, empId, skillId, val, lastUpdated, updatedBy });

      clearTimeout(this._syncTimer);
      this._syncTimer = setTimeout(() => this.flushUpdates(), 1200);
    },
    async flushUpdates() {
      if (!this._rawPendingMap || this._rawPendingMap.size === 0) return;
      const batch = Array.from(this._rawPendingMap.values());
      this._rawPendingMap.clear();
      this._isFlushing = true;

      this.syncState = 'syncing';
      this.syncStatusText = '⏳ 同步寫入中...';

      try {
        const res = await axios.post('/api/staff-competency/batch-toggle', {
          updates: batch,
          updatedBy: this.currentOperatorDisplay
        });
        if (res.data?.version) {
          this._localVersion = res.data.version;
        }
        if (this._rawPendingMap.size === 0) {
          this.syncState = 'synced';
          this.syncStatusText = '✅ 地端已同步';
        }
      } catch (e) {
        batch.forEach(item => {
          const key = `${item.whName}|||${item.empId}|||${item.skillId}`;
          if (!this._rawPendingMap.has(key)) {
            this._rawPendingMap.set(key, item);
          }
        });
        this.syncState = 'error';
        this.syncStatusText = '⚠️ 同步重試中';
      } finally {
        this._isFlushing = false;
      }
    },

    onEmpFormGroupChange(newGrp) {
      if (this.isFullAccessAdmin) return;
      const shiftSet = this.myGroupShiftPermMap.get(newGrp);
      if (shiftSet && !shiftSet.has('*')) {
        const allowed = Array.from(shiftSet);
        if (!allowed.includes(this.empForm.shiftName)) {
          this.empForm.shiftName = allowed[0] || '';
        }
      }
    },

    openAddEmployeeModal() {
      const allowedOpts = this.editableGroupOptionsForForm;
      if (!this.isFullAccessAdmin && allowedOpts.length === 0) {
        return ElMessage.warning('您尚未被指派可管理的作業組別，請聯繫管理員於「帳號權限管理」中設定！');
      }
      const initialGroup = allowedOpts.includes(this.staffGroupFilter) ? this.staffGroupFilter : (allowedOpts[0] || '');
      this.editingOriginalEmp = null;
      this.empForm = {
        warehouse: this.currentWarehouse,
        staffGroup: initialGroup,
        shiftName: '日班',
        jobTitle: '現場人員',
        id: '',
        name: '',
        remark: '',
        markReviewed: true,
        skills: {}
      };
      this.$nextTick(() => {
        const allowedShifts = this.editableShiftOptionsForForm;
        this.empForm.shiftName = allowedShifts.includes(this.shiftFilter) ? this.shiftFilter : (allowedShifts[0] || '日班');
      });
      this.showEmpModal = true;
    },
    openEditEmployeeModal(emp) {
      if (!this.canEditEmployeeRecord(emp)) return;
      this.editingOriginalEmp = {
        warehouse: this.currentWarehouse,
        id: emp.id,
        lastUpdated: emp.lastUpdated,
        lastUpdatedBy: emp.lastUpdatedBy || ''
      };
      this.empForm = {
        warehouse: this.currentWarehouse,
        staffGroup: emp.staffGroup || '',
        shiftName: emp.shiftName || '',
        jobTitle: emp.jobTitle || '現場人員',
        id: emp.id,
        name: emp.name,
        remark: emp.remark || '',
        markReviewed: true,
        skills: { ...(emp.skills || {}) }
      };
      this.showEmpModal = true;
    },
    toggleModalSingleSkill(skillId, checked) {
      if (checked) this.empForm.skills[skillId] = 1;
      else delete this.empForm.skills[skillId];
    },
    toggleModalSkills(targetType, checked) {
      const skills = this.appData[this.empForm.warehouse]?.skills || [];
      skills.forEach(s => {
        if (targetType === 'all' || s.type === targetType) {
          if (checked) this.empForm.skills[s.id] = 1;
          else delete this.empForm.skills[s.id];
        }
      });
    },
    async saveEmployee() {
      let cleanId = String(this.empForm.id || '').trim();
      if (/^\d{5}$/.test(cleanId)) cleanId = cleanId.padStart(6, '0');
      const cleanName = String(this.empForm.name || '').trim();
      const targetGrp = String(this.empForm.staffGroup || '').trim();
      const targetShift = String(this.empForm.shiftName || '').trim();
      const targetJobTitle = String(this.empForm.jobTitle || '現場人員').trim() || '現場人員';
      if (!cleanId || !cleanName || !targetGrp) {
        return ElMessage.warning('請完整填寫組別、員工編號與姓名！');
      }
      if (!this.canEditShiftForGroup(targetGrp, targetShift)) {
        return ElMessage.warning(`您無權限新增或編輯【${targetGrp} - ${targetShift || '全班'}】的人員！`);
      }

      const finalLastUpdated = this.empForm.markReviewed
        ? this.formatNow()
        : (this.editingOriginalEmp?.lastUpdated || '');
      const finalLastUpdatedBy = this.empForm.markReviewed
        ? this.currentOperatorDisplay
        : (this.editingOriginalEmp?.lastUpdatedBy || '');

      const payloadEmp = {
        id: cleanId,
        name: cleanName,
        staffGroup: targetGrp,
        shiftName: targetShift,
        jobTitle: targetJobTitle,
        remark: String(this.empForm.remark || '').trim(),
        lastUpdated: finalLastUpdated,
        lastUpdatedBy: finalLastUpdatedBy,
        skills: { ...this.empForm.skills }
      };

      try {
        await axios.post('/api/staff-competency/employee/save', {
          originalWarehouse: this.editingOriginalEmp?.warehouse,
          originalEmpId: this.editingOriginalEmp?.id,
          targetWarehouse: this.empForm.warehouse,
          emp: payloadEmp
        });
        this.showEmpModal = false;
        await this.fetchAllData(true);
        this.currentWarehouse = this.empForm.warehouse;
        ElMessage.success(`🎉 已儲存人員資料：${cleanName} (${cleanId})`);
      } catch (e) {
        ElMessage.error('儲存人員失敗：' + e.message);
      }
    },
    confirmDeleteEmployee(emp) {
      if (!this.canEditEmployeeRecord(emp)) return;
      ElMessageBox.confirm(`確定要從【${this.currentWarehouse}】移除 ${emp.name} (${emp.id}) 嗎？`, '刪除人員確認', {
        confirmButtonText: '確定刪除',
        cancelButtonText: '取消',
        type: 'warning'
      }).then(async () => {
        await axios.post('/api/staff-competency/employee/delete', {
          warehouse: this.currentWarehouse,
          empId: emp.id
        });
        await this.fetchAllData(true);
        ElMessage.success(`已移除 ${emp.name}`);
      }).catch(() => {});
    },

    openManageSkillsModal() {
      if (!this.isStrictlySysAdmin) {
        return ElMessage.error('⛔ 只有系統管理員可以管理能力項目！');
      }
      const existingGroups = this.getWarehouseGroups(this.currentWarehouse);
      this.manageWh = this.currentWarehouse;
      this.newSkillGroup = this.groupFilter !== 'all' ? this.groupFilter : (existingGroups[0] || '');
      this.newSkillType = 'field';
      this.newSkillName = '';
      this.editingSkillTarget = null;
      this.showSkillsModal = true;
    },
    async addNewSkill() {
      if (!this.isStrictlySysAdmin) {
        return ElMessage.error('⛔ 只有系統管理員可以新增能力項目！');
      }
      const name = this.newSkillName.trim();
      const group = this.newSkillGroup.trim();
      const type = this.newSkillType;
      if (!group) return ElMessage.warning('請選擇或輸入作業組別！');
      if (!name) return ElMessage.warning('請輸入能力名稱！');

      const subHeader = type === 'cadre' ? '幹部所需能力' : (type === 'special' ? '異動單人員' : '現場人員所需能力');
      const skill = {
        id: `${group}::${subHeader}::${name}`,
        group,
        type,
        name,
        subHeader
      };

      try {
        await axios.post('/api/staff-competency/skill/add', {
          warehouse: this.manageWh,
          skill,
          isSysAdmin: true
        });
        this.newSkillName = '';
        await this.fetchAllData(true);
        ElMessage.success(`已新增能力：【${this.manageWh} - ${group}】${name}`);
      } catch (e) {
        ElMessage.error('新增能力失敗：' + (e.response?.data?.message || e.message));
      }
    },
    startEditSkill(skill) {
      if (!this.isStrictlySysAdmin) {
        return ElMessage.error('⛔ 只有系統管理員可以修改能力項目！');
      }
      this.editingSkillTarget = skill;
      this.editSkillForm = {
        group: skill.group,
        type: skill.type,
        name: skill.name
      };
    },
    async saveEditedSkill() {
      if (!this.isStrictlySysAdmin || !this.editingSkillTarget) return;
      const cleanName = String(this.editSkillForm.name || '').trim();
      const cleanGroup = String(this.editSkillForm.group || '').trim();
      const cleanType = this.editSkillForm.type;

      if (!cleanGroup) return ElMessage.warning('請選擇或輸入所屬組別！');
      if (!cleanName) return ElMessage.warning('請輸入能力名稱！');

      try {
        await axios.post('/api/staff-competency/skill/update', {
          warehouse: this.manageWh,
          originalSkillId: this.editingSkillTarget.id,
          skill: {
            group: cleanGroup,
            type: cleanType,
            name: cleanName
          },
          isSysAdmin: true
        });
        this.editingSkillTarget = null;
        await this.fetchAllData(true);
        ElMessage.success(`🎉 已修改能力項目為：【${cleanGroup}】${cleanName}`);
      } catch (e) {
        ElMessage.error('修改能力失敗：' + (e.response?.data?.message || e.message));
      }
    },
    removeSkill(skill) {
      if (!this.isStrictlySysAdmin) {
        return ElMessage.error('⛔ 只有系統管理員可以刪除能力項目！');
      }
      ElMessageBox.confirm(`確定要刪除【${this.manageWh} - ${skill.group}】的「${skill.name}」嗎？（所有人員在此項目的勾選紀錄將一併清除）`, '刪除能力確認', {
        confirmButtonText: '確定刪除',
        cancelButtonText: '取消',
        type: 'warning'
      }).then(async () => {
        await axios.post('/api/staff-competency/skill/delete', {
          warehouse: this.manageWh,
          skillId: skill.id,
          isSysAdmin: true
        });
        if (this.editingSkillTarget && this.editingSkillTarget.id === skill.id) {
          this.editingSkillTarget = null;
        }
        await this.fetchAllData(true);
        ElMessage.success(`已刪除能力項目：${skill.name}`);
      }).catch(() => {});
    },

    async handleExcelImport(e) {
      const file = e.target.files?.[0];
      if (!file) return;
      this.loading = true;
      try {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });

        const mapWhName = (raw) => {
          const clean = String(raw || '').replace(/\s+/g, '');
          if (clean.includes('林口')) return '林口倉';
          if (clean.includes('3PL一') || clean.includes('3PL1')) return '3PL一組';
          return '';
        };

        const isMasterWorkbook = wb.SheetNames.some(s => Boolean(mapWhName(s)));

        if (isMasterWorkbook) {
          if (!this.isFullAccessAdmin) {
            ElMessage.error('⛔ 只有最高管理員可以匯入「人員能力表-主檔」！現場幹部請匯入所屬組別的「組檔」。');
            return;
          }

          const updatedPayload = {};
          let importedSheets = 0;

          wb.SheetNames.forEach(sheetName => {
            const matchedWh = mapWhName(sheetName);
            if (!matchedWh) return;

            const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
            if (rows.length < 4) return;

            let headerRowIdx = 1;
            let grpColIdx = 0;
            let shiftColIdx = -1;
            let idColIdx = 1;
            let nameColIdx = 2;
            let jobColIdx = -1;

            for (let r = 0; r < Math.min(rows.length, 5); r++) {
              const rowNorm = (rows[r] || []).map(x => String(x || '').replace(/\s+/g, ''));
              const foundId = rowNorm.findIndex(x => x === '員編' || x === '員工編號' || x === '工號');
              const foundName = rowNorm.findIndex(x => x === '姓名' || x === '員工姓名');
              if (foundId !== -1 && foundName !== -1) {
                headerRowIdx = r;
                idColIdx = foundId;
                nameColIdx = foundName;
                const foundGrp = rowNorm.findIndex(x => x === '組別' || x === '所屬組別');
                if (foundGrp !== -1) grpColIdx = foundGrp;
                shiftColIdx = rowNorm.findIndex(x => x === '班別' || x === '班次');
                jobColIdx = rowNorm.findIndex(x => x === '職務' || x === '職稱');
                break;
              }
            }

            const skillStartCol = Math.max(nameColIdx, jobColIdx) + 1;
            const row1 = (rows[headerRowIdx] || []).map(x => String(x || '').replace(/\s+/g, ''));
            const skillNameRowIdx = headerRowIdx + 1;

            let fCol = row1.findIndex(x => x === '現場小計' || x === '能力總分' || x === '現場');
            if (fCol <= skillStartCol) fCol = (rows[skillNameRowIdx] || []).length;
            const remarkCol = row1.findIndex(x => x.includes('備註') || x.includes('狀態'));
            const updCol = row1.findIndex(x => x.includes('最後更新時間') || x === '最後更新');
            const updByCol = row1.findIndex(x => x.includes('更新帳號') || x.includes('更新人'));

            const parsedSkills = [];
            const seenSkillIds = new Set();
            const colToSkillId = {};

            let actGrp = '未分組';
            let actSub = '現場人員所需能力';
            let actType = 'field';

            for (let c = skillStartCol; c < fCol; c++) {
              const gTxt = String(rows[0]?.[c] || '').trim();
              const sTxt = String(rows[headerRowIdx]?.[c] || '').trim();
              const nTxt = String(rows[skillNameRowIdx]?.[c] || '').trim();
              if (gTxt && !gTxt.includes('加總')) actGrp = gTxt;
              if (sTxt) {
                actSub = sTxt;
                if (sTxt.includes('幹部') || sTxt.includes('部門管理')) actType = 'cadre';
                else if (sTxt.includes('異動')) actType = 'special';
                else actType = 'field';
              }
              if (!nTxt) continue;

              let sid = `${actGrp}::${actSub}::${nTxt}`;
              let suffix = 2;
              while (seenSkillIds.has(sid)) {
                sid = `${actGrp}::${actSub}::${nTxt}(${suffix++})`;
              }
              seenSkillIds.add(sid);

              parsedSkills.push({ id: sid, group: actGrp, type: actType, name: nTxt, subHeader: actSub });
              colToSkillId[c] = sid;
            }

            const newEmployees = [];
            for (let r = skillNameRowIdx + 1; r < rows.length; r++) {
              const row = rows[r] || [];
              let rawId = String(row[idColIdx] ?? '').trim();
              if (rawId.endsWith('.0')) rawId = rawId.slice(0, -2);
              if (/^\d{5}$/.test(rawId)) rawId = rawId.padStart(6, '0');
              const empName = String(row[nameColIdx] ?? '').trim();
              if (!rawId || !empName || rawId.includes('會做人數') || rawId === '員編') continue;

              const rawGrp = String(row[grpColIdx] ?? '').trim();
              const staffGroup = (rawGrp && rawGrp !== '十二倉') ? rawGrp : '未分組';
              const shiftName = shiftColIdx !== -1 ? String(row[shiftColIdx] ?? '').trim() : '';
              const rawJob = jobColIdx !== -1 ? String(row[jobColIdx] ?? '').trim() : '';
              const jobTitle = rawJob || '現場人員';
              const skills = {};
              Object.entries(colToSkillId).forEach(([cStr, sid]) => {
                const v = row[Number(cStr)];
                if (v === 1 || v === '1' || v === '✓' || v === 'V' || v === true) {
                  skills[sid] = 1;
                }
              });
              const remark = remarkCol !== -1 ? String(row[remarkCol] ?? '').trim() : '';
              const lastUpdated = updCol !== -1 ? String(row[updCol] ?? '').trim() : '';
              const lastUpdatedBy = updByCol !== -1 ? String(row[updByCol] ?? '').trim() : '';
              newEmployees.push({ id: rawId, name: empName, staffGroup, shiftName, jobTitle, remark, lastUpdated, lastUpdatedBy, skills });
            }

            if (parsedSkills.length > 0 || newEmployees.length > 0) {
              updatedPayload[matchedWh] = { skills: parsedSkills, employees: newEmployees };
              importedSheets++;
            }
          });

          if (importedSheets > 0) {
            const res = await axios.post('/api/staff-competency/import-master', {
              data: updatedPayload,
              updatedBy: this.currentOperatorDisplay
            });
            if (res.data?.version) this._localVersion = res.data.version;
            if (res.data?.data) this.hydrateAppData(res.data.data);
            await this.fetchSnapshotsList();
            ElMessage.success(res.data?.message || '🎉 主檔匯入成功！');
          } else {
            ElMessage.warning('主檔分頁未解析到有效人員或能力欄位，請確認格式');
          }
          return;
        }

        const groupsData = [];
        const deniedSheets = [];
        let skippedOtherShiftCount = 0;

        wb.SheetNames.forEach(sheetName => {
          const cleanSheetGroup = String(sheetName || '').trim();
          const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
          if (rows.length < 4) return;

          let headerRowIdx = 2;
          let grpColIdx = 0;
          let shiftColIdx = 1;
          let idColIdx = 2;
          let nameColIdx = 3;
          let jobColIdx = -1;

          for (let r = 0; r < Math.min(rows.length, 5); r++) {
            const rowNorm = (rows[r] || []).map(x => String(x || '').replace(/\s+/g, ''));
            const foundId = rowNorm.findIndex(x => x === '員編' || x === '員工編號' || x === '工號');
            const foundName = rowNorm.findIndex(x => x === '姓名' || x === '員工姓名');
            if (foundId !== -1 && foundName !== -1) {
              headerRowIdx = r;
              idColIdx = foundId;
              nameColIdx = foundName;
              const foundGrp = rowNorm.findIndex(x => x === '組別' || x === '所屬組別');
              if (foundGrp !== -1) grpColIdx = foundGrp;
              shiftColIdx = rowNorm.findIndex(x => x === '班別' || x === '班次');
              jobColIdx = rowNorm.findIndex(x => x === '職務' || x === '職稱');
              break;
            }
          }

          const skillStartCol = Math.max(nameColIdx, jobColIdx) + 1;
          const groupName = String(rows[0]?.[skillStartCol] || cleanSheetGroup).trim();
          if (!this.canEditStaffGroup(groupName)) {
            deniedSheets.push(groupName);
            return;
          }

          const headerRow = (rows[headerRowIdx] || []).map(x => String(x || '').replace(/\s+/g, ''));
          const remarkCol = headerRow.findIndex(x => x.includes('備註') || x.includes('狀態'));
          const skillIds = [];
          const colToSkillId = {};
          let actSub = '現場人員所需能力';

          for (let c = skillStartCol; c < headerRow.length; c++) {
            const sTxt = String(rows[1]?.[c] || '').trim();
            const nTxt = String(rows[headerRowIdx]?.[c] || '').trim();
            if (sTxt) actSub = sTxt;
            if (!nTxt || nTxt.includes('小計') || nTxt.includes('總分') || nTxt.includes('排名') || nTxt.includes('更新') || nTxt.includes('備註')) continue;

            const sid = `${groupName}::${actSub}::${nTxt}`;
            skillIds.push(sid);
            colToSkillId[c] = sid;
          }

          const emps = [];
          const nowStr = this.formatNow();
          for (let r = headerRowIdx + 1; r < rows.length; r++) {
            const row = rows[r] || [];
            let rawId = String(row[idColIdx] ?? '').trim();
            if (rawId.endsWith('.0')) rawId = rawId.slice(0, -2);
            if (/^\d{5}$/.test(rawId)) rawId = rawId.padStart(6, '0');
            const empName = String(row[nameColIdx] ?? '').trim();
            if (!rawId || !empName || rawId.includes('會做人數') || rawId === '員編') continue;

            const staffGroup = String(row[grpColIdx] ?? '').trim() || groupName;
            const shiftName = shiftColIdx !== -1 ? String(row[shiftColIdx] ?? '').trim() : '';
            const rawJob = jobColIdx !== -1 ? String(row[jobColIdx] ?? '').trim() : '';
            const jobTitle = rawJob || '現場人員';

            if (!this.canEditShiftForGroup(staffGroup, shiftName)) {
              skippedOtherShiftCount++;
              continue;
            }

            const skills = {};
            let hasAnyChecked = false;
            Object.entries(colToSkillId).forEach(([cStr, sid]) => {
              const v = row[Number(cStr)];
              if (v === 1 || v === '1' || v === '✓' || v === 'V' || v === true) {
                skills[sid] = 1;
                hasAnyChecked = true;
              }
            });

            const remark = remarkCol !== -1 ? String(row[remarkCol] ?? '').trim() : '';

            emps.push({
              id: rawId,
              name: empName,
              staffGroup,
              shiftName,
              jobTitle,
              remark,
              lastUpdated: hasAnyChecked ? nowStr : '',
              skills
            });
          }

          if (emps.length > 0) {
            groupsData.push({ groupName, skillIds, employees: emps });
          }
        });

        if (deniedSheets.length > 0 && groupsData.length === 0) {
          ElMessage.error(`⛔ 權限不足：您僅可匯入【${this.myEditableScopeLabel}】，無法匯入【${deniedSheets.join('、')}】！`);
          return;
        }

        if (groupsData.length > 0) {
          const res = await axios.post('/api/staff-competency/import-group-merge', {
            warehouse: this.currentWarehouse,
            groupsData,
            updatedBy: this.currentOperatorDisplay
          });
          if (res.data?.version) this._localVersion = res.data.version;
          if (res.data?.data) this.hydrateAppData(res.data.data);
          await this.fetchSnapshotsList();
          const skipInfo = skippedOtherShiftCount > 0 ? `（已自動保護略過非您負責班別的 ${skippedOtherShiftCount} 位組員）` : '';
          ElMessage.success((res.data?.message || '🎉 各組能力合併匯入成功！') + skipInfo);
        } else {
          ElMessage.warning(`未找到符合您權限範圍【${this.myEditableScopeLabel}】的可匯入資料`);
        }
      } catch (err) {
        const backendMsg = err.response?.data?.message || err.message;
        const status = err.response?.status ? ` (HTTP ${err.response.status})` : '';
        ElMessage.error(`Excel 匯入失敗${status}：${backendMsg}`);
      } finally {
        this.loading = false;
        if (this.$refs.excelInput) this.$refs.excelInput.value = '';
      }
    },

    exportToExcel() {
      const wb = XLSX.utils.book_new();
      const sourceObj = this.activeDataSource;
      this.warehouses.forEach(wh => {
        const whData = sourceObj[wh] || { skills: [], employees: [] };
        const skills = whData.skills;
        const employees = whData.employees;

        const row1 = ['基本資料', '', '', '', ''];
        const row2 = ['組別', '班別', '員編', '姓名', '職務'];
        const row3 = ['', '', '', '', ''];

        skills.forEach(s => {
          row1.push(s.group);
          row2.push(s.subHeader || (s.type === 'cadre' ? '幹部所需能力' : (s.type === 'special' ? '異動單人員' : '現場人員所需能力')));
          row3.push(s.name);
        });

        row1.push('能力加總、排名與更新狀態', '', '', '', '', '', '', '');
        row2.push('現場小計', '異動單小計', '幹部小計', '能力總分', '排名', '狀態備註', '能力最後更新時間', '最後更新帳號');
        row3.push('', '', '', '', '', '', '', '');

        const scored = employees.map(emp => ({
          emp,
          f: emp._f || 0,
          sp: emp._sp || 0,
          ca: emp._ca || 0,
          total: (emp._f || 0) + (emp._sp || 0) + (emp._ca || 0)
        }));

        const sortedTotals = [...scored].map(x => x.total).sort((a, b) => b - a);
        const sheetRows = [row1, row2, row3];

        scored.forEach(item => {
          const rank = sortedTotals.indexOf(item.total) + 1;
          const r = [
            item.emp.staffGroup || '',
            item.emp.shiftName || '',
            item.emp.id,
            item.emp.name,
            item.emp.jobTitle || '現場人員'
          ];
          skills.forEach(s => r.push(item.emp.skills && item.emp.skills[s.id] === 1 ? 1 : ''));
          r.push(
            item.f,
            item.sp,
            item.ca,
            item.total,
            rank,
            item.emp.remark || '',
            item.emp.lastUpdated || '',
            item.emp.lastUpdatedBy || ''
          );
          sheetRows.push(r);
        });

        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        XLSX.utils.book_append_sheet(wb, ws, wh);
      });

      const tag = this.viewingSnapshotId ? `備份快照_${this.viewingSnapshotId}` : new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `人員綜合能力表_${tag}.xlsx`);
      ElMessage.success('🎉 已成功匯出人員綜合能力表！');
    },

    openAiWorkforceModal() {
      this.aiReportTargetGroup = this.staffGroupFilter !== 'all' ? this.staffGroupFilter : 'all';
      this.showAiReportModal = true;
      this.generateAiWorkforceReport();
    },
    async generateAiWorkforceReport() {
      this.aiReportLoading = true;
      try {
        const res = await axios.post('/api/staff-competency/ai-workforce-report', {
          warehouse: this.currentWarehouse,
          targetGroup: this.aiReportTargetGroup
        });
        if (res.data?.success) {
          this.aiReportData = res.data;
        }
      } catch (e) {
        ElMessage.error('產生 AI 人力值分析報表失敗：' + (e.response?.data?.message || e.message));
      } finally {
        this.aiReportLoading = false;
      }
    },
    copyAiNarrativeText() {
      if (!this.aiReportData?.aiNarrative) return;
      navigator.clipboard.writeText(this.aiReportData.aiNarrative)
        .then(() => ElMessage.success('📋 已複製 AI 人力值分析報告文字！'))
        .catch(() => ElMessage.warning('瀏覽器未允許自動複製，請手動選取複製'));
    },
    exportAiReportExcel() {
      if (!this.aiReportData) return;
      const wb = XLSX.utils.book_new();
      const rows = [
        ['組別', '班別', '編制人數', '在職幹部', '在職現場人員', '留停/請假人數', '留停/請假明細', '實際有效人力', '依職務有效組平均掌握度(%)', '人力戰力值', '風險等級', '無人會做技能', '僅1人會做單點斷層', '建議交叉訓練對象']
      ];
      this.aiReportData.breakdown.forEach(r => {
        rows.push([
          r.staffGroup,
          r.shiftName,
          r.headcount,
          r.cadreCount || 0,
          r.fieldStaffCount ?? r.effectiveCount,
          r.leaveCount,
          (r.leaveNames || []).join('、'),
          r.effectiveCount,
          r.avgActiveMasteryPct,
          r.powerIndex,
          r.riskLevel,
          (r.zeroSkills || []).join('、'),
          (r.singleSkills || []).join('、'),
          (r.crossTrainCandidates || []).map(c => `${c.name}[${c.jobTitle || '現場人員'}](${c.pct}%):補學[${c.missingPriority.join('/')}]`).join('；')
        ]);
      });
      const wsTable = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, wsTable, '各組各班人力戰力表');

      const aiRows = [
        ['AI 人力戰力與排班風險分析報告'],
        [this.aiReportData.aiNarrative]
      ];
      const wsAi = XLSX.utils.aoa_to_sheet(aiRows);
      XLSX.utils.book_append_sheet(wb, wsAi, 'AI診斷報告');

      const today = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `AI人力值分析報表_${this.currentWarehouse}_${today}.xlsx`);
      ElMessage.success('🎉 已匯出 AI 人力值分析報表 Excel！');
    }
  }
}
</script>

<style scoped>
.staff-competency-dark-page {
  padding: 8px 12px 10px 12px;
  height: calc(100vh - 52px);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #0b1120;
  color: #f8fafc;
  overflow: hidden;
  user-select: none;
}

.control-header-panel {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 8px 10px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.top-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.wh-tabs-group {
  display: flex;
  align-items: center;
  gap: 4px;
  background: #0f172a;
  padding: 3px;
  border-radius: 6px;
  border: 1px solid #334155;
}
.wh-tab-btn {
  background: transparent;
  border: none;
  color: #cbd5e1;
  font-size: 12px;
  font-weight: bold;
  padding: 5px 10px;
  border-radius: 5px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.wh-tab-btn:hover { background: rgba(255, 255, 255, 0.06); color: #ffffff; }
.wh-tab-btn.active {
  background: linear-gradient(90deg, #2563eb, #4f46e5);
  color: #ffffff;
}
.wh-count-badge {
  background: rgba(255, 255, 255, 0.15);
  padding: 1px 6px;
  border-radius: 10px;
  font-size: 11px;
}
.overdue-dot { width: 7px; height: 7px; border-radius: 50%; background: #f87171; }
.overdue-filter-btn.overdue-active { background: #dc2626; color: #ffffff; }
.overdue-pill { background: #ef4444; color: #ffffff; padding: 1px 6px; border-radius: 10px; font-size: 11px; }

.kpi-strip {
  display: flex;
  align-items: center;
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 6px;
  overflow: hidden;
}
.kpi-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-right: 1px solid #334155;
  font-size: 12px;
}
.kpi-chip:last-child { border-right: none; }
.kpi-chip.clickable { cursor: pointer; }
.kpi-chip.clickable:hover { background: rgba(248, 113, 113, 0.12); }
.k-lbl { color: #94a3b8; }
.k-val { font-weight: bold; }

.snapshot-bar {
  display: flex;
  align-items: center;
  gap: 6px;
}

.top-right-sync { margin-left: auto; }
.sync-badge {
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 5px;
  font-weight: bold;
  white-space: nowrap;
}
.sync-synced { background: rgba(74, 222, 128, 0.15); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.3); }
.sync-syncing { background: rgba(250, 204, 21, 0.15); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.3); }
.sync-error { background: rgba(248, 113, 113, 0.15); color: #f87171; border: 1px solid rgba(248, 113, 113, 0.3); }

.snapshot-mode-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid #38bdf8;
  color: #bae6fd;
  padding: 5px 12px;
  border-radius: 6px;
  font-size: 12px;
}

.second-action-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.action-btns-left {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.action-btns-left .el-button { margin-left: 0 !important; }
.overdue-banner-inline {
  flex: 1;
  min-width: 340px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(248, 113, 113, 0.45);
  color: #fca5a5;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 12px;
}
.overdue-txt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.kbd-guide {
  margin-left: auto;
  font-size: 11px;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.3);
  padding: 3px 8px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.perm-scope-pill { color: #fde047; }
.kbd-guide kbd {
  background: #0f172a;
  border: 1px solid #38bdf8;
  padding: 0 4px;
  border-radius: 3px;
  color: #facc15;
}
.active-cell-lbl {
  color: #facc15;
  font-weight: bold;
  border-left: 1px solid #334155;
  padding-left: 8px;
}

.matrix-wrapper {
  flex: 1;
  min-height: 0;
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  contain: layout style;
}
.table-scroll-container {
  flex: 1;
  overflow: auto;
  position: relative;
  outline: none;
  will-change: scroll-position;
}

.competency-table {
  width: max-content;
  min-width: 100%;
  border-collapse: separate !important;
  border-spacing: 0 !important;
  table-layout: fixed;
  font-size: 12px;
  color: #f8fafc;
}
.competency-table th, .competency-table td {
  box-sizing: border-box !important;
  border-top: none !important;
  border-left: none !important;
  border-right: 1px solid #334155 !important;
  border-bottom: 1px solid #334155 !important;
  text-align: center;
  vertical-align: middle;
  padding: 5px 4px;
}

thead th { position: sticky; z-index: 20; }
thead tr:nth-child(1) th { top: 0; height: 32px; }
thead tr:nth-child(2) th { top: 32px; height: 48px; }

.th-base { background: #0f172a; color: #cbd5e1; font-weight: bold; padding: 0 4px !important; }
.th-merged-group { color: #ffffff; font-weight: bold; padding: 0 8px; font-size: 12px; letter-spacing: 0.3px; }

.th-toggle-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
}
.section-toggle-btn {
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.5);
  color: #7dd3fc;
  font-size: 10px;
  font-weight: bold;
  padding: 1px 4px;
  border-radius: 4px;
  cursor: pointer;
  line-height: 1.3;
}
.section-toggle-btn:hover {
  background: #0284c7;
  color: #ffffff;
  border-color: #38bdf8;
}
.btn-sum-toggle {
  background: rgba(74, 222, 128, 0.16);
  border-color: rgba(74, 222, 128, 0.5);
  color: #86efac;
}
.btn-sum-toggle:hover {
  background: #059669;
  color: #ffffff;
}

.th-sub-field { background: #075985; color: #e0f2fe; }
.th-sub-special { background: #b45309; color: #fef3c7; }
.th-sub-cadre { background: #6b21a8; color: #f3e8ff; }

.skill-col-th, .skill-cell { width: 76px; min-width: 76px; max-width: 76px; }
.skill-col-th { padding: 4px 3px !important; line-height: 1.25; font-size: 11px; word-break: break-word; }
.th-skill-field { background: #0c4a6e; color: #bae6fd; }
.th-skill-special { background: #78350f; color: #fde68a; }
.th-skill-cadre { background: #4c1d95; color: #e9d5ff; }

.th-sum-field { background: #0c4a6e; color: #38bdf8; width: 48px; min-width: 48px; }
.th-sum-special { background: #78350f; color: #facc15; width: 48px; min-width: 48px; }
.th-sum-cadre { background: #4c1d95; color: #c084fc; width: 48px; min-width: 48px; }
.th-sum-total { background: #064e3b; color: #4ade80; width: 92px; min-width: 92px; }

/* 三方案排名表頭樣式 */
.th-rank-group { background: #1e3a8a; color: #93c5fd; width: 76px; min-width: 76px; font-weight: bold; }
.th-rank-role { background: #0f766e; color: #99f6e4; width: 76px; min-width: 76px; font-weight: bold; }
.th-rank-power { background: #3730a3; color: #c7d2fe; width: 88px; min-width: 88px; font-weight: bold; }

.border-left-heavy { border-left: 2px solid #64748b !important; }

/* 左側凍結欄位統一設定：box-sizing: border-box 讓 width 與 left 座標 100% 嚴絲合縫 */
.sticky-compact-1, .sticky-compact-2, .sticky-compact-3,
.sticky-col-1, .sticky-col-2, .sticky-col-3,
.sticky-col-4, .sticky-col-5, .sticky-col-6, .sticky-col-7 {
  position: sticky !important;
  z-index: 22 !important;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-right: 1px solid #475569 !important;
}

/* 第一區：精簡收合狀態 (員編 76px + 姓名 88px + 該組進度 116px = 280px) */
.sticky-compact-1 { left: 0px; width: 76px; min-width: 76px; max-width: 76px; }
.sticky-compact-2 { left: 76px; width: 88px; min-width: 88px; max-width: 88px; }
.sticky-compact-3 { left: 164px; width: 116px; min-width: 116px; max-width: 116px; }

/* 第一區：展開全部 7 欄狀態 (總寬 556px) */
.sticky-col-1 { left: 0px; width: 78px; min-width: 78px; max-width: 78px; }
.sticky-col-2 { left: 78px; width: 64px; min-width: 64px; max-width: 64px; }
.sticky-col-3 { left: 142px; width: 74px; min-width: 74px; max-width: 74px; }
.sticky-col-4 { left: 216px; width: 84px; min-width: 84px; max-width: 84px; }
.sticky-col-5 { left: 300px; width: 78px; min-width: 78px; max-width: 78px; }
.sticky-col-6 { left: 378px; width: 92px; min-width: 92px; max-width: 92px; }
.sticky-col-7 { left: 470px; width: 86px; min-width: 86px; max-width: 86px; }

.sticky-right-edge {
  border-right: 2px solid #64748b !important;
}

thead .sticky-compact-1, thead .sticky-compact-2, thead .sticky-compact-3,
thead .sticky-col-1, thead .sticky-col-2, thead .sticky-col-3,
thead .sticky-col-4, thead .sticky-col-5, thead .sticky-col-6, thead .sticky-col-7 {
  z-index: 40 !important;
  background-color: #0f172a !important;
}

tbody tr.row-even td { background-color: #0f172a !important; }
tbody tr.row-odd td { background-color: #131c31 !important; }
tbody tr.row-locked td > * { opacity: 0.78; }
tbody tr:hover td { background-color: #1e293b !important; }

.staff-grp-badge {
  background: rgba(56, 189, 248, 0.15);
  color: #7dd3fc;
  padding: 2px 5px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
}
.shift-badge {
  background: rgba(250, 204, 21, 0.16);
  color: #fde047;
  padding: 2px 5px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
}

.job-title-badge {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
  white-space: nowrap;
}
.job-field {
  background: rgba(16, 185, 129, 0.18);
  color: #6ee7b7;
  border: 1px solid rgba(16, 185, 129, 0.4);
}
.job-cadre {
  background: rgba(168, 85, 247, 0.22);
  color: #d8b4fe;
  border: 1px solid rgba(168, 85, 247, 0.48);
}
.clickable-job {
  cursor: pointer;
  transition: transform 0.1s, filter 0.1s;
}
.clickable-job:hover {
  transform: scale(1.05);
  filter: brightness(1.18);
}

.pct-box { display: flex; align-items: center; justify-content: center; gap: 4px; padding: 0 3px; }
.pct-track { width: 36px; height: 7px; background: #334155; border-radius: 4px; overflow: hidden; }
.pct-fill { height: 100%; }
.fill-low { background: #f59e0b; }
.fill-mid { background: #38bdf8; }
.fill-group-low { background: #06b6d4; }
.fill-group-mid { background: #22d3ee; }
.fill-full { background: #4ade80; }
.pct-txt { font-size: 11px; font-weight: bold; color: #cbd5e1; }
.text-cyan { color: #22d3ee !important; }

.skill-cell { cursor: pointer; padding: 5px 2px; }
.cell-readonly { cursor: not-allowed !important; }
.cell-checked-field { background-color: #0f2922 !important; }
.cell-checked-special { background-color: #261d0f !important; }
.cell-checked-cadre { background-color: #1f1633 !important; }
.cell-focused { outline: 2px solid #38bdf8 !important; outline-offset: -2px; }

.skill-box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  font-weight: bold;
  font-size: 12px;
  pointer-events: none;
}
.box-empty { border: 1px dashed #475569; color: #475569; }
.box-field { background: #10b981; color: #ffffff; }
.box-special { background: #f59e0b; color: #0f172a; }
.box-cadre { background: #8b5cf6; color: #ffffff; }

.rank-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 4px;
  border-radius: 11px;
  background: #334155;
  color: #cbd5e1;
  font-weight: bold;
  font-size: 11px;
}
.rank-1 { background: #facc15; color: #0f172a; }
.rank-2 { background: #cbd5e1; color: #0f172a; }
.rank-3 { background: #d97706; color: #ffffff; }

.rank-detail-cell, .power-score-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  white-space: nowrap;
}
.rank-sub-txt {
  font-size: 10px;
  color: #64748b;
}
.cross-bonus-tag {
  background: rgba(74, 222, 128, 0.18);
  color: #4ade80;
  border: 1px solid rgba(74, 222, 128, 0.4);
  padding: 0 4px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: bold;
}

.remark-cell {
  padding: 4px 6px;
  max-width: 140px;
}
.remark-pill {
  display: inline-block;
  max-width: 126px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: bold;
  cursor: pointer;
}
.remark-leave {
  background: rgba(244, 63, 94, 0.22);
  color: #fda4af;
  border: 1px solid rgba(244, 63, 94, 0.45);
}
.remark-support {
  background: rgba(56, 189, 248, 0.2);
  color: #7dd3fc;
  border: 1px solid rgba(56, 189, 248, 0.45);
}
.remark-train {
  background: rgba(168, 85, 247, 0.22);
  color: #d8b4fe;
  border: 1px solid rgba(168, 85, 247, 0.45);
}
.remark-default {
  background: rgba(250, 204, 21, 0.18);
  color: #fde047;
  border: 1px solid rgba(250, 204, 21, 0.4);
}
.remark-add-placeholder {
  display: inline-block;
  font-size: 11px;
  color: #64748b;
  border: 1px dashed #334155;
  padding: 1px 6px;
  border-radius: 4px;
  cursor: pointer;
}
.remark-add-placeholder:hover {
  color: #38bdf8;
  border-color: #38bdf8;
}

.remark-pop-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.remark-pop-title {
  font-size: 12px;
  font-weight: bold;
  color: #38bdf8;
}
.remark-presets, .remark-presets-inline {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.preset-tag-btn {
  background: #1e293b;
  border: 1px solid #475569;
  color: #cbd5e1;
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 4px;
  cursor: pointer;
}
.preset-tag-btn:hover, .preset-tag-btn.active {
  background: #2563eb;
  border-color: #60a5fa;
  color: #ffffff;
}
.remark-pop-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.upd-cell { padding: 3px 6px; }
.upd-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  line-height: 1.15;
}
.upd-badge { padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold; }
.upd-ok { background: rgba(74, 222, 128, 0.15); color: #4ade80; }
.upd-warn { background: rgba(250, 204, 21, 0.15); color: #facc15; }
.upd-danger { background: rgba(248, 113, 113, 0.2); color: #f87171; }
.upd-by-txt {
  font-size: 10px;
  color: #94a3b8;
  max-width: 106px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-actions-cell { padding: 4px 6px; white-space: nowrap; }
.mini-icon-btn {
  background: #1e293b;
  border: 1px solid #475569;
  color: #cbd5e1;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
  margin: 0 2px;
}
.btn-check-all:hover { border-color: #4ade80; color: #4ade80; }
.btn-edit:hover { border-color: #38bdf8; color: #38bdf8; }
.btn-del:hover { border-color: #f87171; color: #f87171; }
.btn-restore { border-color: #facc15; color: #facc15; font-weight: bold; }
.btn-restore:hover { background: rgba(250, 204, 21, 0.15); }

tfoot td {
  position: sticky;
  bottom: 0;
  z-index: 25;
  background-color: #1e293b !important;
  border-top: 2px solid #38bdf8 !important;
  padding: 5px 4px;
  font-weight: bold;
}
tfoot .sticky-compact-1, tfoot .sticky-compact-2, tfoot .sticky-compact-3,
tfoot .sticky-col-1, tfoot .sticky-col-2, tfoot .sticky-col-3,
tfoot .sticky-col-4, tfoot .sticky-col-5, tfoot .sticky-col-6, tfoot .sticky-col-7 {
  z-index: 35 !important;
  background-color: #1e293b !important;
}

.pagination-bar {
  background: #0f172a;
  border-top: 1px solid #334155;
  padding: 6px 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #94a3b8;
  flex-shrink: 0;
}
.page-btns { display: flex; align-items: center; gap: 6px; }
.nav-page-btn {
  background: #1e293b;
  border: 1px solid #475569;
  color: #f8fafc;
  padding: 4px 10px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: bold;
  cursor: pointer;
}
.nav-page-btn:hover:not(:disabled) { background: #334155; border-color: #38bdf8; color: #38bdf8; }
.nav-page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.page-indicator { color: #f8fafc; font-weight: bold; padding: 0 6px; }

.emp-modal-body, .skills-modal-body { display: flex; flex-direction: column; gap: 10px; }
.emp-form-grid-6 { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; }
.emp-remark-edit-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  background: #0f172a;
  border: 1px solid #334155;
  padding: 7px 10px;
  border-radius: 6px;
}
.f-lbl { display: block; font-size: 12px; color: #cbd5e1; margin-bottom: 4px; font-weight: bold; }
.review-check-bar { background: rgba(74, 222, 128, 0.08); border: 1px solid rgba(74, 222, 128, 0.3); padding: 6px 10px; border-radius: 6px; }
.quick-skill-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.add-skill-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

.sysadmin-only-tip {
  background: rgba(250, 204, 21, 0.12);
  border: 1px solid rgba(250, 204, 21, 0.4);
  color: #fde047;
  padding: 7px 10px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.5;
}
.sysadmin-only-tip kbd {
  background: #0f172a;
  border: 1px solid #facc15;
  padding: 0 5px;
  border-radius: 3px;
}

.edit-skill-panel {
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid #38bdf8;
  border-radius: 6px;
  padding: 8px 10px;
}
.edit-skill-title {
  font-size: 12px;
  color: #7dd3fc;
}

.modal-skills-scroll {
  max-height: 360px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-right: 4px;
}
.modal-skill-group-box {
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 6px;
  padding: 8px 10px;
}
.msg-title { font-size: 13px; font-weight: bold; color: #38bdf8; margin-bottom: 8px; border-bottom: 1px dashed #334155; padding-bottom: 4px; }
.msg-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.msg-item {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #1e293b;
  border: 1px solid #334155;
  padding: 5px 8px;
  border-radius: 5px;
  cursor: pointer;
  font-size: 12px;
  color: #cbd5e1;
}
.msg-checked { border-color: #38bdf8; background: rgba(56, 189, 248, 0.12); color: #ffffff; }
.msg-tag { font-size: 10px; padding: 1px 4px; border-radius: 3px; font-weight: bold; }
.tag-field { background: rgba(16, 185, 129, 0.25); color: #6ee7b7; }
.tag-special { background: rgba(245, 158, 11, 0.25); color: #fcd34d; }
.tag-cadre { background: rgba(168, 85, 247, 0.25); color: #d8b4fe; }
.msg-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.skill-pills-wrap { display: flex; flex-wrap: wrap; gap: 7px; }
.manage-skill-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 7px 4px 9px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: bold;
  cursor: pointer;
  transition: transform 0.1s, box-shadow 0.1s;
}
.manage-skill-pill:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
}
.pill-field { background: rgba(16, 185, 129, 0.18); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.45); }
.pill-special { background: rgba(245, 158, 11, 0.18); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.45); }
.pill-cadre { background: rgba(168, 85, 247, 0.18); color: #d8b4fe; border: 1px solid rgba(168, 85, 247, 0.45); }
.pill-editing { outline: 2px solid #38bdf8; background: rgba(56, 189, 248, 0.25); }

.pill-act-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(15, 23, 42, 0.75);
  font-size: 12px;
  font-weight: bold;
  line-height: 1;
  cursor: pointer;
  padding: 0;
}
.edit-x { color: #38bdf8; }
.edit-x:hover { background: #0284c7; color: #ffffff; border-color: #38bdf8; }
.del-x { color: #f87171; }
.del-x:hover { background: #dc2626; color: #ffffff; border-color: #f87171; }

/* AI 人力值分析報表樣式 */
.ai-report-body { display: flex; flex-direction: column; gap: 10px; min-height: 420px; }
.ai-report-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  background: #1e293b;
  border: 1px solid #334155;
  padding: 8px 12px;
  border-radius: 6px;
}
.ai-kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.ai-kpi-card { background: #1e293b; border: 1px solid #334155; border-radius: 6px; padding: 8px 12px; }
.ai-kpi-lbl { font-size: 11px; color: #94a3b8; margin-bottom: 3px; }
.ai-kpi-val { font-size: 18px; font-weight: 800; }
.ai-report-split { display: grid; grid-template-columns: 1fr 1.35fr; gap: 10px; height: 54vh; }
.ai-narrative-panel, .ai-table-panel {
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.ai-panel-head {
  background: #0f172a;
  padding: 7px 12px;
  font-size: 12px;
  font-weight: bold;
  color: #38bdf8;
  border-bottom: 1px solid #334155;
}
.ai-narrative-pre {
  margin: 0;
  padding: 12px;
  flex: 1;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.65;
  color: #f1f5f9;
  user-select: text;
}
.ai-table-scroll { flex: 1; overflow: auto; }
.ai-dark-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ai-dark-table th {
  position: sticky;
  top: 0;
  background: #0f172a;
  color: #cbd5e1;
  padding: 7px 6px;
  border-bottom: 1px solid #475569;
  border-right: 1px solid #334155;
  white-space: nowrap;
}
.ai-dark-table td {
  padding: 6px;
  border-bottom: 1px solid #334155;
  border-right: 1px solid #334155;
  text-align: center;
}
.risk-pill { padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; }
.risk-high { background: rgba(239, 68, 68, 0.22); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.45); }
.risk-mid { background: rgba(250, 204, 21, 0.2); color: #facc15; border: 1px solid rgba(250, 204, 21, 0.45); }
.risk-ok { background: rgba(74, 222, 128, 0.18); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.4); }

.empty-cell { padding: 36px; color: #64748b; font-weight: bold; }
.text-blue { color: #38bdf8; }
.text-purple { color: #c084fc; }
.text-green { color: #4ade80; }
.text-yellow { color: #facc15; }
.text-red { color: #f87171; }
.text-dim { color: #94a3b8; }
.font-bold { font-weight: bold; }
</style>

<style>
.el-popover.dark-remark-popover {
  background: #0f172a !important;
  border: 1px solid #38bdf8 !important;
  color: #f8fafc !important;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.65) !important;
}
</style>