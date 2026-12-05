import * as XLSX from 'xlsx'
import { DAYS, PERIODS } from './constants'
import { entriesFor, buildDayCells, entryLines, teacherSubjectSummary } from './timetableUtils'

const sheetName = (s) => String(s).replace(/[\\/?*[\]:]/g, '-').slice(0, 31)

/** ส่งออกตารางสอนเป็นไฟล์ Excel (1 ชีตต่อ 1 ครู/กลุ่ม/ห้อง) */
export function exportTimetableExcel({ view, targets, entries, offerings, maps, institution, semester }) {
  const wb = XLSX.utils.book_new()
  const used = new Set()
  for (const t of targets) {
    const label = view === 'teacher' ? t.fullName : view === 'group' ? (t.shortName || t.name) : t.code
    const aoa = []
    const merges = []
    aoa.push([institution?.name || ''])
    aoa.push([`ภาคเรียน ${semester ? `${semester.term}/${semester.year}` : ''}`])
    aoa.push([view === 'teacher' ? `ผู้สอน ${t.fullName}` : view === 'group' ? `กลุ่มเรียน ${t.name} (${t.shortName})` : `ห้อง ${t.code} ${t.name}`])
    if (view === 'teacher') {
      aoa.push([])
      aoa.push(['รหัสวิชา', 'ชื่อรายวิชา', 'ท.', 'ป.', 'น.', 'ช.'])
      for (const r of teacherSubjectSummary(t, offerings, maps)) aoa.push([r.code, r.name, r.theory, r.practice, r.credit, r.hours])
    }
    aoa.push([])
    const headerRow = aoa.length
    aoa.push(['เวลา', '08:00-08:30', ...PERIODS.map((p) => p.label)])
    aoa.push(['วัน/คาบ', 'กิจกรรมหน้าเสาธง', ...PERIODS.map((p) => p.id)])
    const my = entriesFor(view, t.id, entries)
    DAYS.forEach((d) => {
      const row = [d.full, '']
      const r = aoa.length
      for (const c of buildDayCells(my.filter((e) => e.day === d.id))) {
        const text = c.entries ? c.entries.map((e) => { const l = entryLines(e, view, maps); return `${l.title} ${l.sub}` }).join(' / ') : ''
        row[c.start + 1] = text
        if (c.span > 1) merges.push({ s: { r, c: c.start + 1 }, e: { r, c: c.start + c.span } })
      }
      aoa.push(row)
    })
    merges.push({ s: { r: headerRow + 2, c: 1 }, e: { r: headerRow + 1 + DAYS.length, c: 1 } })
    aoa.push([])
    aoa.push((institution?.signatories || []).flatMap((s) => [`(${s.name}) ${s.position}`, '', '']))
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    ws['!merges'] = merges
    ws['!cols'] = [{ wch: 12 }, { wch: 10 }, ...PERIODS.map(() => ({ wch: 16 }))]
    let name = sheetName(label)
    while (used.has(name)) name = sheetName(name + '_')
    used.add(name)
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  const sem = semester ? `${semester.term}-${semester.year}` : ''
  XLSX.writeFile(wb, `ตารางสอน_${view}_${sem}.xlsx`)
}
