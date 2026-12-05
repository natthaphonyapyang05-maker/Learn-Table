import { DAYS, PERIOD_COUNT, LUNCH_PERIODS, parseBlocks, MAX_HOURS } from './constants.js'

const DAY_IDS = DAYS.map((d) => d.id)
const key = (d, p) => `${d}-${p}`

function makeOcc() {
  const m = new Map()
  return {
    has: (id, d, p) => m.get(id)?.has(key(d, p)) || false,
    add: (id, d, p, v) => { if (!m.has(id)) m.set(id, new Map()); m.get(id).set(key(d, p), v) },
    get: (id, d, p) => m.get(id)?.get(key(d, p)),
    count: (id, d) => { let c = 0; const s = m.get(id); if (!s) return 0; for (const k of s.keys()) if (k.startsWith(d + '-')) c++; return c },
  }
}

class Board {
  constructor(teacherMap) {
    this.teacher = makeOcc(); this.group = makeOcc(); this.room = makeOcc()
    this.offeringDays = new Map()
    this.teacherMap = teacherMap
    this.entries = []
  }
  periodsOf(e) { return Array.from({ length: e.duration }, (_, i) => e.startPeriod + i) }

  /** ตรวจ hard constraints; คืนค่า null ถ้าวางได้ หรือข้อความเหตุผล */
  conflictReason(e) {
    const end = e.startPeriod + e.duration - 1
    if (e.startPeriod < 1 || end > PERIOD_COUNT) return 'เกินจำนวนคาบต่อวัน'
    for (const p of this.periodsOf(e)) {
      if (e.teacherId && this.teacher.has(e.teacherId, e.day, p)) return 'ครูมีคาบสอนชน'
      for (const g of e.groupIds || []) if (this.group.has(g, e.day, p)) return 'กลุ่มเรียนมีคาบชน'
      if (e.roomId && this.room.has(e.roomId, e.day, p)) return 'ห้องเรียนถูกใช้งานแล้ว'
    }
    // คาบพักกลางวัน: ต้องเหลือคาบ 4 หรือ 5 ว่างอย่างน้อย 1 คาบ
    const ps = new Set(this.periodsOf(e))
    for (const g of e.groupIds || []) {
      const freeLunch = LUNCH_PERIODS.some((lp) => !ps.has(lp) && !this.group.has(g, e.day, lp))
      if (!freeLunch) return 'กลุ่มเรียนไม่มีคาบพักกลางวัน (คาบ 4 หรือ 5)'
    }
    return null
  }

  place(e) {
    for (const p of this.periodsOf(e)) {
      if (e.teacherId) this.teacher.add(e.teacherId, e.day, p, e)
      for (const g of e.groupIds || []) this.group.add(g, e.day, p, e)
      if (e.roomId) this.room.add(e.roomId, e.day, p, e)
    }
    if (e.offeringId) {
      if (!this.offeringDays.has(e.offeringId)) this.offeringDays.set(e.offeringId, new Set())
      this.offeringDays.get(e.offeringId).add(e.day)
    }
    this.entries.push(e)
  }

  unavailableHits(e) {
    const t = this.teacherMap.get(e.teacherId)
    if (!t?.unavailableSlots?.length) return 0
    const set = new Set(t.unavailableSlots.map((s) => key(s.day, s.period)))
    return this.periodsOf(e).filter((p) => set.has(key(e.day, p))).length
  }

  score(e) {
    let s = 0
    s += this.unavailableHits(e) * 100
    if (e.offeringId && this.offeringDays.get(e.offeringId)?.has(e.day)) s += 40
    for (const p of this.periodsOf(e)) if (p >= 9) s += (p - 8) * 2
    const tLoad = this.teacher.count(e.teacherId, e.day) + e.duration
    if (tLoad > 7) s += (tLoad - 7) * 6
    for (const g of e.groupIds || []) {
      const gLoad = this.group.count(g, e.day) + e.duration
      if (gLoad > 8) s += (gLoad - 8) * 6
    }
    return s
  }
}

/** แตกภาระงานสอนเป็นบล็อกคาบติดกัน */
export function expandBlocks(offerings) {
  const blocks = []
  for (const o of offerings) {
    const sizes = parseBlocks(o.blocks, o.hoursPerWeek)
    sizes.forEach((duration, i) => blocks.push({
      offeringId: o.id, subjectId: o.subjectId, teacherId: o.teacherId, groupIds: o.groupIds || [],
      roomId: o.roomId || '', duration, blockIndex: i,
    }))
  }
  return blocks
}

function homeroomEntries(teachers) {
  return teachers
    .filter((t) => t.homeroom?.enabled && t.homeroom.day && t.homeroom.period)
    .map((t) => ({
      id: `hr_${t.id}`, offeringId: '', subjectId: '', teacherId: t.id,
      groupIds: t.homeroom.groupId ? [t.homeroom.groupId] : [], roomId: '',
      day: Number(t.homeroom.day), startPeriod: Number(t.homeroom.period), duration: 1, isHomeroom: true, isLocked: false,
    }))
}

/**
 * จัดตารางสอนอัตโนมัติ
 * @returns {{ entries, unscheduled, homeroomFailed, penalty, attempts }}
 */
export function generateTimetable({ offerings, teachers, lockedEntries = [], attempts = 80, seed }) {
  const teacherMap = new Map(teachers.map((t) => [t.id, t]))
  const allBlocks = expandBlocks(offerings)
  // นับบล็อกที่ถูกล็อกไว้แล้ว (ไม่ต้องจัดซ้ำ)
  const lockedCount = new Map()
  for (const e of lockedEntries) if (e.offeringId) lockedCount.set(e.offeringId, (lockedCount.get(e.offeringId) || 0) + e.duration)
  const blocks = []
  const remainingByOffering = new Map()
  for (const b of allBlocks) {
    const rem = remainingByOffering.has(b.offeringId)
      ? remainingByOffering.get(b.offeringId)
      : (lockedCount.get(b.offeringId) || 0)
    if (rem >= b.duration) { remainingByOffering.set(b.offeringId, rem - b.duration); continue }
    remainingByOffering.set(b.offeringId, 0)
    blocks.push(b)
  }

  const teacherLoad = new Map()
  for (const b of blocks) teacherLoad.set(b.teacherId, (teacherLoad.get(b.teacherId) || 0) + b.duration)

  let rng = mulberry32(seed ?? Date.now())
  let best = null

  const runAttempt = (a, placeHomeroomFirst) => {
    const board = new Board(teacherMap)
    for (const e of lockedEntries) board.place({ ...e, isLocked: true })
    const homeroomFailed = []
    const pendingHomerooms = homeroomEntries(teachers).filter(
      (hr) => !lockedEntries.some((e) => e.isHomeroom && e.teacherId === hr.teacherId)
    )
    if (placeHomeroomFirst) {
      for (const hr of pendingHomerooms) {
        const reason = board.conflictReason(hr)
        if (reason) homeroomFailed.push({ teacherId: hr.teacherId, reason })
        else board.place(hr)
      }
    }

    const noise = a === 0 ? 0 : 3
    const ordered = blocks
      .map((b) => {
        const t = teacherMap.get(b.teacherId)
        const difficulty = b.duration * 10 + b.groupIds.length * 8 + (teacherLoad.get(b.teacherId) || 0) * 0.5 + (t?.unavailableSlots?.length || 0) * 0.5
        return { b, k: difficulty + rng() * noise * 10 }
      })
      .sort((x, y) => y.k - x.k)
      .map((x) => x.b)

    const unscheduled = []
    let penalty = 0
    for (const b of ordered) {
      let bestCand = null
      for (const day of DAY_IDS) {
        for (let start = 1; start + b.duration - 1 <= PERIOD_COUNT; start++) {
          const cand = { ...b, day, startPeriod: start }
          if (board.conflictReason(cand)) continue
          const s = board.score(cand) + rng() * 2
          if (!bestCand || s < bestCand.s) bestCand = { cand, s }
        }
      }
      if (!bestCand) { unscheduled.push(b); penalty += 1000 * b.duration; continue }
      penalty += bestCand.s
      board.place({ ...bestCand.cand, id: `e_${a}_${board.entries.length}`, isHomeroom: false, isLocked: false })
    }

    if (!placeHomeroomFirst) {
      for (const hr of pendingHomerooms) {
        const reason = board.conflictReason(hr)
        if (reason) homeroomFailed.push({ teacherId: hr.teacherId, reason })
        else board.place(hr)
      }
    }
    penalty += homeroomFailed.length * 200
    return { entries: board.entries, unscheduled, homeroomFailed, penalty }
  }

  for (let a = 0; a < attempts; a++) {
    const result = runAttempt(a, true)
    if (!best || result.unscheduled.length < best.unscheduled.length ||
      (result.unscheduled.length === best.unscheduled.length && result.penalty < best.penalty)) best = result
    if (best.unscheduled.length === 0 && best.penalty < 1 && a > 5) break
  }

  // ถ้ายังมีคาบจัดไม่ได้ ให้ลองจัดวิชาหลักก่อนแล้วค่อยลง Home Room (เพราะ Home Room เป็น soft constraint)
  if (best.unscheduled.length > 0 && homeroomEntries(teachers).length > 0) {
    for (let a = 0; a < Math.min(attempts, 30); a++) {
      const result = runAttempt(attempts + a, false)
      if (result.unscheduled.length < best.unscheduled.length ||
        (result.unscheduled.length === best.unscheduled.length && result.penalty < best.penalty)) best = result
      if (best.unscheduled.length === 0 && best.homeroomFailed.length === 0) break
    }
  }

  // ทำความสะอาด id
  best.entries = best.entries.map((e, i) => ({
    id: (e.isLocked && e.id) || (e.id?.startsWith('hr_') ? e.id : `e${i}_${Math.random().toString(36).slice(2, 7)}`),
    offeringId: e.offeringId || '', subjectId: e.subjectId || '', teacherId: e.teacherId || '',
    groupIds: e.groupIds || [], roomId: e.roomId || '', day: e.day, startPeriod: e.startPeriod,
    duration: e.duration, isHomeroom: !!e.isHomeroom, isLocked: !!e.isLocked,
  }))
  best.attempts = attempts
  return best
}

/** ตรวจสอบตารางทั้งหมด (ใช้หลังแก้ไขด้วยมือ และแสดงรายงาน) */
export function validateTimetable({ entries, offerings, teachers, groups, computeMin }) {
  const teacherMap = new Map(teachers.map((t) => [t.id, t]))
  const hard = []
  const soft = []
  const board = new Board(teacherMap)

  for (const e of entries) {
    const end = e.startPeriod + e.duration - 1
    for (let p = e.startPeriod; p <= end; p++) {
      const tc = e.teacherId && board.teacher.get(e.teacherId, e.day, p)
      if (tc) hard.push({ type: 'teacher', day: e.day, period: p, ids: [tc.id, e.id], teacherId: e.teacherId })
      for (const g of e.groupIds || []) {
        const gc = board.group.get(g, e.day, p)
        if (gc) hard.push({ type: 'group', day: e.day, period: p, ids: [gc.id, e.id], groupId: g })
      }
      const rc = e.roomId && board.room.get(e.roomId, e.day, p)
      if (rc) hard.push({ type: 'room', day: e.day, period: p, ids: [rc.id, e.id], roomId: e.roomId })
    }
    if (end > PERIOD_COUNT) hard.push({ type: 'overflow', day: e.day, ids: [e.id] })
    board.place(e)
  }

  // คาบพักกลางวันของกลุ่มเรียน
  for (const g of groups) {
    for (const d of DAY_IDS) {
      if (LUNCH_PERIODS.every((lp) => board.group.has(g.id, d, lp))) hard.push({ type: 'lunch', day: d, groupId: g.id })
    }
  }

  // จำนวนคาบครบตามภาระงานสอน
  const placedByOffering = new Map()
  for (const e of entries) if (e.offeringId) placedByOffering.set(e.offeringId, (placedByOffering.get(e.offeringId) || 0) + e.duration)
  const incomplete = offerings
    .filter((o) => (placedByOffering.get(o.id) || 0) !== Number(o.hoursPerWeek))
    .map((o) => ({ offeringId: o.id, placed: placedByOffering.get(o.id) || 0, required: Number(o.hoursPerWeek) }))
  incomplete.forEach((x) => hard.push({ type: 'incomplete', ...x }))

  // ภาระงานสอนครู
  const loads = teachers.map((t) => {
    const hours = entries.filter((e) => e.teacherId === t.id).reduce((s, e) => s + e.duration, 0)
    const min = computeMin ? computeMin(t) : 18
    const max = Number(t.maxHours) || MAX_HOURS
    return { teacherId: t.id, hours, min, max, ok: hours >= min && hours <= max }
  })

  // soft: วัน/คาบที่ไม่สะดวกสอน
  for (const e of entries) {
    const hits = board.unavailableHits(e)
    if (hits) soft.push({ type: 'unavailable', teacherId: e.teacherId, day: e.day, startPeriod: e.startPeriod, duration: e.duration, entryId: e.id })
  }
  // soft: Home Room
  for (const t of teachers) {
    if (!t.homeroom?.enabled) continue
    const ok = entries.some((e) => e.isHomeroom && e.teacherId === t.id && e.day === Number(t.homeroom.day) && e.startPeriod === Number(t.homeroom.period))
    if (!ok) soft.push({ type: 'homeroom', teacherId: t.id })
  }

  return { hard, soft, loads, conflictIds: new Set(hard.flatMap((h) => h.ids || [])) }
}

/** ตรวจว่าวาง entry ได้หรือไม่ (ใช้ตอนแก้ไขด้วยมือ) คืน { reason, unavailable } */
export function checkPlacement({ entries, candidate, teachers, excludeId }) {
  const board = new Board(new Map(teachers.map((t) => [t.id, t])))
  for (const e of entries) if (e.id !== excludeId) board.place(e)
  return { reason: board.conflictReason(candidate), unavailable: board.unavailableHits(candidate) }
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
