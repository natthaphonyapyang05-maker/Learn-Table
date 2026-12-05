import { useMemo, useState } from 'react'
import {
  Wand2, Printer, FileSpreadsheet, Trash2, Lock, Unlock, AlertTriangle, CheckCircle2, Loader2, Plus, Info, ShieldCheck,
} from 'lucide-react'
import { useData, groupLabel, semesterLabel } from '../context/DataContext'
import { useTimetable } from '../hooks/useTimetable'
import { saveTimetable } from '../services/db'
import { generateTimetable, validateTimetable, checkPlacement } from '../lib/scheduler'
import { VIEWS, entriesFor, dayName, shortName } from '../lib/timetableUtils'
import { DAYS, PERIODS } from '../lib/constants'
import { exportTimetableExcel } from '../lib/exportExcel'
import TimetableGrid from '../components/TimetableGrid'
import PrintableSchedule from '../components/PrintableSchedule'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'

const newId = () => `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`

export default function TimetablePage() {
  const data = useData()
  const { teachers, groups, rooms, offerings, maps, semesterId, semester, institution, minHoursOf } = data
  const toast = useToast()
  const { entries, loading } = useTimetable(semesterId)
  const [view, setView] = useState('teacher')
  const [targetId, setTargetId] = useState('')
  const [busy, setBusy] = useState(false)
  const [keepLocked, setKeepLocked] = useState(true)
  const [editEntry, setEditEntry] = useState(null)
  const [adding, setAdding] = useState(null)
  const [printTargets, setPrintTargets] = useState([])
  const [showReport, setShowReport] = useState(true)

  const targets = view === 'teacher' ? teachers : view === 'group' ? groups : rooms
  const target = targets.find((t) => t.id === targetId) || targets[0]
  const tid = target?.id
  const targetLabel = (t) => (view === 'teacher' ? t.fullName : view === 'group' ? `${groupLabel(t)} - ${t.name}` : `${t.code} ${t.name}`)

  const validation = useMemo(() => validateTimetable({ entries, offerings, teachers, groups, computeMin: minHoursOf }),
    [entries, offerings, teachers, groups, minHoursOf])

  const placedByOffering = useMemo(() => {
    const m = new Map()
    entries.forEach((e) => e.offeringId && m.set(e.offeringId, (m.get(e.offeringId) || 0) + e.duration))
    return m
  }, [entries])

  const relatedOfferings = useMemo(() => offerings.filter((o) => (view === 'teacher' ? o.teacherId === tid : view === 'group' ? o.groupIds?.includes(tid) : o.roomId === tid)), [offerings, view, tid])
  const remaining = (o) => Number(o.hoursPerWeek) - (placedByOffering.get(o.id) || 0)
  const pending = relatedOfferings.filter((o) => remaining(o) > 0)

  const persist = async (next, msg) => {
    try { await saveTimetable(semesterId, next); if (msg) toast(msg) } catch (e) { toast(e.message, 'error') }
  }

  const generate = async () => {
    if (!offerings.length) return toast('ยังไม่มีภาระงานสอนในภาคเรียนนี้', 'error')
    const locked = keepLocked ? entries.filter((e) => e.isLocked) : []
    if (entries.length && !confirm(`จัดตารางใหม่ทั้งหมด${locked.length ? ` (คงคาบที่ล็อกไว้ ${locked.length} รายการ)` : ''}?`)) return
    setBusy(true)
    await new Promise((r) => setTimeout(r, 50))
    try {
      const validOfferingIds = new Set(offerings.map((o) => o.id))
      const res = generateTimetable({ offerings, teachers, lockedEntries: locked.filter((e) => !e.offeringId || validOfferingIds.has(e.offeringId)), attempts: 80 })
      await persist(res.entries)
      if (res.unscheduled.length) toast(`จัดตารางแล้ว แต่ยังจัดไม่ได้ ${res.unscheduled.length} บล็อก (ดูรายงาน)`, 'error')
      else toast(`จัดตารางสำเร็จ ${res.entries.length} รายการ`)
    } catch (e) { toast(e.message, 'error') } finally { setBusy(false) }
  }

  const clearAll = async () => {
    if (!confirm('ลบตารางสอนทั้งหมดของภาคเรียนนี้ (ยกเว้นคาบที่ล็อกไว้)?')) return
    await persist(entries.filter((e) => e.isLocked), 'ล้างตารางเรียบร้อย')
  }

  const doPrint = (list) => {
    setPrintTargets(list)
    const cleanup = () => {
      setPrintTargets([])
      window.removeEventListener('afterprint', cleanup)
    }
    window.addEventListener('afterprint', cleanup)
    setTimeout(() => window.print(), 200)
  }

  const myEntries = entriesFor(view, tid, entries)
  const unavailable = view === 'teacher' && target ? new Set((target.unavailableSlots || []).map((s) => `${s.day}-${s.period}`)) : undefined

  // ---------- Modal: แก้ไข / ย้ายคาบ ----------
  const editCheck = editEntry ? checkPlacement({ entries, candidate: editEntry, teachers, excludeId: editEntry.id }) : null
  const saveEdit = async (force) => {
    if (editCheck?.reason && !force) return
    await persist(entries.map((e) => (e.id === editEntry.id ? editEntry : e)), 'บันทึกการแก้ไขเรียบร้อย')
    setEditEntry(null)
  }
  const deleteEntry = async () => {
    await persist(entries.filter((e) => e.id !== editEntry.id), 'ลบคาบเรียบร้อย')
    setEditEntry(null)
  }

  // ---------- Modal: เพิ่มคาบ ----------
  const addCandidate = useMemo(() => {
    if (!adding) return null
    if (adding.offeringId === '__homeroom') {
      const t = maps.teachers.get(tid)
      return { id: newId(), offeringId: '', subjectId: '', teacherId: tid, groupIds: t?.homeroom?.groupId ? [t.homeroom.groupId] : [], roomId: '', day: adding.day, startPeriod: adding.period, duration: 1, isHomeroom: true, isLocked: false }
    }
    const o = offerings.find((x) => x.id === adding.offeringId)
    if (!o) return null
    return { id: newId(), offeringId: o.id, subjectId: o.subjectId, teacherId: o.teacherId, groupIds: o.groupIds || [], roomId: o.roomId || '', day: adding.day, startPeriod: adding.period, duration: Number(adding.duration) || 1, isHomeroom: false, isLocked: false }
  }, [adding, offerings, maps, tid])
  const addCheck = addCandidate ? checkPlacement({ entries, candidate: addCandidate, teachers }) : null
  const saveAdd = async (force) => {
    if (!addCandidate || (addCheck?.reason && !force)) return
    await persist([...entries, addCandidate], 'เพิ่มคาบเรียบร้อย')
    setAdding(null)
  }

  const hardText = (h) => {
    const g = (id) => groupLabel(maps.groups.get(id))
    const t = (id) => maps.teachers.get(id)?.fullName
    switch (h.type) {
      case 'teacher': return `ครู ${t(h.teacherId)} สอนชน ${dayName(h.day)} คาบ ${h.period}`
      case 'group': return `กลุ่ม ${g(h.groupId)} เรียนชน ${dayName(h.day)} คาบ ${h.period}`
      case 'room': return `ห้อง ${maps.rooms.get(h.roomId)?.code} ใช้ชน ${dayName(h.day)} คาบ ${h.period}`
      case 'lunch': return `กลุ่ม ${g(h.groupId)} ไม่มีคาบพักกลางวัน ${dayName(h.day)}`
      case 'incomplete': {
        const o = offerings.find((x) => x.id === h.offeringId)
        return `${maps.subjects.get(o?.subjectId)?.code} ${(o?.groupIds || []).map(g).join(',')} จัดแล้ว ${h.placed}/${h.required} คาบ`
      }
      default: return 'เกินจำนวนคาบต่อวัน'
    }
  }
  const softText = (s) => {
    const t = maps.teachers.get(s.teacherId)?.fullName
    if (s.type === 'unavailable') return `${t} ถูกจัดสอนในช่วงที่ไม่สะดวก (${dayName(s.day)} คาบ ${s.startPeriod}${s.duration > 1 ? `-${s.startPeriod + s.duration - 1}` : ''})`
    return `${t} ยังไม่ได้จัดคาบ Home Room ตามที่กำหนด`
  }
  const badLoads = validation.loads.filter((l) => !l.ok)

  return (
    <div className="space-y-4">
      {/* ---------- Toolbar ---------- */}
      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">ตารางสอน</h1>
          <p className="text-sm text-slate-500">ภาคเรียน {semesterLabel(semester)} · {entries.length} รายการในตาราง</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" checked={keepLocked} onChange={(e) => setKeepLocked(e.target.checked)} /> คงคาบที่ล็อกไว้
          </label>
          <button className="btn-primary" onClick={generate} disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />} {busy ? 'กำลังจัดตาราง...' : 'จัดตารางอัตโนมัติ'}
          </button>
          <button className="btn-secondary" onClick={clearAll} disabled={!entries.length}><Trash2 size={16} /> ล้างตาราง</button>
        </div>
      </div>

      {/* ---------- Report ---------- */}
      <div className="no-print card space-y-3">
        <button className="flex w-full items-center justify-between" onClick={() => setShowReport(!showReport)}>
          <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-indigo-500" /> รายงานตรวจสอบเงื่อนไข</h2>
          <div className="flex gap-2 text-xs">
            <span className={`rounded-full px-2 py-0.5 ${validation.hard.length ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>เงื่อนไขหลัก: {validation.hard.length ? `ไม่ผ่าน ${validation.hard.length}` : 'ผ่านทั้งหมด'}</span>
            <span className={`rounded-full px-2 py-0.5 ${validation.soft.length ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>เงื่อนไขรอง: {validation.soft.length ? `ไม่ได้ตาม ${validation.soft.length}` : 'ได้ทั้งหมด'}</span>
            <span className={`rounded-full px-2 py-0.5 ${badLoads.length ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>ภาระงานสอน: {badLoads.length ? `ไม่อยู่ในเกณฑ์ ${badLoads.length} คน` : 'อยู่ในเกณฑ์'}</span>
          </div>
        </button>
        {showReport && entries.length > 0 && (
          <div className="grid gap-3 text-sm md:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="mb-1 font-medium">เงื่อนไขหลัก (Hard)</div>
              {validation.hard.length === 0
                ? <div className="flex items-center gap-1 text-emerald-600"><CheckCircle2 size={16} /> ไม่มีการชน · มีคาบพัก · จัดครบทุกคาบ</div>
                : <ul className="max-h-40 list-disc space-y-0.5 overflow-y-auto pl-4 text-rose-700">{validation.hard.slice(0, 50).map((h, i) => <li key={i}>{hardText(h)}</li>)}</ul>}
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="mb-1 font-medium">เงื่อนไขรอง (Soft)</div>
              {validation.soft.length === 0
                ? <div className="flex items-center gap-1 text-emerald-600"><CheckCircle2 size={16} /> เป็นไปตามวันไม่สะดวกสอน และ Home Room ทั้งหมด</div>
                : <ul className="max-h-40 list-disc space-y-0.5 overflow-y-auto pl-4 text-amber-700">{validation.soft.map((s, i) => <li key={i}>{softText(s)}</li>)}</ul>}
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="mb-1 font-medium">คาบสอนครูที่จัดแล้ว (ขั้นต่ำ–สูงสุด)</div>
              <div className="max-h-40 space-y-0.5 overflow-y-auto">
                {validation.loads.map((l) => (
                  <div key={l.teacherId} className={`flex justify-between ${l.ok ? 'text-slate-600' : 'text-amber-700'}`}>
                    <span>{shortName(maps.teachers.get(l.teacherId)?.fullName)}</span>
                    <span>{l.hours} ({l.min}–{l.max}) {l.ok ? '' : '⚠'}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {showReport && !entries.length && !loading && (
          <div className="flex items-center gap-2 text-sm text-slate-500"><Info size={16} /> ยังไม่มีตารางสอน กด "จัดตารางอัตโนมัติ" เพื่อเริ่มต้น</div>
        )}
      </div>

      {/* ---------- View selector ---------- */}
      <div className="no-print card space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-1">
            {VIEWS.map((v) => (
              <button key={v.id} onClick={() => { setView(v.id); setTargetId('') }}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-sm ${view === v.id ? 'bg-white font-semibold shadow' : 'text-slate-600'}`}>{v.label}</button>
            ))}
          </div>
          <select className="input max-w-sm" value={tid || ''} onChange={(e) => setTargetId(e.target.value)}>
            {targets.map((t) => <option key={t.id} value={t.id}>{targetLabel(t)}</option>)}
          </select>
          <div className="flex-1" />
          <button className="btn-secondary" disabled={!target} onClick={() => doPrint([target])}><Printer size={16} /> พิมพ์ / PDF</button>
          <button className="btn-secondary" disabled={!targets.length} onClick={() => doPrint(targets)}><Printer size={16} /> พิมพ์ทั้งหมด</button>
          <button className="btn-secondary" disabled={!targets.length}
            onClick={() => exportTimetableExcel({ view, targets, entries, offerings, maps, institution, semester })}>
            <FileSpreadsheet size={16} /> Excel
          </button>
        </div>

        {target ? (
          <>
            <TimetableGrid entries={myEntries} view={view} maps={maps} conflictIds={validation.conflictIds} unavailable={unavailable}
              onCellClick={(day, period) => setAdding({ day, period, offeringId: pending[0]?.id || '', duration: 1 })}
              onEntryClick={(e) => setEditEntry({ ...e })} />
            <div className="flex flex-wrap gap-4 text-xs text-slate-500">
              <span>คลิกช่องว่างเพื่อเพิ่มคาบ · คลิกรายวิชาเพื่อย้าย/ล็อก/ลบ</span>
              <span><span className="mr-1 inline-block h-3 w-3 rounded bg-amber-100 align-middle" />คาบ 4–5 ช่วงพักกลางวัน</span>
              {view === 'teacher' && <span><span className="mr-1 inline-block h-3 w-3 rounded bg-rose-100 align-middle" />ช่วงไม่สะดวกสอน</span>}
              <span><span className="mr-1 inline-block h-3 w-3 rounded ring-2 ring-rose-500 align-middle" />ชนกัน</span>
              <span>รวม {myEntries.reduce((s, e) => s + e.duration, 0)} คาบ</span>
            </div>
            {pending.length > 0 && (
              <div className="rounded-lg bg-amber-50 p-3 text-sm ring-1 ring-amber-200">
                <div className="mb-2 flex items-center gap-1 font-medium text-amber-800"><AlertTriangle size={16} /> รายวิชาที่ยังจัดไม่ครบ</div>
                <div className="flex flex-wrap gap-2">
                  {pending.map((o) => (
                    <span key={o.id} className="rounded bg-white px-2 py-1 text-xs ring-1 ring-amber-200">
                      {maps.subjects.get(o.subjectId)?.code} {(o.groupIds || []).map((g) => groupLabel(maps.groups.get(g))).join(',')} · เหลือ {remaining(o)} คาบ
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : <div className="py-10 text-center text-slate-400">ไม่มีข้อมูล</div>}
      </div>

      {/* ---------- Print area ---------- */}
      <div className="print-only">
        {printTargets.map((t) => (
          <PrintableSchedule key={t.id} view={view} target={t} entries={entries} offerings={offerings} maps={maps} institution={institution} semester={semester} />
        ))}
      </div>

      {/* ---------- Edit entry modal ---------- */}
      <Modal open={!!editEntry} title="แก้ไขคาบสอน" size="max-w-lg" onClose={() => setEditEntry(null)}
        footer={editEntry && <>
          <button className="btn-danger mr-auto" onClick={deleteEntry}><Trash2 size={16} /> ลบ</button>
          <button className="btn-secondary" onClick={() => setEditEntry(null)}>ยกเลิก</button>
          {editCheck?.reason
            ? <button className="btn-danger" onClick={() => confirm('ยืนยันบันทึกแม้มีการชน?') && saveEdit(true)}>บันทึกแม้ชน</button>
            : <button className="btn-primary" onClick={() => saveEdit(false)}>บันทึก</button>}
        </>}>
        {editEntry && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-slate-50 p-3">
              {editEntry.isHomeroom ? <div className="font-semibold">Home Room</div> : <>
                <div className="font-semibold">{maps.subjects.get(editEntry.subjectId)?.code} {maps.subjects.get(editEntry.subjectId)?.name}</div>
                <div className="text-slate-500">กลุ่ม {(editEntry.groupIds || []).map((g) => groupLabel(maps.groups.get(g))).join(', ')} · ห้อง {maps.rooms.get(editEntry.roomId)?.code || '-'}</div>
              </>}
              <div className="text-slate-500">ครู {maps.teachers.get(editEntry.teacherId)?.fullName}</div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">วัน</label>
                <select className="input" value={editEntry.day} onChange={(e) => setEditEntry({ ...editEntry, day: Number(e.target.value) })}>
                  {DAYS.map((d) => <option key={d.id} value={d.id}>{d.full}</option>)}
                </select>
              </div>
              <div>
                <label className="label">เริ่มคาบ</label>
                <select className="input" value={editEntry.startPeriod} onChange={(e) => setEditEntry({ ...editEntry, startPeriod: Number(e.target.value) })}>
                  {PERIODS.map((p) => <option key={p.id} value={p.id}>{p.id} ({p.label.slice(0, 5)})</option>)}
                </select>
              </div>
              <div>
                <label className="label">จำนวนคาบ</label>
                <input className="input" type="number" min={1} max={11} value={editEntry.duration} onChange={(e) => setEditEntry({ ...editEntry, duration: Number(e.target.value) || 1 })} />
              </div>
              {!editEntry.isHomeroom && (
                <div className="col-span-3">
                  <label className="label">ห้องเรียน</label>
                  <select className="input" value={editEntry.roomId || ''} onChange={(e) => setEditEntry({ ...editEntry, roomId: e.target.value })}>
                    <option value="">-- ไม่ระบุ --</option>
                    {rooms.map((r) => <option key={r.id} value={r.id}>{r.code} {r.name}</option>)}
                  </select>
                </div>
              )}
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={!!editEntry.isLocked} onChange={(e) => setEditEntry({ ...editEntry, isLocked: e.target.checked })} />
              {editEntry.isLocked ? <Lock size={14} /> : <Unlock size={14} />} ล็อกคาบนี้ (คงไว้เมื่อจัดตารางอัตโนมัติใหม่)
            </label>
            <PlacementStatus check={editCheck} />
          </div>
        )}
      </Modal>

      {/* ---------- Add entry modal ---------- */}
      <Modal open={!!adding} title={`เพิ่มคาบ: ${adding ? dayName(adding.day) : ''} คาบ ${adding?.period || ''}`} size="max-w-lg" onClose={() => setAdding(null)}
        footer={adding && <>
          <button className="btn-secondary" onClick={() => setAdding(null)}>ยกเลิก</button>
          {addCheck?.reason
            ? <button className="btn-danger" disabled={!addCandidate} onClick={() => confirm('ยืนยันเพิ่มแม้มีการชน?') && saveAdd(true)}>เพิ่มแม้ชน</button>
            : <button className="btn-primary" disabled={!addCandidate} onClick={() => saveAdd(false)}><Plus size={16} /> เพิ่ม</button>}
        </>}>
        {adding && (
          <div className="space-y-4 text-sm">
            <div>
              <label className="label">รายวิชา / ภาระงานสอน</label>
              <select className="input" value={adding.offeringId} onChange={(e) => {
                const o = offerings.find((x) => x.id === e.target.value)
                setAdding({ ...adding, offeringId: e.target.value, duration: o ? Math.min(remaining(o) || 1, 3) : 1 })
              }}>
                <option value="">-- เลือก --</option>
                {view === 'teacher' && <option value="__homeroom">Home Room</option>}
                {relatedOfferings.map((o) => (
                  <option key={o.id} value={o.id}>
                    {maps.subjects.get(o.subjectId)?.code} {maps.subjects.get(o.subjectId)?.name} [{(o.groupIds || []).map((g) => groupLabel(maps.groups.get(g))).join(',')}] เหลือ {remaining(o)} คาบ
                  </option>
                ))}
              </select>
            </div>
            {adding.offeringId && adding.offeringId !== '__homeroom' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">จำนวนคาบติดกัน</label>
                  <input className="input" type="number" min={1} max={11} value={adding.duration} onChange={(e) => setAdding({ ...adding, duration: e.target.value })} />
                </div>
                <div>
                  <label className="label">เริ่มคาบ</label>
                  <select className="input" value={adding.period} onChange={(e) => setAdding({ ...adding, period: Number(e.target.value) })}>
                    {PERIODS.map((p) => <option key={p.id} value={p.id}>{p.id} ({p.label.slice(0, 5)})</option>)}
                  </select>
                </div>
              </div>
            )}
            {addCandidate && <PlacementStatus check={addCheck} />}
          </div>
        )}
      </Modal>
    </div>
  )
}

function PlacementStatus({ check }) {
  if (!check) return null
  if (check.reason) return <div className="flex items-center gap-2 rounded-lg bg-rose-50 p-2 text-rose-700"><AlertTriangle size={16} /> {check.reason}</div>
  if (check.unavailable) return <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-2 text-amber-700"><AlertTriangle size={16} /> ตรงกับช่วงที่ครูไม่สะดวกสอน {check.unavailable} คาบ (เงื่อนไขรอง)</div>
  return <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-2 text-emerald-700"><CheckCircle2 size={16} /> วางได้ ไม่ชนกับคาบอื่น</div>
}
