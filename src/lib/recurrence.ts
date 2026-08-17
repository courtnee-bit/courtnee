import type { ID, ISODate, RecurringRule, Task } from '../types'
import { addDays, addMonths, addYears, daysInMonth, nowISO, parseISO, toISO } from './dates'
import { uid } from './id'

/** Human summary of a recurrence rule, used across the UI. */
export function describeRecurrence(rule: RecurringRule): string {
  const every = rule.interval > 1 ? `Every ${rule.interval} ` : 'Every '
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const ordinals = ['', 'first', 'second', 'third', 'fourth', 'fifth']

  switch (rule.frequency) {
    case 'daily':
      return `${every}${rule.interval > 1 ? 'days' : 'day'}`
    case 'weekly': {
      const days = rule.weekdays.length
        ? rule.weekdays.map((d) => dayNames[d]).join(', ')
        : 'the start day'
      return `${every}${rule.interval > 1 ? 'weeks' : 'week'} on ${days}`
    }
    case 'monthly': {
      if (rule.relative) {
        return `${every}${rule.interval > 1 ? 'months' : 'month'} on the ${ordinals[rule.relative.nth] ?? rule.relative.nth} ${dayNames[rule.relative.weekday]}`
      }
      return `${every}${rule.interval > 1 ? 'months' : 'month'} on day ${rule.dayOfMonth ?? 1}`
    }
    case 'yearly':
      return `${every}${rule.interval > 1 ? 'years' : 'year'}`
    case 'custom':
      return `Custom — every ${rule.interval} days${rule.weekdays.length ? ` limited to ${rule.weekdays.map((d) => dayNames[d]).join(', ')}` : ''}`
    default:
      return 'Custom schedule'
  }
}

function nthWeekdayOfMonth(year: number, monthIndex: number, nth: number, weekday: number): ISODate | null {
  const total = daysInMonth(year, monthIndex)
  let seen = 0
  for (let day = 1; day <= total; day += 1) {
    const d = new Date(year, monthIndex, day)
    if (d.getDay() === weekday) {
      seen += 1
      if (seen === nth) return toISO(d)
    }
  }
  return null
}

/** All occurrence dates for a rule inside [from, to]. */
export function generateOccurrences(rule: RecurringRule, from: ISODate, to: ISODate): ISODate[] {
  if (rule.paused) return []
  const hardEnd = rule.neverEnds ? to : rule.endDate && rule.endDate < to ? rule.endDate : to
  if (hardEnd < from) return []

  const out: ISODate[] = []
  const push = (iso: ISODate) => {
    if (iso >= rule.startDate && iso >= from && iso <= hardEnd) out.push(iso)
  }
  const guardLimit = 800

  switch (rule.frequency) {
    case 'daily':
    case 'custom': {
      let cursor = rule.startDate
      let guard = 0
      while (cursor <= hardEnd && guard < guardLimit) {
        if (cursor >= from) {
          const okDay = rule.weekdays.length === 0 || rule.weekdays.includes(parseISO(cursor).getDay())
          if (okDay) push(cursor)
        }
        cursor = addDays(cursor, Math.max(1, rule.interval))
        guard += 1
      }
      break
    }
    case 'weekly': {
      const weekdays = rule.weekdays.length ? rule.weekdays : [parseISO(rule.startDate).getDay()]
      // Walk week starts from the rule's first week.
      const startDow = parseISO(rule.startDate).getDay()
      let weekStart = addDays(rule.startDate, -startDow)
      let guard = 0
      while (weekStart <= hardEnd && guard < guardLimit) {
        weekdays.forEach((wd) => push(addDays(weekStart, wd)))
        weekStart = addDays(weekStart, 7 * Math.max(1, rule.interval))
        guard += 1
      }
      break
    }
    case 'monthly': {
      let cursor = rule.startDate.slice(0, 8) + '01'
      let guard = 0
      while (cursor <= hardEnd && guard < guardLimit) {
        const d = parseISO(cursor)
        if (rule.relative) {
          const iso = nthWeekdayOfMonth(d.getFullYear(), d.getMonth(), rule.relative.nth, rule.relative.weekday)
          if (iso) push(iso)
        } else {
          const dom = Math.min(rule.dayOfMonth ?? 1, daysInMonth(d.getFullYear(), d.getMonth()))
          push(toISO(new Date(d.getFullYear(), d.getMonth(), dom)))
        }
        cursor = addMonths(cursor, Math.max(1, rule.interval))
        guard += 1
      }
      break
    }
    case 'yearly': {
      let cursor = rule.startDate
      let guard = 0
      while (cursor <= hardEnd && guard < guardLimit) {
        push(cursor)
        cursor = addYears(cursor, Math.max(1, rule.interval))
        guard += 1
      }
      break
    }
  }

  return Array.from(new Set(out)).sort()
}

export function nextOccurrence(rule: RecurringRule, after: ISODate): ISODate | null {
  const horizon = addDays(after, 400)
  const occ = generateOccurrences(rule, after, horizon)
  return occ[0] ?? null
}

export interface MaterialiseContext {
  rules: RecurringRule[]
  tasks: Task[]
  from: ISODate
  through: ISODate
  actorId: ID
  clientLookup: Map<ID, { journey: 'seller' | 'buyer'; propertyId: ID | null; label: string }>
}

/**
 * Turn recurring rules into real Task records. Instances live in the same
 * task array as everything else, so every view sees them without special
 * casing. Existing instances are never rewritten — edits are preserved.
 */
export function materialiseRecurring(ctx: MaterialiseContext): Task[] {
  const existing = new Set(
    ctx.tasks
      .filter((t) => t.recurringRuleId && t.dueDate)
      .map((t) => `${t.recurringRuleId}::${t.dueDate}`),
  )
  const now = nowISO()
  const created: Task[] = []

  ctx.rules.forEach((rule) => {
    if (rule.paused) return
    const dates = generateOccurrences(rule, ctx.from, ctx.through)
    dates.forEach((date, index) => {
      const key = `${rule.id}::${date}`
      if (existing.has(key)) return
      existing.add(key)
      const client = rule.clientId ? ctx.clientLookup.get(rule.clientId) : undefined
      created.push({
        id: uid('task'),
        title: rule.defaults.title,
        description: rule.defaults.description,
        clientId: rule.clientId,
        journey: client?.journey ?? rule.journey,
        stageId: rule.stageId,
        propertyId: client?.propertyId ?? null,
        project: rule.defaults.project || 'Recurring operations',
        statusId: rule.defaults.statusId,
        priorityId: rule.defaults.priorityId,
        assigneeId: rule.defaults.assigneeId,
        startDate: null,
        dueDate: date,
        categoryId: rule.defaults.categoryId,
        estimatedHours: rule.defaults.estimatedHours,
        actualHours: null,
        dependsOn: [],
        blockedBy: [],
        tags: [...rule.defaults.tags],
        notes: '',
        subtasks: [],
        requiredDocuments: [],
        links: [],
        documentIds: [],
        createdBy: ctx.actorId,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
        recurringRuleId: rule.id,
        stageTemplateId: null,
        templateTaskId: null,
        templateVersion: null,
        requiredForStageCompletion: false,
        requiresApproval: false,
        approvedBy: null,
        order: index,
        archived: false,
        deleted: false,
        deletedAt: null,
      })
    })
  })

  return created
}
