import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import { COLLECTIONS, subscribeCollection, subscribeDoc } from '../services/db'
import { computeMinHours, MAX_HOURS } from '../lib/constants'

const DataContext = createContext(null)

export function DataProvider({ children }) {
  const [data, setData] = useState(() => Object.fromEntries(COLLECTIONS.map((c) => [c, []])))
  const [loaded, setLoaded] = useState(new Set())
  const [institution, setInstitution] = useState(null)
  const [error, setError] = useState(null)
  const [semesterId, setSemesterIdState] = useState(() => localStorage.getItem('semesterId') || '')

  useEffect(() => {
    const unsubs = COLLECTIONS.map((c) => subscribeCollection(c, (items) => {
      setData((prev) => ({ ...prev, [c]: items }))
      setLoaded((prev) => new Set(prev).add(c))
    }, (e) => setError(e.message)))
    unsubs.push(subscribeDoc('settings/institution', setInstitution, (e) => setError(e.message)))
    return () => unsubs.forEach((u) => u())
  }, [])

  // เลือกภาคเรียนเริ่มต้น
  useEffect(() => {
    if (!data.semesters.length) return
    if (!data.semesters.some((s) => s.id === semesterId)) {
      const active = data.semesters.find((s) => s.isActive) || data.semesters[0]
      setSemesterIdState(active.id)
    }
  }, [data.semesters, semesterId])

  const setSemesterId = useCallback((id) => { localStorage.setItem('semesterId', id); setSemesterIdState(id) }, [])

  const value = useMemo(() => {
    const byId = (arr) => new Map(arr.map((x) => [x.id, x]))
    const maps = {
      teachers: byId(data.teachers), subjects: byId(data.subjects), groups: byId(data.groups),
      rooms: byId(data.rooms), departments: byId(data.departments), semesters: byId(data.semesters),
    }
    const offerings = data.offerings.filter((o) => o.semesterId === semesterId)

    const levelsOf = (teacherId) => offerings.filter((o) => o.teacherId === teacherId)
      .map((o) => maps.subjects.get(o.subjectId)?.level).filter(Boolean)
    const minHoursOf = (t) => (t.minHours !== null && t.minHours !== undefined && t.minHours !== ''
      ? Number(t.minHours) : computeMinHours(t.roleType, levelsOf(t.id)))
    const maxHoursOf = (t) => Number(t.maxHours) || MAX_HOURS

    const sortBy = (arr, k) => [...arr].sort((a, b) => String(a[k] ?? '').localeCompare(String(b[k] ?? ''), 'th'))
    return {
      ...data,
      teachers: sortBy(data.teachers, 'code'),
      subjects: sortBy(data.subjects, 'code'),
      groups: sortBy(data.groups, 'code'),
      rooms: sortBy(data.rooms, 'code'),
      semesters: [...data.semesters].sort((a, b) => (a.year - b.year) || (a.term - b.term)),
      allOfferings: data.offerings,
      offerings,
      maps,
      institution,
      semesterId,
      setSemesterId,
      semester: maps.semesters.get(semesterId),
      minHoursOf,
      maxHoursOf,
      loading: loaded.size < COLLECTIONS.length,
      error,
      isEmpty: loaded.size === COLLECTIONS.length && !data.teachers.length && !institution,
    }
  }, [data, institution, semesterId, setSemesterId, loaded, error])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export const useData = () => useContext(DataContext)

export const semesterLabel = (s) => (s ? `${s.term}/${s.year}` : '-')
export const groupLabel = (g) => g?.shortName || g?.name || '-'
