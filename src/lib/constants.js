// ค่าคงที่ของโครงสร้างเวลาเรียน
export const DAYS = [
  { id: 1, name: 'จันทร์', full: 'วันจันทร์' },
  { id: 2, name: 'อังคาร', full: 'วันอังคาร' },
  { id: 3, name: 'พุธ', full: 'วันพุธ' },
  { id: 4, name: 'พฤหัสบดี', full: 'วันพฤหัสบดี' },
  { id: 5, name: 'ศุกร์', full: 'วันศุกร์' },
]

export const PERIOD_COUNT = 11
export const LUNCH_PERIODS = [4, 5]

export const PERIODS = Array.from({ length: PERIOD_COUNT }, (_, i) => {
  const startH = 8 + i
  const pad = (n) => String(n).padStart(2, '0')
  return { id: i + 1, label: `${pad(startH)}:30-${pad(startH + 1)}:30` }
})

export const LEVELS = ['ปวช. 1', 'ปวช. 2', 'ปวช. 3', 'ปวส. 1', 'ปวส. 2']

export const ROLE_TYPES = [
  { id: 'normal', name: 'ครูปกติ' },
  { id: 'head', name: 'หน.งาน / หน.แผนก' },
]

export const ROOM_TYPES = ['ทฤษฎี', 'ปฏิบัติการ', 'สถานประกอบการ', 'กิจกรรม']

// เกณฑ์ชั่วโมงสอนขั้นต่ำ (ชีต "เงื่อนไขพิเศษ")
export const MIN_HOURS_RULES = {
  normal: { 'ปวช.': 18, 'ปวส.': 15 },
  head: { 'ปวช.': 12, 'ปวส.': 10 },
}
export const MAX_HOURS = 50

/** คำนวณชั่วโมงขั้นต่ำ: ใช้ค่าต่ำสุดของระดับชั้นที่ครูสอน (ถ้ายังไม่มีวิชาใช้เกณฑ์ ปวช.) */
export function computeMinHours(roleType = 'normal', levelsTaught = []) {
  const rule = MIN_HOURS_RULES[roleType] || MIN_HOURS_RULES.normal
  const prefixes = new Set(levelsTaught.map((l) => (l || '').slice(0, 4)))
  const values = [...prefixes].map((p) => rule[p]).filter(Boolean)
  return values.length ? Math.min(...values) : rule['ปวช.']
}

/** แบ่งชั่วโมงเป็นบล็อกคาบติดกัน เช่น 5 -> [3,2], 4 -> [2,2] */
export function defaultBlocks(hours) {
  const h = Number(hours) || 0
  if (h <= 0) return []
  if (h <= 3) return [h]
  if (h === 4) return [2, 2]
  const blocks = []
  let rest = h
  while (rest > 0) {
    if (rest === 4) { blocks.push(2, 2); break }
    const b = Math.min(3, rest)
    blocks.push(b)
    rest -= b
  }
  return blocks
}

export function parseBlocks(text, hours) {
  if (!text) return defaultBlocks(hours)
  const arr = String(text).split(/[+,\s]+/).map(Number).filter((n) => n > 0)
  const sum = arr.reduce((a, b) => a + b, 0)
  return sum === Number(hours) ? arr : defaultBlocks(hours)
}
