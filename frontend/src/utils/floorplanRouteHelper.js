// frontend/src/utils/floorplanRouteHelper.js
import { FLOOR_MODULES } from './floorLayoutData.js'

let _motionCacheSig = ''
const _motionRouteCache = new Map()

function getMotionCacheSignature(modeSettings = {}) {
  const routesLen = (modeSettings.picking_routes || []).length
  const wpsLen = (modeSettings.waypoint_nodes || []).length
  const firstRt = modeSettings.picking_routes?.[0]?.points?.[0]
  const firstWp = modeSettings.waypoint_nodes?.[0]
  return `${routesLen}|${wpsLen}|${firstRt?.x || 0},${firstRt?.y || 0}|${firstWp?.x || 0},${firstWp?.y || 0}`
}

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

export function getRouteStrokeColor(routeType) {
  if (routeType === 'SMALL') return '#facc15'
  if (routeType === 'LARGE') return '#fb923c'
  if (routeType === 'SHORTCUT') return '#e879f9'
  if (routeType === 'REPLENISH') return '#c084fc'
  return '#38bdf8'
}

export function formatRouteDisplayLabel(rt) {
  if (!rt) return ''
  if (rt.routeType !== 'SHORTCUT' && rt.order) {
    return `#${rt.order} ${rt.name}`
  }
  return rt.name
}

export function formatRouteSvgPoints(points, pxPerM = 20) {
  return (points || []).map(p => `${36 + p.x * pxPerM},${36 + p.y * pxPerM}`).join(' ')
}

export function isWaypointConnected(wp, zoneRoutes = []) {
  if (!wp) return false
  const wx = Number(wp.x)
  const wy = Number(wp.y)
  return zoneRoutes.some(rt =>
    (rt.points || []).some(p => Math.hypot(Number(p.x) - wx, Number(p.y) - wy) < 0.25)
  )
}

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

function findSameFloorPath({
  floor,
  startZoneId,
  startPt,
  startLabel,
  endZoneId,
  endPt,
  endLabel,
  allWps,
  allRoutes
}) {
  const cleanStart = String(startZoneId || '').replace(/-STORAGE$/, '')
  const cleanEnd = String(endZoneId || '').replace(/-STORAGE$/, '')
  const baseFl = String(floor || '').replace(/[東西]$/, '')

  const getZoneRoutes = (zId) => allRoutes.filter(r => r.zoneId === zId || r.zoneId === `${zId}-STORAGE`)
  const getZoneWps = (zId) => allWps.filter(w => w.zoneId === zId || w.zoneId === `${zId}-STORAGE`)
  const getArea = (zId) => String(zId || '').split('-').find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''
  const getChNo = (wp) => {
    const m = String(wp?.name || '').match(/(\d+)\s*$/)
    return m ? m[1] : ''
  }

  if (cleanStart === cleanEnd) {
    const p = findRoutePathOnZone(startPt, endPt, getZoneRoutes(cleanStart))
    if (!p) return null
    return {
      totalDist: p.distanceM,
      segments: [{
        floor,
        zoneId: cleanStart,
        fromLabel: startLabel,
        toLabel: endLabel,
        distanceM: p.distanceM,
        start: p.start,
        end: p.end,
        points: p.points
      }]
    }
  }

  const areaOrder = ['A', 'B', 'C', 'D']
  const buildZoneId = (area) => {
    if (cleanStart.startsWith('2F-E-')) return `2F-E-${area}`
    if (cleanStart.startsWith('2F-W-')) return `2F-W-${area}`
    return `${baseFl}-${area}`
  }

  const startArea = getArea(cleanStart)
  const endArea = getArea(cleanEnd)
  if (!startArea || !endArea) return null

  const queue = [{
    curZoneId: cleanStart,
    curArea: startArea,
    curPt: startPt,
    curLabel: startLabel,
    visited: new Set([cleanStart]),
    totalDist: 0,
    segments: []
  }]

  let best = null
  while (queue.length > 0) {
    queue.sort((a, b) => a.totalDist - b.totalDist)
    const state = queue.shift()
    if (best && state.totalDist >= best.totalDist) continue

    const curWps = getZoneWps(state.curZoneId)
    const curRoutes = getZoneRoutes(state.curZoneId)

    if (state.curZoneId === cleanEnd) {
      const lastSeg = findRoutePathOnZone(state.curPt, endPt, curRoutes)
      if (lastSeg) {
        const finalDist = Number((state.totalDist + lastSeg.distanceM).toFixed(1))
        if (!best || finalDist < best.totalDist) {
          best = {
            totalDist: finalDist,
            segments: [
              ...state.segments,
              {
                floor,
                zoneId: state.curZoneId,
                fromLabel: state.curLabel,
                toLabel: endLabel,
                distanceM: lastSeg.distanceM,
                start: lastSeg.start,
                end: lastSeg.end,
                points: lastSeg.points
              }
            ]
          }
        }
      }
      continue
    }

    if (state.visited.size >= 4) continue

    for (const nextArea of areaOrder) {
      if (nextArea === state.curArea) continue
      const nextZoneId = buildZoneId(nextArea)
      if (state.visited.has(nextZoneId)) continue

      const outPortals = curWps.filter(w => new RegExp(`往\\s*${nextArea}\\s*區|${nextArea}\\s*區`).test(String(w.name || '')))
      if (outPortals.length === 0) continue

      const nextWps = getZoneWps(nextZoneId)
      const inPortals = nextWps.filter(w => new RegExp(`往\\s*${state.curArea}\\s*區|${state.curArea}\\s*區`).test(String(w.name || '')))
      if (inPortals.length === 0) continue

      for (const outP of outPortals) {
        const ch = getChNo(outP)
        const inP = inPortals.find(w => ch && getChNo(w) === ch) || inPortals[0]
        if (!inP) continue

        const seg = findRoutePathOnZone(state.curPt, { x: Number(outP.x), y: Number(outP.y) }, curRoutes)
        if (!seg) continue

        const nextDist = state.totalDist + seg.distanceM
        if (best && nextDist >= best.totalDist) continue

        const nextVisited = new Set(state.visited)
        nextVisited.add(nextZoneId)
        queue.push({
          curZoneId: nextZoneId,
          curArea: nextArea,
          curPt: { x: Number(inP.x), y: Number(inP.y) },
          curLabel: inP.name || `往${state.curArea}區`,
          visited: nextVisited,
          totalDist: nextDist,
          segments: [
            ...state.segments,
            {
              floor,
              zoneId: state.curZoneId,
              fromLabel: state.curLabel,
              toLabel: outP.name || `往${nextArea}區`,
              distanceM: seg.distanceM,
              start: seg.start,
              end: seg.end,
              points: seg.points
            }
          ]
        })
      }
    }
  }

  return best
}

export function buildWaypointPreviewRoute({ wp, targetZoneId, targetFloor, modeSettings = {} }) {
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
 * 計算跨區／跨樓層的完整分段路線預覽
 * 跨樓層時回傳 alternatives（所有可行電梯方案，含 diffM / diffSec 供前端比較 7A vs 7B）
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
  const speed = Math.max(0.2, Number(modeSettings.walk_speed_mps ?? 1.1))

  const getZoneRoutes = (zId) => allRoutes.filter(r => r.zoneId === zId || r.zoneId === `${zId}-STORAGE`)
  const getZoneWps = (zId) => allWps.filter(w => w.zoneId === zId || w.zoneId === `${zId}-STORAGE`)
  const getArea = (zId) => String(zId || '').split('-').find(p => ['A', 'B', 'C', 'D'].includes(p)) || ''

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
      }],
      alternatives: []
    }
  }

  const originWp = allWps.find(w => w.type === 'START') || { zoneId: '7F-B', floor: '7F', name: '7F-B 出發地', x: 52, y: 30 }
  const originZoneId = String(originWp.zoneId || '7F-B').replace(/-STORAGE$/, '')
  const originFloor = originWp.floor || '7F'
  const originPt = { x: Number(originWp.x), y: Number(originWp.y) }
  const isDiffFloor = targetFloor && originFloor && String(targetFloor) !== String(originFloor)

  if (!isDiffFloor) {
    const sameRes = findSameFloorPath({
      floor: originFloor,
      startZoneId: originZoneId,
      startPt: originPt,
      startLabel: originWp.name || '7F-B 出發地',
      endZoneId: cleanTargetZone,
      endPt: targetPt,
      endLabel: targetLabel,
      allWps,
      allRoutes
    })
    if (sameRes && sameRes.segments.length > 0) {
      const totalOneWayM = Number(sameRes.totalDist.toFixed(1))
      return {
        isCrossZone: sameRes.segments.length > 1,
        totalOneWayM,
        totalRoundTripM: Number((totalOneWayM * 2).toFixed(1)),
        segments: sameRes.segments,
        alternatives: []
      }
    }
    return null
  }

  const baseTargetFl = String(targetFloor).replace(/[東西]$/, '')
  const targetFloorElevators = allWps.filter(w =>
    w.type === 'ELEVATOR' &&
    (w.floor === targetFloor || String(w.zoneId || '').startsWith(`${baseTargetFl}-`))
  )
  const originFloorElevators = allWps.filter(w =>
    w.type === 'ELEVATOR' &&
    (w.floor === originFloor || String(w.zoneId || '').startsWith(`${originFloor}-`)) &&
    (!Array.isArray(w.targetFloors) || w.targetFloors.length === 0 || w.targetFloors.some(tf => tf === targetFloor || String(tf).startsWith(baseTargetFl)))
  )

  const candidatesList = []
  const seenElevKey = new Set()

  for (const tElev of targetFloorElevators) {
    const tArea = tElev.area || getArea(tElev.zoneId)
    const matchingOriginElevs = originFloorElevators.filter(oElev => {
      const oArea = oElev.area || getArea(oElev.zoneId)
      if (tArea && oArea && tArea !== oArea) return false
      if (tElev.side && oElev.side && tElev.side !== oElev.side) return false
      return true
    })
    const candidates = matchingOriginElevs.length > 0
      ? matchingOriginElevs
      : originFloorElevators.filter(oElev => (oElev.area || getArea(oElev.zoneId)) === tArea)

    if (candidates.length === 0) continue

    const targetLeg = findSameFloorPath({
      floor: targetFloor,
      startZoneId: tElev.zoneId,
      startPt: { x: Number(tElev.x), y: Number(tElev.y) },
      startLabel: tElev.name || `${tElev.zoneId} 電梯`,
      endZoneId: cleanTargetZone,
      endPt: targetPt,
      endLabel: targetLabel,
      allWps,
      allRoutes
    })
    if (!targetLeg) continue

    for (const oElev of candidates) {
      const dedupeKey = `${oElev.zoneId}|${tElev.zoneId}`
      if (seenElevKey.has(dedupeKey)) continue

      const originLeg = findSameFloorPath({
        floor: originFloor,
        startZoneId: originZoneId,
        startPt: originPt,
        startLabel: originWp.name || '7F-B 出發地',
        endZoneId: oElev.zoneId,
        endPt: { x: Number(oElev.x), y: Number(oElev.y) },
        endLabel: oElev.name || `${oElev.zoneId} 電梯`,
        allWps,
        allRoutes
      })
      if (!originLeg) continue

      seenElevKey.add(dedupeKey)
      const sumDist = Number((originLeg.totalDist + targetLeg.totalDist).toFixed(1))
      candidatesList.push({
        label: `${oElev.zoneId}→${tElev.zoneId}電梯`,
        isCrossZone: true,
        totalOneWayM: sumDist,
        totalRoundTripM: Number((sumDist * 2).toFixed(1)),
        segments: [...originLeg.segments, ...targetLeg.segments]
      })
    }
  }

  if (candidatesList.length > 0) {
    candidatesList.sort((a, b) => a.totalOneWayM - b.totalOneWayM)
    const best = candidatesList[0]
    const alternatives = candidatesList.slice(0, 3).map((c, idx) => {
      const diffM = Number((c.totalRoundTripM - best.totalRoundTripM).toFixed(1))
      const diffSec = Math.round(diffM / speed)
      return {
        ...c,
        rank: idx + 1,
        diffM,
        diffSec
      }
    })
    return {
      ...best,
      alternatives
    }
  }

  const localTargetElev = targetWps.find(w => w.type === 'ELEVATOR')
  const fallbackPortal = localTargetElev || targetWps.find(w => w.type === 'PACK_SMALL' || w.type === 'PACK_LARGE')
  if (fallbackPortal) {
    const sLast = findRoutePathOnZone({ x: Number(fallbackPortal.x), y: Number(fallbackPortal.y) }, targetPt, targetRoutes)
    if (sLast) {
      return {
        isCrossZone: false,
        totalOneWayM: sLast.distanceM,
        totalRoundTripM: Number((sLast.distanceM * 2).toFixed(1)),
        segments: [{
          floor: targetFloor,
          zoneId: cleanTargetZone,
          fromLabel: fallbackPortal.name || '電梯',
          toLabel: targetLabel,
          distanceM: sLast.distanceM,
          start: sLast.start,
          end: sLast.end,
          points: sLast.points
        }],
        alternatives: []
      }
    }
  }

  return null
}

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