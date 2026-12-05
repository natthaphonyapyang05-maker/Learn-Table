import TimetableGrid from './TimetableGrid'
import { entriesFor, teacherSubjectSummary } from '../lib/timetableUtils'
import { semesterLabel, groupLabel } from '../context/DataContext'

/** แบบฟอร์มตารางสอน 1 หน้า (อ้างอิงแบบฟอร์มวิทยาลัยเทคนิคระยอง) */
export default function PrintableSchedule({ view, target, entries, offerings, maps, institution, semester }) {
  const myEntries = entriesFor(view, target.id, entries)
  const dept = maps.departments.get(target.departmentId)
  const border = 'border border-black px-1'

  let title = ''
  let infoRows = []
  let summary = []
  if (view === 'teacher') {
    title = 'ตารางสอน'
    infoRows = [
      ['ผู้สอน', target.fullName], ['วุฒิการศึกษา', target.education || '-'],
      ['แผนกวิชา', dept?.name || '-'], ['หน้าที่พิเศษ', target.position || '-'],
    ]
    summary = teacherSubjectSummary(target, offerings, maps)
  } else if (view === 'group') {
    title = 'ตารางเรียน'
    infoRows = [['กลุ่มเรียน', `${target.name} (${groupLabel(target)})`], ['ระดับชั้น', target.level], ['แผนกวิชา', dept?.name || '-'],
      ['ครูที่ปรึกษา', maps.teachers.get(target.advisorTeacherId)?.fullName || '-']]
    const m = new Map()
    offerings.filter((o) => o.groupIds?.includes(target.id)).forEach((o) => {
      const s = maps.subjects.get(o.subjectId); if (!s) return
      const r = m.get(s.id) || { code: s.code, name: s.name, theory: s.theory, practice: s.practice, credit: s.credit, hours: 0, teacher: maps.teachers.get(o.teacherId)?.fullName }
      r.hours += Number(o.hoursPerWeek || 0); m.set(s.id, r)
    })
    summary = [...m.values()]
  } else {
    title = 'ตารางการใช้ห้องเรียน'
    infoRows = [['ห้อง', `${target.code} ${target.name}`], ['ประเภท', target.type || '-'], ['แผนกวิชา', dept?.name || '-']]
    summary = []
  }
  const totals = summary.reduce((t, r) => ({ theory: t.theory + (Number(r.theory) || 0), practice: t.practice + (Number(r.practice) || 0), credit: t.credit + (Number(r.credit) || 0), hours: t.hours + (Number(r.hours) || 0) }), { theory: 0, practice: 0, credit: 0, hours: 0 })
  const half = Math.ceil(summary.length / 2)
  const cols = summary.length > 4 ? [summary.slice(0, half), summary.slice(half)] : [summary]

  return (
    <div className="print-page bg-white text-black">
      <div className="mb-2 flex gap-4">
        <div className="w-60 shrink-0 space-y-0.5 text-[11px]">
          <div className="flex items-center gap-2">
            {institution?.logoUrl && <img src={institution.logoUrl} alt="" className="h-10 w-10 object-contain" />}
            <div>
              <div className="text-sm font-bold">{institution?.name}</div>
              <div className="font-semibold">{title} ภาคเรียน {semesterLabel(semester)}</div>
            </div>
          </div>
          {infoRows.map(([k, v]) => <div key={k}><b>{k}</b> {v}</div>)}
        </div>
        {summary.length > 0 && (
          <div className="flex flex-1 gap-2">
            {cols.map((rows, ci) => (
              <table key={ci} className="h-fit flex-1 border-collapse text-[10px]">
                <thead>
                  <tr>
                    <th className={border}>รหัสวิชา</th><th className={border}>ชื่อรายวิชา</th>
                    <th className={border}>ท.</th><th className={border}>ป.</th><th className={border}>น.</th><th className={border}>ช.</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td className={border}>{r.code}</td><td className={border}>{r.name}{view === 'group' && r.teacher ? ` (${r.teacher})` : ''}</td>
                      <td className={`${border} text-center`}>{r.theory}</td><td className={`${border} text-center`}>{r.practice}</td>
                      <td className={`${border} text-center`}>{r.credit}</td><td className={`${border} text-center`}>{r.hours}</td>
                    </tr>
                  ))}
                  {ci === cols.length - 1 && (
                    <tr className="font-semibold">
                      <td className={border} colSpan={2} align="right">รวม</td>
                      <td className={`${border} text-center`}>{totals.theory}</td><td className={`${border} text-center`}>{totals.practice}</td>
                      <td className={`${border} text-center`}>{totals.credit}</td><td className={`${border} text-center`}>{totals.hours}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            ))}
          </div>
        )}
      </div>

      <TimetableGrid entries={myEntries} view={view} maps={maps} printMode />

      <div className="mt-6 grid grid-cols-4 gap-4 text-center text-[11px]">
        {(institution?.signatories || []).slice(0, 4).map((s, i) => (
          <div key={i}>
            <div>ลงชื่อ......................................................</div>
            <div className="mt-1">({s.name || '.................................'})</div>
            <div>{s.position}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
