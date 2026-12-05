import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Copy, Search } from 'lucide-react'
import Modal from '../components/Modal'
import { useData, groupLabel, semesterLabel } from '../context/DataContext'
import { saveItem, removeItem } from '../services/db'
import { useToast } from '../components/Toast'
import { LEVELS, parseBlocks } from '../lib/constants'
import { writeBatch, doc, collection } from 'firebase/firestore'
import { db } from '../lib/firebase'

export default function AssignmentsPage() {
  const { offerings, allOfferings, subjects, teachers, groups, rooms, maps, semesterId, semester, semesters, minHoursOf, maxHoursOf } = useData()
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [q, setQ] = useState('')
  const [teacherFilter, setTeacherFilter] = useState('')
  const [copyOpen, setCopyOpen] = useState(false)
  const [copyFrom, setCopyFrom] = useState('')

  const rows = useMemo(() => {
    const s = q.toLowerCase()
    return offerings
      .map((o) => ({ ...o, subject: maps.subjects.get(o.subjectId), teacher: maps.teachers.get(o.teacherId) }))
      .filter((o) => !teacherFilter || o.teacherId === teacherFilter)
      .filter((o) => !s || [o.subject?.code, o.subject?.name, o.teacher?.fullName, ...(o.groupIds || []).map((g) => groupLabel(maps.groups.get(g)))]
        .some((x) => String(x || '').toLowerCase().includes(s)))
      .sort((a, b) => (LEVELS.indexOf(a.subject?.level) - LEVELS.indexOf(b.subject?.level)) || String(a.subject?.code).localeCompare(String(b.subject?.code)))
  }, [offerings, maps, q, teacherFilter])

  const teacherLoads = useMemo(() => teachers.map((t) => {
    const h = offerings.filter((o) => o.teacherId === t.id).reduce((s, o) => s + Number(o.hoursPerWeek || 0), 0) + (t.homeroom?.enabled ? 1 : 0)
    return { t, h, min: minHoursOf(t), max: maxHoursOf(t) }
  }), [teachers, offerings, minHoursOf, maxHoursOf])

  const openNew = () => setEditing({ semesterId, subjectId: '', teacherId: '', groupIds: [], roomId: '', hoursPerWeek: '', blocks: '', mode: 'combined' })

  const submit = async (e) => {
    e.preventDefault()
    const { mode, subject, teacher, ...o } = editing
    if (!o.groupIds.length) return toast('กรุณาเลือกกลุ่มเรียนอย่างน้อย 1 กลุ่ม', 'error')
    try {
      const base = { ...o, hoursPerWeek: Number(o.hoursPerWeek) }
      if (!o.id && mode === 'split' && o.groupIds.length > 1) {
        for (const g of o.groupIds) await saveItem('offerings', { ...base, groupIds: [g] })
      } else {
        await saveItem('offerings', base)
      }
      toast('บันทึกภาระงานสอนเรียบร้อย')
      setEditing(null)
    } catch (err) { toast(err.message, 'error') }
  }

  const del = async (o) => {
    if (!confirm('ยืนยันการลบภาระงานสอนนี้?')) return
    await removeItem('offerings', o.id)
    toast('ลบเรียบร้อย')
  }

  const copySemester = async () => {
    const src = allOfferings.filter((o) => o.semesterId === copyFrom)
    if (!src.length) return toast('ภาคเรียนต้นทางไม่มีภาระงานสอน', 'error')
    const batch = writeBatch(db)
    src.forEach(({ id, ...o }) => batch.set(doc(collection(db, 'offerings')), { ...o, semesterId }))
    await batch.commit()
    toast(`คัดลอก ${src.length} รายการเรียบร้อย`)
    setCopyOpen(false)
  }

  const subj = editing && maps.subjects.get(editing.subjectId)
  const blocksPreview = editing ? parseBlocks(editing.blocks, editing.hoursPerWeek) : []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">ภาระงานสอน</h1>
          <p className="text-sm text-slate-500">จับคู่ รายวิชา + กลุ่มเรียน + ครูผู้สอน + ห้องเรียน · ภาคเรียน {semesterLabel(semester)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder="ค้นหา..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input w-52" value={teacherFilter} onChange={(e) => setTeacherFilter(e.target.value)}>
            <option value="">ครูทุกคน</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
          </select>
          <button className="btn-secondary" onClick={() => setCopyOpen(true)}><Copy size={16} /> คัดลอกจากภาคเรียนอื่น</button>
          <button className="btn-primary" onClick={openNew}><Plus size={16} /> เพิ่มภาระงานสอน</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {teacherLoads.map(({ t, h, min, max }) => {
          const ok = h >= min && h <= max
          return (
            <button key={t.id} onClick={() => setTeacherFilter(teacherFilter === t.id ? '' : t.id)}
              className={`cursor-pointer rounded-full px-3 py-1 text-xs ring-1 transition ${teacherFilter === t.id ? 'ring-2 ring-indigo-500' : ''} ${ok ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-amber-50 text-amber-700 ring-amber-200'}`}>
              {t.fullName.replace(/^(นางสาว|นาย|นาง)/, '')} <b>{h}</b>/{min}-{max}
            </button>
          )
        })}
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead>
            <tr>
              <th>ระดับ</th><th>รหัสวิชา</th><th>ชื่อวิชา</th><th>กลุ่มเรียน</th><th>ครูผู้สอน</th><th>ห้อง</th>
              <th className="text-center">ชม./สัปดาห์</th><th>การแบ่งคาบ</th><th className="text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td className="whitespace-nowrap">{o.subject?.level}</td>
                <td className="whitespace-nowrap font-mono text-xs">{o.subject?.code}</td>
                <td>{o.subject?.name || <span className="text-rose-500">ไม่พบรายวิชา</span>}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {(o.groupIds || []).map((g) => <span key={g} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{groupLabel(maps.groups.get(g))}</span>)}
                    {o.groupIds?.length > 1 && <span className="rounded bg-sky-100 px-1.5 py-0.5 text-xs text-sky-700">เรียนรวม</span>}
                  </div>
                </td>
                <td className="whitespace-nowrap">{o.teacher?.fullName || <span className="text-rose-500">-</span>}</td>
                <td>{maps.rooms.get(o.roomId)?.code || '-'}</td>
                <td className="text-center">{o.hoursPerWeek}</td>
                <td className="text-xs text-slate-500">{parseBlocks(o.blocks, o.hoursPerWeek).join(' + ')}</td>
                <td className="whitespace-nowrap text-right">
                  <button className="btn-ghost" onClick={() => setEditing({ ...o, mode: 'combined' })}><Pencil size={16} /></button>
                  <button className="btn-ghost text-rose-600" onClick={() => del(o)}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={9} className="py-10 text-center text-slate-400">ยังไม่มีภาระงานสอนในภาคเรียนนี้</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-500">ทั้งหมด {rows.length} รายการ · รวม {rows.reduce((s, o) => s + Number(o.hoursPerWeek || 0), 0)} คาบ/สัปดาห์</p>

      <Modal open={!!editing} title={editing?.id ? 'แก้ไขภาระงานสอน' : 'เพิ่มภาระงานสอน'} onClose={() => setEditing(null)}
        footer={<><button className="btn-secondary" onClick={() => setEditing(null)}>ยกเลิก</button><button className="btn-primary" form="off-form">บันทึก</button></>}>
        {editing && (
          <form id="off-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">รายวิชา *</label>
              <select className="input" required value={editing.subjectId}
                onChange={(e) => { const s = maps.subjects.get(e.target.value); setEditing({ ...editing, subjectId: e.target.value, hoursPerWeek: s?.hours ?? editing.hoursPerWeek }) }}>
                <option value="">-- เลือกรายวิชา --</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>[{s.level}] {s.code} {s.name} ({s.theory}-{s.practice}-{s.credit})</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">กลุ่มเรียน * {subj && <span className="text-xs text-slate-400">(แนะนำกลุ่มระดับ {subj.level})</span>}</label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 p-3 sm:grid-cols-4">
                {groups.map((g) => (
                  <label key={g.id} className={`flex items-center gap-1.5 text-sm ${subj && g.level === subj.level ? 'font-semibold' : 'text-slate-500'}`}>
                    <input type="checkbox" checked={editing.groupIds.includes(g.id)}
                      onChange={(e) => setEditing({ ...editing, groupIds: e.target.checked ? [...editing.groupIds, g.id] : editing.groupIds.filter((x) => x !== g.id) })} />
                    {groupLabel(g)}
                  </label>
                ))}
              </div>
              {!editing.id && editing.groupIds.length > 1 && (
                <div className="mt-2 flex gap-4 text-sm">
                  <label className="flex items-center gap-1.5"><input type="radio" checked={editing.mode === 'combined'} onChange={() => setEditing({ ...editing, mode: 'combined' })} /> เรียนรวม (สอนพร้อมกันในคาบเดียว)</label>
                  <label className="flex items-center gap-1.5"><input type="radio" checked={editing.mode === 'split'} onChange={() => setEditing({ ...editing, mode: 'split' })} /> เรียนแยก (สร้างแยกรายการละกลุ่ม)</label>
                </div>
              )}
            </div>
            <div>
              <label className="label">ครูผู้สอน *</label>
              <select className="input" required value={editing.teacherId} onChange={(e) => setEditing({ ...editing, teacherId: e.target.value })}>
                <option value="">-- เลือกครู --</option>
                {teacherLoads.map(({ t, h, min, max }) => <option key={t.id} value={t.id}>{t.fullName} ({h}/{min}-{max})</option>)}
              </select>
            </div>
            <div>
              <label className="label">ห้องเรียน</label>
              <select className="input" value={editing.roomId || ''} onChange={(e) => setEditing({ ...editing, roomId: e.target.value })}>
                <option value="">-- ไม่ระบุ --</option>
                {rooms.map((r) => <option key={r.id} value={r.id}>{r.code} {r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">ชั่วโมงเรียน/สัปดาห์ *</label>
              <input className="input" type="number" min={1} max={20} required value={editing.hoursPerWeek} onChange={(e) => setEditing({ ...editing, hoursPerWeek: e.target.value })} />
            </div>
            <div>
              <label className="label">การแบ่งคาบติดกัน</label>
              <input className="input" placeholder="เช่น 3+2 (เว้นว่าง = อัตโนมัติ)" value={editing.blocks || ''} onChange={(e) => setEditing({ ...editing, blocks: e.target.value })} />
              <p className="mt-1 text-xs text-slate-400">จะจัดเป็น: {blocksPreview.join(' + ') || '-'} คาบ</p>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={copyOpen} title="คัดลอกภาระงานสอนจากภาคเรียนอื่น" onClose={() => setCopyOpen(false)} size="max-w-md"
        footer={<><button className="btn-secondary" onClick={() => setCopyOpen(false)}>ยกเลิก</button><button className="btn-primary" disabled={!copyFrom} onClick={copySemester}>คัดลอก</button></>}>
        <label className="label">ภาคเรียนต้นทาง</label>
        <select className="input" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
          <option value="">-- เลือก --</option>
          {semesters.filter((s) => s.id !== semesterId).map((s) => <option key={s.id} value={s.id}>{semesterLabel(s)} ({allOfferings.filter((o) => o.semesterId === s.id).length} รายการ)</option>)}
        </select>
        <p className="mt-2 text-sm text-slate-500">รายการจะถูกเพิ่มเข้าภาคเรียน {semesterLabel(semester)}</p>
      </Modal>
    </div>
  )
}
