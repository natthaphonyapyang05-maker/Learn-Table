// ทดสอบอัลกอริทึมจัดตารางด้วยข้อมูลจาก Excel: node scripts/test-scheduler.mjs
import { generateTimetable, validateTimetable } from '../src/lib/scheduler.js'
import { buildSeedSubjectsAndOfferings, SEED_TEACHERS, SEED_GROUPS } from '../src/lib/seedData.js'
import { computeMinHours } from '../src/lib/constants.js'

const { subjects, offerings } = buildSeedSubjectsAndOfferings()
const teachers = SEED_TEACHERS.map((t) => ({ ...t }))
// ตัวอย่าง soft constraints
teachers[1].unavailableSlots = [{ day: 1, period: 1 }, { day: 1, period: 2 }, { day: 1, period: 3 }]
teachers[2].homeroom = { enabled: true, day: 3, period: 8, groupId: '693190101' }

const subjMap = new Map(subjects.map((s) => [s.id, s]))
const computeMin = (t) => {
  const levels = offerings.filter((o) => o.teacherId === t.id).map((o) => subjMap.get(o.subjectId)?.level)
  return t.minHours ?? computeMinHours(t.roleType, levels)
}

console.time('generate')
const res = generateTimetable({ offerings, teachers, attempts: 80, seed: 42 })
console.timeEnd('generate')
const v = validateTimetable({ entries: res.entries, offerings, teachers, groups: SEED_GROUPS, computeMin })
console.log('offerings:', offerings.length, 'entries:', res.entries.length)
console.log('unscheduled blocks:', res.unscheduled.length, 'homeroom failed:', res.homeroomFailed.length)
console.log('hard violations:', v.hard.length, v.hard.slice(0, 5))
console.log('soft violations:', v.soft.length, v.soft)
console.log('loads:', v.loads.map((l) => `${l.teacherId}:${l.hours}(${l.min}-${l.max})${l.ok ? '' : ' !'}`).join(' '))
if (v.hard.length) process.exit(1)
