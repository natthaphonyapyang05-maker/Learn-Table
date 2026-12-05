import { PERIODS, DAYS } from './constants'

export const VIEWS = [
  { id: 'teacher', label: 'รายครู' },
  { id: 'group', label: 'รายกลุ่มเรียน' },
  { id: 'room', label: 'รายห้องเรียน' },
]

export function entriesFor(view, targetId, entries) {
  if (!targetId) return []
  if (view === 'teacher') return entries.filter((e) => e.teacherId === targetId)
  if (view === 'group') return entries.filter((e) => e.groupIds?.includes(targetId))
  return entries.filter((e) => e.roomId === targetId)
}

/** จัดกลุ่ม entries ของวันเดียวเป็นเซลล์ (รองรับ merge และกรณีชนกัน) */
export function buildDayCells(dayEntries) {
  const sorted = [...dayEntries].sort((a, b) => a.startPeriod - b.startPeriod || b.duration - a.duration)
  const cells = []
  let p = 1
  let i = 0
  while (p <= PERIODS.length) {
    while (i < sorted.length && sorted[i].startPeriod < p) {
      // entry ที่เริ่มในช่วงที่ถูกครอบแล้ว -> ใส่รวมในเซลล์ก่อนหน้า
      const last = cells[cells.length - 1]
      if (last && last.entries) last.entries.push(sorted[i])
      i++
    }
    const starting = []
    while (i < sorted.length && sorted[i].startPeriod === p) starting.push(sorted[i++])
    if (starting.length) {
      const span = Math.min(Math.max(...starting.map((e) => e.duration)), PERIODS.length - p + 1)
      cells.push({ start: p, span, entries: starting })
      p += span
    } else {
      cells.push({ start: p, span: 1, entries: null })
      p++
    }
  }
  return cells
}

export function entryLines(e, view, maps) {
  if (e.isHomeroom) {
    const g = maps.groups.get(e.groupIds?.[0])
    return { title: 'Home Room', sub: [g?.shortName, view !== 'teacher' ? shortName(maps.teachers.get(e.teacherId)?.fullName) : ''].filter(Boolean).join(' ') }
  }
  const s = maps.subjects.get(e.subjectId)
  const groups = (e.groupIds || []).map((g) => maps.groups.get(g)?.shortName || g).join(', ')
  const room = maps.rooms.get(e.roomId)?.code || ''
  const teacher = shortName(maps.teachers.get(e.teacherId)?.fullName)
  const parts = view === 'teacher' ? [room, groups] : view === 'group' ? [room, teacher] : [groups, teacher]
  return { title: s?.code || '?', name: s?.name || '', sub: parts.filter(Boolean).join(' · ') }
}

export const shortName = (n = '') => n.replace(/^(นางสาว|นาย|นาง|ดร\.)\s*/, '')

export const dayName = (id) => DAYS.find((d) => d.id === id)?.full || ''

/** สรุปรายวิชาของครู สำหรับหัวกระดาษ */
export function teacherSubjectSummary(teacher, offerings, maps) {
  const bySubject = new Map()
  for (const o of offerings.filter((x) => x.teacherId === teacher.id)) {
    const s = maps.subjects.get(o.subjectId)
    if (!s) continue
    const row = bySubject.get(s.id) || { code: s.code, name: s.name, theory: s.theory, practice: s.practice, credit: s.credit, hours: 0 }
    row.hours += Number(o.hoursPerWeek || 0)
    bySubject.set(s.id, row)
  }
  const rows = [...bySubject.values()].sort((a, b) => a.code.localeCompare(b.code))
  if (teacher.homeroom?.enabled) rows.push({ code: 'HR', name: 'กิจกรรมโฮมรูม (Home Room)', theory: '', practice: '', credit: '', hours: 1 })
  return rows
}
