<!-- frontend/src/components/TopNavbar.vue -->
<template>
  <div class="top-navbar">
    <div class="nav-left">
      <div class="pchome-animated-brand" @click="$emit('switch-tab', 'home')">
        <div class="pchome-pill-badge">
          <span class="pchome-typing-text">PChome 24h 倉儲營運管理系統</span>
          <span class="pchome-cursor">|</span>
          <span class="pchome-shine"></span>
        </div>
      </div>
      <span class="version-tag">{{ appVersion }}</span>

      <!-- 歡迎登入使用者標示區塊 -->
      <div v-if="currentUser" class="user-welcome-tag">
        👋 <span class="user-name">{{ currentUser }}</span>，歡迎登入
      </div>
    </div>

    <!-- 中間頁籤列 -->
    <div class="nav-center">
      <div 
        v-for="tab in openedTabs" 
        :key="tab"
        class="tab-item"
        :class="{ 'is-active': currentTab === tab }"
        @click="$emit('switch-tab', tab)"
      >
        <span class="tab-name">{{ getTabName(tab) }}</span>
        <span v-if="tab !== 'home'" class="close-btn" @click.stop="$emit('close-tab', tab)">×</span>
      </div>
    </div>

    <!-- 右側功能按鈕列 -->
    <div class="nav-right">
      <el-button 
        v-if="showExportBtn"
        type="success" 
        size="mini" 
        class="export-btn"
        @click="$emit('export-excel')"
      >
        📊 匯出總表 Excel
      </el-button>

      <el-button 
        type="primary" 
        size="mini" 
        class="drawer-btn"
        @click="$emit('open-drawer')"
      >
        ☰ 系統控制選單
      </el-button>
    </div>
  </div>
</template>

<script>
export default {
  name: 'TopNavbar',
  props: {
    currentTab: String,
    openedTabs: {
      type: Array,
      default: () => []
    },
    appVersion: String,
    showExportBtn: Boolean,
    currentUser: String
  },
  methods: {
    getTabName(k) {
      const names = {
        'home': '🏠 系統首頁',
        'inv80': '🔍 庫存查詢80',
        'inv15': '📦 庫存查詢15',
        'loc_summary': '📊 儲位數才數統整',
        'item_sales_history': '📈 全商品歷史銷量與進貨履歷',
        'turnover': '📈 迴轉率清單',
        'abnormal_purchase': '⚠️ 不合理進貨清單',
        'inbound_fish': '🐟 進貨上架魚群',
        'replenish_fish': '🐟 立即補貨單魚群',
        'transfer_80_15': '🔄 跨庫調撥 80 ➔ 15',
        'transfer_15_80': '🔄 跨庫調撥 15 ➔ 80',
        'dispatch_fish': '📦 收發魚群出沒分析',
        'delivery_flow': '🌊 宅配出貨流線魚群',
        'delivery_cost': '💰 物流費與包材成本分析',
        'delivery_undelivered': '🚨 未配達與異常貨態追蹤',
        'staff_competency': '🧑‍💼 人員綜合能力管理',
        'storage_accuracy': '📍 80庫儲位準確率',
        'wms_fish_screenshot': '📸 WMS 魚群截圖辨識',
        'general_affairs': '📎 總務文具與耗材管理',
        'settings_perm': '⚙️ 權限管理',
        'settings_log': '📜 日誌歷程查詢'
      };
      return names[k] || '📈 全商品歷史銷量與進貨履歷';
    },
  }
}
</script>

<style scoped>
.top-navbar {
  height: 52px;
  background-color: #0f172a;
  border-bottom: 1px solid #334155;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  box-sizing: border-box;
}

.nav-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.pchome-animated-brand {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
}

.pchome-pill-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 10px 4px 4px 4px;
  background: radial-gradient(circle at 45% 35%, #38bdf8 0%, #0284c7 58%, #0369a1 100%);
  box-shadow: 0 2px 8px rgba(2, 132, 199, 0.5), inset 0 1px 1px rgba(255, 255, 255, 0.45);
  overflow: hidden;
}

.pchome-typing-text {
  font-family: 'Arial Black', 'Microsoft JhengHei', sans-serif;
  font-weight: 900;
  font-style: italic;
  font-size: 14.5px;
  color: #ffffff;
  letter-spacing: 0.3px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  white-space: nowrap;
  overflow: hidden;
  display: inline-block;
  animation: navBrandTyping 6s steps(20, end) infinite;
}

.pchome-cursor {
  font-family: Arial, sans-serif;
  font-weight: 900;
  font-size: 16px;
  color: #7dd3fc;
  margin-left: 3px;
  line-height: 1;
  animation: cursorBlink 0.75s step-end infinite;
}

.pchome-shine {
  position: absolute;
  top: 0;
  left: -100%;
  width: 55%;
  height: 100%;
  background: linear-gradient(
    120deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.35) 50%,
    rgba(255, 255, 255, 0) 100%
  );
  animation: badgeShine 6s ease-in-out infinite;
}

@keyframes navBrandTyping {
  0%   { max-width: 0; }
  32%  { max-width: 260px; }
  85%  { max-width: 260px; }
  95%  { max-width: 0; }
  100% { max-width: 0; }
}

@keyframes cursorBlink {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0; }
}

@keyframes badgeShine {
  0%, 35%  { left: -100%; }
  55%, 100% { left: 160%; }
}

.version-tag {
  background-color: #0284c7;
  color: #ffffff;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 12px;
  font-weight: 600;
}

.user-welcome-tag {
  margin-left: 4px;
  padding: 3px 10px;
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid #334155;
  border-radius: 20px;
  font-size: 12px;
  color: #94a3b8;
  display: flex;
  align-items: center;
  gap: 4px;
}

.user-welcome-tag .user-name {
  color: #38bdf8;
  font-weight: bold;
}

.nav-center {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 20px;
  overflow-x: auto;
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background-color: #1e293b;
  border: 1px solid #334155;
  border-radius: 6px;
  color: #cbd5e1;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.tab-item:hover {
  border-color: #38bdf8;
  color: #ffffff;
}

.tab-item.is-active {
  background-color: #0284c7;
  border-color: #38bdf8;
  color: #ffffff;
  font-weight: bold;
}

.close-btn {
  font-size: 14px;
  color: #94a3b8;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
  color: #ffffff;
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.drawer-btn {
  background-color: #2563eb !important;
  border-color: #1d4ed8 !important;
  font-weight: bold;
}

.export-btn {
  background-color: #059669 !important;
  border-color: #047857 !important;
  font-weight: bold;
}
</style>