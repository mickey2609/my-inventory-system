// frontend/src/utils/floorplanRouteHelper.js
import { FLOOR_MODULES } from './floorLayoutData.js'

/**
 * 依點位類型回傳不缺字的標準 Unicode 圖示
 */
export function getWaypointIcon(type) {
  const map = {
    START: '🚩',
    PACK_SMALL: '🏁',
    PACK_LARGE: '📦',
    STAGING: '📥',
    CROSS_ZONE: '🔀',
    ELEVATOR: '⬆️'
  }
  return map[type] || '📍'
}

/**
 * 依路線類型回傳線段顏色
 */
export function getRouteStrokeColor(routeType) {
  if (routeType === 'SMALL') return '#facc15'
  if (routeType === 'LARGE') return '#fb923c'
  if (routeType === 'SHORTCUT') return '#e879f9'
  if (routeType === 'REPLENISH') return '#c084fc'
  return '#38bdf8'
}

/**
 * 主路線顯示順序編號前綴（橫向穿越通道 SHORTCUT 不編號）
 */
export function formatRouteDisplayLabel(rt) {
  if (!rt) return ''
  if (rt.routeType !== 'SHORTCUT' && rt.order) {
    return `#${rt.order} ${rt.name}`
  }
  return rt.name
}

/**
 * 將路線座標陣列轉成 SVG polyline points 字串
 */
export function formatRouteSvgPoints(points, pxPerM = 20) {
  return (points || []).map(p => `${36 + p.x * pxPerM},${36 + p.y * pxPerM}`).join(' ')
}

/**
 * 檢查某個標示是否已與本區任一路線端點連接（距離 < 0.25m）
 */
export function isWaypointConnected(wp, zoneRoutes = []) {
  if (!wp) return false
  const wx = Number(wp.x)
  const wy = Number(wp.y)
  return zoneRoutes.some(rt =>
    (rt.points || []).some(p => Math.hypot(Number(p.x) - wx, Number(p.y) - wy) < 0.25)
  )
}

/**
 * 尋找滑鼠座標附近 1.2m 內的接駁點進行自動吸附
 */
export function snapToNearbyWaypoint(meterX, meterY, zoneWaypoints = [], maxDist = 1.2) {
  let best = null
  let minDist = maxDist
  for (const wp of zoneWaypoints) {
    const d = Math.hypot(meterX - Number(wp.x || 0), meterY - Number(wp.y || 0))
    if (d <= minDist) {
      minDist = d
      best = { x: Number(wp.x), y: Number(wp.y) }
    }
  }
  return best
}

/**
 * 正交 90 度拉直（Shift 可臨時反轉開關）
 */
export function snapOrthoPoint(rawX, rawY, refPt, orthoSnapEnabled = true, shiftPressed = false) {
  const useOrtho = shiftPressed ? !orthoSnapEnabled : orthoSnapEnabled
  if (!useOrtho || !refPt) {
    return { x: Number(rawX.toFixed(2)), y: Number(rawY.toFixed(2)) }
  }
  const dx = Math.abs(rawX - refPt.x)
  const dy = Math.abs(rawY - refPt.y)
  if (dx >= dy) {
    return { x: Number(rawX.toFixed(2)), y: Number(refPt.y) }
  }
  return { x: Number(refPt.x), y: Number(rawY.toFixed(2)) }
}

/**
 * 自動解析點位名稱是否為跨區傳送門（支援同用途連動 ＋ 通道編號 1/2/3 自動提取）
 */
export function resolvePortalTarget(wp, curFloor, rawCurZoneId, curArea) {
  const name = String(wp?.name || '').trim().toUpperCase()
  const isCurStorage = String(rawCurZoneId || '').endsWith('-STORAGE')

  let targetFloor = curFloor
  const flMatch = name.match(/([234678]F)/)
  if (flMatch) targetFloor = flMatch[1]

  let targetArea = ''
  let channelNo = ''

  const arrowMatch = name.match(/(?:往|->|➔|>)\s*([A-D])\s*區?\s*(\d+)?/)
  if (arrowMatch) {
    targetArea = arrowMatch[1]
    channelNo = arrowMatch[2] || ''
  } else {
    const pairMatch = name.match(/([A-D])[、,\/\-]([A-D])\s*區?(?:通道)?\s*(\d+)?/)
    if (pairMatch) {
      const [, a1, a2, num] = pairMatch
      if (curArea === a1) targetArea = a2
      else if (curArea === a2) targetArea = a1
      channelNo = num || ''
    }
  }

  if (!targetArea) return null

  let wantStorage = isCurStorage
  if (name.includes('庫區') || name.includes('STORAGE')) wantStorage = true
  else if (name.includes('撿貨') || name.includes('PICK')) wantStorage = false

  const floorZones = FLOOR_MODULES[targetFloor]?.zones || []
  const baseId = `${targetFloor}-${targetArea}`
  const storageId = `${baseId}-STORAGE`
  const candidateZoneId = (wantStorage && floorZones.some(z => z.id === storageId))
    ? storageId
    : baseId

  const existsInFloor = floorZones.some(z => z.id === candidateZoneId)
  if (!existsInFloor || (targetFloor === curFloor && candidateZoneId === rawCurZoneId)) return null
  return { floor: targetFloor, zoneId: candidateZoneId, fromArea: curArea, channelNo }
}

/**
 * 計算單一貨架的動線距離、預估往返秒數與黃金區分級
 */
export function calcNodeMotionMetrics({
  rawGeom,
  rule,
  floorKey,
  zoneId,
  modeSettings = {},
  zoneRoutes = []
}) {
  const fl = String(floorKey || '7F').trim()
  const speed = Math.max(0.2, Number(modeSettings.walk_speed_mps ?? 1.1))
  const isLoopMode = modeSettings.route_calc_mode === 'LOOP'
  const getElev = (f) => {
    if (f.startsWith('7F')) return Number(modeSettings.elev_sec_7F ?? 0)
    if (f.startsWith('6F')) return Number(modeSettings.elev_sec_6F ?? 45)
    if (f.startsWith('8F')) return Number(modeSettings.elev_sec_8F ?? 45)
    if (f.startsWith('4F')) return Number(modeSettings.elev_sec_4F ?? 90)
    if (f.startsWith('3F')) return Number(modeSettings.elev_sec_3F ?? 90)
    if (f.startsWith('2F')) return Number(modeSettings.elev_sec_2F ?? 110)
    return Number(modeSettings.elev_sec_1F ?? 130)
  }
  const elevSec = getElev(fl)
  const customDist = Number(rule?.walk_distance_m || 0)
  const customSec = Math.round(Number(rule?.round_trip_sec || 0))

  let roundTripM = 0
  let roundTripSec = 0
  if (customDist > 0 || customSec > 0) {
    roundTripM = customDist > 0 ? Number(customDist.toFixed(1)) : Number((Math.max(0, customSec - elevSec) * speed).toFixed(1))
    roundTripSec = customSec > 0 ? customSec : Math.round(roundTripM / speed + elevSec)
  } else {
    const zId = String(zoneId || '').replace(/-STORAGE$/, '')
    const rx = Number(rawGeom?.x ?? 15)
    const ry = Number(rawGeom?.y ?? 15)
    const rw = Number(rawGeom?.w ?? 1)
    const rh = Number(rawGeom?.h ?? 1)
    const targetX = rx + rw / 2
    const targetY = ry + rh / 2

    const allWps = modeSettings.waypoint_nodes || []
    const startWp = allWps.find(w => w.type === 'START' && w.zoneId === zId) ||
                    allWps.find(w => w.type === 'START' && w.floor === fl) ||
                    allWps.find(w => w.type === 'START') ||
                    { zoneId: '7F-B', x: 52, y: 30 }

    const vols = rule?.allowed_volumes || []
    const preferSmall = vols.includes('小材積') && !vols.includes('大材積') && !vols.includes('超大材')
    const packType = preferSmall ? 'PACK_SMALL' : 'PACK_LARGE'
    const packWp = allWps.find(w => w.type === packType && w.zoneId === zId) ||
                   allWps.find(w => w.type === 'STAGING' && w.zoneId === zId) ||
                   allWps.find(w => w.type === packType && w.floor === fl) ||
                   allWps.find(w => w.type === packType) ||
                   { zoneId: '7F-A', x: 24, y: 12, dwellSec: 10 }

    const mainRoutes = zoneRoutes
      .filter(r => r.routeType !== 'SHORTCUT')
      .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))
    const shortcutRoutes = zoneRoutes.filter(r => r.routeType === 'SHORTCUT')
    let totalWalkM = 0

    if (mainRoutes.length > 0) {
      const rt = mainRoutes[0]
      let bestIdx = 0
      let minSnapDist = Infinity
      rt.points.forEach((p, idx) => {
        const d = Math.abs(p.x - targetX) + Math.abs(p.y - targetY)
        if (d < minSnapDist) {
          minSnapDist = d
          bestIdx = idx
        }
      })
      let pathBefore = 0
      for (let i = 1; i <= bestIdx; i++) {
        pathBefore += Math.abs(rt.points[i].x - rt.points[i - 1].x) + Math.abs(rt.points[i].y - rt.points[i - 1].y)
      }
      let pathAfter = 0
      for (let i = bestIdx + 1; i < rt.points.length; i++) {
        pathAfter += Math.abs(rt.points[i].x - rt.points[i - 1].x) + Math.abs(rt.points[i].y - rt.points[i - 1].y)
      }
      totalWalkM = pathBefore + minSnapDist * 2 + pathAfter

      shortcutRoutes.forEach(sc => {
        if (sc.points.length >= 2) {
          const sA = sc.points[0]
          const sB = sc.points[sc.points.length - 1]
          const scLen = Math.abs(sB.x - sA.x) + Math.abs(sB.y - sA.y)
          const startPt = rt.points[0]
          const endPt = rt.points[rt.points.length - 1]
          const viaAtoB = Math.abs(startPt.x - sA.x) + Math.abs(startPt.y - sA.y) + scLen + Math.abs(sB.x - targetX) + Math.abs(sB.y - targetY) + Math.abs(endPt.x - targetX) + Math.abs(endPt.y - targetY)
          const viaBtoA = Math.abs(startPt.x - sB.x) + Math.abs(startPt.y - sB.y) + scLen + Math.abs(sA.x - targetX) + Math.abs(sA.y - targetY) + Math.abs(endPt.x - targetX) + Math.abs(endPt.y - targetY)
          totalWalkM = Math.min(totalWalkM, viaAtoB, viaBtoA)
        }
      })

      if (isLoopMode && rt.points.length >= 2) {
        const firstPt = rt.points[0]
        const lastPt = rt.points[rt.points.length - 1]
        totalWalkM += Math.abs(lastPt.x - firstPt.x) + Math.abs(lastPt.y - firstPt.y)
      }
    } else {
      const zonePenalty = (z) => (z.includes('-B') ? 35 : (z.includes('-C') ? 70 : (z.includes('-D') ? 105 : 0)))
      const curOffset = zonePenalty(zId)
      const startOffset = zonePenalty(String(startWp.zoneId || ''))
      const packOffset = zonePenalty(String(packWp.zoneId || ''))

      const leg1 = Math.abs(curOffset - startOffset) + Math.abs(targetX - startWp.x) + Math.abs(targetY - startWp.y)
      const leg2 = Math.abs(packOffset - curOffset) + Math.abs(packWp.x - targetX) + Math.abs(packWp.y - targetY)
      const leg3 = isLoopMode ? (Math.abs(startOffset - packOffset) + Math.abs(startWp.x - packWp.x) + Math.abs(startWp.y - packWp.y)) : 0
      totalWalkM = leg1 + leg2 + leg3
    }

    roundTripM = Number(totalWalkM.toFixed(1))
    roundTripSec = Math.round(roundTripM / speed + elevSec * (fl.startsWith('7F') ? 0 : 2) + Number(packWp.dwellSec || 0))
  }

  const tier = roundTripSec < 60
    ? '🥇 T1頂級黃金'
    : (roundTripSec < 120 ? '🥈 T2次級黃金' : (roundTripSec < 180 ? '🥉 T3一般區' : '📦 T4遠端區'))
  return { roundTripM, roundTripSec, tier }
}

/**
 * 計算點 (px, py) 到線段 (ax, ay)-(bx, by) 的最近投影點與距離
 */
function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax
  const aby = by - ay
  const lenSq = abx * abx + aby * aby
  if (lenSq < 1e-9) {
    return { x: ax, y: ay, dist: Math.hypot(px - ax, py - ay) }
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq))
  const cx = ax + t * abx
  const cy = ay + t * aby
  return { x: cx, y: cy, dist: Math.hypot(px - cx, py - cy) }
}

/**
 * 讓主線端點／轉角自動吸附到附近的「粉紅虛線（SHORTCUT）」線上
 * 確保 T 字貼合或十字交叉時 100% 數學相交
 */
export function snapToNearbyRouteSegment(x, y, routes = [], threshold = 0.85, routeTypeFilter = 'SHORTCUT') {
  let best = null
  for (const rt of routes) {
    if (routeTypeFilter && rt.routeType !== routeTypeFilter) continue
    const pts = rt.points || []
    for (let i = 0; i < pts.length - 1; i++) {
      const res = closestPointOnSegment(x, y, Number(pts[i].x), Number(pts[i].y), Number(pts[i + 1].x), Number(pts[i + 1].y))
      if (res.dist <= threshold && (!best || res.dist < best.dist)) {
        best = res
      }
    }
  }
  return best ? { x: Number(best.x.toFixed(2)), y: Number(best.y.toFixed(2)) } : null
}

/**
 * 依 Y 座號線性插值出單格儲位在貨架上的精準 (x, y) 公尺座標，
 * 並投影至最近的主路線，回傳 { routeId, routeOrder, alongDist, dist }
 */
export function calcBinPickingPosition(binCode, rackGeom, zoneRoutes = []) {
  const m = String(binCode || '').trim().toUpperCase().match(/^80([A-Z0-9]{2,5}?)(\d{2,3})([A-Z]?)$/)
  const yCode = m ? parseInt(m[2], 10) : 0

  // 解析貨架 label 裡的 Y 座號起迄（例如 80L01001A~020C -> 1 ~ 20）
  let yStart = 1, yEnd = 20
  const rm = String(rackGeom?.label || '').toUpperCase().match(/(\d{2,3})[A-Z]?~(\d{2,3})/)
  if (rm) {
    yStart = Math.min(parseInt(rm[1], 10), parseInt(rm[2], 10))
    yEnd = Math.max(parseInt(rm[1], 10), parseInt(rm[2], 10))
  }

  const ratio = (yEnd > yStart && yCode >= yStart && yCode <= yEnd)
    ? (yCode - yStart) / (yEnd - yStart)
    : 0.5

  const rx = Number(rackGeom?.x ?? 0)
  const ry = Number(rackGeom?.y ?? 0)
  const rw = Number(rackGeom?.w ?? 1)
  const rh = Number(rackGeom?.h ?? 1)

  // 直向貨架 (h > w) 沿 Y 軸插值；橫向貨架沿 X 軸插值
  const px = rh > rw ? rx + rw / 2 : rx + rw * ratio
  const py = rh > rw ? ry + rh * ratio : ry + rh / 2

  const mainRoutes = zoneRoutes.filter(r => r.routeType !== 'SHORTCUT')
  let best = { routeId: null, routeOrder: 999, alongDist: 0, dist: Infinity }

  for (const rt of mainRoutes) {
    const pts = rt.points || []
    let accLen = 0
    for (let i = 0; i < pts.length - 1; i++) {
      const x1 = Number(pts[i].x), y1 = Number(pts[i].y)
      const x2 = Number(pts[i + 1].x), y2 = Number(pts[i + 1].y)
      const segLen = Math.hypot(x2 - x1, y2 - y1)
      const res = closestPointOnSegment(px, py, x1, y1, x2, y2)
      if (res.dist < best.dist) {
        const along = accLen + Math.hypot(res.x - x1, res.y - y1)
        best = {
          routeId: rt.id,
          routeOrder: Number(rt.order || 999),
          alongDist: Number(along.toFixed(2)),
          dist: Number(res.dist.toFixed(2))
        }
      }
      accLen += segLen
    }
  }
  return best
}