import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Search } from 'lucide-react'
import Modal from './Modal'
import { saveItem, removeItem } from '../services/db'
import { useToast } from './Toast'

/** ช่องกรอกข้อมูลตาม config */
export function Field({ field, value, onChange }) {
  const { type = 'text', options = [], label, required, placeholder } = field
  let input
  if (type === 'select') {
    input = (
      <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} required={required}>
        <option value="">-- เลือก --</option>
        {options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
      </select>
    )
  } else if (type === 'textarea') {
    input = <textarea className="input" rows={3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  } else if (type === 'checkbox') {
    input = <input type="checkbox" className="h-5 w-5" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
  } else {
    input = (
      <input className="input" type={type} value={value ?? ''} placeholder={placeholder} required={required}
        onChange={(e) => onChange(type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />
    )
  }
  return (
    <div className={field.full ? 'sm:col-span-2' : ''}>
      <label className="label">{label}{required && <span className="text-rose-500"> *</span>}</label>
      {input}
      {field.hint && <p className="mt-1 text-xs text-slate-400">{field.hint}</p>}
    </div>
  )
}

/**
 * หน้าจอ CRUD แบบใช้ซ้ำ
 * props: title, collection, items, columns, fields, defaults, searchKeys, canDelete(item) -> string|null, extraActions(item)
 */
export default function CrudPage({ title, description, collection, items, columns, fields, defaults = {}, searchKeys = [], canDelete, extraActions, idFromField, renderExtraForm, onBeforeSave }) {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)

  const filtered = useMemo(() => {
    if (!q) return items
    const s = q.toLowerCase()
    return items.filter((it) => searchKeys.some((k) => String(it[k] ?? '').toLowerCase().includes(s)))
  }, [items, q, searchKeys])

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      let item = { ...editing }
      if (onBeforeSave) item = onBeforeSave(item)
      if (!item.id && idFromField && item[idFromField]) {
        const newId = String(item[idFromField]).trim().replace(/[/\s]+/g, '-')
        if (items.some((x) => x.id === newId)) throw new Error('รหัสนี้มีอยู่แล้ว')
        item.id = newId
      }
      await saveItem(collection, item)
      toast('บันทึกข้อมูลเรียบร้อย')
      setEditing(null)
    } catch (err) {
      toast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const del = async (item) => {
    const reason = canDelete?.(item)
    if (reason) return toast(reason, 'error')
    if (!confirm('ยืนยันการลบข้อมูลนี้?')) return
    try {
      await removeItem(collection, item.id)
      toast('ลบข้อมูลเรียบร้อย')
    } catch (err) { toast(err.message, 'error') }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          {description && <p className="text-sm text-slate-500">{description}</p>}
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder="ค้นหา..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn-primary" onClick={() => setEditing({ ...defaults })}><Plus size={16} /> เพิ่มข้อมูล</button>
        </div>
      </div>

      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead>
            <tr>
              <th className="w-12">#</th>
              {columns.map((c) => <th key={c.key}>{c.label}</th>)}
              <th className="w-32 text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((it, i) => (
              <tr key={it.id}>
                <td className="text-slate-400">{i + 1}</td>
                {columns.map((c) => <td key={c.key}>{c.render ? c.render(it) : it[c.key]}</td>)}
                <td className="whitespace-nowrap text-right">
                  {extraActions?.(it)}
                  <button className="btn-ghost" title="แก้ไข" onClick={() => setEditing({ ...it })}><Pencil size={16} /></button>
                  <button className="btn-ghost text-rose-600" title="ลบ" onClick={() => del(it)}><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr><td colSpan={columns.length + 2} className="py-10 text-center text-slate-400">ไม่มีข้อมูล</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-500">ทั้งหมด {filtered.length} รายการ</p>

      <Modal open={!!editing} title={editing?.id ? `แก้ไข${title.replace('ข้อมูล', '')}` : `เพิ่ม${title.replace('ข้อมูล', '')}`} onClose={() => setEditing(null)}
        footer={<>
          <button className="btn-secondary" onClick={() => setEditing(null)}>ยกเลิก</button>
          <button className="btn-primary" form="crud-form" disabled={saving}>{saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
        </>}>
        {editing && (
          <form id="crud-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <Field key={f.key} field={{ ...f, ...(f.key === idFromField && editing.id ? { hint: 'ไม่สามารถแก้ไขรหัสที่ใช้เป็นคีย์ได้' } : {}) }}
                value={editing[f.key]} onChange={(v) => setEditing((s) => ({ ...s, [f.key]: v }))} />
            ))}
            {renderExtraForm?.(editing, setEditing)}
          </form>
        )}
      </Modal>
    </div>
  )
}
