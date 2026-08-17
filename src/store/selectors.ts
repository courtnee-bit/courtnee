import { useMemo } from 'react'
import type {
  AppState,
  Client,
  DriveDocument,
  ID,
  ISODate,
  JourneyStage,
  Task,
} from '../types'
import { addDays, startOfWeek, todayISO } from '../lib/dates'
import { useStore } from './AppStore'

export interface Lookups {
  statusById: Map<ID, AppState['statuses'][number]>
  priorityById: Map<ID, AppState['priorities'][number]>
  categoryById: Map<ID, AppState['categories'][number]>
  tagById: Map<ID, AppState['tags'][number]>
  memberById: Map<ID, AppState['team'][number]>
  roleById: Map<ID, AppState['roles'][number]>
  clientById: Map<ID, Client>
  stageById: Map<ID, JourneyStage>
  propertyById: Map<ID, AppState['properties'][number]>
  documentById: Map<ID, DriveDocument>
  docCategoryById: Map<ID, AppState['documentCategories'][number]>
  completeStatusIds: Set<ID>
  taskById: Map<ID, Task>
}

export function buildLookups(state: AppState): Lookups {
  return {
    statusById: new Map(state.statuses.map((s) => [s.id, s])),
    priorityById: new Map(state.priorities.map((p) => [p.id, p])),
    categoryById: new Map(state.categories.map((c) => [c.id, c])),
    tagById: new Map(state.tags.map((t) => [t.id, t])),
    memberById: new Map(state.team.map((m) => [m.id, m])),
    roleById: new Map(state.roles.map((r) => [r.id, r])),
    clientById: new Map(state.clients.map((c) => [c.id, c])),
    stageById: new Map(state.stages.map((s) => [s.id, s])),
    propertyById: new Map(state.properties.map((p) => [p.id, p])),
    documentById: new Map(state.documents.map((d) => [d.id, d])),
    docCategoryById: new Map(state.documentCategories.map((d) => [d.id, d])),
    completeStatusIds: new Set(state.statuses.filter((s) => s.countsAsComplete).map((s) => s.id)),
    taskById: new Map(state.tasks.map((t) => [t.id, t])),
  }
}

export function useLookups(): Lookups {
  const { state } = useStore()
  return useMemo(() => buildLookups(state), [state])
}

/* ------------------------------------------------------------------ */
/* Task predicates                                                     */
/* ------------------------------------------------------------------ */

export function isComplete(task: Task, lookups: Lookups): boolean {
  return lookups.completeStatusIds.has(task.statusId)
}

export function isLive(task: Task): boolean {
  return !task.deleted && !task.archived
}

export function isOverdue(task: Task, lookups: Lookups, today = todayISO()): boolean {
  return Boolean(task.dueDate) && task.dueDate! < today && !isComplete(task, lookups) && isLive(task)
}

export function isDueToday(task: Task, lookups: Lookups, today = todayISO()): boolean {
  return task.dueDate === today && !isComplete(task, lookups) && isLive(task)
}

export function isDueThisWeek(task: Task, lookups: Lookups, today = todayISO()): boolean {
  if (!task.dueDate || isComplete(task, lookups) || !isLive(task)) return false
  const start = startOfWeek(today, 0)
  const end = addDays(start, 6)
  return task.dueDate >= start && task.dueDate <= end
}

export function subtaskProgress(task: Task): { done: number; total: number } {
  return { done: task.subtasks.filter((s) => s.done).length, total: task.subtasks.length }
}

export function taskDocumentState(task: Task, lookups: Lookups): {
  required: number
  satisfied: number
  missing: number
} {
  const required = task.requiredDocuments.length
  const satisfied = task.requiredDocuments.filter((rd) => {
    if (!rd.documentId) return false
    const doc = lookups.documentById.get(rd.documentId)
    return Boolean(doc) && doc!.status !== 'missing' && doc!.status !== 'required'
  }).length
  return { required, satisfied, missing: required - satisfied }
}

/* ------------------------------------------------------------------ */
/* Client-level derivations                                            */
/* ------------------------------------------------------------------ */

export interface ClientSummary {
  client: Client
  stage: JourneyStage | undefined
  stageIndex: number
  stageCount: number
  completion: number
  open: number
  overdue: number
  dueThisWeek: number
  completed: number
  total: number
  missingDocuments: number
  blockers: number
  nextDue: Task | null
  daysInStage: number
  atRisk: boolean
}

export function clientSummary(state: AppState, lookups: Lookups, client: Client, today = todayISO()): ClientSummary {
  const path = state.stages
    .filter((s) => s.journey === client.journey)
    .sort((a, b) => a.order - b.order)
  const stageIndex = path.findIndex((s) => s.id === client.currentStageId)
  const stage = path[stageIndex]

  const tasks = state.tasks.filter((t) => t.clientId === client.id && isLive(t))
  const completed = tasks.filter((t) => isComplete(t, lookups)).length
  const open = tasks.length - completed
  const overdue = tasks.filter((t) => isOverdue(t, lookups, today)).length
  const dueThisWeek = tasks.filter((t) => isDueThisWeek(t, lookups, today)).length

  const missingDocuments = state.documents.filter(
    (d) => d.clientId === client.id && d.required && (d.status === 'missing' || d.status === 'required'),
  ).length

  const blockers = tasks.filter(
    (t) =>
      !isComplete(t, lookups) &&
      t.blockedBy.some((id) => {
        const b = lookups.taskById.get(id)
        return b && !isComplete(b, lookups)
      }),
  ).length

  const nextDue =
    tasks
      .filter((t) => t.dueDate && !isComplete(t, lookups))
      .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))[0] ?? null

  const entry = state.stageHistory
    .filter((h) => h.clientId === client.id && h.stageId === client.currentStageId)
    .sort((a, b) => (a.enteredAt < b.enteredAt ? 1 : -1))[0]
  const daysInStage = entry
    ? Math.max(0, Math.round((Date.now() - new Date(entry.enteredAt).getTime()) / 86_400_000))
    : 0

  // Completion blends stage progress with task completion inside the stage.
  const stageWeight = path.length ? stageIndex / path.length : 0
  const stageTasks = tasks.filter((t) => t.stageId === client.currentStageId)
  const inStageRatio = stageTasks.length
    ? stageTasks.filter((t) => isComplete(t, lookups)).length / stageTasks.length
    : 0
  const completion = Math.min(
    100,
    Math.round((stageWeight + (path.length ? inStageRatio / path.length : 0)) * 100),
  )

  const atRisk =
    overdue > 0 ||
    missingDocuments > 0 ||
    blockers > 0 ||
    (stage ? daysInStage > stage.targetDays * 1.5 : false)

  return {
    client, stage, stageIndex, stageCount: path.length, completion,
    open, overdue, dueThisWeek, completed, total: tasks.length,
    missingDocuments, blockers, nextDue, daysInStage, atRisk,
  }
}

export function useClientSummaries(): ClientSummary[] {
  const { state } = useStore()
  const lookups = useLookups()
  return useMemo(
    () => state.clients.filter((c) => !c.archived).map((c) => clientSummary(state, lookups, c)),
    [state, lookups],
  )
}

/* ------------------------------------------------------------------ */
/* Filtering / sorting / grouping engine for task tables               */
/* ------------------------------------------------------------------ */

export interface TaskFilters {
  search: string
  statusIds: ID[]
  priorityIds: ID[]
  assigneeIds: ID[]
  clientIds: ID[]
  journeys: string[]
  stageIds: ID[]
  propertyIds: ID[]
  categoryIds: ID[]
  tagIds: ID[]
  project: string
  dueFilter: 'all' | 'overdue' | 'today' | 'tomorrow' | 'this_week' | 'next_week' | 'no_date' | 'custom'
  dueFrom: ISODate | null
  dueTo: ISODate | null
  showCompleted: boolean
  showArchived: boolean
}

export const emptyFilters: TaskFilters = {
  search: '',
  statusIds: [],
  priorityIds: [],
  assigneeIds: [],
  clientIds: [],
  journeys: [],
  stageIds: [],
  propertyIds: [],
  categoryIds: [],
  tagIds: [],
  project: '',
  dueFilter: 'all',
  dueFrom: null,
  dueTo: null,
  showCompleted: true,
  showArchived: false,
}

export type SortKey =
  | 'dueDate' | 'priority' | 'status' | 'client' | 'assignee' | 'title' | 'stage' | 'createdAt' | 'updatedAt' | 'manual'

export type GroupKey = 'none' | 'client' | 'stage' | 'status' | 'assignee' | 'priority' | 'journey' | 'category' | 'dueDate' | 'project'

export function filterTasks(
  tasks: Task[],
  filters: TaskFilters,
  lookups: Lookups,
  today = todayISO(),
): Task[] {
  const term = filters.search.trim().toLowerCase()
  const weekStart = startOfWeek(today, 0)
  const weekEnd = addDays(weekStart, 6)
  const nextWeekStart = addDays(weekStart, 7)
  const nextWeekEnd = addDays(weekStart, 13)

  return tasks.filter((task) => {
    if (task.deleted) return false
    if (!filters.showArchived && task.archived) return false
    if (!filters.showCompleted && isComplete(task, lookups)) return false

    if (term) {
      const client = task.clientId ? lookups.clientById.get(task.clientId) : undefined
      const haystack = [
        task.title, task.description, task.notes, task.project,
        client ? `${client.firstName} ${client.lastName}` : '',
        task.subtasks.map((s) => s.title).join(' '),
      ].join(' ').toLowerCase()
      if (!haystack.includes(term)) return false
    }

    if (filters.statusIds.length && !filters.statusIds.includes(task.statusId)) return false
    if (filters.priorityIds.length && !filters.priorityIds.includes(task.priorityId)) return false
    if (filters.assigneeIds.length) {
      const key = task.assigneeId ?? 'unassigned'
      if (!filters.assigneeIds.includes(key)) return false
    }
    if (filters.clientIds.length) {
      const key = task.clientId ?? 'none'
      if (!filters.clientIds.includes(key)) return false
    }
    if (filters.journeys.length && (!task.journey || !filters.journeys.includes(task.journey))) return false
    if (filters.stageIds.length && (!task.stageId || !filters.stageIds.includes(task.stageId))) return false
    if (filters.propertyIds.length && (!task.propertyId || !filters.propertyIds.includes(task.propertyId))) return false
    if (filters.categoryIds.length && (!task.categoryId || !filters.categoryIds.includes(task.categoryId))) return false
    if (filters.tagIds.length && !filters.tagIds.some((t) => task.tags.includes(t))) return false
    if (filters.project && !task.project.toLowerCase().includes(filters.project.toLowerCase())) return false

    switch (filters.dueFilter) {
      case 'overdue':
        if (!isOverdue(task, lookups, today)) return false
        break
      case 'today':
        if (task.dueDate !== today) return false
        break
      case 'tomorrow':
        if (task.dueDate !== addDays(today, 1)) return false
        break
      case 'this_week':
        if (!task.dueDate || task.dueDate < weekStart || task.dueDate > weekEnd) return false
        break
      case 'next_week':
        if (!task.dueDate || task.dueDate < nextWeekStart || task.dueDate > nextWeekEnd) return false
        break
      case 'no_date':
        if (task.dueDate) return false
        break
      case 'custom':
        if (filters.dueFrom && (!task.dueDate || task.dueDate < filters.dueFrom)) return false
        if (filters.dueTo && (!task.dueDate || task.dueDate > filters.dueTo)) return false
        break
      default:
        break
    }
    return true
  })
}

export function sortTasks(tasks: Task[], key: SortKey, dir: 'asc' | 'desc', lookups: Lookups): Task[] {
  const sorted = [...tasks]
  const factor = dir === 'asc' ? 1 : -1
  const value = (t: Task): string | number => {
    switch (key) {
      case 'dueDate':
        return t.dueDate ?? '9999-12-31'
      case 'priority':
        return lookups.priorityById.get(t.priorityId)?.order ?? 99
      case 'status':
        return lookups.statusById.get(t.statusId)?.order ?? 99
      case 'client': {
        const c = t.clientId ? lookups.clientById.get(t.clientId) : undefined
        return c ? `${c.lastName} ${c.firstName}` : 'zzz'
      }
      case 'assignee':
        return t.assigneeId ? (lookups.memberById.get(t.assigneeId)?.name ?? 'zzz') : 'zzz'
      case 'stage':
        return t.stageId ? (lookups.stageById.get(t.stageId)?.order ?? 99) : 99
      case 'title':
        return t.title.toLowerCase()
      case 'createdAt':
        return t.createdAt
      case 'updatedAt':
        return t.updatedAt
      default:
        return t.order
    }
  }
  sorted.sort((a, b) => {
    const av = value(a)
    const bv = value(b)
    if (av === bv) return a.title.localeCompare(b.title)
    return (av < bv ? -1 : 1) * factor
  })
  return sorted
}

export interface TaskGroup {
  key: string
  label: string
  color?: string
  tasks: Task[]
}

export function groupTasks(tasks: Task[], key: GroupKey, lookups: Lookups): TaskGroup[] {
  if (key === 'none') return [{ key: 'all', label: 'All tasks', tasks }]
  const groups = new Map<string, TaskGroup>()
  const put = (gk: string, label: string, task: Task, color?: string) => {
    if (!groups.has(gk)) groups.set(gk, { key: gk, label, color, tasks: [] })
    groups.get(gk)!.tasks.push(task)
  }

  tasks.forEach((task) => {
    switch (key) {
      case 'client': {
        const c = task.clientId ? lookups.clientById.get(task.clientId) : undefined
        put(task.clientId ?? 'none', c ? `${c.firstName} ${c.lastName}` : 'No client', task, c?.avatarColor)
        break
      }
      case 'stage': {
        const s = task.stageId ? lookups.stageById.get(task.stageId) : undefined
        put(task.stageId ?? 'none', s ? s.name : 'No stage', task, s?.color)
        break
      }
      case 'status': {
        const s = lookups.statusById.get(task.statusId)
        put(task.statusId, s?.name ?? 'Unknown', task, s?.color)
        break
      }
      case 'assignee': {
        const m = task.assigneeId ? lookups.memberById.get(task.assigneeId) : undefined
        put(task.assigneeId ?? 'unassigned', m?.name ?? 'Unassigned', task, m?.color)
        break
      }
      case 'priority': {
        const p = lookups.priorityById.get(task.priorityId)
        put(task.priorityId, p?.name ?? 'Unknown', task, p?.color)
        break
      }
      case 'journey':
        put(task.journey ?? 'none', task.journey === 'seller' ? 'Seller Journey' : task.journey === 'buyer' ? 'Buyer Journey' : 'Internal', task)
        break
      case 'category': {
        const c = task.categoryId ? lookups.categoryById.get(task.categoryId) : undefined
        put(task.categoryId ?? 'none', c?.name ?? 'Uncategorised', task, c?.color)
        break
      }
      case 'project':
        put(task.project || 'none', task.project || 'No project', task)
        break
      case 'dueDate':
        put(task.dueDate ?? 'none', task.dueDate ?? 'No due date', task)
        break
    }
  })

  const ordered = [...groups.values()]
  if (key === 'status') {
    ordered.sort((a, b) => (lookups.statusById.get(a.key)?.order ?? 99) - (lookups.statusById.get(b.key)?.order ?? 99))
  } else if (key === 'priority') {
    ordered.sort((a, b) => (lookups.priorityById.get(a.key)?.order ?? 99) - (lookups.priorityById.get(b.key)?.order ?? 99))
  } else if (key === 'stage') {
    ordered.sort((a, b) => (lookups.stageById.get(a.key)?.order ?? 99) - (lookups.stageById.get(b.key)?.order ?? 99))
  } else {
    ordered.sort((a, b) => a.label.localeCompare(b.label))
  }
  return ordered
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export interface DashboardMetrics {
  activeClients: number
  sellerClients: number
  buyerClients: number
  clientsByStage: { stage: JourneyStage; count: number }[]
  openTasks: number
  dueToday: number
  overdue: number
  completedThisWeek: number
  missingDocuments: number
  stageBlockers: number
  workload: { memberId: ID; name: string; color: string; open: number; overdue: number; hours: number; capacity: number }[]
  upcomingMilestones: { clientId: ID; label: string; name: string; date: ISODate }[]
  atRisk: ClientSummary[]
  averageCompletion: number
}

export function dashboardMetrics(state: AppState, lookups: Lookups, today = todayISO()): DashboardMetrics {
  const activeClients = state.clients.filter((c) => !c.archived && c.status === 'active')
  const summaries = activeClients.map((c) => clientSummary(state, lookups, c, today))
  const liveTasks = state.tasks.filter(isLive)
  const weekStart = startOfWeek(today, 0)

  const workload = state.team
    .filter((m) => m.active)
    .map((m) => {
      const mine = liveTasks.filter((t) => t.assigneeId === m.id && !isComplete(t, lookups))
      return {
        memberId: m.id,
        name: m.name,
        color: m.color,
        open: mine.length,
        overdue: mine.filter((t) => isOverdue(t, lookups, today)).length,
        hours: Math.round(mine.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0) * 10) / 10,
        capacity: m.capacityHoursPerWeek,
      }
    })
    .sort((a, b) => b.open - a.open)

  const upcomingMilestones = state.milestones
    .filter((m) => m.date >= today && m.date <= addDays(today, 30))
    .map((m) => {
      const c = lookups.clientById.get(m.clientId)
      return {
        clientId: m.clientId,
        label: c ? `${c.firstName} ${c.lastName}` : 'Client',
        name: m.name,
        date: m.date,
      }
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(0, 12)

  const clientsByStage = state.stages
    .slice()
    .sort((a, b) => (a.journey === b.journey ? a.order - b.order : a.journey === 'seller' ? -1 : 1))
    .map((stage) => ({
      stage,
      count: activeClients.filter((c) => c.currentStageId === stage.id).length,
    }))

  return {
    activeClients: activeClients.length,
    sellerClients: activeClients.filter((c) => c.journey === 'seller').length,
    buyerClients: activeClients.filter((c) => c.journey === 'buyer').length,
    clientsByStage,
    openTasks: liveTasks.filter((t) => !isComplete(t, lookups)).length,
    dueToday: liveTasks.filter((t) => isDueToday(t, lookups, today)).length,
    overdue: liveTasks.filter((t) => isOverdue(t, lookups, today)).length,
    completedThisWeek: liveTasks.filter(
      (t) => t.completedAt && t.completedAt.slice(0, 10) >= weekStart,
    ).length,
    missingDocuments: state.documents.filter(
      (d) => d.required && (d.status === 'missing' || d.status === 'required'),
    ).length,
    stageBlockers: summaries.reduce((sum, s) => sum + s.blockers, 0),
    workload,
    upcomingMilestones,
    atRisk: summaries.filter((s) => s.atRisk).sort((a, b) => b.overdue - a.overdue),
    averageCompletion: summaries.length
      ? Math.round(summaries.reduce((sum, s) => sum + s.completion, 0) / summaries.length)
      : 0,
  }
}
