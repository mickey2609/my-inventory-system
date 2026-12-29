// frontend/src/utils/floorplanRouteHelper.js

export function getWaypointIcon(type) {
  const map = {
    START: '🚩',
    PACK_SMALL: '🏁',
    PACK_LARGE: '📦',
    STAGING: '📥',
    CROSS_ZONE: '🔀',
    ELEVATOR: '🛗'
  }
  return map[type] || '📍'
}

export function getRouteStrokeColor(routeType) {
  if (routeType === 'SHORTCUT') return '#e879f9'
  if (routeType === 'SMALL') return '#facc15'
  if (routeType === 'LARGE') return '#fb923c'
  return '#38bdf8'
}

export function formatRouteDisplayLabel(rt) {
  if (!rt) return ''
  const name = String(rt.name || '').trim()
  if (rt.routeType === 'SHORTCUT') return name || '虛路線'
  return rt.order ? `#${rt.order} ${name}` : name
}

export function formatRouteSvgPoints(points, pxPerM = 20) {
  if (!Array.isArray(points) || points.length === 0) return ''
  return points.map(p => `${36 + Number(p.x) * pxPerM},${36 + Number(p.y) * pxPerM}`).join(' ')
}

export function isWaypointConnected(wp, zoneRoutes = []) {
  if (!wp || !Array.isArray(zoneRoutes) || zoneRoutes.length === 0) return false
  const wx = Number(wp.x), wy = Number(wp.y)
  const TOL = 0.65
  for (const rt of zoneRoutes) {
    const pts = rt.points || []
    for (let i = 0; i < pts.length; i++) {
      if (Math.hypot(Number(pts[i].x) - wx, Number(pts[i].y) - wy) <= TOL) return true
      if (i < pts.length - 1) {
        const d = distPointToSegment(wx, wy, Number(pts[i].x), Number(pts[i].y), Number(pts[i + 1].x), Number(pts[i + 1].y))
        if (d <= TOL) return true
      }
    }
  }
  return false
}

function distPointToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1)
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

export function snapToNearbyWaypoint(meterX, meterY, waypoints = [], tol = 0.9) {
  let best = null, bestDist = tol
  waypoints.forEach(wp => {
    const d = Math.hypot(Number(wp.x) - meterX, Number(wp.y) - meterY)
    if (d < bestDist) {
      bestDist = d
      best = { x: Number(wp.x), y: Number(wp.y) }
    }
  })
  return best
}

export function snapToNearbyRouteSegment(meterX, meterY, routes = [], tol = 0.85) {
  let best = null, bestDist = tol
  routes.forEach(rt => {
    const pts = rt.points || []
    for (let i = 0; i < pts.length - 1; i++) {
      const x1 = Number(pts[i].x), y1 = Number(pts[i].y)
      const x2 = Number(pts[i + 1].x), y2 = Number(pts[i + 1].y)
      const dx = x2 - x1, dy = y2 - y1
      const lenSq = dx * dx + dy * dy
      if (lenSq < 1e-6) continue
      const t = Math.max(0, Math.min(1, ((meterX - x1) * dx + (meterY - y1) * dy) / lenSq))
      const projX = x1 + t * dx, projY = y1 + t * dy
      const d = Math.hypot(meterX - projX, meterY - projY)
      if (d < bestDist) {
        bestDist = d
        best = { x: Number(projX.toFixed(2)), y: Number(projY.toFixed(2)) }
      }
    }
  })
  return best
}

export function snapOrthoPoint(meterX, meterY, refPt, enabled = true, shiftKey = false) {
  if (!enabled || shiftKey || !refPt) {
    return { x: Number(meterX.toFixed(2)), y: Number(meterY.toFixed(2)) }
  }
  const dx = Math.abs(meterX - Number(refPt.x))
  const dy = Math.abs(meterY - Number(refPt.y))
  if (dx >= dy) {
    return { x: Number(meterX.toFixed(2)), y: Number(Number(refPt.y).toFixed(2)) }
  }
  return { x: Number(Number(refPt.x).toFixed(2)), y: Number(meterY.toFixed(2)) }
}

export function resolvePortalTarget(wp, currentFloor, currentZoneId, currentAreaCode) {
  if (!wp) return null
  const name = String(wp.name || '').trim()
  const m = name.match(/(?:往|->|➔|>)\s*([A-D])\s*區?\s*(\d+)?/)
  if (!m) return null
  const toArea = m[1]
  const channelNo = m[2] || ''
  const baseFl = String(currentFloor || '').startsWith('2F') ? '2F' : String(currentFloor || '')
  let targetZoneId = `${baseFl}-${toArea}`
  if (currentZoneId.startsWith('2F-E-')) targetZoneId = `2F-E-${toArea}`
  else if (currentZoneId.startsWith('2F-W-')) targetZoneId = `2F-W-${toArea}`
  else if (currentZoneId.startsWith('3F-')) targetZoneId = '3F-BC-PICK'
  return {
    floor: baseFl,
    zoneId: targetZoneId,
    fromArea: currentAreaCode || '',
    toArea,
    channelNo
  }
}

export function calcNodeMotionMetrics({ rawGeom, rule, floorKey, zoneId, modeSettings = {}, zoneRoutes = [] }) {
  const fl = String(floorKey || '7F')
  const speed = Math.max(0.2, Number(modeSettings.walk_speed_mps ?? 1.1))
  const getElev = (f) => {
    if (f.startsWith('7F')) return Number(modeSettings.elev_sec_7F ?? 0)
    if (f.startsWith('6F')) return Number(modeSettings.elev_sec_6F ?? 135)
    if (f.startsWith('8F')) return Number(modeSettings.elev_sec_8F ?? 135)
    if (f.startsWith('4F')) return Number(modeSettings.elev_sec_4F ?? 225)
    if (f.startsWith('3F')) return Number(modeSettings.elev_sec_3F ?? 270)
    if (f.startsWith('2F')) return Number(modeSettings.elev_sec_2F ?? 315)
    return Number(modeSettings.elev_sec_1F ?? 360)
  }

  const t1Max = Number(modeSettings.tier_t1_max ?? 60)
  const t2Max = Number(modeSettings.tier_t2_max ?? 120)
  const t3Max = Number(modeSettings.tier_t3_max ?? 180)
  const getTierLabel = (sec) => {
    if (sec < t1Max) return 'T1頂級黃金'
    if (sec < t2Max) return 'T2次級黃金'
    if (sec < t3Max) return 'T3一般區'
    return 'T4遠端區'
  }

  if (rule && Number(rule.round_trip_sec || 0) > 0) {
    const sec = Math.round(Number(rule.round_trip_sec))
    const dist = Number(rule.walk_distance_m || 0)
    return { roundTripM: dist, roundTripSec: sec, tier: getTierLabel(sec) }
  }

  let oneWayM = Number(rule?.walk_distance_m || 0) / 2
  if (oneWayM <= 0 && rawGeom && Array.isArray(zoneRoutes) && zoneRoutes.length > 0) {
    const cx = Number(rawGeom.x || 0) + Number(rawGeom.w || 0) / 2
    const cy = Number(rawGeom.y || 0) + Number(rawGeom.h || 0) / 2
    let bestD = Infinity
    zoneRoutes.forEach(rt => {
      const pts = rt.points || []
      for (let i = 0; i < pts.length - 1; i++) {
        const d = distPointToSegment(cx, cy, Number(pts[i].x), Number(pts[i].y), Number(pts[i + 1].x), Number(pts[i + 1].y))
        if (d < bestD) bestD = d
      }
    })
    oneWayM = Number.isFinite(bestD) ? Math.max(8, bestD + 15) : 30
  }
  if (oneWayM <= 0) oneWayM = 25

  const roundTripM = Number((oneWayM * 2).toFixed(1))
  const elevSec = fl.startsWith('7F') ? 0 : getElev(fl) * 2
  const roundTripSec = Math.round(roundTripM / speed + elevSec)
  return {
    roundTripM,
    roundTripSec,
    tier: getTierLabel(roundTripSec)
  }
}

function getChNo(wp) {
  const m = String(wp?.name || '').match(/(\d+)\s*$/)
  return m ? m[1] : ''
}

function findRoutePathOnZone(startPt, endPt, zoneRoutes = []) {
  const sx = Number(startPt.x), sy = Number(startPt.y)
  const ex = Number(endPt.x), ey = Number(endPt.y)
  if (!Array.isArray(zoneRoutes) || zoneRoutes.length === 0) {
    const d = Math.hypot(ex - sx, ey - sy)
    return { distanceM: Number(d.toFixed(1)), points: [{ x: sx, y: sy }, { x: ex, y: ey }] }
  }

  // 建立簡化圖：以所有線段端點 + 起點投影 + 終點投影為節點
  const nodes = []
  const adj = new Map()
  const addNode = (x, y) => {
    for (let i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - x, nodes[i].y - y) < 0.35) return i
    }
    const id = nodes.length
    nodes.push({ x, y })
    adj.set(id, [])
    return id
  }
  const addEdge = (a, b) => {
    if (a === b) return
    const w = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y)
    adj.get(a).push({ to: b, w })
    adj.get(b).push({ to: a, w })
  }

  const projectOnRoutes = (px, py) => {
    let best = { x: px, y: py, d: Infinity, seg: null }
    zoneRoutes.forEach(rt => {
      const pts = rt.points || []
      for (let i = 0; i < pts.length - 1; i++) {
        const x1 = Number(pts[i].x), y1 = Number(pts[i].y)
        const x2 = Number(pts[i + 1].x), y2 = Number(pts[i + 1].y)
        const dx = x2 - x1, dy = y2 - y1
        const lenSq = dx * dx + dy * dy
        const t = lenSq < 1e-6 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq))
        const qx = x1 + t * dx, qy = y1 + t * dy
        const d = Math.hypot(px - qx, py - qy)
        if (d < best.d) best = { x: qx, y: qy, d, rtIdx: i, x1, y1, x2, y2 }
      }
    })
    return best
  }

  const sProj = projectOnRoutes(sx, sy)
  const eProj = projectOnRoutes(ex, ey)

  zoneRoutes.forEach(rt => {
    const pts = rt.points || []
    for (let i = 0; i < pts.length - 1; i++) {
      const a = addNode(Number(pts[i].x), Number(pts[i].y))
      const b = addNode(Number(pts[i + 1].x), Number(pts[i + 1].y))
      addEdge(a, b)
    }
  })

  // 將起點與終點投影點切入所屬線段
  const attachProj = (proj) => {
    const pid = addNode(proj.x, proj.y)
    if (proj.d < Infinity) {
      const a = addNode(proj.x1, proj.y1)
      const b = addNode(proj.x2, proj.y2)
      addEdge(pid, a)
      addEdge(pid, b)
    }
    return pid
  }

  const sNode = attachProj(sProj)
  const eNode = attachProj(eProj)

  // Dijkstra
  const dist = new Map()
  const prev = new Map()
  const visited = new Set()
  for (let i = 0; i < nodes.length; i++) dist.set(i, Infinity)
  dist.set(sNode, 0)

  while (visited.size < nodes.length) {
    let u = -1, bestD = Infinity
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < bestD) { bestD = d; u = id }
    }
    if (u === -1 || u === eNode) break
    visited.add(u)
    for (const edge of (adj.get(u) || [])) {
      const alt = bestD + edge.w
      if (alt < dist.get(edge.to)) {
        dist.set(edge.to, alt)
        prev.set(edge.to, u)
      }
    }
  }

  if (!Number.isFinite(dist.get(eNode))) return null
  const pathPts = []
  let cur = eNode
  while (cur !== undefined) {
    pathPts.unshift({ x: Number(nodes[cur].x.toFixed(2)), y: Number(nodes[cur].y.toFixed(2)) })
    cur = prev.get(cur)
  }

  let totalD = dist.get(eNode)
  if (sProj.d > 0.25) {
    pathPts.unshift({ x: sx, y: sy })
    totalD += sProj.d
  }
  if (eProj.d > 0.25) {
    pathPts.push({ x: ex, y: ey })
    totalD += eProj.d
  }

  return {
    distanceM: Number(totalD.toFixed(1)),
    points: pathPts
  }
}

export function buildCrossZonePreviewRoute({ targetZoneId, targetFloor, targetPt, targetLabel = '目標儲位', modeSettings = {} }) {
  const originFloor = '7F'
  const originZoneId = '7F-B'
  const cleanTargetZone = String(targetZoneId || '').replace(/-STORAGE$/, '')
  const allWps = modeSettings.waypoint_nodes || []
  const allRoutes = modeSettings.picking_routes || []

  const getZoneWps = (zId) => allWps.filter(w => w.zoneId === zId || w.zoneId === `${zId}-STORAGE`)
  const getZoneRoutes = (zId) => allRoutes.filter(r => r.zoneId === zId || r.zoneId === `${zId}-STORAGE`)

  const originWps = getZoneWps(originZoneId)
  const originRoutes = getZoneRoutes(originZoneId)
  const originWp = originWps.find(w => w.type === 'START') || originWps[0]
  if (!originWp) return null

  const targetWps = getZoneWps(cleanTargetZone)
  const targetRoutes = getZoneRoutes(cleanTargetZone)
  const targetArea = cleanTargetZone.split('-').find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''

  const segments = []
  let totalOneWayM = 0
  const pushSeg = (floor, zoneId, fromLabel, toLabel, res) => {
    if (!res || !Array.isArray(res.points) || res.points.length < 2) return
    segments.push({
      floor,
      zoneId,
      fromLabel,
      toLabel,
      distanceM: res.distanceM,
      points: res.points,
      start: res.points[0],
      end: res.points[res.points.length - 1]
    })
    totalOneWayM += res.distanceM
  }

  const isDiffFloor = !String(targetFloor || '').startsWith(originFloor)

  // 1. 同樓層同區域（7F-B 內部）
  if (!isDiffFloor && cleanTargetZone === originZoneId) {
    const s = findRoutePathOnZone({ x: originWp.x, y: originWp.y }, targetPt, originRoutes)
    pushSeg(originFloor, originZoneId, originWp.name || '7F-B 出發地', targetLabel, s)
    if (segments.length === 0) return null
    totalOneWayM = Number(totalOneWayM.toFixed(1))
    return {
      isCrossZone: false,
      totalOneWayM,
      totalRoundTripM: Number((totalOneWayM * 2).toFixed(1)),
      segments
    }
  }

  // 2. 同樓層跨區域（7F-B -> 7F-A / 7F-C / 7F-D）
  if (!isDiffFloor && cleanTargetZone !== originZoneId) {
    const bToTarget = originWps.filter(w => new RegExp(`往\\s*${targetArea}\\s*區|${targetArea}\\s*區`).test(String(w.name || '')))
    const targetToB = targetWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))
    let bestCombo = null
    for (const bp of bToTarget) {
      const ch = getChNo(bp)
      const tp = targetToB.find(w => ch && getChNo(w) === ch) || targetToB[0]
      if (!tp) continue
      const s1 = findRoutePathOnZone({ x: originWp.x, y: originWp.y }, { x: bp.x, y: bp.y }, originRoutes)
      const s2 = findRoutePathOnZone({ x: tp.x, y: tp.y }, targetPt, targetRoutes)
      if (!s1 || !s2) continue
      const sumDist = s1.distanceM + s2.distanceM
      if (!bestCombo || sumDist < bestCombo.sumDist) bestCombo = { bp, tp, s1, s2, sumDist }
    }
    if (bestCombo) {
      pushSeg(originFloor, originZoneId, originWp.name || '7F-B 出發地', bestCombo.bp.name || `往${targetArea}區`, bestCombo.s1)
      pushSeg(targetFloor, cleanTargetZone, bestCombo.tp.name || '往B區', targetLabel, bestCombo.s2)
      totalOneWayM = Number(totalOneWayM.toFixed(1))
      return {
        isCrossZone: segments.length > 1,
        totalOneWayM,
        totalRoundTripM: Number((totalOneWayM * 2).toFixed(1)),
        segments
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

  // 🌟 目標樓層電梯到目標儲位：若目標區本身沒有電梯，自動從目標樓層 B 區電梯一路跨區串接到目標區 (如 6F-B->6F-C->6F-D, 8F-B->8F-A/C/D)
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
    // 原有邏輯：目標區本身就有電梯（例如 4F、3F、2F西B），直接由電梯走到目標儲位
    const targetPortalsToB = targetWps.filter(w => /往\s*B\s*區|B\s*區/.test(String(w.name || '')))
    const targetEntryPortal = localTargetElev || targetPortalsToB.sort((a, b) =>
      Math.hypot(Number(a.x) - targetPt.x, Number(a.y) - targetPt.y) -
      Math.hypot(Number(b.x) - targetPt.x, Number(b.y) - targetPt.y)
    )[0] || targetWps.find(w => w.type === 'PACK_SMALL' || w.type === 'PACK_LARGE')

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

export function buildWaypointPreviewRoute({ wp, targetZoneId, targetFloor, modeSettings = {} }) {
  if (!wp) return null
  return buildCrossZonePreviewRoute({
    targetZoneId,
    targetFloor,
    targetPt: { x: Number(wp.x), y: Number(wp.y) },
    targetLabel: wp.name || '點位',
    modeSettings
  })
}