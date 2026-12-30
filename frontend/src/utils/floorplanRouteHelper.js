// frontend/src/utils/floorplanRouteHelper.js
import { FLOOR_MODULES } from './floorLayoutData.js'

// 動線計算快取（當路線/點位有變更時會自動失效重算）
let _motionCacheSig = ''
const _motionRouteCache = new Map()

function getMotionCacheSignature(modeSettings = {}) {
  const routesLen = (modeSettings.picking_routes || []).length
  const wpsLen = (modeSettings.waypoint_nodes || []).length
  const firstRt = modeSettings.picking_routes?.[0]?.points?.[0]
  const firstWp = modeSettings.waypoint_nodes?.[0]
  return `${routesLen}|${wpsLen}|${firstRt?.x || 0},${firstRt?.y || 0}|${firstWp?.x || 0},${firstWp?.y || 0}`
}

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
 * 沿著本區手繪路線（主路線＋粉紅虛線）計算從起點到目標點的最短路徑與真實距離
 * 1. 起點與終點都直接投影到最近的走道線段並切出新節點，徹底消除「走過頭折返」與「電梯斜線」
 * 2. 交接吸附距離放寬至 2.0m，避免微幅縫隙導致繞遠路走底下
 */
export function findRoutePathOnZone(startPt, targetPt, zoneRoutes = []) {
  const routes = (zoneRoutes || []).filter(r => Array.isArray(r.points) && r.points.length >= 2)
  if (!startPt || !targetPt || routes.length === 0) return null

  const nodes = []
  const edges = new Map()
  const addNode = (x, y) => {
    const i = nodes.findIndex(n => Math.hypot(n.x - x, n.y - y) < 0.25)
    if (i !== -1) return i
    const idx = nodes.length
    nodes.push({ x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) })
    edges.set(idx, [])
    return idx
  }
  const addEdge = (a, b) => {
    if (a === b) return
    if (edges.get(a).some(e => e.to === b)) return
    const w = Math.hypot(nodes[b].x - nodes[a].x, nodes[b].y - nodes[a].y)
    edges.get(a).push({ to: b, w })
    edges.get(b).push({ to: a, w })
  }

  const segs = []
  routes.forEach(rt => {
    for (let i = 0; i < rt.points.length - 1; i++) {
      const a = { x: Number(rt.points[i].x), y: Number(rt.points[i].y) }
      const b = { x: Number(rt.points[i + 1].x), y: Number(rt.points[i + 1].y) }
      if (Math.hypot(b.x - a.x, b.y - a.y) > 0.05) segs.push({ a, b })
    }
  })

  if (segs.length === 0) return null

  const projectToSegs = (pt) => {
    let best = { x: pt.x, y: pt.y, dist: Infinity, segIdx: 0 }
    segs.forEach((s, idx) => {
      const res = closestPointOnSegment(pt.x, pt.y, s.a.x, s.a.y, s.b.x, s.b.y)
      if (res.dist < best.dist) best = { ...res, segIdx: idx }
    })
    return { x: Number(best.x.toFixed(2)), y: Number(best.y.toFixed(2)), dist: best.dist, segIdx: best.segIdx }
  }

  const startSnap = projectToSegs(startPt)
  const targetSnap = projectToSegs(targetPt)

  const getInter = (s1, s2) => {
    const x1 = s1.a.x, y1 = s1.a.y, x2 = s1.b.x, y2 = s1.b.y
    const x3 = s2.a.x, y3 = s2.a.y, x4 = s2.b.x, y4 = s2.b.y
    const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    if (Math.abs(d) < 1e-6) return null
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / d
    return (t >= -0.02 && t <= 1.02 && u >= -0.02 && u <= 1.02)
      ? { x: x1 + t * (x2 - x1), y: y1 + t * (y2 - y1) }
      : null
  }

  segs.forEach((s, i) => {
    const pts = [s.a, s.b]
    if (i === startSnap.segIdx) pts.push({ x: startSnap.x, y: startSnap.y })
    if (i === targetSnap.segIdx) pts.push({ x: targetSnap.x, y: targetSnap.y })
    segs.forEach((o, j) => {
      if (i !== j) {
        const p = getInter(s, o)
        if (p) pts.push(p)
      }
    })
    pts.sort((p1, p2) => Math.hypot(p1.x - s.a.x, p1.y - s.a.y) - Math.hypot(p2.x - s.a.x, p2.y - s.a.y))
    for (let k = 0; k < pts.length - 1; k++) {
      addEdge(addNode(pts[k].x, pts[k].y), addNode(pts[k + 1].x, pts[k + 1].y))
    }
  })

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (Math.hypot(nodes[j].x - nodes[i].x, nodes[j].y - nodes[i].y) <= 2.0) addEdge(i, j)
    }
  }

  const sIdx = addNode(startSnap.x, startSnap.y)
  const eIdx = addNode(targetSnap.x, targetSnap.y)
  const dist = new Array(nodes.length).fill(Infinity)
  const prev = new Array(nodes.length).fill(-1)
  const vis = new Array(nodes.length).fill(false)
  dist[sIdx] = 0

  for (let step = 0; step < nodes.length; step++) {
    let u = -1, best = Infinity
    for (let i = 0; i < nodes.length; i++) {
      if (!vis[i] && dist[i] < best) { best = dist[i]; u = i }
    }
    if (u === -1 || u === eIdx) break
    vis[u] = true
    for (const e of (edges.get(u) || [])) {
      if (dist[u] + e.w < dist[e.to]) { dist[e.to] = dist[u] + e.w; prev[e.to] = u }
    }
  }
  if (dist[eIdx] === Infinity) return null

  const chain = []
  for (let at = eIdx; at !== -1; at = prev[at]) chain.push(nodes[at])
  chain.reverse()

  const points = [...chain]
  let distanceM = 0
  for (let i = 1; i < points.length; i++) {
    distanceM += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
  }

  return {
    start: points[0],
    end: points[points.length - 1],
    points,
    distanceM: Number(distanceM.toFixed(1))
  }
}

/**
 * 計算從 7F-B 出發地到「任一電梯／傳送門點位」的預覽路線
 */
export function buildWaypointPreviewRoute({
  wp,
  targetZoneId,
  targetFloor,
  modeSettings = {}
}) {
  if (!wp) return null
  return buildCrossZonePreviewRoute({
    targetZoneId: targetZoneId || wp.zoneId,
    targetFloor: targetFloor || wp.floor,
    targetPt: { x: Number(wp.x), y: Number(wp.y) },
    targetLabel: wp.name || '目標點位',
    modeSettings
  })
}

/**
 * 計算跨區／跨樓層的完整分段路線預覽（供右側「動線距離」分頁與「完整路線彈窗」共用）
 * 1. 同樓層跨區：支援直連（7F-B → 7F-A / 7F-C）與多區中繼（7F-B → 7F-C → 7F-D），並自動比較所有編號門挑最短總距離
 * 2. 跨樓層：支援 7F-B 直連電梯，以及「7F-B → 7F-A → 7F-B電梯」完整三段總距離最佳化，不再選錯門
 */
export function buildCrossZonePreviewRoute({
  targetZoneId,
  targetFloor,
  targetPt,
  targetLabel = '目標儲位',
  modeSettings = {}
}) {
  const cleanTargetZone = String(targetZoneId || '').replace(/-STORAGE$/, '')
  const allWps = modeSettings.waypoint_nodes || []
  const allRoutes = modeSettings.picking_routes || []

  const getZoneRoutes = (zId) => allRoutes.filter(r => r.zoneId === zId || r.zoneId === `${zId}-STORAGE`)
  const getZoneWps = (zId) => allWps.filter(w => w.zoneId === zId || w.zoneId === `${zId}-STORAGE`)
  const getChNo = (wp) => {
    const m = String(wp?.name || '').match(/(\d+)\s*$/)
    return m ? m[1] : ''
  }

  // 1. 若目標就在有 START 的區（例如 7F-B），直接回傳單段
  const targetWps = getZoneWps(cleanTargetZone)
  const targetRoutes = getZoneRoutes(cleanTargetZone)
  const localStart = targetWps.find(w => w.type === 'START')
  if (localStart) {
    const startPt = { x: Number(localStart.x), y: Number(localStart.y) }
    const segPath = findRoutePathOnZone(startPt, targetPt, targetRoutes)
    if (!segPath) return null
    return {
      isCrossZone: false,
      totalOneWayM: segPath.distanceM,
      totalRoundTripM: Number((segPath.distanceM * 2).toFixed(1)),
      segments: [{
        floor: targetFloor,
        zoneId: cleanTargetZone,
        fromLabel: localStart.name || '出發地',
        toLabel: targetLabel,
        distanceM: segPath.distanceM,
        start: segPath.start,
        end: segPath.end,
        points: segPath.points
      }]
    }
  }

  // 2. 跨區／跨樓層：找出 7F-B 出發地
  const originWp = allWps.find(w => w.type === 'START') || { zoneId: '7F-B', floor: '7F', name: '7F-B 出發地', x: 52, y: 30 }
  const originZoneId = String(originWp.zoneId || '7F-B').replace(/-STORAGE$/, '')
  const originFloor = originWp.floor || '7F'
  const originWps = getZoneWps(originZoneId)
  const originRoutes = getZoneRoutes(originZoneId)

  const targetArea = cleanTargetZone.split('-').find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''
  const isDiffFloor = targetFloor && originFloor && String(targetFloor) !== String(originFloor)

  const segments = []
  let totalOneWayM = 0
  const pushSeg = (floor, zoneId, fromLabel, toLabel, pathRes) => {
    if (!pathRes) return false
    totalOneWayM += pathRes.distanceM
    segments.push({
      floor,
      zoneId,
      fromLabel,
      toLabel,
      distanceM: pathRes.distanceM,
      start: pathRes.start,
      end: pathRes.end,
      points: pathRes.points
    })
    return true
  }

  // 同樓層跨區：支援直連（7F-B -> 7F-A/C）與透過 7F-C 中繼（7F-B -> 7F-C -> 7F-D）
  if (!isDiffFloor && targetArea) {
    // 2a. 先嘗試直連（例如 7F-B <-> 7F-A、7F-B <-> 7F-C）
    const targetPortalsToB = targetWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))
    const originPortalsToTarget = originWps.filter(w => new RegExp(`往\\s*${targetArea}\\s*區|${targetArea}\\s*區`).test(String(w.name || '')))

    let bestCombo = null
    for (const tp of targetPortalsToB) {
      const ch = getChNo(tp)
      const op = originPortalsToTarget.find(w => ch && getChNo(w) === ch) || originPortalsToTarget[0]
      if (!op) continue
      const s1 = findRoutePathOnZone({ x: Number(originWp.x), y: Number(originWp.y) }, { x: Number(op.x), y: Number(op.y) }, originRoutes)
      const s2 = findRoutePathOnZone({ x: Number(tp.x), y: Number(tp.y) }, targetPt, targetRoutes)
      if (!s1 || !s2) continue
      const sumDist = s1.distanceM + s2.distanceM
      if (!bestCombo || sumDist < bestCombo.sumDist) {
        bestCombo = { op, tp, s1, s2, sumDist }
      }
    }

    if (bestCombo) {
      pushSeg(originFloor, originZoneId, originWp.name || '7F-B 出發地', bestCombo.op.name || '跨區出口', bestCombo.s1)
      pushSeg(targetFloor, cleanTargetZone, bestCombo.tp.name || '跨區入口', targetLabel, bestCombo.s2)
      totalOneWayM = Number(totalOneWayM.toFixed(1))
      return {
        isCrossZone: true,
        totalOneWayM,
        totalRoundTripM: Number((totalOneWayM * 2).toFixed(1)),
        segments
      }
    }

    // 2b. 若無直連（例如 7F-D 必須經由 7F-C）：自動走「7F-B -> 7F-C -> 7F-D」
    if (targetArea === 'D') {
      const midZoneId = `${originFloor}-C`
      const midWps = getZoneWps(midZoneId)
      const midRoutes = getZoneRoutes(midZoneId)
      const bToCPortals = originWps.filter(w => /往\s*C\s*區|C\s*區/.test(String(w.name || '')))
      const cToBPortals = midWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))
      const cToDPortals = midWps.filter(w => /往\s*D\s*區|D\s*區/.test(String(w.name || '')))
      const dToCPortals = targetWps.filter(w => /往\s*C\s*區|C\s*區/.test(String(w.name || '')))

      let bestMulti = null
      for (const op of bToCPortals) {
        const chBC = getChNo(op)
        const cIn = cToBPortals.find(w => chBC && getChNo(w) === chBC) || cToBPortals[0]
        if (!cIn) continue
        const s1 = findRoutePathOnZone({ x: Number(originWp.x), y: Number(originWp.y) }, { x: Number(op.x), y: Number(op.y) }, originRoutes)
        if (!s1) continue

        for (const cOut of cToDPortals) {
          const chCD = getChNo(cOut)
          const dIn = dToCPortals.find(w => chCD && getChNo(w) === chCD) || dToCPortals[0]
          if (!dIn) continue
          const s2 = findRoutePathOnZone({ x: Number(cIn.x), y: Number(cIn.y) }, { x: Number(cOut.x), y: Number(cOut.y) }, midRoutes)
          const s3 = findRoutePathOnZone({ x: Number(dIn.x), y: Number(dIn.y) }, targetPt, targetRoutes)
          if (!s2 || !s3) continue
          const sumDist = s1.distanceM + s2.distanceM + s3.distanceM
          if (!bestMulti || sumDist < bestMulti.sumDist) {
            bestMulti = { op, cIn, cOut, dIn, s1, s2, s3, sumDist }
          }
        }
      }

      if (bestMulti) {
        pushSeg(originFloor, originZoneId, originWp.name || '7F-B 出發地', bestMulti.op.name || '往C區', bestMulti.s1)
        pushSeg(originFloor, midZoneId, bestMulti.cIn.name || '往B區', bestMulti.cOut.name || '往D區', bestMulti.s2)
        pushSeg(targetFloor, cleanTargetZone, bestMulti.dIn.name || '往C區', targetLabel, bestMulti.s3)
        totalOneWayM = Number(totalOneWayM.toFixed(1))
        return {
          isCrossZone: true,
          totalOneWayM,
          totalRoundTripM: Number((totalOneWayM * 2).toFixed(1)),
          segments
        }
      }
    }
  }

  // 3. 跨樓層邏輯（補齊：7F-B -> (7F-A) -> 7F-B電梯 -> 目標樓層電梯 -> 目標樓層本地跨區 B->A / B->C->D -> 目標儲位）
  const baseTargetFl = String(targetFloor).replace(/[東西]$/, '')
  const originExitPortal = originWps.find(w =>
    w.type === 'ELEVATOR' &&
    Array.isArray(w.targetFloors) &&
    w.targetFloors.some(tf => tf === targetFloor || String(tf).startsWith(baseTargetFl))
  ) || originWps.find(w => w.type === 'ELEVATOR')

  if (originExitPortal) {
    const directS1 = findRoutePathOnZone(
      { x: Number(originWp.x), y: Number(originWp.y) },
      { x: Number(originExitPortal.x), y: Number(originExitPortal.y) },
      originRoutes
    )

    if (directS1) {
      pushSeg(originFloor, originZoneId, originWp.name || '7F-B 出發地', originExitPortal.name || '電梯', directS1)
    } else if (isDiffFloor) {
      // 7F-B 內無直連電梯 -> 完整比較「進 7F-A 門 × 回 7F-B 門」三段總距離 (s1a + s1b + s1c)
      const viaZoneId = `${originFloor}-A`
      const viaWps = getZoneWps(viaZoneId)
      const viaRoutes = getZoneRoutes(viaZoneId)
      const bToAPortals = originWps.filter(w => /往\s*A\s*區|A\s*區/.test(String(w.name || '')))
      const aToBPortals = viaWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))

      let bestViaCombo = null
      for (const exitToA of bToAPortals) {
        const s1a = findRoutePathOnZone({ x: Number(originWp.x), y: Number(originWp.y) }, { x: Number(exitToA.x), y: Number(exitToA.y) }, originRoutes)
        if (!s1a) continue
        const aEntryCh = getChNo(exitToA)
        const aEntry = aToBPortals.find(w => aEntryCh && getChNo(w) === aEntryCh) || aToBPortals[0]
        if (!aEntry) continue

        for (const enterFromA of bToAPortals) {
          const s1c = findRoutePathOnZone({ x: Number(enterFromA.x), y: Number(enterFromA.y) }, { x: Number(originExitPortal.x), y: Number(originExitPortal.y) }, originRoutes)
          if (!s1c) continue
          const aExitCh = getChNo(enterFromA)
          const aExit = aToBPortals.find(w => aExitCh && getChNo(w) === aExitCh) || aToBPortals[aToBPortals.length - 1]
          if (!aExit) continue
          const s1b = findRoutePathOnZone({ x: Number(aEntry.x), y: Number(aEntry.y) }, { x: Number(aExit.x), y: Number(aExit.y) }, viaRoutes)
          if (!s1b) continue

          const sumDist = s1a.distanceM + s1b.distanceM + s1c.distanceM
          if (!bestViaCombo || sumDist < bestViaCombo.sumDist) {
            bestViaCombo = { exitToA, aEntry, aExit, enterFromA, s1a, s1b, s1c, sumDist }
          }
        }
      }

      if (bestViaCombo) {
        pushSeg(originFloor, originZoneId, originWp.name || '7F-B 出發地', bestViaCombo.exitToA.name || '往A區', bestViaCombo.s1a)
        pushSeg(originFloor, viaZoneId, bestViaCombo.aEntry.name || '往B區入口', bestViaCombo.aExit.name || '往B區出口', bestViaCombo.s1b)
        pushSeg(originFloor, originZoneId, bestViaCombo.enterFromA.name || '從A區返回', originExitPortal.name || '7F-B 電梯', bestViaCombo.s1c)
      }
    }
  }

  // 目標樓層電梯到目標儲位：若目標區本身沒有電梯，自動從目標樓層 B 區電梯一路跨區串接到目標區 (如 6F-B->6F-C->6F-D, 8F-B->8F-A/C/D)
  const localTargetElev = targetWps.find(w => w.type === 'ELEVATOR')
  const floorBZoneId = `${baseTargetFl}-B`
  const floorBWps = getZoneWps(floorBZoneId)
  const floorBRoutes = getZoneRoutes(floorBZoneId)
  const floorBElev = floorBWps.find(w => w.type === 'ELEVATOR')

  if (isDiffFloor && !localTargetElev && floorBElev && cleanTargetZone !== floorBZoneId && targetArea) {
    // A. 先看目標區是否直連 B 區（例如 6F-C, 8F-A, 8F-C）
    const bToTargetPortals = floorBWps.filter(w => new RegExp(`往\\s*${targetArea}\\s*區|${targetArea}\\s*區`).test(String(w.name || '')))
    const targetToBPortals = targetWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))

    let bestFloorDirect = null
    for (const bp of bToTargetPortals) {
      const ch = getChNo(bp)
      const tp = targetToBPortals.find(w => ch && getChNo(w) === ch) || targetToBPortals[0]
      if (!tp) continue
      const sB = findRoutePathOnZone({ x: Number(floorBElev.x), y: Number(floorBElev.y) }, { x: Number(bp.x), y: Number(bp.y) }, floorBRoutes)
      const sT = findRoutePathOnZone({ x: Number(tp.x), y: Number(tp.y) }, targetPt, targetRoutes)
      if (!sB || !sT) continue
      const sumDist = sB.distanceM + sT.distanceM
      if (!bestFloorDirect || sumDist < bestFloorDirect.sumDist) {
        bestFloorDirect = { bp, tp, sB, sT, sumDist }
      }
    }

    if (bestFloorDirect) {
      pushSeg(targetFloor, floorBZoneId, floorBElev.name || `${floorBZoneId} 電梯`, bestFloorDirect.bp.name || `往${targetArea}區`, bestFloorDirect.sB)
      pushSeg(targetFloor, cleanTargetZone, bestFloorDirect.tp.name || '往B區', targetLabel, bestFloorDirect.sT)
    } else if (targetArea === 'D') {
      // B. 無直連（例如 6F-D, 8F-D 必須經由 C 區）：自動走「目標層B區電梯 -> C區 -> D區」
      const floorCZoneId = `${baseTargetFl}-C`
      const floorCWps = getZoneWps(floorCZoneId)
      const floorCRoutes = getZoneRoutes(floorCZoneId)
      const bToCPortals = floorBWps.filter(w => /往\s*C\s*區|C\s*區/.test(String(w.name || '')))
      const cToBPortals = floorCWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))
      const cToDPortals = floorCWps.filter(w => /往\s*D\s*區|D\s*區/.test(String(w.name || '')))
      const dToCPortals = targetWps.filter(w => /往\s*C\s*區|C\s*區/.test(String(w.name || '')))

      let bestFloorMulti = null
      for (const bp of bToCPortals) {
        const chBC = getChNo(bp)
        const cIn = cToBPortals.find(w => chBC && getChNo(w) === chBC) || cToBPortals[0]
        if (!cIn) continue
        const sB = findRoutePathOnZone({ x: Number(floorBElev.x), y: Number(floorBElev.y) }, { x: Number(bp.x), y: Number(bp.y) }, floorBRoutes)
        if (!sB) continue

        for (const cOut of cToDPortals) {
          const chCD = getChNo(cOut)
          const dIn = dToCPortals.find(w => chCD && getChNo(w) === chCD) || dToCPortals[0]
          if (!dIn) continue
          const sC = findRoutePathOnZone({ x: Number(cIn.x), y: Number(cIn.y) }, { x: Number(cOut.x), y: Number(cOut.y) }, floorCRoutes)
          const sD = findRoutePathOnZone({ x: Number(dIn.x), y: Number(dIn.y) }, targetPt, targetRoutes)
          if (!sC || !sD) continue
          const sumDist = sB.distanceM + sC.distanceM + sD.distanceM
          if (!bestFloorMulti || sumDist < bestFloorMulti.sumDist) {
            bestFloorMulti = { bp, cIn, cOut, dIn, sB, sC, sD, sumDist }
          }
        }
      }

      if (bestFloorMulti) {
        pushSeg(targetFloor, floorBZoneId, floorBElev.name || `${floorBZoneId} 電梯`, bestFloorMulti.bp.name || '往C區', bestFloorMulti.sB)
        pushSeg(targetFloor, floorCZoneId, bestFloorMulti.cIn.name || '往B區', bestFloorMulti.cOut.name || '往D區', bestFloorMulti.sC)
        pushSeg(targetFloor, cleanTargetZone, bestFloorMulti.dIn.name || '往C區', targetLabel, bestFloorMulti.sD)
      }
    }
  } else {
    // 只有「跨樓層」且目標區有電梯時，才優先從電梯出發；同樓層優先從往B區傳送門出發，避免誤抓本區電梯
    const targetPortalsToB = targetWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))
    const closestBPortal = targetPortalsToB.sort((a, b) =>
      Math.hypot(Number(a.x) - targetPt.x, Number(a.y) - targetPt.y) -
      Math.hypot(Number(b.x) - targetPt.x, Number(b.y) - targetPt.y)
    )[0]
    const targetEntryPortal = (isDiffFloor ? localTargetElev : closestBPortal)
      || closestBPortal
      || localTargetElev
      || targetWps.find(w => w.type === 'PACK_SMALL' || w.type === 'PACK_LARGE')

    if (targetEntryPortal) {
      const sLast = findRoutePathOnZone(
        { x: Number(targetEntryPortal.x), y: Number(targetEntryPortal.y) },
        targetPt,
        targetRoutes
      )
      pushSeg(targetFloor, cleanTargetZone, targetEntryPortal.name || '跨區入口', targetLabel, sLast)
    }
  }

  if (segments.length === 0) return null
  totalOneWayM = Number(totalOneWayM.toFixed(1))
  return {
    isCrossZone: segments.length > 1,
    totalOneWayM,
    totalRoundTripM: Number((totalOneWayM * 2).toFixed(1)),
    segments
  }
}

/**
 * 計算單一貨架的動線距離、預估往返秒數與黃金區分級
 * 統一從 7F-B 撿貨出發地起算（含跨區與跨樓層完整距離＋往返電梯秒數），並內建輕量快取避免卡頓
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
    if (f.startsWith('6F')) return Number(modeSettings.elev_sec_6F ?? 135)
    if (f.startsWith('8F')) return Number(modeSettings.elev_sec_8F ?? 135)
    if (f.startsWith('4F')) return Number(modeSettings.elev_sec_4F ?? 225)
    if (f.startsWith('3F')) return Number(modeSettings.elev_sec_3F ?? 270)
    if (f.startsWith('2F')) return Number(modeSettings.elev_sec_2F ?? 315)
    return Number(modeSettings.elev_sec_1F ?? 360)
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
    let totalWalkM = 0

    if (mainRoutes.length > 0) {
      const sig = getMotionCacheSignature(modeSettings)
      if (sig !== _motionCacheSig) {
        _motionCacheSig = sig
        _motionRouteCache.clear()
      }

      // 以「樓層|區域|四捨五入到0.5m的座標」當快取 Key，大幅減少重複計算
      const cacheKey = `${fl}|${zId}|${Math.round(targetX * 2) / 2},${Math.round(targetY * 2) / 2}`
      let fullRoute = _motionRouteCache.get(cacheKey)
      if (fullRoute === undefined) {
        fullRoute = buildCrossZonePreviewRoute({
          targetZoneId: zId,
          targetFloor: fl,
          targetPt: { x: targetX, y: targetY },
          targetLabel: rule?.zone_name || zId,
          modeSettings
        })
        _motionRouteCache.set(cacheKey, fullRoute || null)
      }

      if (fullRoute && Number(fullRoute.totalRoundTripM) > 0) {
        totalWalkM = fullRoute.totalRoundTripM
      } else {
        // 若該區尚未連通到 7F-B 出發地，退回本區內部路徑估算
        const localWps = allWps.filter(w => w.zoneId === zId)
        const pickClosest = (list) => list.sort((a, b) =>
          Math.hypot(Number(a.x) - targetX, Number(a.y) - targetY) -
          Math.hypot(Number(b.x) - targetX, Number(b.y) - targetY)
        )[0]
        const bPortals = localWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))
        const cPortals = localWps.filter(w => /往\s*C\s*區|C\s*區/.test(String(w.name || '')))
        let localStartWp = localWps.find(w => w.type === 'START')
        if (!localStartWp && bPortals.length > 0) localStartWp = pickClosest(bPortals)
        if (!localStartWp && cPortals.length > 0) localStartWp = pickClosest(cPortals)
        if (!localStartWp) {
          localStartWp = localWps.find(w => w.type === 'ELEVATOR')
            || localWps.find(w => w.type === 'PACK_SMALL' || w.type === 'PACK_LARGE')
        }
        const sPt = localStartWp
          ? { x: Number(localStartWp.x), y: Number(localStartWp.y) }
          : { x: Number(mainRoutes[0].points[0].x), y: Number(mainRoutes[0].points[0].y) }
        const shortest = findRoutePathOnZone(sPt, { x: targetX, y: targetY }, zoneRoutes)
        totalWalkM = shortest
          ? shortest.distanceM * 2
          : (Math.abs(targetX - sPt.x) + Math.abs(targetY - sPt.y)) * 2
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

  const t1Max = Number(modeSettings.tier_t1_max ?? 60)
  const t2Max = Number(modeSettings.tier_t2_max ?? 120)
  const t3Max = Number(modeSettings.tier_t3_max ?? 180)
  const tier = roundTripSec < t1Max
    ? '🥇 T1頂級黃金'
    : (roundTripSec < t2Max ? '🥈 T2次級黃金' : (roundTripSec < t3Max ? '🥉 T3一般區' : '📦 T4遠端區'))
  return { roundTripM, roundTripSec, tier }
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
