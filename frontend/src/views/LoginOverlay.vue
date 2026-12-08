<!-- frontend/src/views/LoginOverlay.vue -->
<template>
  <div class="login-overlay">
    <div class="login-card">
      <!-- 1. 置中動態 PChome 24h 品牌與系統標題區塊 -->
      <div class="login-header">
        <div class="login-pchome-badge">
          <span class="login-pchome-text">PChome 24h</span>
          <span class="login-pchome-cursor">|</span>
          <span class="login-pchome-shine"></span>
        </div>
        <h2 class="login-system-title">倉儲營運管理系統</h2>
      </div>

      <!-- 2. 地端伺服器連線狀態 Badge -->
      <div class="server-status-box" :class="isServerOnline ? 'online' : 'offline'">
        <span class="status-dot"></span>
        <span class="status-text">
          地端伺服器：{{ isServerOnline ? '🟢 正常連線中' : '🔴 伺服器未連線 (請開啟 start_tunnel.bat)' }}
        </span>
      </div>

      <!-- 3. 表單輸入區塊 (支援 Enter 鍵直接觸發登入) -->
      <el-form :model="loginForm" class="login-form" @keyup.enter="onLogin">
        <!-- 帳號欄位 -->
        <el-form-item label="帳號">
          <el-input 
            v-model="loginForm.username" 
            placeholder="請輸入員工編號" 
            prefix-icon="User"
            clearable 
          />
        </el-form-item>

        <!-- 帳密中間提示文字 -->
        <div class="mid-subtitle">
          請輸入 6 碼員編帳號與密碼以存取系統
        </div>

        <!-- 密碼欄位 -->
        <el-form-item label="密碼">
          <el-input 
            v-model="loginForm.password" 
            type="password" 
            placeholder="請輸入密碼" 
            prefix-icon="Lock"
            show-password 
          />
        </el-form-item>

        <!-- 記住帳號與密碼勾選框 -->
        <div class="form-options">
          <el-checkbox v-model="loginForm.rememberMe">記住帳號與密碼</el-checkbox>
        </div>

        <!-- 4. 登入失敗 / 帳密錯誤 / 逾時提示區塊 -->
        <div v-if="timeoutMessage" class="error-msg-box">
          {{ timeoutMessage }}
        </div>

        <!-- 5. 登入按鈕 (斷線時禁用) -->
        <el-button 
          type="primary" 
          class="login-btn" 
          :loading="loading" 
          :disabled="!isServerOnline"
          @click="onLogin"
        >
          {{ isServerOnline ? '🔐 登入系統' : '🚫 伺服器斷線中，無法登入' }}
        </el-button>

        <!-- 免系統帳號直達總務文具申請入口（受全域開關控制，預設關閉） -->
        <el-button
          v-if="showGaQuickEntry"
          type="success"
          plain
          class="ga-quick-btn"
          :disabled="!isServerOnline"
          @click="openQuickGeneralAffairs"
        >
          📎 現場文具領用快速入口（免帳號・輸入員編）
        </el-button>
      </el-form>

      <!-- 6. 置中版本號資訊 -->
      <div class="version-info">
        Version {{ appVersion }}
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'

export default {
  name: 'LoginOverlay',
  props: {
    loginForm: {
      type: Object,
      required: true
    },
    loading: {
      type: Boolean,
      default: false
    },
    timeoutMessage: {
      type: String,
      default: ''
    },
    appVersion: {
      type: String,
      default: 'v2026.10.21'
    }
  },
  emits: ['login'],
  data() {
    return {
      isServerOnline: true,
      showGaQuickEntry: false,
      checkTimer: null
    }
  },
  mounted() {
    this.checkServerStatus();
    this.fetchGaQuickEntryConfig();
    this.checkTimer = setInterval(this.checkServerStatus, 4000);
  },
  beforeUnmount() {
    if (this.checkTimer) clearInterval(this.checkTimer);
  },
  methods: {
    async checkServerStatus() {
      try {
        const res = await axios.get('/api/get-global-config', { timeout: 3000 });
        if (res && res.status === 200 && res.data) {
          this.isServerOnline = true;
        } else {
          this.isServerOnline = false;
        }
      } catch (e) {
        this.isServerOnline = false;
      }
    },
    async fetchGaQuickEntryConfig() {
      try {
        const res = await axios.get('/api/get-column-config?key=ga_quick_entry_config', { timeout: 3000 });
        if (res.data?.success && res.data?.data) {
          this.showGaQuickEntry = Boolean(res.data.data.enabled);
        } else {
          this.showGaQuickEntry = false;
        }
      } catch (e) {
        this.showGaQuickEntry = false;
      }
    },
    onLogin() {
      if (!this.isServerOnline) return;
      this.$emit('login');
    },
    openQuickGeneralAffairs() {
      if (!this.isServerOnline || !this.showGaQuickEntry) return;
      window.location.hash = '#/general-affairs';
    }
  }
}
</script>

<style scoped>
.login-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: #0b1329;
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 9999;
}

.login-card {
  width: 420px;
  max-width: 92vw;
  padding: 34px 30px 26px 30px;
  background-color: #1e293b;
  border: 1px solid #334155;
  border-radius: 12px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);
}

.login-header {
  text-align: center;
  margin-bottom: 18px;
}

.login-pchome-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 18px;
  margin-bottom: 12px;
  border-radius: 14px 4px 4px 4px;
  background: radial-gradient(circle at 45% 35%, #38bdf8 0%, #0284c7 58%, #0369a1 100%);
  box-shadow: 0 4px 14px rgba(2, 132, 199, 0.55), inset 0 1px 1px rgba(255, 255, 255, 0.45);
  overflow: hidden;
}

.login-pchome-text {
  font-family: 'Arial Black', 'Impact', Arial, sans-serif;
  font-weight: 900;
  font-style: italic;
  font-size: 22px;
  color: #ffffff;
  letter-spacing: -0.3px;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.35);
  white-space: nowrap;
  overflow: hidden;
  display: inline-block;
  animation: loginLogoTyping 4.8s steps(10, end) infinite;
}

.login-pchome-cursor {
  font-family: Arial, sans-serif;
  font-weight: 900;
  font-size: 23px;
  color: #7dd3fc;
  margin-left: 4px;
  line-height: 1;
  animation: cursorBlink 0.75s step-end infinite;
}

.login-pchome-shine {
  position: absolute;
  top: 0;
  left: -100%;
  width: 55%;
  height: 100%;
  background: linear-gradient(
    120deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.38) 50%,
    rgba(255, 255, 255, 0) 100%
  );
  animation: badgeShine 4.8s ease-in-out infinite;
}

.login-system-title {
  font-size: 21px;
  font-weight: 800;
  color: #ffffff;
  margin: 0;
  letter-spacing: 1.5px;
  animation: titlePulseGlow 3.2s ease-in-out infinite;
}

@keyframes loginLogoTyping {
  0%   { max-width: 0; }
  30%  { max-width: 165px; }
  85%  { max-width: 165px; }
  95%  { max-width: 0; }
  100% { max-width: 0; }
}

@keyframes titlePulseGlow {
  0%, 100% { color: #f8fafc; text-shadow: 0 0 6px rgba(56, 189, 248, 0.25); }
  50%      { color: #7dd3fc; text-shadow: 0 0 14px rgba(56, 189, 248, 0.75); }
}

@keyframes cursorBlink {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0; }
}

@keyframes badgeShine {
  0%, 35%  { left: -100%; }
  55%, 100% { left: 160%; }
}

.server-status-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: bold;
  margin-bottom: 18px;
  transition: all 0.3s ease;
}

.server-status-box.online {
  background-color: rgba(34, 197, 94, 0.1);
  border: 1px solid rgba(34, 197, 94, 0.3);
  color: #4ade80;
}

.server-status-box.offline {
  background-color: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #f87171;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.online .status-dot { background-color: #22c55e; box-shadow: 0 0 8px #22c55e; }
.offline .status-dot { background-color: #ef4444; box-shadow: 0 0 8px #ef4444; }

.mid-subtitle {
  text-align: center;
  color: #94a3b8;
  font-size: 13px;
  margin: 12px 0 18px 0;
  letter-spacing: 0.3px;
}

.login-form :deep(.el-form-item__label) {
  color: #94a3b8 !important;
  font-weight: 500;
}

.form-options {
  display: flex;
  justify-content: center;
  margin-bottom: 16px;
}

.form-options :deep(.el-checkbox__label) {
  color: #94a3b8 !important;
}

.error-msg-box {
  background-color: rgba(239, 68, 68, 0.15);
  border: 1px solid #ef4444;
  color: #f87171;
  padding: 10px 14px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: bold;
  text-align: center;
  margin-bottom: 16px;
  animation: shake 0.3s ease-in-out;
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-5px); }
  75% { transform: translateX(5px); }
}

.login-btn {
  width: 100%;
  height: 42px;
  font-size: 15px;
  font-weight: 600;
  border-radius: 8px;
  background-color: #2563eb;
  border-color: #2563eb;
}

.login-btn:hover:not(:disabled) {
  background-color: #1d4ed8;
  border-color: #1d4ed8;
}

.login-btn:disabled {
  background-color: #475569 !important;
  border-color: #475569 !important;
  color: #94a3b8 !important;
  cursor: not-allowed;
}

.ga-quick-btn {
  width: 100%;
  height: 38px;
  margin-top: 10px;
  margin-left: 0 !important;
  font-size: 13px;
  font-weight: 600;
  border-radius: 8px;
}

.version-info {
  text-align: center;
  margin-top: 20px;
  color: #64748b;
  font-size: 12px;
  letter-spacing: 0.5px;
}
</style>