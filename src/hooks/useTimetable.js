import { useEffect, useState } from 'react'
import { subscribeDoc } from '../services/db'

export function useTimetable(semesterId) {
  const [state, setState] = useState({ entries: [], updatedAt: null, loading: true })
  useEffect(() => {
    if (!semesterId) return
    setState((s) => ({ ...s, loading: true }))
    return subscribeDoc(`timetables/${semesterId}`, (d) => setState({ entries: d?.entries || [], updatedAt: d?.updatedAt || null, loading: false }))
  }, [semesterId])
  return state
}
