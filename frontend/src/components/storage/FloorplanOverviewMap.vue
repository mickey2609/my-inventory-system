<!-- frontend/src/components/storage/FloorplanOverviewMap.vue -->
<template>
  <div class="ov-wrap">
    <div class="ov-toolbar">
      <div class="ov-info">
        <span class="ov-badge">🌐 全層總覽（只讀）</span>
        <span class="ov-hint">滑鼠移到貨架看詳情｜點擊任一貨架直接切到該區編輯</span>
      </div>
      <div class="ov-controls">
        <el-checkbox v-model="showRoutes" size="mini" border>🗺️ 顯示手繪路線</el-checkbox>
        <el-button size="mini" plain @click="adjustZoom(-0.2)">－</el-button>
        <span class="ov-zoom">{{ Math.round(zoom * 100) }}%</span>
        <el-button size="mini" plain @click="adjustZoom(0.2)">＋</el-button>
        <el-button size="mini" plain @click="resetView">重置</el-button>
      </div>
    </div>

    <div
      class="ov-stage"
      @wheel.prevent="onWheel"
      @mousedown="startPan"
      @mousemove="onPan"
      @mouseup="endPan"
      @mouseleave="endPan"
    >
      <svg
        :viewBox="`-4 -8 ${plan.widthM + 8} ${plan.depthM + 14}`"
        preserveAspectRatio="xMidYMid meet"
        class="ov-svg"
        :style="{ transform: `translate(${panX}px, ${panY}px) scale(${zoom})` }"
      >
        <!-- 東側碼頭方向標示 -->
        <rect x="0" y="-6.5" :width="plan.widthM" height="4.8" rx="0.6" fill="rgba(250, 204, 21, 0.14)" stroke="rgba(250, 204, 21, 0.6)" stroke-width="0.25" />
        <text :x="plan.widthM / 2" y="-3.3" fill="#fde047" font-size="2.6" font-weight="bold" text-anchor="middle">
          ▲ 東側碼頭方向（{{ floorKey }} 全層連通視角｜柱心距 12m）
        </text>
        <text :x="plan.widthM / 2" :y="plan.depthM + 4.2" fill="#64748b" font-size="2.4" font-weight="bold" text-anchor="middle">
          ▼ 西側方向
        </text>
        <rect x="0" y="0" :width="plan.widthM" :height="plan.depthM" fill="#090e1a" stroke="#64748b" stroke-width="0.45" />

        <!-- 分區外框與標題 -->
        <g v-for="sec in plan.sections" :key="sec.id">
          <rect
            :x="sec.ox"
            :y="sec.oy"
            :width="sec.w"
            :height="sec.h"
            :fill="sec.closed ? 'rgba(239, 68, 68, 0.08)' : 'transparent'"
            stroke="#334155"
            stroke-width="0.35"
            stroke-dasharray="1.5,1"
          />
          <text
            :x="sec.ox + sec.w / 2"
            :y="sec.oy + 3.6"
            :fill="sec.closed ? '#f87171' : '#38bdf8'"
            font-size="2.8"
            font-weight="bold"
            text-anchor="middle"
          >
            {{ sec.title }}
          </text>
        </g>

        <!-- 房間／電梯／樓梯 -->
        <g v-for="(rm, idx) in plan.rooms" :key="'rm' + idx">
          <rect :x="rm.x" :y="rm.y" :width="rm.w" :height="rm.h" :fill="rm.fill" :stroke="rm.stroke" stroke-width="0.25" rx="0.3" />
          <text
            v-if="rm.label && rm.w >= 2.0 && rm.h >= 1.0"
            :x="rm.x + rm.w / 2"
            :y="rm.y + rm.h / 2 + 0.55"
            :fill="rm.textColor"
            :font-size="rm.fontSize || Math.min(2.0, Math.max(0.95, Math.min(rm.w, rm.h) * 0.28))"
            font-weight="bold"
            text-anchor="middle"
          >
            {{ rm.label }}
          </text>
        </g>

        <!-- 分隔線 -->
        <line
          v-for="(dv, idx) in plan.dividers"
          :key="'dv' + idx"
          :x1="dv.x1"
          :y1="dv.y1"
          :x2="dv.x2"
          :y2="dv.y2"
          stroke="#38bdf8"
          stroke-width="0.3"
          stroke-dasharray="1.5,1"
        />

        <!-- 貨架（帶顏色模式與 T1~T4 秒數） -->
        <g
          v-for="(rk, idx) in plan.racks"
          :key="'rk' + idx"
          style="cursor: pointer;"
          @click.stop="$emit('select-zone', rk.zoneId)"
        >
          <rect
            :x="rk.x"
            :y="rk.y"
            :width="rk.w"
            :height="rk.h"
            :fill="rk.fill"
            :stroke="rk.stroke"
            stroke-width="0.18"
            rx="0.15"
          >
            <title>{{ rk.tooltip }}</title>
          </rect>
          <text
            v-if="rk.shortLabel && (rk.w >= 3.2 || rk.h >= 5.5)"
            :x="rk.x + rk.w / 2"
            :y="rk.y + rk.h / 2 + 0.35"
            fill="#ffffff"
            font-size="0.95"
            font-weight="bold"
            text-anchor="middle"
            :transform="rk.h > rk.w * 1.6 ? `rotate(-90, ${rk.x + rk.w / 2}, ${rk.y + rk.h / 2})` : undefined"
            style="pointer-events: none;"
          >
            {{ rk.shortLabel }}
          </text>
        </g>

        <!-- 柱位 -->
        <rect
          v-for="(col, cIdx) in plan.columns"
          :key="'col' + cIdx"
          :x="col.x - 0.45"
          :y="col.y - 0.45"
          width="0.9"
          height="0.9"
          fill="#020617"
          stroke="#94a3b8"
          stroke-width="0.18"
        />

        <!-- 疊加區塊（7F 出發地、大線、小線） -->
        <g v-for="(ov, idx) in plan.overlays" :key="'ov' + idx" style="pointer-events: none;">
          <rect
            :x="ov.x"
            :y="ov.y"
            :width="ov.w"
            :height="ov.h"
            :fill="ov.fill"
            :stroke="ov.stroke"
            stroke-width="0.45"
            :stroke-dasharray="ov.dashed ? '1.4,0.9' : 'none'"
            rx="0.5"
          />
          <text
            :x="ov.x + ov.w / 2"
            :y="ov.y + ov.h / 2 + 0.7"
            :fill="ov.textColor"
            :font-size="ov.fontSize || 2.1"
            font-weight="bold"
            text-anchor="middle"
          >
            {{ ov.label }}
          </text>
        </g>

        <!-- 手繪路線疊加 -->
        <template v-if="showRoutes">
          <polyline
            v-for="rt in overlayRoutes"
            :key="'rt-' + rt.id"
            :points="rt.points"
            fill="none"
            :stroke="rt.isShortcut ? 'rgba(232, 121, 249, 0.75)' : 'rgba(56, 189, 248, 0.75)'"
            :stroke-width="rt.isShortcut ? 0.52 : 0.68"
            :stroke-dasharray="rt.isShortcut ? '1.2,0.9' : 'none'"
          />
          <g v-for="wp in overlayWaypoints" :key="'wp-' + wp.id">
            <circle :cx="wp.x" :cy="wp.y" r="1.15" :fill="wp.bg" stroke="#ffffff" stroke-width="0.25" />
            <text :x="wp.x" :y="wp.y - 1.8" fill="#f8fafc" font-size="1.65" font-weight="bold" text-anchor="middle">
              {{ wp.label }}
            </text>
          </g>
        </template>
      </svg>
    </div>
  </div>
</template>

<script>
import { FLOOR_2F } from '../../utils/floors/floor2F.js'
import { FLOOR_3F } from '../../utils/floors/floor3F.js'
import { FLOOR_4F } from '../../utils/floors/floor4F.js'
import { FLOOR_6F } from '../../utils/floors/floor6F.js'
import { FLOOR_7F } from '../../utils/floors/floor7F.js'
import { FLOOR_8F } from '../../utils/floors/floor8F.js'
import { SHELL_2F_EAST, SHELL_2F_WEST, SHELL_6F, SHELL_7F, SHELL_8F } from '../../utils/architecturalShells.js'
import { calcNodeMotionMetrics } from '../../utils/floorplanRouteHelper.js'

export default {
  name: 'FloorplanOverviewMap',
  props: {
    floorKey: { type: String, required: true },
    mapColorMode: { type: String, default: 'WALK_DISTANCE' },
    modeSettings: { type: Object, required: true },
    rules: { type: Array, default: () => [] },
    report: { type: Object, default: () => ({}) }
  },
  emits: ['select-zone'],
  data() {
    return {
      showRoutes: true,
      zoom: 1,
      panX: 0,
      panY: 0,
      isPanning: false,
      panStartX: 0,
      panStartY: 0
    }
  },
  computed: {
    overlayRoutes() {
      const fl = this.floorKey
      const rawRoutes = (this.modeSettings.picking_routes || []).filter(r => {
        if (!Array.isArray(r.points) || r.points.length < 2) return false
        const z = String(r.zoneId || ''), rf = String(r.floor || '')
        if (fl === '2F東') return z.startsWith('2F-E') || rf === '2F東'
        if (fl === '2F西') return z.startsWith('2F-W') || rf === '2F西'
        return z.startsWith(`${fl}-`) || rf === fl
      })
      return rawRoutes.map(r => ({
        id: r.id,
        isShortcut: r.routeType === 'SHORTCUT',
        points: r.points.map(p => {
          const gp = this.toGlobalCoord(fl, r.zoneId, p.x, p.y)
          return `${gp.x},${gp.y}`
        }).join(' ')
      }))
    },
    overlayWaypoints() {
      const fl = this.floorKey
      const iconMap = { START: '🚩', PACK_SMALL: '🏁', PACK_LARGE: '📦', STAGING: '📥', ELEVATOR: '🛗' }
      const colorMap = { START: '#15803d', PACK_SMALL: '#b45309', PACK_LARGE: '#c2410c', STAGING: '#0369a1', ELEVATOR: '#0f766e' }
      return (this.modeSettings.waypoint_nodes || [])
        .filter(w => {
          if (w.type === 'CROSS_ZONE' || String(w.name || '').match(/(?:往|->|➔|>)\s*[A-D]\s*區?/)) return false
          const z = String(w.zoneId || '')
          if (fl === '2F東') return z.startsWith('2F-E') || w.floor === '2F東'
          if (fl === '2F西') return z.startsWith('2F-W') || w.floor === '2F西'
          return z.startsWith(`${fl}-`) || w.floor === fl
        })
        .map(w => {
          const g = this.toGlobalCoord(fl, w.zoneId, w.x, w.y)
          return {
            id: w.id,
            x: g.x,
            y: g.y,
            label: `${iconMap[w.type] || '📍'} ${w.name}`,
            bg: colorMap[w.type] || '#334155'
          }
        })
    },
    plan() {
      const fl = this.floorKey
      const extractShort = (label, xCode) => {
        const m = String(label || '').match(/80([A-Z0-9]{2,4}\d{2,3})/)
        return m ? m[1] : xCode
      }
      const getStyle = (zId, ruleFl, rk) => {
        const matched = (this.rules || []).find(r =>
          r.enabled &&
          (r.floor === ruleFl || r.floor === fl) &&
          r.x_start === rk.xCode &&
          r.x_end === rk.xCode
        )
        const role = matched?.zone_role || (String(rk.label || '').includes('關閉中') ? 'CLOSED' : 'PICK')
        const zRoutes = (this.modeSettings.picking_routes || []).filter(rt => rt.zoneId === zId || rt.zoneId === `${zId}-STORAGE`)
        const motion = calcNodeMotionMetrics({
          rawGeom: rk,
          rule: matched,
          floorKey: ruleFl,
          zoneId: zId,
          modeSettings: this.modeSettings,
          zoneRoutes: zRoutes
        })
        const t1 = Number(this.modeSettings.tier_t1_max ?? 60)
        const t2 = Number(this.modeSettings.tier_t2_max ?? 120)
        const t3 = Number(this.modeSettings.tier_t3_max ?? 180)

        let fill = '#1e3a8a', stroke = '#60a5fa'
        if (role === 'CLOSED') {
          fill = '#334155'; stroke = '#94a3b8'
        } else if (this.mapColorMode === 'WALK_DISTANCE') {
          if (motion.roundTripSec < t1) { fill = '#047857'; stroke = '#34d399' }
          else if (motion.roundTripSec < t2) { fill = '#1d4ed8'; stroke = '#60a5fa' }
          else if (motion.roundTripSec < t3) { fill = '#b45309'; stroke = '#fbbf24' }
          else { fill = '#b91c1c'; stroke = '#f87171' }
        } else if (this.mapColorMode === 'ZONE_ROLE') {
          if (role === 'STORAGE') { fill = '#1d4ed8'; stroke = '#60a5fa' }
          else if (role === 'BOTH') { fill = '#b45309'; stroke = '#fbbf24' }
          else { fill = '#047857'; stroke = '#34d399' }
        } else if (this.mapColorMode === 'TRADE_TYPE') {
          if (matched?.allowed_trade === '借') { fill = '#b45309'; stroke = '#fbbf24' }
          else if (matched?.allowed_trade === '採') { fill = '#1d4ed8'; stroke = '#60a5fa' }
          else { fill = '#1e293b'; stroke = '#64748b' }
        }

        const baseShort = extractShort(rk.label, rk.xCode)
        const shortLabel = this.mapColorMode === 'WALK_DISTANCE' ? `${baseShort} (${motion.roundTripSec}s)` : baseShort
        const tooltip = `${zId}｜${rk.label || rk.xCode}\n往返 ${motion.roundTripM}m / ${motion.roundTripSec}s（${motion.tier}）\n點擊切換至 ${zId} 單區編輯`
        return { fill, stroke, shortLabel, tooltip }
      }

      if (fl === '7F') {
        const zoneKeys = [
          { key: '7F-A', title: '7F-A 區 (AGV + N55~70)', ox: 0 },
          { key: '7F-B', title: '7F-B 區 (N35~53)', ox: 60 },
          { key: '7F-C', title: '7F-C 區 (N15~34)', ox: 120 },
          { key: '7F-D', title: '7F-D 區 (N01~14 + S01~05)', ox: 180 }
        ]
        const sections = [], rooms = [], racks = [], columns = [], dividers = []
        zoneKeys.forEach(zk => {
          const shell = SHELL_7F[zk.key]
          sections.push({ id: zk.key, ox: zk.ox, oy: 0, w: 60, h: 132, title: zk.title })
          ;(shell.rooms || []).forEach(rm => rooms.push({
            x: zk.ox + rm.y, y: 132 - rm.x - rm.w, w: rm.h, h: rm.w, label: rm.label,
            fill: rm.label.includes('電梯') || rm.label.includes('客梯') ? 'rgba(56, 189, 248, 0.25)' : 'rgba(51, 65, 85, 0.45)',
            stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#38bdf8' : '#64748b',
            textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#7dd3fc' : '#94a3b8'
          }))
          ;(FLOOR_7F.zoneRacks[zk.key] || []).forEach(rk => {
            const st = getStyle(zk.key, '7F', rk)
            racks.push({
              zoneId: zk.key, x: zk.ox + rk.y, y: 132 - rk.x - rk.w, w: rk.h, h: rk.w,
              ...st
            })
          })
          ;(shell.columns || []).forEach(c => columns.push({ x: zk.ox + c.y, y: 132 - c.x }))
          dividers.push({ x1: zk.ox, y1: 24, x2: zk.ox + 60, y2: 24 })
        })
        return {
          widthM: 240, depthM: 132, sections, rooms, racks, columns, dividers,
          overlays: [
            { x: 12, y: 24, w: 24, h: 12, label: '小線出貨區', fill: 'rgba(250, 204, 21, 0.22)', stroke: '#facc15', textColor: '#fde047', fontSize: 2.0 },
            { x: 61, y: 36, w: 58, h: 10, label: '大線出貨區 (7F-B)', fill: 'rgba(249, 115, 22, 0.24)', stroke: '#fb923c', textColor: '#fdba74', fontSize: 2.2 },
            { x: 72, y: 48, w: 36, h: 12, label: '出發區 (綠框起點)', fill: 'rgba(34, 197, 94, 0.25)', stroke: '#22c55e', textColor: '#4ade80', dashed: true, fontSize: 2.2 }
          ]
        }
      }

      if (fl === '6F') return this.buildHorizontal([{ key: '6F-B', title: '6F-B 區', ox: 0 }, { key: '6F-C', title: '6F-C 區', ox: 60 }, { key: '6F-D', title: '6F-D 區', ox: 120 }], SHELL_6F, FLOOR_6F.zoneRacks, 180, 24, '6F', getStyle)
      if (fl === '8F') return this.buildHorizontal([{ key: '8F-A', title: '8F-A 區', ox: 0 }, { key: '8F-B', title: '8F-B 區', ox: 60 }, { key: '8F-C', title: '8F-C 區', ox: 120 }, { key: '8F-D', title: '8F-D 區', ox: 180 }], SHELL_8F, FLOOR_8F.zoneRacks, 240, 24, '8F', getStyle)
      if (fl === '2F西') return this.buildHorizontal([{ key: '2F-W-B', title: '2F西-B 區', ox: 0 }, { key: '2F-W-C', title: '2F西-C 區 (關閉)', ox: 60, closed: true }], SHELL_2F_WEST, FLOOR_2F.zoneRacks, 120, 24, '2F西', getStyle)
      if (fl === '2F東') return this.buildHorizontal([{ key: '2F-E-A', title: '2F東-A 區', ox: 0 }, { key: '2F-E-B', title: '2F東-B 區', ox: 60 }, { key: '2F-E-C', title: '2F東-C 區 (關閉)', ox: 120, closed: true }], SHELL_2F_EAST, FLOOR_2F.zoneRacks, 180, 24, '2F東', getStyle)

      if (fl === '3F') {
        const racks = (FLOOR_3F.zoneRacks['3F-BC-PICK'] || []).map(rk => ({
          zoneId: '3F-BC-PICK', x: 108 + rk.y, y: 120 - rk.x - rk.w, w: rk.h, h: rk.w,
          ...getStyle('3F-BC-PICK', '3F', rk)
        }))
        return {
          widthM: 240, depthM: 132,
          sections: [{ id: '3F', ox: 108, oy: 36, w: 60, h: 84, title: '3F 中央重型架區' }],
          rooms: [], racks, columns: [], dividers: [], overlays: []
        }
      }

      // 4F
      const raw4H = FLOOR_4F.zoneRacks['4F-MAIN'] || []
      const racks4H = raw4H.map(rk => ({
        zoneId: '4F-B', x: 39.8 + Number(rk.x), y: 1.5 + Number(rk.y), w: Number(rk.w), h: Number(rk.h),
        ...getStyle('4F-B', '4F', rk)
      }))
      return {
        widthM: 60, depthM: 24,
        sections: [{ id: '4F-B', ox: 0, oy: 0, w: 60, h: 24, title: '4F 貴重區' }],
        rooms: SHELL_6F['6F-B']?.rooms || [], racks: racks4H, columns: SHELL_6F['6F-B']?.columns || [], dividers: [], overlays: []
      }
    }
  },
  methods: {
    buildHorizontal(zoneList, shellMap, rackMap, totalW, totalH, ruleFl, getStyle) {
      const sections = [], rooms = [], racks = [], columns = []
      zoneList.forEach(zk => {
        const shell = shellMap[zk.key] || { rooms: [], columns: [] }
        sections.push({ id: zk.key, ox: zk.ox, oy: 0, w: 60, h: totalH, title: zk.title, closed: Boolean(zk.closed) })
        ;(shell.rooms || []).forEach(rm => rooms.push({
          x: zk.ox + rm.x, y: rm.y, w: rm.w, h: rm.h, label: rm.label,
          fill: rm.label.includes('電梯') || rm.label.includes('客梯') ? 'rgba(56, 189, 248, 0.25)' : 'rgba(51, 65, 85, 0.45)',
          stroke: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#38bdf8' : '#64748b',
          textColor: rm.label.includes('電梯') || rm.label.includes('客梯') ? '#7dd3fc' : '#94a3b8'
        }))
        ;(rackMap[zk.key] || []).forEach(rk => {
          racks.push({
            zoneId: zk.key, x: zk.ox + rk.x, y: rk.y, w: rk.w, h: rk.h,
            ...getStyle(zk.key, ruleFl, rk)
          })
        })
        ;(shell.columns || []).forEach(c => columns.push({ x: zk.ox + c.x, y: c.y }))
      })
      return { widthM: totalW, depthM: totalH, sections, rooms, racks, columns, dividers: [], overlays: [] }
    },
    toGlobalCoord(floorKey, zoneId, rx, ry) {
      const z = String(zoneId || '').replace(/-STORAGE$/, ''), x = Number(rx || 0), y = Number(ry || 0)
      if (floorKey === '7F') { const ox = { '7F-A': 0, '7F-B': 60, '7F-C': 120, '7F-D': 180 }[z] ?? 60; return { x: Number((ox + y).toFixed(2)), y: Number((132 - x).toFixed(2)) } }
      if (floorKey === '6F') { const ox = { '6F-B': 0, '6F-C': 60, '6F-D': 120 }[z] ?? 0; return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) } }
      if (floorKey === '8F') { const ox = { '8F-A': 0, '8F-B': 60, '8F-C': 120, '8F-D': 180 }[z] ?? 0; return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) } }
      if (floorKey === '2F東') { const ox = { '2F-E-A': 0, '2F-E-B': 60, '2F-E-C': 120 }[z] ?? 0; return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) } }
      if (floorKey === '2F西') { const ox = { '2F-W-B': 0, '2F-W-C': 60 }[z] ?? 0; return { x: Number((ox + x).toFixed(2)), y: Number(y.toFixed(2)) } }
      if (floorKey === '3F') return { x: Number((108 + y).toFixed(2)), y: Number((120 - x).toFixed(2)) }
      if (floorKey === '4F') return { x: Number((39.8 + x).toFixed(2)), y: Number((1.5 + y).toFixed(2)) }
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) }
    },
    adjustZoom(delta) { this.zoom = Math.min(4.5, Math.max(0.7, Number((this.zoom + delta).toFixed(2)))) },
    onWheel(e) { this.adjustZoom(e.deltaY < 0 ? 0.15 : -0.15) },
    resetView() { this.zoom = 1; this.panX = 0; this.panY = 0 },
    startPan(e) { this.isPanning = true; this.panStartX = e.clientX - this.panX; this.panStartY = e.clientY - this.panY },
    onPan(e) { if (!this.isPanning) return; this.panX = e.clientX - this.panStartX; this.panY = e.clientY - this.panStartY },
    endPan() { this.isPanning = false }
  }
}
</script>

<style scoped>
.ov-wrap { flex: 1; min-height: 0; display: flex; flex-direction: column; background: #090e1a; border: 1px solid #334155; border-radius: 8px; overflow: hidden; }
.ov-toolbar { display: flex; justify-content: space-between; align-items: center; padding: 6px 12px; background: #0f172a; border-bottom: 1px solid #334155; gap: 8px; flex-wrap: wrap; }
.ov-info { display: flex; align-items: center; gap: 10px; }
.ov-badge { background: rgba(56, 189, 248, 0.18); border: 1px solid #38bdf8; color: #7dd3fc; font-size: 12px; font-weight: bold; padding: 2px 8px; border-radius: 5px; }
.ov-hint { font-size: 11.5px; color: #94a3b8; }
.ov-controls { display: flex; align-items: center; gap: 6px; }
.ov-zoom { font-size: 11.5px; color: #e2e8f0; min-width: 40px; text-align: center; }
.ov-stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; cursor: grab; background: #020617; }
.ov-stage:active { cursor: grabbing; }
.ov-svg { width: 100%; height: 100%; transform-origin: center center; transition: transform 0.05s linear; }
</style>