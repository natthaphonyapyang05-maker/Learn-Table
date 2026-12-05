import { NavLink } from 'react-router-dom'
import { useState } from 'react'
import {
  LayoutDashboard, Users, BookOpen, UsersRound, DoorOpen, Building2, CalendarRange, School,
  ClipboardList, CalendarDays, Menu, Loader2, AlertTriangle,
} from 'lucide-react'
import { useData, semesterLabel } from '../context/DataContext'

const NAV = [
  { to: '/', label: 'ภาพรวม', icon: LayoutDashboard },
  { section: 'จัดตารางสอน' },
  { to: '/assignments', label: 'ภาระงานสอน', icon: ClipboardList },
  { to: '/timetable', label: 'ตารางสอน', icon: CalendarDays },
  { section: 'ข้อมูลพื้นฐาน' },
  { to: '/teachers', label: 'ข้อมูลครู', icon: Users },
  { to: '/subjects', label: 'ข้อมูลรายวิชา', icon: BookOpen },
  { to: '/groups', label: 'ข้อมูลกลุ่มเรียน', icon: UsersRound },
  { to: '/rooms', label: 'ข้อมูลห้องเรียน', icon: DoorOpen },
  { to: '/departments', label: 'ข้อมูลแผนกวิชา', icon: Building2 },
  { to: '/semesters', label: 'ข้อมูลภาคเรียน', icon: CalendarRange },
  { to: '/institution', label: 'ข้อมูลสถานศึกษา', icon: School },
]

export default function Layout({ children }) {
  const { semesters, semesterId, setSemesterId, institution, loading, error } = useData()
  const [open, setOpen] = useState(false)

  return (
    <div className="flex min-h-screen">
      <aside className={`no-print fixed inset-y-0 left-0 z-40 w-64 transform bg-slate-900 text-slate-200 transition lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-2 border-b border-slate-800 px-5 py-4">
          <CalendarDays className="text-indigo-400" />
          <div>
            <div className="font-bold text-white">Learn-Table</div>
            <div className="text-xs text-slate-400">{institution?.name || 'ระบบจัดตารางสอน'}</div>
          </div>
        </div>
        <nav className="space-y-0.5 p-3">
          {NAV.map((n, i) => n.section ? (
            <div key={i} className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">{n.section}</div>
          ) : (
            <NavLink key={n.to} to={n.to} end onClick={() => setOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'}`}>
              <n.icon size={18} /> {n.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      {open && <div className="no-print fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur">
          <button className="btn-ghost lg:hidden" onClick={() => setOpen(true)}><Menu /></button>
          <div className="flex-1" />
          {loading && <span className="flex items-center gap-1 text-sm text-slate-500"><Loader2 className="animate-spin" size={16} /> กำลังโหลด...</span>}
          <label className="text-sm text-slate-500">ภาคเรียน</label>
          <select className="input w-36" value={semesterId} onChange={(e) => setSemesterId(e.target.value)}>
            {semesters.map((s) => <option key={s.id} value={s.id}>{semesterLabel(s)}</option>)}
          </select>
        </header>
        {error && (
          <div className="no-print m-4 flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 ring-1 ring-rose-200">
            <AlertTriangle size={18} /> เชื่อมต่อ Firebase ไม่สำเร็จ: {error}
          </div>
        )}
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  )
}
