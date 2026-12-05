import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { useData } from '../context/DataContext'
import { saveInstitution } from '../services/db'
import { useToast } from '../components/Toast'

const EMPTY = { name: '', logoUrl: '', address: '', signatories: Array.from({ length: 4 }, () => ({ name: '', position: '' })) }

export default function InstitutionPage() {
  const { institution } = useData()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (institution) {
      const sig = [...(institution.signatories || [])]
      while (sig.length < 4) sig.push({ name: '', position: '' })
      setForm({ ...EMPTY, ...institution, signatories: sig })
    }
  }, [institution])

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const { id, ...data } = form
      await saveInstitution(data)
      toast('บันทึกข้อมูลสถานศึกษาเรียบร้อย')
    } catch (err) { toast(err.message, 'error') } finally { setSaving(false) }
  }

  const setSig = (i, patch) => setForm((f) => ({ ...f, signatories: f.signatories.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))

  return (
    <form onSubmit={submit} className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold">ข้อมูลสถานศึกษา</h1>
      <div className="card grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">ชื่อสถานศึกษา *</label>
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">ที่อยู่</label>
          <input className="input" value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">URL โลโก้ (ใช้แสดงบนหัวกระดาษตารางสอน)</label>
          <div className="flex items-center gap-3">
            <input className="input" placeholder="https://..." value={form.logoUrl || ''} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} />
            {form.logoUrl && <img src={form.logoUrl} alt="logo" className="h-12 w-12 object-contain" />}
          </div>
        </div>
      </div>
      <div className="card">
        <h2 className="mb-3 font-semibold">ผู้ลงนามท้ายตารางสอน (4 ตำแหน่ง)</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {form.signatories.map((s, i) => (
            <div key={i} className="space-y-2 rounded-lg bg-slate-50 p-3">
              <div className="text-xs font-semibold text-slate-500">ผู้ลงนามที่ {i + 1}</div>
              <input className="input" placeholder="ชื่อ-สกุล" value={s.name} onChange={(e) => setSig(i, { name: e.target.value })} />
              <input className="input" placeholder="ตำแหน่ง" value={s.position} onChange={(e) => setSig(i, { position: e.target.value })} />
            </div>
          ))}
        </div>
      </div>
      <button className="btn-primary" disabled={saving}><Save size={16} /> {saving ? 'กำลังบันทึก...' : 'บันทึก'}</button>
    </form>
  )
}
