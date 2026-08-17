import type { ISODate, OffsetUnit } from '../types'

/** All date maths in this app runs on plain 'YYYY-MM-DD' strings in local time. */

export function toISO(d: Date): ISODate {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISO(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function todayISO(): ISODate {
  return toISO(new Date())
}

export function nowISO(): string {
  return new Date().toISOString()
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = parseISO(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

export function addMonths(iso: ISODate, months: number): ISODate {
  const d = parseISO(iso)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + months)
  const last = daysInMonth(d.getFullYear(), d.getMonth())
  d.setDate(Math.min(day, last))
  return toISO(d)
}

export function addYears(iso: ISODate, years: number): ISODate {
  const d = parseISO(iso)
  d.setFullYear(d.getFullYear() + years)
  return toISO(d)
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}

export function diffDays(a: ISODate, b: ISODate): number {
  const ms = parseISO(a).getTime() - parseISO(b).getTime()
  return Math.round(ms / 86_400_000)
}

export function isBefore(a: ISODate, b: ISODate): boolean {
  return a < b
}

export function weekdayOf(iso: ISODate): number {
  return parseISO(iso).getDay()
}

export function isWeekend(iso: ISODate): boolean {
  const w = weekdayOf(iso)
  return w === 0 || w === 6
}

export interface BusinessDayConfig {
  workweek: number[]
  holidays: ISODate[]
  skipHolidays: boolean
}

export function isWorkday(iso: ISODate, cfg: BusinessDayConfig): boolean {
  if (!cfg.workweek.includes(weekdayOf(iso))) return false
  if (cfg.skipHolidays && cfg.holidays.includes(iso)) return false
  return true
}

/** Move `count` business days forward (positive) or back (negative). */
export function addBusinessDays(iso: ISODate, count: number, cfg: BusinessDayConfig): ISODate {
  if (count === 0) {
    let cursor = iso
    let guard = 0
    while (!isWorkday(cursor, cfg) && guard < 30) {
      cursor = addDays(cursor, 1)
      guard += 1
    }
    return cursor
  }
  const step = count > 0 ? 1 : -1
  let remaining = Math.abs(count)
  let cursor = iso
  let guard = 0
  while (remaining > 0 && guard < 3650) {
    cursor = addDays(cursor, step)
    if (isWorkday(cursor, cfg)) remaining -= 1
    guard += 1
  }
  return cursor
}

/** Apply a template offset (`before` / `after` / `same`) to an anchor date. */
export function applyOffset(
  anchor: ISODate,
  direction: 'same' | 'before' | 'after',
  amount: number,
  unit: OffsetUnit,
  cfg: BusinessDayConfig,
): ISODate {
  if (direction === 'same') return anchor
  const sign = direction === 'before' ? -1 : 1
  switch (unit) {
    case 'calendar_days':
      return addDays(anchor, sign * amount)
    case 'weeks':
      return addDays(anchor, sign * amount * 7)
    case 'hours': {
      // Hours resolve to the same day unless they cross a day boundary.
      const days = Math.trunc(amount / 24)
      return days === 0 ? anchor : addDays(anchor, sign * days)
    }
    case 'business_days':
      return addBusinessDays(anchor, sign * amount, cfg)
    default:
      return anchor
  }
}

export function startOfWeek(iso: ISODate, weekStartsOn = 0): ISODate {
  const d = parseISO(iso)
  const diff = (d.getDay() - weekStartsOn + 7) % 7
  d.setDate(d.getDate() - diff)
  return toISO(d)
}

export function startOfMonth(iso: ISODate): ISODate {
  const d = parseISO(iso)
  d.setDate(1)
  return toISO(d)
}

export function endOfMonth(iso: ISODate): ISODate {
  const d = parseISO(iso)
  d.setMonth(d.getMonth() + 1, 0)
  return toISO(d)
}

export function weekDates(anchorISO: ISODate, weekStartsOn = 0): ISODate[] {
  const start = startOfWeek(anchorISO, weekStartsOn)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

/** Six-week grid covering the month that contains `anchorISO`. */
export function monthGrid(anchorISO: ISODate, weekStartsOn = 0): ISODate[] {
  const first = startOfMonth(anchorISO)
  const gridStart = startOfWeek(first, weekStartsOn)
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const MONTH_NAMES = MONTHS
export const DAY_NAMES = DAYS

export function formatDate(iso: ISODate | null | undefined, style: 'short' | 'medium' | 'long' | 'day' = 'medium'): string {
  if (!iso) return '—'
  const d = parseISO(iso)
  const m = d.getMonth()
  switch (style) {
    case 'short':
      return `${m + 1}/${d.getDate()}`
    case 'long':
      return `${DAYS[d.getDay()]}, ${MONTHS[m]} ${d.getDate()}, ${d.getFullYear()}`
    case 'day':
      return `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()}`
    default:
      return `${MONTHS[m].slice(0, 3)} ${d.getDate()}, ${d.getFullYear()}`
  }
}

export function formatMonthYear(iso: ISODate): string {
  const d = parseISO(iso)
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

export function formatDateTime(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return '—'
  const d = new Date(isoDateTime)
  if (Number.isNaN(d.getTime())) return '—'
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}, ${d.getFullYear()} · ${time}`
}

export function relativeDay(iso: ISODate, today = todayISO()): string {
  const delta = diffDays(iso, today)
  if (delta === 0) return 'Today'
  if (delta === 1) return 'Tomorrow'
  if (delta === -1) return 'Yesterday'
  if (delta < 0) return `${Math.abs(delta)} days overdue`
  if (delta < 7) return `In ${delta} days`
  return formatDate(iso, 'medium')
}

export function timeAgo(isoDateTime: string): string {
  const then = new Date(isoDateTime).getTime()
  if (Number.isNaN(then)) return '—'
  const mins = Math.round((Date.now() - then) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.round(days / 30)
  if (months < 12) return `${months}mo ago`
  return `${Math.round(months / 12)}y ago`
}
