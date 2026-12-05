import { DAYS, PERIODS, LUNCH_PERIODS } from '../lib/constants'

/** ตารางเลือกวัน/คาบ (คลิกเพื่อสลับ, คลิกหัวแถว/หัวคอลัมน์เพื่อเลือกทั้งแถว/คอลัมน์) */
export default function SlotPicker({ value = [], onChange, homeroom }) {
  const set = new Set(value.map((s) => `${s.day}-${s.period}`))
  const emit = (s) => onChange([...s].map((k) => { const [day, period] = k.split('-').map(Number); return { day, period } }))
  const toggle = (d, p) => { const s = new Set(set); const k = `${d}-${p}`; s.has(k) ? s.delete(k) : s.add(k); emit(s) }
  const toggleMany = (keys) => {
    const s = new Set(set)
    const allOn = keys.every((k) => s.has(k))
    keys.forEach((k) => (allOn ? s.delete(k) : s.add(k)))
    emit(s)
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="border border-slate-200 bg-slate-50 p-1">วัน/คาบ</th>
            {PERIODS.map((p) => (
              <th key={p.id} className={`cursor-pointer border border-slate-200 p-1 hover:bg-indigo-50 ${LUNCH_PERIODS.includes(p.id) ? 'bg-amber-50' : 'bg-slate-50'}`}
                onClick={() => toggleMany(DAYS.map((d) => `${d.id}-${p.id}`))}>
                <div className="font-semibold">{p.id}</div>
                <div className="font-normal text-slate-400">{p.label}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DAYS.map((d) => (
            <tr key={d.id}>
              <th className="cursor-pointer whitespace-nowrap border border-slate-200 bg-slate-50 p-1 hover:bg-indigo-50"
                onClick={() => toggleMany(PERIODS.map((p) => `${d.id}-${p.id}`))}>{d.name}</th>
              {PERIODS.map((p) => {
                const on = set.has(`${d.id}-${p.id}`)
                const isHr = homeroom?.enabled && Number(homeroom.day) === d.id && Number(homeroom.period) === p.id
                return (
                  <td key={p.id} onClick={() => toggle(d.id, p.id)}
                    className={`h-8 cursor-pointer border border-slate-200 text-center transition ${on ? 'bg-rose-500 text-white' : 'hover:bg-rose-100'}`}>
                    {on ? '✕' : isHr ? <span className="text-indigo-600 font-bold">HR</span> : ''}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">
        <span className="mr-1 inline-block h-3 w-3 rounded bg-rose-500 align-middle" /> = ไม่สะดวกสอน (เงื่อนไขรอง: ระบบจะพยายามหลีกเลี่ยง) ·
        คลิกหัวแถว/หัวคอลัมน์เพื่อเลือกทั้งวัน/ทั้งคาบ · <b className="text-indigo-600">HR</b> = คาบ Home Room
      </p>
    </div>
  )
}
