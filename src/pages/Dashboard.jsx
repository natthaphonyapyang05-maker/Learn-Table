import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Users, BookOpen, UsersRound, DoorOpen, ClipboardList, Database, CalendarDays, CheckCircle2, AlertTriangle } from 'lucide-react'
import { useData, semesterLabel } from '../context/DataContext'
import { seedDatabase } from '../services/db'
import { useToast } from '../components/Toast'
import { useTimetable } from '../hooks/useTimetable'

export default function Dashboard() {
  const d = useData()
  const toast = useToast()
  const [seeding, setSeeding] = useState(false)
  const { entries } = useTimetable(d.semesterId)

  const seed = async () => {
    if (!d.isEmpty && !confirm('ระบบจะนำเข้าข้อมูลตั้งต้นจากไฟล์ Excel และเขียนทับรายการที่มีรหัสเดียวกัน ต้องการดำเนินการต่อหรือไม่?')) return
    setSeeding(true)
    try {
      const n = await seedDatabase()
      toast(`นำเข้าข้อมูลเรียบร้อย ${n} รายการ`)
    } catch (e) { toast(e.message, 'error') } finally { setSeeding(false) }
  }

  const stats = [
    { label: 'ครู', value: d.teachers.length, icon: Users, to: '/teachers', color: 'bg-indigo-500' },
    { label: 'รายวิชา', value: d.subjects.length, icon: BookOpen, to: '/subjects', color: 'bg-sky-500' },
    { label: 'กลุ่มเรียน', value: d.groups.length, icon: UsersRound, to: '/groups', color: 'bg-emerald-500' },
    { label: 'ห้องเรียน', value: d.rooms.length, icon: DoorOpen, to: '/rooms', color: 'bg-amber-500' },
    { label: 'ภาระงานสอน', value: d.offerings.length, icon: ClipboardList, to: '/assignments', color: 'bg-fuchsia-500' },
  ]

  const loads = d.teachers.map((t) => {
    const planned = d.offerings.filter((o) => o.teacherId === t.id).reduce((s, o) => s + Number(o.hoursPerWeek || 0), 0) + (t.homeroom?.enabled ? 1 : 0)
    const scheduled = entries.filter((e) => e.teacherId === t.id).reduce((s, e) => s + e.duration, 0)
    return { t, planned, scheduled, min: d.minHoursOf(t), max: d.maxHoursOf(t) }
  })
  const totalNeeded = d.offerings.reduce((s, o) => s + Number(o.hoursPerWeek || 0), 0)
  const totalScheduled = entries.filter((e) => e.offeringId).reduce((s, e) => s + e.duration, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">ภาพรวมระบบจัดตารางสอน</h1>
          <p className="text-slate-500">{d.institution?.name || '-'} · ภาคเรียน {semesterLabel(d.semester)}</p>
        </div>
        <button className="btn-secondary" onClick={seed} disabled={seeding}>
          <Database size={16} /> {seeding ? 'กำลังนำเข้า...' : 'นำเข้าข้อมูลตั้งต้นจาก Excel'}
        </button>
      </div>

      {d.isEmpty && (
        <div className="card flex flex-col items-center gap-3 border-2 border-dashed border-indigo-200 py-10 text-center">
          <Database className="text-indigo-500" size={40} />
          <div className="text-lg font-semibold">ยังไม่มีข้อมูลในฐานข้อมูล</div>
          <p className="text-slate-500">กดปุ่มด้านล่างเพื่อนำเข้าข้อมูลครู รายวิชา กลุ่มเรียน และภาระงานสอนจากไฟล์ Excel ตัวอย่าง</p>
          <button className="btn-primary" onClick={seed} disabled={seeding}>{seeding ? 'กำลังนำเข้า...' : 'นำเข้าข้อมูลตั้งต้น'}</button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.label} to={s.to} className="card flex items-center gap-3 transition hover:shadow-md">
            <div className={`rounded-lg p-2.5 text-white ${s.color}`}><s.icon size={22} /></div>
            <div>
              <div className="text-2xl font-bold">{s.value}</div>
              <div className="text-sm text-slate-500">{s.label}</div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="mb-3 font-semibold">ภาระงานสอนของครู (คาบ/สัปดาห์)</h2>
          <div className="space-y-2.5">
            {loads.map(({ t, planned, scheduled, min, max }) => {
              const ok = planned >= min && planned <= max
              return (
                <div key={t.id} className="text-sm">
                  <div className="mb-1 flex justify-between">
                    <span>{t.fullName}</span>
                    <span className={ok ? 'text-emerald-600' : 'text-amber-600'}>
                      {planned} คาบ (เกณฑ์ {min}-{max}) {ok ? '' : planned < min ? '· ต่ำกว่าเกณฑ์' : '· เกินเกณฑ์'}
                    </span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-slate-100">
                    <div className={`absolute h-2.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${Math.min(100, (planned / max) * 100)}%` }} />
                    <div className="absolute top-[-2px] h-3.5 w-0.5 bg-slate-500" style={{ left: `${(min / max) * 100}%` }} title={`ขั้นต่ำ ${min}`} />
                  </div>
                  {entries.length > 0 && <div className="mt-0.5 text-xs text-slate-400">จัดลงตารางแล้ว {scheduled} คาบ</div>}
                </div>
              )
            })}
          </div>
        </div>
        <div className="card space-y-3">
          <h2 className="font-semibold">สถานะตารางสอน</h2>
          <div className="flex items-center gap-2 text-sm">
            {totalScheduled === totalNeeded && totalNeeded > 0
              ? <><CheckCircle2 className="text-emerald-500" size={18} /> จัดครบทุกคาบแล้ว</>
              : <><AlertTriangle className="text-amber-500" size={18} /> จัดแล้ว {totalScheduled}/{totalNeeded} คาบ</>}
          </div>
          <div className="h-3 rounded-full bg-slate-100">
            <div className="h-3 rounded-full bg-indigo-500" style={{ width: `${totalNeeded ? (totalScheduled / totalNeeded) * 100 : 0}%` }} />
          </div>
          <Link to="/timetable" className="btn-primary w-full justify-center"><CalendarDays size={16} /> ไปหน้าจัดตารางสอน</Link>
          <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
            <b>โครงสร้างเวลาเรียน:</b> จันทร์–ศุกร์ · 11 คาบ/วัน (08:30–19:30) · พักกลางวันคาบ 4 หรือ 5 · ครูสอน {`ขั้นต่ำตามเกณฑ์`}–50 คาบ/สัปดาห์
          </div>
        </div>
      </div>
    </div>
  )
}
