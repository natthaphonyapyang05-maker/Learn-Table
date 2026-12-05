import {
  collection, doc, onSnapshot, setDoc, addDoc, deleteDoc, writeBatch, getDoc, serverTimestamp,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import {
  SEED_INSTITUTION, SEED_DEPARTMENTS, SEED_SEMESTERS, SEED_TEACHERS, SEED_GROUPS, SEED_ROOMS,
  SEED_ACTIVE_SEMESTER, buildSeedSubjectsAndOfferings,
} from '../lib/seedData'

export const COLLECTIONS = ['teachers', 'subjects', 'groups', 'rooms', 'departments', 'semesters', 'offerings']

export function subscribeCollection(name, cb, onError) {
  return onSnapshot(collection(db, name), (snap) => {
    cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
  }, onError)
}

export function subscribeDoc(path, cb, onError) {
  return onSnapshot(doc(db, ...path.split('/')), (snap) => cb(snap.exists() ? { id: snap.id, ...snap.data() } : null), onError)
}

const clean = (obj) => JSON.parse(JSON.stringify(obj, (k, v) => (v === undefined ? null : v)))

export async function saveItem(col, item) {
  const { id, ...data } = item
  if (id) {
    await setDoc(doc(db, col, id), clean(data), { merge: true })
    return id
  }
  const ref = await addDoc(collection(db, col), clean(data))
  return ref.id
}

export const removeItem = (col, id) => deleteDoc(doc(db, col, id))

export const saveInstitution = (data) => setDoc(doc(db, 'settings', 'institution'), clean(data), { merge: true })

export const saveTimetable = (semesterId, entries) =>
  setDoc(doc(db, 'timetables', semesterId), { entries: clean(entries), updatedAt: serverTimestamp() })

export async function isDatabaseEmpty() {
  const snap = await getDoc(doc(db, 'settings', 'institution'))
  return !snap.exists()
}

/** นำเข้าข้อมูลตั้งต้นจากไฟล์ Excel (เขียนทับเอกสารที่มี id เดียวกัน) */
export async function seedDatabase() {
  const { subjects, offerings } = buildSeedSubjectsAndOfferings(SEED_ACTIVE_SEMESTER)
  const ops = [
    ['settings', [{ id: 'institution', ...SEED_INSTITUTION }]],
    ['departments', SEED_DEPARTMENTS],
    ['semesters', SEED_SEMESTERS.map((s) => ({ ...s, isActive: s.id === SEED_ACTIVE_SEMESTER }))],
    ['teachers', SEED_TEACHERS],
    ['groups', SEED_GROUPS],
    ['rooms', SEED_ROOMS],
    ['subjects', subjects],
    ['offerings', offerings],
  ]
  let batch = writeBatch(db)
  let n = 0
  for (const [col, items] of ops) {
    for (const { id, ...data } of items) {
      batch.set(doc(db, col, id), clean(data))
      if (++n % 400 === 0) { await batch.commit(); batch = writeBatch(db) }
    }
  }
  await batch.commit()
  return n
}
