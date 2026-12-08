<!-- frontend/src/components/TopNavbar.vue -->
<template>
  <div class="top-navbar">
    <!-- 左側：三合一動態輪播膠囊（系統名稱 ➔ 版本號 ➔ 歡迎登入） -->
    <div class="nav-left">
      <div
        class="pchome-animated-brand"
        title="點擊返回系統首頁"
        @click="$emit('switch-tab', 'home')"
      >
        <div class="pchome-pill-badge">
          <span :key="currentSlideIndex" class="pchome-typing-text">
            {{ currentSlideText }}
          </span>
          <span class="pchome-cursor">|</span>
          <span class="pchome-shine"></span>
        </div>
      </div>
    </div>

    <!-- 中間頁籤列（空間大幅釋放，可容納更多開啟模組） -->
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
  data() {
    return {
      currentSlideIndex: 0,
      slideTimer: null
    };
  },
  computed: {
    slides() {
      const list = [
        'PChome 24h 倉儲營運管理系統',
        `📌 系統版本：${this.appVersion || 'v2026.12.08'}`
      ];
      if (this.currentUser) {
        list.push(`👋 ${this.currentUser}，歡迎登入`);
      }
      return list;
    },
    currentSlideText() {
      return this.slides[this.currentSlideIndex % this.slides.length] || this.slides[0];
    }
  },
  mounted() {
    // 每 4.2 秒切換下一組輪播訊息，搭配 CSS 打字機動畫剛好完整呈現
    this.slideTimer = setInterval(() => {
      this.currentSlideIndex = (this.currentSlideIndex + 1) % this.slides.length;
    }, 4200);
  },
  beforeUnmount() {
    if (this.slideTimer) clearInterval(this.slideTimer);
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
    }
  }
};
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
  flex-shrink: 0;
}

.pchome-animated-brand {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
}

/* 固定寬度 278px，切換三組文字時右側頁籤完全不會晃動 */
.pchome-pill-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 278px;
  height: 34px;
  padding: 0 14px;
  box-sizing: border-box;
  border-radius: 12px 4px 4px 4px;
  background: radial-gradient(circle at 45% 35%, #38bdf8 0%, #0284c7 58%, #0369a1 100%);
  box-shadow: 0 2px 8px rgba(2, 132, 199, 0.5), inset 0 1px 1px rgba(255, 255, 255, 0.45);
  overflow: hidden;
}

/* 每次切換 key 時重新觸發打字機逐字展開動畫 */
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
  animation: slideTypeIn 1.1s steps(22, end) forwards;
}

.pchome-cursor {
  font-family: Arial, sans-serif;
  font-weight: 900;
  font-size: 16px;
  color: #7dd3fc;
  margin-left: 3px;
  line-height: 1;
  flex-shrink: 0;
  animation: cursorBlink 0.7s step-end infinite;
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
  animation: badgeShine 4.2s ease-in-out infinite;
}

@keyframes slideTypeIn {
  0%   { max-width: 0; opacity: 0.4; }
  100% { max-width: 245px; opacity: 1; }
}

@keyframes cursorBlink {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0; }
}

@keyframes badgeShine {
  0%, 25%  { left: -100%; }
  50%, 100% { left: 160%; }
}

.nav-center {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 16px;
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