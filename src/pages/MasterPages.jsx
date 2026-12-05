import CrudPage from '../components/CrudPage'
import { useData, semesterLabel } from '../context/DataContext'
import { LEVELS, ROOM_TYPES } from '../lib/constants'

const usedMsg = (n) => `ไม่สามารถลบได้ เนื่องจากถูกใช้งานในภาระงานสอน ${n} รายการ`

export function SubjectsPage() {
  const { subjects, departments, allOfferings, maps } = useData()
  return (
    <CrudPage
      title="ข้อมูลรายวิชา" collection="subjects" items={subjects} searchKeys={['code', 'name', 'level']}
      defaults={{ theory: 1, practice: 2, credit: 2, hours: 3, level: 'ปวช. 1', departmentId: departments[0]?.id || '' }}
      columns={[
        { key: 'code', label: 'รหัสวิชา' },
        { key: 'name', label: 'ชื่อวิชา' },
        { key: 'level', label: 'ระดับชั้น' },
        { key: 'tpn', label: 'ท.-ป.-น.', render: (s) => `${s.theory}-${s.practice}-${s.credit}` },
        { key: 'hours', label: 'ชม./สัปดาห์' },
        { key: 'departmentId', label: 'แผนกวิชา', render: (s) => maps.departments.get(s.departmentId)?.name || '-' },
      ]}
      fields={[
        { key: 'code', label: 'รหัสวิชา', required: true, placeholder: '31901-2005' },
        { key: 'level', label: 'ระดับชั้น', type: 'select', options: LEVELS, required: true },
        { key: 'name', label: 'ชื่อวิชา', required: true, full: true },
        { key: 'theory', label: 'ทฤษฎี (ท.)', type: 'number' },
        { key: 'practice', label: 'ปฏิบัติ (ป.)', type: 'number' },
        { key: 'credit', label: 'หน่วยกิต (น.)', type: 'number' },
        { key: 'hours', label: 'ชั่วโมงเรียน/สัปดาห์ (ชม.)', type: 'number', required: true, hint: 'จำนวนคาบที่ต้องจัดลงตารางต่อกลุ่มเรียน' },
        { key: 'departmentId', label: 'แผนกวิชา', type: 'select', options: departments.map((d) => ({ value: d.id, label: d.name })) },
      ]}
      canDelete={(s) => { const n = allOfferings.filter((o) => o.subjectId === s.id).length; return n ? usedMsg(n) : null }}
    />
  )
}

export function GroupsPage() {
  const { groups, departments, teachers, allOfferings, maps } = useData()
  return (
    <CrudPage
      title="ข้อมูลกลุ่มเรียน" collection="groups" items={groups} searchKeys={['code', 'name', 'shortName', 'level']} idFromField="code"
      defaults={{ level: 'ปวช. 1', studentCount: 0, departmentId: departments[0]?.id || '' }}
      columns={[
        { key: 'code', label: 'รหัสกลุ่มเรียน' },
        { key: 'name', label: 'ชื่อกลุ่มเรียน' },
        { key: 'shortName', label: 'ชื่อย่อ' },
        { key: 'level', label: 'ระดับชั้น' },
        { key: 'studentCount', label: 'จำนวนนักเรียน' },
        { key: 'advisor', label: 'ครูที่ปรึกษา', render: (g) => maps.teachers.get(g.advisorTeacherId)?.fullName || '-' },
      ]}
      fields={[
        { key: 'code', label: 'รหัสกลุ่มเรียน', required: true, placeholder: '693190101' },
        { key: 'shortName', label: 'ชื่อย่อกลุ่มเรียน', required: true, placeholder: 'สIT.1/1' },
        { key: 'name', label: 'ชื่อกลุ่มเรียน', required: true, full: true },
        { key: 'level', label: 'ระดับชั้น', type: 'select', options: LEVELS, required: true },
        { key: 'studentCount', label: 'จำนวนนักเรียน', type: 'number' },
        { key: 'departmentId', label: 'แผนกวิชา', type: 'select', options: departments.map((d) => ({ value: d.id, label: d.name })) },
        { key: 'advisorTeacherId', label: 'ครูที่ปรึกษา', type: 'select', options: teachers.map((t) => ({ value: t.id, label: t.fullName })) },
      ]}
      canDelete={(g) => { const n = allOfferings.filter((o) => o.groupIds?.includes(g.id)).length; return n ? usedMsg(n) : null }}
    />
  )
}

export function RoomsPage() {
  const { rooms, departments, allOfferings, maps } = useData()
  return (
    <CrudPage
      title="ข้อมูลห้องเรียน" collection="rooms" items={rooms} searchKeys={['code', 'name', 'type']} idFromField="code"
      defaults={{ type: 'ปฏิบัติการ', capacity: 40, departmentId: departments[0]?.id || '' }}
      columns={[
        { key: 'code', label: 'รหัสห้อง' },
        { key: 'name', label: 'ชื่อห้อง' },
        { key: 'type', label: 'ประเภท' },
        { key: 'capacity', label: 'ความจุ' },
        { key: 'departmentId', label: 'แผนกวิชา', render: (r) => maps.departments.get(r.departmentId)?.name || '-' },
      ]}
      fields={[
        { key: 'code', label: 'รหัสห้อง', required: true, placeholder: 'IT4' },
        { key: 'type', label: 'ประเภทห้อง', type: 'select', options: ROOM_TYPES },
        { key: 'name', label: 'ชื่อห้อง', required: true, full: true },
        { key: 'capacity', label: 'ความจุ (คน)', type: 'number' },
        { key: 'departmentId', label: 'แผนกวิชา', type: 'select', options: departments.map((d) => ({ value: d.id, label: d.name })) },
      ]}
      canDelete={(r) => { const n = allOfferings.filter((o) => o.roomId === r.id).length; return n ? usedMsg(n) : null }}
    />
  )
}

export function DepartmentsPage() {
  const { departments, teachers, subjects } = useData()
  return (
    <CrudPage
      title="ข้อมูลแผนกวิชา" collection="departments" items={departments} searchKeys={['code', 'name']} idFromField="code"
      columns={[
        { key: 'code', label: 'รหัสแผนกวิชา' },
        { key: 'name', label: 'ชื่อแผนกวิชา' },
        { key: 'count', label: 'จำนวนครู', render: (d) => teachers.filter((t) => t.departmentId === d.id).length },
      ]}
      fields={[
        { key: 'code', label: 'รหัสแผนกวิชา', required: true, placeholder: '901' },
        { key: 'name', label: 'ชื่อแผนกวิชา', required: true },
      ]}
      canDelete={(d) => (teachers.some((t) => t.departmentId === d.id) || subjects.some((s) => s.departmentId === d.id)
        ? 'ไม่สามารถลบได้ เนื่องจากมีครูหรือรายวิชาอยู่ในแผนกนี้' : null)}
    />
  )
}

export function SemestersPage() {
  const { semesters, allOfferings, setSemesterId } = useData()
  return (
    <CrudPage
      title="ข้อมูลภาคเรียน" collection="semesters" items={semesters} searchKeys={['term', 'year']}
      defaults={{ term: 1, year: new Date().getFullYear() + 543, isActive: false }}
      onBeforeSave={(s) => ({ ...s, term: Number(s.term), year: Number(s.year), id: s.id || `${s.term}-${s.year}` })}
      columns={[
        { key: 'label', label: 'ภาคเรียน', render: (s) => semesterLabel(s) },
        { key: 'term', label: 'ภาคเรียนที่' },
        { key: 'year', label: 'ปีการศึกษา' },
        { key: 'isActive', label: 'ภาคเรียนปัจจุบัน', render: (s) => (s.isActive ? <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">ปัจจุบัน</span> : '') },
        { key: 'count', label: 'ภาระงานสอน', render: (s) => `${allOfferings.filter((o) => o.semesterId === s.id).length} รายการ` },
      ]}
      fields={[
        { key: 'term', label: 'ภาคเรียนที่', type: 'select', options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3 (ฤดูร้อน)' }], required: true },
        { key: 'year', label: 'ปีการศึกษา (พ.ศ.)', type: 'number', required: true },
        { key: 'isActive', label: 'ตั้งเป็นภาคเรียนปัจจุบัน', type: 'checkbox' },
      ]}
      extraActions={(s) => <button className="btn-ghost text-indigo-600" onClick={() => setSemesterId(s.id)}>เลือก</button>}
      canDelete={(s) => { const n = allOfferings.filter((o) => o.semesterId === s.id).length; return n ? usedMsg(n) : null }}
    />
  )
}
