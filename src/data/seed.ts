import type {
  ActivityEvent,
  AppState,
  ClientStageHistory,
  Comment,
  ID,
  ISODate,
  Notification,
  RecurringRule,
  SavedView,
  Task,
} from '../types'
import { addDays, nowISO, todayISO } from '../lib/dates'
import { uid } from '../lib/id'
import { buildTasksFromPreview, previewTemplate } from '../lib/templates'
import { materialiseRecurring } from '../lib/recurrence'
import {
  categories,
  currentUserId,
  dateFields,
  documentCategories,
  driveIntegration,
  journeys,
  priorities,
  roles,
  stages,
  statuses,
  tags,
  team,
  workspace,
} from './config'
import { stageTemplates } from './stageTemplates'
import { clients, documents, milestones, properties } from './clients'

const T = todayISO()
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

/* ------------------------------------------------------------------ */
/* Stage history — how each client arrived where they are              */
/* ------------------------------------------------------------------ */

const stageHistory: ClientStageHistory[] = []
/** clientId -> stageId -> entered date */
const stageEntryDates = new Map<string, Map<string, ISODate>>()

clients.forEach((client) => {
  const path = stages
    .filter((s) => s.journey === client.journey)
    .sort((a, b) => a.order - b.order)
  const currentIndex = path.findIndex((s) => s.id === client.currentStageId)
  const walked = path.slice(0, currentIndex + 1)

  // Space stage entries across the client's real elapsed time.
  const totalTarget = walked.reduce((sum, s) => sum + s.targetDays, 0) || 1
  const elapsed = Math.max(1, daysBetween(client.startDate, T))
  const scale = Math.min(1.4, Math.max(0.55, elapsed / totalTarget))

  const map = new Map<string, ISODate>()
  let cursor = client.startDate
  walked.forEach((s, i) => {
    const entered = i === 0 ? client.startDate : cursor
    map.set(s.id, entered)
    const exit = addDays(entered, Math.max(1, Math.round(s.targetDays * scale)))
    stageHistory.push({
      id: `hist_${client.id}_${s.id}`,
      clientId: client.id,
      stageId: s.id,
      enteredAt: new Date(`${entered}T09:15:00`).toISOString(),
      exitedAt: i === walked.length - 1 ? null : new Date(`${exit}T16:40:00`).toISOString(),
      byUserId: i === 0 ? 'tm_marisol' : client.ownerId,
      overrideReason: null,
    })
    cursor = exit > T ? T : exit
  })
  stageEntryDates.set(client.id, map)
})

function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000)
}

/* ------------------------------------------------------------------ */
/* Tasks — produced by applying the published stage templates          */
/* ------------------------------------------------------------------ */

const publishedTemplates = stageTemplates.filter((t) => t.status === 'published')

const seededTasks: Task[] = []
const templateApplications: AppState['templateApplications'] = []
const activity: ActivityEvent[] = []

/** Deterministic pseudo-random so the sample workspace looks the same each load. */
function hash(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

const CURRENT_STAGE_STATUSES = [
  'st_complete', 'st_progress', 'st_assigned', 'st_complete',
  'st_wait_client', 'st_progress', 'st_ready_review', 'st_assigned',
  'st_complete', 'st_new', 'st_wait_agent', 'st_progress',
]

clients.forEach((client) => {
  const property = properties.find((p) => p.id === client.propertyId)
  const path = stages.filter((s) => s.journey === client.journey).sort((a, b) => a.order - b.order)
  const currentIndex = path.findIndex((s) => s.id === client.currentStageId)
  const entries = stageEntryDates.get(client.id)!

  activity.push({
    id: uid('act'),
    type: 'client_created',
    actorId: 'tm_marisol',
    at: new Date(`${client.startDate}T09:02:00`).toISOString(),
    clientId: client.id,
    taskId: null,
    documentId: null,
    stageId: path[0]?.id ?? null,
    summary: `Created client ${client.firstName} ${client.lastName}`,
    detail: `${client.journey === 'seller' ? 'Seller' : 'Buyer'} journey · source: ${client.source}`,
  })

  path.slice(0, currentIndex + 1).forEach((stage, index) => {
    const template = publishedTemplates.find((t) => t.stageId === stage.id)
    if (!template) return
    const enteredDate = entries.get(stage.id) ?? client.startDate
    const isPast = index < currentIndex

    const rows = previewTemplate({
      client, property, stage, template, team, milestones, workspace,
      stageEnteredDate: enteredDate,
      existingTasks: seededTasks,
      mode: 'create_missing',
      statuses,
    })
    const built = buildTasksFromPreview(rows, {
      client, property, stage, template, team, milestones, workspace,
      stageEnteredDate: enteredDate,
      existingTasks: seededTasks,
      mode: 'create_missing',
      statuses,
      actorId: 'tm_marisol',
    })

    built.created.forEach((task, i) => {
      const seed = hash(`${client.id}:${task.templateTaskId}`)
      if (isPast) {
        task.statusId = 'st_complete'
        task.completedAt = new Date(`${task.dueDate ?? enteredDate}T15:${String(10 + (seed % 45)).padStart(2, '0')}:00`).toISOString()
        task.actualHours = task.estimatedHours ? round1(task.estimatedHours * (0.7 + (seed % 70) / 100)) : null
      } else {
        const pick = CURRENT_STAGE_STATUSES[(seed + i) % CURRENT_STAGE_STATUSES.length]
        // Tasks whose due date is well in the past should mostly be done.
        const overdueBy = task.dueDate ? daysBetween(task.dueDate, T) : 0
        const status = overdueBy > 6 && pick !== 'st_wait_client' ? 'st_complete' : pick
        task.statusId = status
        if (status === 'st_complete') {
          task.completedAt = ago(Math.max(0, -overdueBy) + (seed % 3))
          task.actualHours = task.estimatedHours ? round1(task.estimatedHours * (0.8 + (seed % 50) / 100)) : null
        }
        if (status === 'st_progress') {
          task.startDate = addDays(T, -(1 + (seed % 4)))
          task.actualHours = task.estimatedHours ? round1(task.estimatedHours * 0.4) : null
        }
      }
      task.createdAt = new Date(`${enteredDate}T09:20:00`).toISOString()
      task.updatedAt = ago(seed % 9)
      task.order = i
    })

    seededTasks.push(...built.created)

    templateApplications.push({
      id: uid('tapp'),
      clientId: client.id,
      stageTemplateId: template.id,
      templateVersion: template.version,
      mode: 'create_missing',
      taskIds: built.created.map((t) => t.id),
      appliedAt: new Date(`${enteredDate}T09:20:00`).toISOString(),
      appliedBy: 'tm_marisol',
    })

    activity.push({
      id: uid('act'),
      type: 'stage_changed',
      actorId: index === 0 ? 'tm_marisol' : client.ownerId,
      at: new Date(`${enteredDate}T09:15:00`).toISOString(),
      clientId: client.id,
      taskId: null,
      documentId: null,
      stageId: stage.id,
      summary: `${client.firstName} ${client.lastName} moved into ${stage.name}`,
      detail: index === 0 ? 'Journey started' : `Advanced from ${path[index - 1].name}`,
    })
    activity.push({
      id: uid('act'),
      type: 'template_applied',
      actorId: 'tm_marisol',
      at: new Date(`${enteredDate}T09:20:00`).toISOString(),
      clientId: client.id,
      taskId: null,
      documentId: null,
      stageId: stage.id,
      summary: `Applied ${template.name} v${template.version}`,
      detail: `${built.created.length} tasks created${built.skipped ? `, ${built.skipped} skipped` : ''}`,
    })
  })
})

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

/* ------------------------------------------------------------------ */
/* Link required documents on tasks to the real Drive documents        */
/* ------------------------------------------------------------------ */

seededTasks.forEach((task) => {
  task.requiredDocuments.forEach((rd) => {
    const match = documents.find(
      (doc) => doc.clientId === task.clientId && doc.name.toLowerCase() === rd.name.toLowerCase(),
    )
    if (match) {
      rd.documentId = match.id
      if (!task.documentIds.includes(match.id)) task.documentIds.push(match.id)
      if (!match.taskId) match.taskId = task.id
    }
  })
})

/* ------------------------------------------------------------------ */
/* A few tasks that did not come from a template                       */
/* ------------------------------------------------------------------ */

function adHoc(partial: Partial<Task> & { title: string }): Task {
  const now = nowISO()
  return {
    id: uid('task'),
    description: '',
    clientId: null,
    journey: null,
    stageId: null,
    propertyId: null,
    project: 'Brokerage operations',
    statusId: 'st_assigned',
    priorityId: 'pr_medium',
    assigneeId: null,
    startDate: null,
    dueDate: null,
    categoryId: 'cat_admin',
    estimatedHours: null,
    actualHours: null,
    dependsOn: [],
    blockedBy: [],
    tags: [],
    notes: '',
    subtasks: [],
    requiredDocuments: [],
    links: [],
    documentIds: [],
    createdBy: currentUserId,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    recurringRuleId: null,
    stageTemplateId: null,
    templateTaskId: null,
    templateVersion: null,
    requiredForStageCompletion: false,
    requiresApproval: false,
    approvedBy: null,
    order: 0,
    archived: false,
    deleted: false,
    deletedAt: null,
    ...partial,
  }
}

const adHocTasks: Task[] = [
  adHoc({
    title: 'Rebuild the Q4 listing marketing calendar',
    description: 'Map campaign beats for every active listing through the end of the quarter.',
    assigneeId: 'tm_jules', priorityId: 'pr_high', statusId: 'st_progress', categoryId: 'cat_marketing',
    dueDate: addDays(T, 5), estimatedHours: 6, actualHours: 2, startDate: addDays(T, -2),
    project: 'Marketing operations', tags: ['tag_deadline'],
    subtasks: [
      { id: uid('sub'), title: 'Audit current campaigns', done: true },
      { id: uid('sub'), title: 'Draft calendar', done: false },
      { id: uid('sub'), title: 'Review with leadership', done: false },
    ],
  }),
  adHoc({
    title: 'Audit Google Drive folder structure for 2024 files',
    description: 'Confirm every closed file follows the AGAM folder standard before archiving.',
    assigneeId: 'tm_derek', priorityId: 'pr_medium', statusId: 'st_assigned', categoryId: 'cat_admin',
    dueDate: addDays(T, 12), estimatedHours: 4, project: 'Compliance', tags: ['tag_compliance'],
  }),
  adHoc({
    title: 'Refresh the buyer consultation deck',
    description: 'Update market data and the offer-strategy section.',
    assigneeId: 'tm_tomas', priorityId: 'pr_low', statusId: 'st_new', categoryId: 'cat_intake',
    dueDate: addDays(T, 20), estimatedHours: 3, project: 'Brokerage operations',
  }),
  adHoc({
    title: 'Escalate: title issue on Harborview needs leadership decision',
    description: 'Unrecorded easement discovered on the preliminary title report.',
    clientId: 'cl_byrne', journey: 'seller', stageId: 'sel_escrow', propertyId: 'prop_harborview',
    assigneeId: 'tm_marisol', priorityId: 'pr_urgent', statusId: 'st_wait_leadership', categoryId: 'cat_escrow',
    dueDate: addDays(T, -1), estimatedHours: 1, project: 'Byrne — Escrow', tags: ['tag_compliance', 'tag_deadline'],
  }),
  adHoc({
    title: 'Source a second electrical bid for Copperfield',
    description: 'Second bid strengthens the repair negotiation position.',
    clientId: 'cl_delgado', journey: 'buyer', stageId: 'buy_inspections', propertyId: 'prop_copperfield',
    assigneeId: 'tm_derek', priorityId: 'pr_high', statusId: 'st_progress', categoryId: 'cat_inspection',
    dueDate: T, estimatedHours: 1.5, actualHours: 0.5, startDate: addDays(T, -1),
    project: 'Delgado — Inspections & Contingencies', tags: ['tag_vendor'],
  }),
  adHoc({
    title: 'Prepare net proceeds estimate for Danielle Fontaine',
    description: 'She will not book a consultation until she sees a realistic net sheet.',
    clientId: 'cl_fontaine', journey: 'seller', stageId: 'sel_new_lead', propertyId: 'prop_sunset',
    assigneeId: 'tm_marisol', priorityId: 'pr_high', statusId: 'st_assigned', categoryId: 'cat_intake',
    dueDate: addDays(T, 1), estimatedHours: 1, project: 'Fontaine — New Lead', tags: ['tag_client_facing'],
  }),
  adHoc({
    title: 'Archived: legacy vendor list cleanup',
    description: 'Superseded by the new preferred-vendor directory.',
    assigneeId: 'tm_marisol', priorityId: 'pr_low', statusId: 'st_archived', categoryId: 'cat_admin',
    dueDate: addDays(T, -30), archived: true, project: 'Brokerage operations',
  }),
]

/* ------------------------------------------------------------------ */
/* Recurring rules                                                     */
/* ------------------------------------------------------------------ */

const recurringRules: RecurringRule[] = [
  {
    id: 'rr_daily_standup', name: 'Daily transaction stand-up',
    description: 'Fifteen-minute review of every file in escrow and every overdue task.',
    frequency: 'weekly', interval: 1, weekdays: [1, 2, 3, 4, 5], dayOfMonth: null, relative: null, monthOfYear: null,
    startDate: addDays(T, -60), endDate: null, neverEnds: true, paused: false,
    scope: 'global', clientId: null, journey: null, stageId: null,
    defaults: {
      title: 'Transaction stand-up', description: 'Review escrow files, overdue tasks and blockers.',
      statusId: 'st_assigned', priorityId: 'pr_high', assigneeId: 'tm_derek', categoryId: 'cat_admin',
      estimatedHours: 0.25, project: 'Brokerage operations', tags: [],
    },
    lastGeneratedThrough: null, createdAt: ago(60), createdBy: 'tm_marisol',
  },
  {
    id: 'rr_weekly_seller_update', name: 'Weekly seller update — Whitcomb',
    description: 'Weekly traffic, feedback and pricing note while the listing is live.',
    frequency: 'weekly', interval: 1, weekdays: [5], dayOfMonth: null, relative: null, monthOfYear: null,
    startDate: addDays(T, -14), endDate: null, neverEnds: true, paused: false,
    scope: 'client', clientId: 'cl_whitcomb', journey: 'seller', stageId: 'sel_active_listing',
    defaults: {
      title: 'Weekly seller update — Whitcomb', description: 'Send showing traffic, feedback themes and pricing recommendation.',
      statusId: 'st_assigned', priorityId: 'pr_high', assigneeId: 'tm_alicia', categoryId: 'cat_followup',
      estimatedHours: 0.75, project: 'Whitcomb — Active Listing', tags: ['tag_client_facing'],
    },
    lastGeneratedThrough: null, createdAt: ago(14), createdBy: 'tm_alicia',
  },
  {
    id: 'rr_escrow_audit', name: 'Escrow deadline audit',
    description: 'Every file in an escrow stage gets a deadline re-check.',
    frequency: 'weekly', interval: 1, weekdays: [1, 4], dayOfMonth: null, relative: null, monthOfYear: null,
    startDate: addDays(T, -30), endDate: null, neverEnds: true, paused: false,
    scope: 'stage', clientId: null, journey: 'buyer', stageId: 'buy_inspections',
    defaults: {
      title: 'Escrow deadline audit', description: 'Re-check contingency, appraisal and loan deadlines against the calendar.',
      statusId: 'st_assigned', priorityId: 'pr_urgent', assigneeId: 'tm_derek', categoryId: 'cat_escrow',
      estimatedHours: 0.5, project: 'Compliance', tags: ['tag_deadline', 'tag_compliance'],
    },
    lastGeneratedThrough: null, createdAt: ago(30), createdBy: 'tm_derek',
  },
  {
    id: 'rr_monthly_compliance', name: 'Monthly compliance file review',
    description: 'Second Tuesday of every month — audit all closed files.',
    frequency: 'monthly', interval: 1, weekdays: [], dayOfMonth: null, relative: { nth: 2, weekday: 2 }, monthOfYear: null,
    startDate: addDays(T, -120), endDate: null, neverEnds: true, paused: false,
    scope: 'global', clientId: null, journey: null, stageId: null,
    defaults: {
      title: 'Monthly compliance file review', description: 'Audit closed files for missing signatures and disclosures.',
      statusId: 'st_assigned', priorityId: 'pr_medium', assigneeId: 'tm_derek', categoryId: 'cat_admin',
      estimatedHours: 3, project: 'Compliance', tags: ['tag_compliance'],
    },
    lastGeneratedThrough: null, createdAt: ago(120), createdBy: 'tm_marisol',
  },
  {
    id: 'rr_database_touch', name: 'Quarterly database touch',
    description: 'Paused while the CRM migration is in flight.',
    frequency: 'monthly', interval: 3, weekdays: [], dayOfMonth: 15, relative: null, monthOfYear: null,
    startDate: addDays(T, -90), endDate: null, neverEnds: true, paused: true,
    scope: 'global', clientId: null, journey: null, stageId: null,
    defaults: {
      title: 'Quarterly database touch', description: 'Personal note to every past client in the database.',
      statusId: 'st_new', priorityId: 'pr_low', assigneeId: 'tm_marisol', categoryId: 'cat_followup',
      estimatedHours: 4, project: 'Brokerage operations', tags: ['tag_client_facing'],
    },
    lastGeneratedThrough: null, createdAt: ago(90), createdBy: 'tm_marisol',
  },
]

const clientLookup = new Map(
  clients.map((c) => [c.id, { journey: c.journey, propertyId: c.propertyId, label: `${c.firstName} ${c.lastName}` }]),
)

const recurringTasks = materialiseRecurring({
  rules: recurringRules,
  tasks: [],
  from: addDays(T, -14),
  through: addDays(T, 45),
  actorId: 'tm_marisol',
  clientLookup,
})

// Historic recurring instances that already happened are marked complete.
recurringTasks.forEach((task) => {
  if (task.dueDate && task.dueDate < T) {
    task.statusId = 'st_complete'
    task.completedAt = new Date(`${task.dueDate}T16:30:00`).toISOString()
    task.actualHours = task.estimatedHours
  }
})

const tasks: Task[] = [...seededTasks, ...adHocTasks, ...recurringTasks]

/* ------------------------------------------------------------------ */
/* Comments, notifications, saved views, remaining activity            */
/* ------------------------------------------------------------------ */

const overdueTask = tasks.find((t) => t.clientId === 'cl_byrne' && t.title.includes('repair'))
const inspectionTask = tasks.find((t) => t.clientId === 'cl_delgado' && t.title.includes('repair request'))

const comments: Comment[] = [
  ...(overdueTask
    ? [
        { id: uid('cm'), taskId: overdueTask.id, authorId: 'tm_derek', body: 'Seller wants to credit rather than repair. Waiting on the buyer agent to confirm the credit amount.', createdAt: ago(2) },
        { id: uid('cm'), taskId: overdueTask.id, authorId: 'tm_alicia', body: 'Agreed — a credit keeps us on schedule for the 18th. Please draft the addendum.', createdAt: ago(1) },
      ]
    : []),
  ...(inspectionTask
    ? [
        { id: uid('cm'), taskId: inspectionTask.id, authorId: 'tm_grant', body: 'Second electrical bid should land today. Holding the request until then.', createdAt: ago(1) },
      ]
    : []),
]

const notifications: Notification[] = [
  {
    id: uid('nt'), userId: currentUserId, title: 'Contingency deadline in 2 days',
    body: 'Delgado — Copperfield Court contingency removal is due in two days.',
    taskId: null, clientId: 'cl_delgado', createdAt: ago(0.1), read: false,
  },
  {
    id: uid('nt'), userId: currentUserId, title: 'Missing document',
    body: 'Byrne — HOA Document Package is still marked missing.',
    taskId: null, clientId: 'cl_byrne', createdAt: ago(0.4), read: false,
  },
  {
    id: uid('nt'), userId: currentUserId, title: 'Template draft awaiting review',
    body: 'Seller · Listing Prep v8 is in draft and has unpublished changes.',
    taskId: null, clientId: null, createdAt: ago(1.2), read: true,
  },
]

const savedViews: SavedView[] = [
  {
    id: 'sv_overdue', name: 'Everything overdue', page: 'variable-tasks',
    filters: { dueFilter: 'overdue', statusIds: [], groupBy: 'assignee', sortBy: 'dueDate', sortDir: 'asc' },
    createdBy: currentUserId, createdAt: ago(20), shared: true,
  },
  {
    id: 'sv_escrow', name: 'Escrow watchlist', page: 'variable-tasks',
    filters: { categoryIds: ['cat_escrow', 'cat_inspection'], statusIds: [], groupBy: 'client', sortBy: 'dueDate', sortDir: 'asc' },
    createdBy: 'tm_derek', createdAt: ago(14), shared: true,
  },
  {
    id: 'sv_my_week', name: 'My week', page: 'variable-tasks',
    filters: { assigneeIds: [currentUserId], dueFilter: 'this_week', groupBy: 'none', sortBy: 'dueDate', sortDir: 'asc' },
    createdBy: currentUserId, createdAt: ago(9), shared: false,
  },
  {
    id: 'sv_waiting', name: 'Waiting on someone', page: 'variable-tasks',
    filters: { statusIds: ['st_wait_client', 'st_wait_agent', 'st_wait_leadership'], groupBy: 'status', sortBy: 'updatedAt', sortDir: 'desc' },
    createdBy: 'tm_marisol', createdAt: ago(5), shared: true,
  },
]

documents
  .filter((doc) => doc.uploadedAt)
  .forEach((doc) => {
    activity.push({
      id: uid('act'),
      type: doc.version > 1 ? 'document_replaced' : 'document_uploaded',
      actorId: doc.uploadedBy ?? 'tm_derek',
      at: doc.uploadedAt!,
      clientId: doc.clientId,
      taskId: doc.taskId,
      documentId: doc.id,
      stageId: doc.stageId,
      summary: `${doc.version > 1 ? 'Replaced' : 'Uploaded'} ${doc.name}`,
      detail: `Stored in Google Drive · version ${doc.version}`,
    })
    if (doc.status === 'approved') {
      activity.push({
        id: uid('act'), type: 'document_approved', actorId: 'tm_marisol',
        at: new Date(new Date(doc.uploadedAt!).getTime() + 3_600_000).toISOString(),
        clientId: doc.clientId, taskId: doc.taskId, documentId: doc.id, stageId: doc.stageId,
        summary: `Approved ${doc.name}`, detail: 'Marked approved after review',
      })
    }
  })

tasks
  .filter((t) => t.completedAt)
  .slice(-24)
  .forEach((t) => {
    activity.push({
      id: uid('act'), type: 'task_completed', actorId: t.assigneeId ?? 'tm_marisol', at: t.completedAt!,
      clientId: t.clientId, taskId: t.id, documentId: null, stageId: t.stageId,
      summary: `Completed "${t.title}"`, detail: t.project,
    })
  })

comments.forEach((c) => {
  const task = tasks.find((t) => t.id === c.taskId)
  activity.push({
    id: uid('act'), type: 'comment_added', actorId: c.authorId, at: c.createdAt,
    clientId: task?.clientId ?? null, taskId: c.taskId, documentId: null, stageId: task?.stageId ?? null,
    summary: `Commented on "${task?.title ?? 'a task'}"`, detail: c.body.slice(0, 90),
  })
})

activity.push({
  id: uid('act'), type: 'template_updated', actorId: 'tm_priya', at: ago(1.3),
  clientId: null, taskId: null, documentId: null, stageId: 'sel_listing_prep',
  summary: 'Updated Seller · Listing Prep to draft v8',
  detail: 'Photography confirmation moved to 1 business day and a twilight photography rule added',
})

activity.sort((a, b) => (a.at < b.at ? 1 : -1))

/* ------------------------------------------------------------------ */
/* Assembled state                                                     */
/* ------------------------------------------------------------------ */

export function createSeedState(): AppState {
  return {
    workspace,
    drive: driveIntegration,
    roles,
    team,
    currentUserId,
    journeys,
    stages,
    dateFields,
    statuses,
    priorities,
    categories,
    tags,
    documentCategories,
    properties,
    clients,
    stageHistory,
    tasks,
    comments,
    recurringRules,
    stageTemplates,
    templateApplications,
    documents,
    milestones,
    notifications,
    savedViews,
    activity,
  }
}

export const SEED_TASK_COUNT: number = tasks.length
export type { ID }
