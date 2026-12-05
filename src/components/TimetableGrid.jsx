import { DAYS, PERIODS, LUNCH_PERIODS } from '../lib/constants'
import { buildDayCells, entryLines } from '../lib/timetableUtils'
import { Lock } from 'lucide-react'

const COLORS = ['bg-indigo-50 ring-indigo-200', 'bg-sky-50 ring-sky-200', 'bg-emerald-50 ring-emerald-200', 'bg-amber-50 ring-amber-200',
  'bg-fuchsia-50 ring-fuchsia-200', 'bg-teal-50 ring-teal-200', 'bg-orange-50 ring-orange-200', 'bg-lime-50 ring-lime-200']
const colorOf = (id = '') => COLORS[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % COLORS.length]

/**
 * ตารางสอนแบบ interactive / สำหรับพิมพ์
 * props: entries (ของ target), view, maps, onCellClick(day, period), onEntryClick(entry), conflictIds, printMode, unavailable(Set "d-p")
 */
export default function TimetableGrid({ entries, view, maps, onCellClick, onEntryClick, conflictIds = new Set(), printMode = false, unavailable }) {
  const border = printMode ? 'border border-black' : 'border border-slate-200'
  return (
    <div className={printMode ? '' : 'overflow-x-auto'}>
      <table className={`w-full table-fixed border-collapse ${printMode ? 'text-[10px]' : 'text-xs'}`}>
        <colgroup>
          <col style={{ width: printMode ? '62px' : '80px' }} />
          <col style={{ width: printMode ? '34px' : '44px' }} />
          {PERIODS.map((p) => <col key={p.id} />)}
        </colgroup>
        <thead>
          <tr>
            <th className={`${border} bg-slate-50 p-1`}>เวลา</th>
            <th className={`${border} bg-slate-50 p-1 text-[9px] font-normal`}>08:00-08:30</th>
            {PERIODS.map((p) => <th key={p.id} className={`${border} p-1 text-[9px] font-normal ${LUNCH_PERIODS.includes(p.id) ? 'bg-amber-50' : 'bg-slate-50'}`}>{p.label}</th>)}
          </tr>
          <tr>
            <th className={`${border} bg-slate-50 p-1`}>วัน/คาบ</th>
            <th className={`${border} bg-slate-50 p-1 text-[9px] font-normal`}>&nbsp;</th>
            {PERIODS.map((p) => <th key={p.id} className={`${border} p-1 ${LUNCH_PERIODS.includes(p.id) ? 'bg-amber-50' : 'bg-slate-50'}`}>{p.id}</th>)}
          </tr>
        </thead>
        <tbody>
          {DAYS.map((d, di) => {
            const cells = buildDayCells(entries.filter((e) => e.day === d.id))
            return (
              <tr key={d.id} className={printMode ? 'h-14' : 'h-16'}>
                <th className={`${border} bg-slate-50 p-1 font-semibold`}>{d.full}</th>
                {di === 0 && (
                  <td rowSpan={DAYS.length} className={`${border} bg-slate-50 p-0 text-center`}>
                    <div className="mx-auto whitespace-nowrap text-[10px] [writing-mode:vertical-rl] rotate-180">กิจกรรมหน้าเสาธง</div>
                  </td>
                )}
                {cells.map((c) => {
                  if (!c.entries) {
                    const un = unavailable?.has(`${d.id}-${c.start}`)
                    return (
                      <td key={c.start} onClick={() => onCellClick?.(d.id, c.start)}
                        className={`${border} ${!printMode && onCellClick ? 'cursor-pointer hover:bg-indigo-50' : ''} ${un && !printMode ? 'bg-[repeating-linear-gradient(45deg,#fff1f2,#fff1f2_4px,#fff_4px,#fff_8px)]' : ''} ${LUNCH_PERIODS.includes(c.start) && !printMode ? 'bg-amber-50/40' : ''}`} />
                    )
                  }
                  return (
                    <td key={c.start} colSpan={c.span} className={`${border} p-0.5 align-top`}>
                      <div className="flex h-full flex-col gap-0.5">
                        {c.entries.map((e) => {
                          const l = entryLines(e, view, maps)
                          const conflict = conflictIds.has(e.id)
                          return (
                            <div key={e.id} onClick={() => onEntryClick?.(e)}
                              className={`relative flex-1 rounded px-1 py-0.5 text-center leading-tight ${printMode ? '' : `ring-1 ${e.isHomeroom ? 'bg-violet-100 ring-violet-300' : colorOf(e.subjectId)} cursor-pointer hover:shadow`} ${conflict && !printMode ? '!bg-rose-100 !ring-2 !ring-rose-500' : ''}`}>
                              {e.isLocked && !printMode && <Lock size={10} className="absolute right-0.5 top-0.5 text-slate-500" />}
                              <div className="font-semibold">{l.title}</div>
                              {!printMode && l.name && c.span > 1 && <div className="truncate text-[10px] text-slate-500" title={l.name}>{l.name}</div>}
                              <div className="text-[10px]">{l.sub}</div>
                            </div>
                          )
                        })}
                      </div>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
