import { useState } from 'react'
import { CalendarX2 } from 'lucide-react'
import CrudPage from '../components/CrudPage'
import Modal from '../components/Modal'
import SlotPicker from '../components/SlotPicker'
import { useData, groupLabel } from '../context/DataContext'
import { ROLE_TYPES, DAYS, PERIODS, MAX_HOURS } from '../lib/constants'
import { saveItem } from '../services/db'
import { useToast } from '../components/Toast'

export default function TeachersPage() {
  const { teachers, departments, groups, allOfferings, offerings, maps, minHoursOf, maxHoursOf } = useData()
  const toast = useToast()
  const [constraintOf, setConstraintOf] = useState(null)

  const hoursOf = (t) => offerings.filter((o) => o.teacherId === t.id).reduce((s, o) => s + Number(o.hoursPerWeek || 0), 0)
    + (t.homeroom?.enabled ? 1 : 0)

  const saveConstraints = async () => {
    try {
      await saveItem('teachers', { id: constraintOf.id, unavailableSlots: constraintOf.unavailableSlots || [], homeroom: constraintOf.homeroom })
      toast('บันทึกเงื่อนไขเรียบร้อย')
      setConstraintOf(null)
    } catch (e) { toast(e.message, 'error') }
  }

  const hr = constraintOf?.homeroom || { enabled: false, day: 1, period: 1, groupId: '' }
  const setHr = (patch) => setConstraintOf((s) => ({ ...s, homeroom: { ...hr, ...patch } }))

  return (
    <>
      <CrudPage
        title="ข้อมูลครู" collection="teachers" items={teachers} searchKeys={['code', 'fullName', 'position']} idFromField="code"
        defaults={{ roleType: 'normal', departmentId: departments[0]?.id || '', minHours: '', maxHours: MAX_HOURS, unavailableSlots: [], homeroom: { enabled: false, day: 1, period: 1, groupId: '' } }}
        onBeforeSave={(t) => ({ ...t, minHours: t.minHours === '' || t.minHours === undefined ? null : Number(t.minHours), maxHours: Number(t.maxHours) || MAX_HOURS })}
        columns={[
          { key: 'code', label: 'รหัส' },
          { key: 'fullName', label: 'ชื่อ-สกุล' },
          { key: 'education', label: 'วุฒิการศึกษา' },
          { key: 'position', label: 'ตำแหน่ง / หน้าที่พิเศษ', render: (t) => t.position || '-' },
          {
            key: 'load', label: 'คาบสอน (ขั้นต่ำ-สูงสุด)', render: (t) => {
              const h = hoursOf(t); const min = minHoursOf(t); const max = maxHoursOf(t)
              const ok = h >= min && h <= max
              return <span className={`rounded px-2 py-0.5 text-xs font-medium ${ok ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{h} ({min}-{max})</span>
            },
          },
          {
            key: 'cons', label: 'เงื่อนไข', render: (t) => (
              <div className="flex flex-wrap gap-1 text-xs">
                {t.unavailableSlots?.length > 0 && <span className="rounded bg-rose-100 px-2 py-0.5 text-rose-700">งดสอน {t.unavailableSlots.length} คาบ</span>}
                {t.homeroom?.enabled && <span className="rounded bg-indigo-100 px-2 py-0.5 text-indigo-700">HR {DAYS.find((d) => d.id === Number(t.homeroom.day))?.name} คาบ {t.homeroom.period}</span>}
              </div>
            ),
          },
        ]}
        fields={[
          { key: 'code', label: 'รหัสครู', required: true, placeholder: '901001' },
          { key: 'fullName', label: 'ชื่อ-สกุล', required: true },
          { key: 'education', label: 'วุฒิการศึกษา' },
          { key: 'position', label: 'ตำแหน่ง / หน้าที่พิเศษ' },
          { key: 'roleType', label: 'ประเภทตำแหน่ง (ใช้คำนวณชั่วโมงขั้นต่ำ)', type: 'select', options: ROLE_TYPES.map((r) => ({ value: r.id, label: r.name })) },
          { key: 'departmentId', label: 'แผนกวิชา', type: 'select', options: departments.map((d) => ({ value: d.id, label: d.name })) },
          { key: 'minHours', label: 'คาบสอนขั้นต่ำ/สัปดาห์', type: 'number', hint: 'เว้นว่าง = คำนวณอัตโนมัติตามเกณฑ์ขั้นต่ำ (ครูปกติ ปวช.18/ปวส.15, หน.งาน/หน.แผนก ปวช.12/ปวส.10)' },
          { key: 'maxHours', label: 'คาบสอนสูงสุด/สัปดาห์', type: 'number', hint: 'ค่าเริ่มต้น 50 คาบ' },
        ]}
        extraActions={(t) => (
          <button className="btn-ghost text-indigo-600" title="ตั้งค่าวันไม่สะดวกสอน / Home Room"
            onClick={() => setConstraintOf({ ...t, unavailableSlots: t.unavailableSlots || [], homeroom: t.homeroom || { enabled: false, day: 1, period: 1, groupId: '' } })}>
            <CalendarX2 size={16} />
          </button>
        )}
        canDelete={(t) => { const n = allOfferings.filter((o) => o.teacherId === t.id).length; return n ? `ไม่สามารถลบได้ เนื่องจากมีภาระงานสอน ${n} รายการ` : null }}
      />

      <Modal open={!!constraintOf} size="max-w-5xl" title={`เงื่อนไขการสอน: ${constraintOf?.fullName || ''}`} onClose={() => setConstraintOf(null)}
        footer={<>
          <button className="btn-secondary" onClick={() => setConstraintOf(null)}>ยกเลิก</button>
          <button className="btn-primary" onClick={saveConstraints}>บันทึก</button>
        </>}>
        {constraintOf && (
          <div className="space-y-6">
            <section>
              <h4 className="mb-2 font-semibold">1. วัน/คาบที่ไม่สะดวกสอน</h4>
              <SlotPicker value={constraintOf.unavailableSlots} homeroom={hr}
                onChange={(v) => setConstraintOf((s) => ({ ...s, unavailableSlots: v }))} />
            </section>
            <section>
              <h4 className="mb-2 font-semibold">2. คาบ Home Room (1 คาบ/สัปดาห์)</h4>
              <label className="mb-3 flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={!!hr.enabled} onChange={(e) => setHr({ enabled: e.target.checked })} />
                ครูท่านนี้ทำหน้าที่ Home Room
              </label>
              {hr.enabled && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">วัน</label>
                    <select className="input" value={hr.day} onChange={(e) => setHr({ day: Number(e.target.value) })}>
                      {DAYS.map((d) => <option key={d.id} value={d.id}>{d.full}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">คาบ</label>
                    <select className="input" value={hr.period} onChange={(e) => setHr({ period: Number(e.target.value) })}>
                      {PERIODS.map((p) => <option key={p.id} value={p.id}>คาบ {p.id} ({p.label})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">กลุ่มเรียน (ที่ปรึกษา)</label>
                    <select className="input" value={hr.groupId || ''} onChange={(e) => setHr({ groupId: e.target.value })}>
                      <option value="">-- ไม่ระบุ --</option>
                      {groups.map((g) => <option key={g.id} value={g.id}>{groupLabel(g)} {maps.teachers.get(g.advisorTeacherId) ? `(ที่ปรึกษา: ${maps.teachers.get(g.advisorTeacherId).fullName})` : ''}</option>)}
                    </select>
                  </div>
                </div>
              )}
              <p className="mt-2 text-xs text-slate-500">Home Room เป็นเงื่อนไขรอง: ระบบจะล็อกคาบนี้ไว้ก่อนจัดวิชาอื่น หากชนกับคาบที่ล็อกไว้จะแจ้งเตือนในรายงาน</p>
            </section>
          </div>
        )}
      </Modal>
    </>
  )
}
