import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type {
  ActivityEvent,
  ActivityType,
  AppState,
  CategoryDef,
  Client,
  DocumentCategoryDef,
  DriveDocument,
  DocumentStatus,
  ID,
  ISODate,
  JourneyStage,
  PriorityDef,
  RecurringRule,
  Role,
  SavedView,
  StageTemplate,
  StatusDef,
  TagDef,
  Task,
  TeamMember,
  TemplateApplyMode,
  TemplateTask,
  Workspace,
  DriveIntegration,
} from '../types'
import { createSeedState } from '../data/seed'
import { addDays, nowISO, todayISO } from '../lib/dates'
import { uid } from '../lib/id'
import { buildTasksFromPreview, previewTemplate, type PreviewRow } from '../lib/templates'
import { materialiseRecurring } from '../lib/recurrence'

const STORAGE_KEY = 'agam-journey-task-tracker:v1'
const STORAGE_VERSION = 3

export interface StoreStatus {
  loading: boolean
  error: string | null
  saving: boolean
}

interface AppStoreValue {
  state: AppState
  status: StoreStatus
  currentUser: TeamMember
  actions: Actions
}

const AppStoreContext = createContext<AppStoreValue | null>(null)

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function makeActivity(
  type: ActivityType,
  actorId: ID,
  summary: string,
  detail = '',
  refs: Partial<Pick<ActivityEvent, 'clientId' | 'taskId' | 'documentId' | 'stageId'>> = {},
): ActivityEvent {
  return {
    id: uid('act'),
    type,
    actorId,
    at: nowISO(),
    clientId: refs.clientId ?? null,
    taskId: refs.taskId ?? null,
    documentId: refs.documentId ?? null,
    stageId: refs.stageId ?? null,
    summary,
    detail,
  }
}

function withActivity(state: AppState, ...events: ActivityEvent[]): AppState {
  return { ...state, activity: [...events, ...state.activity] }
}

function blankTask(overrides: Partial<Task>, state: AppState): Task {
  const now = nowISO()
  const defaultStatus = state.statuses.find((s) => !s.countsAsComplete) ?? state.statuses[0]
  const defaultPriority =
    state.priorities.find((p) => p.name === 'Medium') ?? state.priorities[0]
  return {
    id: uid('task'),
    title: 'Untitled task',
    description: '',
    clientId: null,
    journey: null,
    stageId: null,
    propertyId: null,
    project: 'Brokerage operations',
    statusId: defaultStatus.id,
    priorityId: defaultPriority.id,
    assigneeId: null,
    startDate: null,
    dueDate: null,
    categoryId: null,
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
    createdBy: state.currentUserId,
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
    ...overrides,
  }
}

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export interface StageReadiness {
  ready: boolean
  blockers: { label: string; detail: string; kind: 'task' | 'document' | 'approval' | 'date' | 'blocker' }[]
}

export interface Actions {
  /* tasks */
  createTask(partial: Partial<Task>): Task
  updateTask(id: ID, changes: Partial<Task>, note?: string): void
  bulkUpdateTasks(ids: ID[], changes: Partial<Task>, note?: string): void
  duplicateTask(id: ID): void
  archiveTask(id: ID, archived: boolean): void
  deleteTask(ids: ID[]): void
  restoreTask(ids: ID[]): void
  purgeTask(ids: ID[]): void
  toggleTaskComplete(id: ID): void
  moveTaskToDate(id: ID, date: ISODate | null): void
  reorderTasks(orderedIds: ID[]): void
  addSubtask(taskId: ID, title: string): void
  toggleSubtask(taskId: ID, subtaskId: ID): void
  removeSubtask(taskId: ID, subtaskId: ID): void
  addComment(taskId: ID, body: string): void
  addLink(taskId: ID, label: string, url: string): void

  /* clients */
  createClient(partial: Partial<Client> & { firstName: string; lastName: string; journey: 'seller' | 'buyer' }): Client
  updateClient(id: ID, changes: Partial<Client>): void
  archiveClient(id: ID, archived: boolean): void
  advanceClientStage(clientId: ID, stageId: ID, options?: { overrideReason?: string; applyTemplate?: boolean; mode?: TemplateApplyMode }): void
  checkStageReadiness(clientId: ID): StageReadiness

  /* templates */
  previewStageTemplate(clientId: ID, stageId: ID, mode: TemplateApplyMode): { rows: PreviewRow[]; template: StageTemplate | null }
  applyStageTemplate(clientId: ID, stageId: ID, mode: TemplateApplyMode): number
  updateTemplate(id: ID, changes: Partial<StageTemplate>): void
  publishTemplate(id: ID): void
  duplicateTemplate(id: ID): void
  addTemplateTask(templateId: ID, task?: Partial<TemplateTask>): void
  updateTemplateTask(templateId: ID, taskId: ID, changes: Partial<TemplateTask>): void
  removeTemplateTask(templateId: ID, taskId: ID): void
  reorderTemplateTasks(templateId: ID, orderedIds: ID[]): void
  importTemplateTasks(targetId: ID, sourceId: ID): void

  /* recurring */
  createRecurringRule(partial?: Partial<RecurringRule>): RecurringRule
  updateRecurringRule(id: ID, changes: Partial<RecurringRule>): void
  deleteRecurringRule(id: ID): void
  toggleRecurringRule(id: ID): void
  generateRecurringInstances(throughDate: ISODate): number

  /* documents */
  uploadDocument(clientId: ID, partial: Partial<DriveDocument> & { name: string }): void
  addExistingDriveFile(clientId: ID, partial: { name: string; driveFileId: string; categoryId: ID | null; stageId: ID | null; taskId: ID | null }): void
  updateDocument(id: ID, changes: Partial<DriveDocument>): void
  replaceDocumentVersion(id: ID, note: string): void
  setDocumentStatus(id: ID, status: DocumentStatus): void
  deleteDocument(id: ID): void

  /* settings */
  updateWorkspace(changes: Partial<Workspace>): void
  updateDrive(changes: Partial<DriveIntegration>): void
  upsertStatus(status: StatusDef): void
  removeStatus(id: ID): void
  upsertPriority(priority: PriorityDef): void
  removePriority(id: ID): void
  upsertCategory(category: CategoryDef): void
  removeCategory(id: ID): void
  upsertTag(tag: TagDef): void
  removeTag(id: ID): void
  upsertDocumentCategory(cat: DocumentCategoryDef): void
  upsertStage(stage: JourneyStage): void
  removeStage(id: ID): void
  reorderStages(journey: 'seller' | 'buyer', orderedIds: ID[]): void
  upsertTeamMember(member: TeamMember): void
  removeTeamMember(id: ID): void
  upsertRole(role: Role): void
  setCurrentUser(id: ID): void

  /* views + system */
  saveView(view: Omit<SavedView, 'id' | 'createdAt' | 'createdBy'>): void
  deleteSavedView(id: ID): void
  markNotificationRead(id: ID): void
  markAllNotificationsRead(): void
  resetWorkspace(): void
  exportState(): string
  importState(json: string): void
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

function loadPersisted(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { version: number; state: AppState }
    if (parsed.version !== STORAGE_VERSION) return null
    return parsed.state
  } catch {
    return null
  }
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => createSeedState())
  const [status, setStatus] = useState<StoreStatus>({ loading: true, error: null, saving: false })

  // Initial load: hydrate from localStorage if a saved workspace exists.
  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      if (cancelled) return
      try {
        const persisted = loadPersisted()
        if (persisted) setState(persisted)
        setStatus({ loading: false, error: null, saving: false })
      } catch (err) {
        setStatus({
          loading: false,
          saving: false,
          error: err instanceof Error ? err.message : 'Could not load the workspace.',
        })
      }
    }, 420)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  // Persist on change (after the initial load has settled).
  useEffect(() => {
    if (status.loading) return
    const handle = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, state }))
      } catch {
        /* storage full or unavailable — the app keeps working in memory */
      }
    }, 300)
    return () => window.clearTimeout(handle)
  }, [state, status.loading])

  const update = useCallback((fn: (prev: AppState) => AppState) => {
    setState((prev) => fn(prev))
  }, [])

  const actions = useMemo<Actions>(() => makeActions(update, () => state), [update, state])

  const currentUser =
    state.team.find((m) => m.id === state.currentUserId) ?? state.team[0]

  const value = useMemo<AppStoreValue>(
    () => ({ state, status, currentUser, actions }),
    [state, status, currentUser, actions],
  )

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>
}

export function useStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext)
  if (!ctx) throw new Error('useStore must be used inside <AppStoreProvider>')
  return ctx
}

/* ------------------------------------------------------------------ */
/* Action implementations                                              */
/* ------------------------------------------------------------------ */

function makeActions(
  update: (fn: (prev: AppState) => AppState) => void,
  read: () => AppState,
): Actions {
  const mapTask = (id: ID, fn: (t: Task, s: AppState) => Task) => (s: AppState): AppState => ({
    ...s,
    tasks: s.tasks.map((t) => (t.id === id ? fn(t, s) : t)),
  })

  const completeStatusIds = (s: AppState) =>
    new Set(s.statuses.filter((x) => x.countsAsComplete).map((x) => x.id))

  function applyTemplateInternal(
    s: AppState,
    clientId: ID,
    stageId: ID,
    mode: TemplateApplyMode,
  ): { state: AppState; count: number } {
    const client = s.clients.find((c) => c.id === clientId)
    const stage = s.stages.find((x) => x.id === stageId)
    if (!client || !stage) return { state: s, count: 0 }
    const template = s.stageTemplates.find(
      (t) => t.stageId === stageId && t.status === 'published',
    )
    if (!template) return { state: s, count: 0 }

    const property = s.properties.find((p) => p.id === client.propertyId)
    const entry = s.stageHistory
      .filter((h) => h.clientId === clientId && h.stageId === stageId)
      .sort((a, b) => (a.enteredAt < b.enteredAt ? 1 : -1))[0]
    const stageEnteredDate = (entry?.enteredAt ?? nowISO()).slice(0, 10)

    const opts = {
      client, property, stage, template, team: s.team, milestones: s.milestones,
      workspace: s.workspace, stageEnteredDate, existingTasks: s.tasks, mode,
      statuses: s.statuses,
    }
    const rows = previewTemplate(opts)
    const built = buildTasksFromPreview(rows, { ...opts, actorId: s.currentUserId })

    const notifications = built.notifyAssigneeIds.map((memberId) => ({
      id: uid('nt'),
      userId: memberId,
      title: 'New tasks assigned',
      body: `${template.name} created tasks for ${client.firstName} ${client.lastName}.`,
      taskId: null,
      clientId: client.id,
      createdAt: nowISO(),
      read: false,
    }))

    const next: AppState = {
      ...s,
      tasks: [
        ...s.tasks.map((t) => {
          const change = built.updated.find((u) => u.id === t.id)
          return change ? { ...t, ...change.changes } : t
        }),
        ...built.created,
      ],
      notifications: [...notifications, ...s.notifications],
      templateApplications: [
        {
          id: uid('tapp'),
          clientId,
          stageTemplateId: template.id,
          templateVersion: template.version,
          mode,
          taskIds: built.created.map((t) => t.id),
          appliedAt: nowISO(),
          appliedBy: s.currentUserId,
        },
        ...s.templateApplications,
      ],
    }

    return {
      state: withActivity(
        next,
        makeActivity(
          'template_applied',
          s.currentUserId,
          `Applied ${template.name} v${template.version} to ${client.firstName} ${client.lastName}`,
          `${built.created.length} created · ${built.updated.length} reset · ${built.skipped} skipped`,
          { clientId, stageId },
        ),
      ),
      count: built.created.length + built.updated.length,
    }
  }

  return {
    /* ---------------- tasks ---------------- */
    createTask(partial) {
      const s = read()
      const task = blankTask(partial, s)
      update((prev) =>
        withActivity(
          { ...prev, tasks: [task, ...prev.tasks] },
          makeActivity('task_created', prev.currentUserId, `Created "${task.title}"`, task.project, {
            taskId: task.id, clientId: task.clientId, stageId: task.stageId,
          }),
        ),
      )
      return task
    },

    updateTask(id, changes, note) {
      update((prev) => {
        const before = prev.tasks.find((t) => t.id === id)
        if (!before) return prev
        const complete = completeStatusIds(prev)
        const nextStatusId = changes.statusId ?? before.statusId
        const becameComplete = !complete.has(before.statusId) && complete.has(nextStatusId)
        const becameIncomplete = complete.has(before.statusId) && !complete.has(nextStatusId)

        const merged: Task = {
          ...before,
          ...changes,
          completedAt: becameComplete ? nowISO() : becameIncomplete ? null : before.completedAt,
          updatedAt: nowISO(),
        }

        const events: ActivityEvent[] = []
        const refs = { taskId: id, clientId: merged.clientId, stageId: merged.stageId }
        if (changes.statusId && changes.statusId !== before.statusId) {
          const from = prev.statuses.find((x) => x.id === before.statusId)?.name ?? '—'
          const to = prev.statuses.find((x) => x.id === changes.statusId)?.name ?? '—'
          events.push(makeActivity(becameComplete ? 'task_completed' : 'task_status_changed', prev.currentUserId,
            becameComplete ? `Completed "${merged.title}"` : `Status changed on "${merged.title}"`,
            `${from} → ${to}`, refs))
        }
        if ('assigneeId' in changes && changes.assigneeId !== before.assigneeId) {
          const to = prev.team.find((m) => m.id === changes.assigneeId)?.name ?? 'Unassigned'
          events.push(makeActivity('task_reassigned', prev.currentUserId, `Reassigned "${merged.title}"`, `Now with ${to}`, refs))
        }
        if ('dueDate' in changes && changes.dueDate !== before.dueDate) {
          events.push(makeActivity('task_due_date_changed', prev.currentUserId, `Due date changed on "${merged.title}"`,
            `${before.dueDate ?? 'none'} → ${changes.dueDate ?? 'none'}`, refs))
        }
        if (note) {
          events.push(makeActivity('task_status_changed', prev.currentUserId, note, '', refs))
        }

        return withActivity({ ...prev, tasks: prev.tasks.map((t) => (t.id === id ? merged : t)) }, ...events)
      })
    },

    bulkUpdateTasks(ids, changes, note) {
      update((prev) => {
        const complete = completeStatusIds(prev)
        const idSet = new Set(ids)
        const tasks = prev.tasks.map((t) => {
          if (!idSet.has(t.id)) return t
          const nextStatusId = changes.statusId ?? t.statusId
          const becameComplete = !complete.has(t.statusId) && complete.has(nextStatusId)
          const becameIncomplete = complete.has(t.statusId) && !complete.has(nextStatusId)
          return {
            ...t,
            ...changes,
            completedAt: becameComplete ? nowISO() : becameIncomplete ? null : t.completedAt,
            updatedAt: nowISO(),
          }
        })
        return withActivity(
          { ...prev, tasks },
          makeActivity('task_status_changed', prev.currentUserId,
            note ?? `Bulk updated ${ids.length} task${ids.length === 1 ? '' : 's'}`,
            Object.keys(changes).join(', ')),
        )
      })
    },

    duplicateTask(id) {
      update((prev) => {
        const src = prev.tasks.find((t) => t.id === id)
        if (!src) return prev
        const copy: Task = {
          ...src,
          id: uid('task'),
          title: `${src.title} (copy)`,
          statusId: prev.statuses.find((s) => !s.countsAsComplete)?.id ?? src.statusId,
          completedAt: null,
          actualHours: null,
          createdAt: nowISO(),
          updatedAt: nowISO(),
          subtasks: src.subtasks.map((st) => ({ ...st, id: uid('sub'), done: false })),
          requiredDocuments: src.requiredDocuments.map((rd) => ({ ...rd, id: uid('req'), documentId: null })),
          documentIds: [],
          archived: false,
          deleted: false,
          deletedAt: null,
        }
        return withActivity(
          { ...prev, tasks: [copy, ...prev.tasks] },
          makeActivity('task_created', prev.currentUserId, `Duplicated "${src.title}"`, '', {
            taskId: copy.id, clientId: copy.clientId,
          }),
        )
      })
    },

    archiveTask(id, archived) {
      update((prev) =>
        withActivity(
          {
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === id ? { ...t, archived, updatedAt: nowISO() } : t)),
          },
          makeActivity('task_archived', prev.currentUserId,
            `${archived ? 'Archived' : 'Restored'} "${prev.tasks.find((t) => t.id === id)?.title ?? 'task'}"`,
            '', { taskId: id }),
        ),
      )
    },

    deleteTask(ids) {
      update((prev) => {
        const idSet = new Set(ids)
        return withActivity(
          {
            ...prev,
            tasks: prev.tasks.map((t) =>
              idSet.has(t.id) ? { ...t, deleted: true, deletedAt: nowISO(), updatedAt: nowISO() } : t,
            ),
          },
          makeActivity('task_deleted', prev.currentUserId,
            `Moved ${ids.length} task${ids.length === 1 ? '' : 's'} to trash`, 'Recoverable from Set Up · Trash'),
        )
      })
    },

    restoreTask(ids) {
      update((prev) => {
        const idSet = new Set(ids)
        return withActivity(
          {
            ...prev,
            tasks: prev.tasks.map((t) =>
              idSet.has(t.id) ? { ...t, deleted: false, deletedAt: null, updatedAt: nowISO() } : t,
            ),
          },
          makeActivity('task_restored', prev.currentUserId, `Restored ${ids.length} task${ids.length === 1 ? '' : 's'}`),
        )
      })
    },

    purgeTask(ids) {
      update((prev) => {
        const idSet = new Set(ids)
        return withActivity(
          { ...prev, tasks: prev.tasks.filter((t) => !idSet.has(t.id)) },
          makeActivity('task_deleted', prev.currentUserId, `Permanently deleted ${ids.length} task${ids.length === 1 ? '' : 's'}`),
        )
      })
    },

    toggleTaskComplete(id) {
      update((prev) => {
        const task = prev.tasks.find((t) => t.id === id)
        if (!task) return prev
        const complete = completeStatusIds(prev)
        const done = complete.has(task.statusId)
        const doneStatus = prev.statuses.find((s) => s.countsAsComplete && !s.isArchiveStatus)
        const openStatus = prev.statuses.find((s) => !s.countsAsComplete)
        const nextStatus = done ? openStatus : doneStatus
        if (!nextStatus) return prev
        return withActivity(
          {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === id
                ? { ...t, statusId: nextStatus.id, completedAt: done ? null : nowISO(), updatedAt: nowISO() }
                : t,
            ),
          },
          makeActivity(done ? 'task_status_changed' : 'task_completed', prev.currentUserId,
            done ? `Reopened "${task.title}"` : `Completed "${task.title}"`, '', {
              taskId: id, clientId: task.clientId, stageId: task.stageId,
            }),
        )
      })
    },

    moveTaskToDate(id, date) {
      update(mapTask(id, (t) => ({ ...t, dueDate: date, updatedAt: nowISO() })))
      update((prev) =>
        withActivity(prev, makeActivity('task_due_date_changed', prev.currentUserId,
          `Rescheduled "${prev.tasks.find((t) => t.id === id)?.title ?? 'task'}"`,
          date ? `Now due ${date}` : 'Due date cleared', { taskId: id })),
      )
    },

    reorderTasks(orderedIds) {
      update((prev) => {
        const orderMap = new Map(orderedIds.map((id, i) => [id, i]))
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t)),
        }
      })
    },

    addSubtask(taskId, title) {
      update(mapTask(taskId, (t) => ({
        ...t,
        subtasks: [...t.subtasks, { id: uid('sub'), title, done: false }],
        updatedAt: nowISO(),
      })))
    },

    toggleSubtask(taskId, subtaskId) {
      update(mapTask(taskId, (t) => ({
        ...t,
        subtasks: t.subtasks.map((st) => (st.id === subtaskId ? { ...st, done: !st.done } : st)),
        updatedAt: nowISO(),
      })))
    },

    removeSubtask(taskId, subtaskId) {
      update(mapTask(taskId, (t) => ({
        ...t,
        subtasks: t.subtasks.filter((st) => st.id !== subtaskId),
        updatedAt: nowISO(),
      })))
    },

    addComment(taskId, body) {
      update((prev) => {
        const task = prev.tasks.find((t) => t.id === taskId)
        const comment = {
          id: uid('cm'), taskId, authorId: prev.currentUserId, body, createdAt: nowISO(),
        }
        return withActivity(
          { ...prev, comments: [...prev.comments, comment] },
          makeActivity('comment_added', prev.currentUserId, `Commented on "${task?.title ?? 'a task'}"`,
            body.slice(0, 120), { taskId, clientId: task?.clientId ?? null }),
        )
      })
    },

    addLink(taskId, label, url) {
      update(mapTask(taskId, (t) => ({
        ...t,
        links: [...t.links, { id: uid('lnk'), label, url }],
        updatedAt: nowISO(),
      })))
    },

    /* ---------------- clients ---------------- */
    createClient(partial) {
      const s = read()
      const firstStage = s.stages
        .filter((x) => x.journey === partial.journey)
        .sort((a, b) => a.order - b.order)[0]
      const now = nowISO()
      const index = s.clients.length + 1
      const folderId = `1AgAm_ClIeNt_${String(index).padStart(4, '0')}`
      const client: Client = {
        id: uid('cl'),
        firstName: partial.firstName,
        lastName: partial.lastName,
        secondaryContact: partial.secondaryContact ?? null,
        journey: partial.journey,
        currentStageId: partial.currentStageId ?? firstStage.id,
        status: 'active',
        propertyId: partial.propertyId ?? null,
        email: partial.email ?? '',
        phone: partial.phone ?? '',
        ownerId: partial.ownerId ?? s.currentUserId,
        startDate: partial.startDate ?? todayISO(),
        importantDates: partial.importantDates ?? {},
        drive: partial.drive ?? {
          folderId,
          folderName: `${partial.lastName} — ${partial.journey === 'seller' ? 'Seller' : 'Buyer'} File`,
          folderUrl: `https://drive.google.com/drive/folders/${folderId}`,
        },
        avatarColor: partial.avatarColor ?? '#0F5C63',
        source: partial.source ?? 'Direct',
        notes: partial.notes ?? '',
        archived: false,
        createdAt: now,
        updatedAt: now,
      }

      update((prev) => {
        const history = {
          id: uid('hist'),
          clientId: client.id,
          stageId: client.currentStageId,
          enteredAt: now,
          exitedAt: null,
          byUserId: prev.currentUserId,
          overrideReason: null,
        }
        return withActivity(
          { ...prev, clients: [client, ...prev.clients], stageHistory: [...prev.stageHistory, history] },
          makeActivity('client_created', prev.currentUserId,
            `Created client ${client.firstName} ${client.lastName}`,
            `${client.journey === 'seller' ? 'Seller' : 'Buyer'} journey · Drive folder ${client.drive.folderName}`,
            { clientId: client.id, stageId: client.currentStageId }),
        )
      })
      return client
    },

    updateClient(id, changes) {
      update((prev) =>
        withActivity(
          {
            ...prev,
            clients: prev.clients.map((c) => (c.id === id ? { ...c, ...changes, updatedAt: nowISO() } : c)),
          },
          makeActivity('client_updated', prev.currentUserId,
            `Updated ${prev.clients.find((c) => c.id === id)?.firstName ?? 'client'} record`,
            Object.keys(changes).join(', '), { clientId: id }),
        ),
      )
    },

    archiveClient(id, archived) {
      update((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === id ? { ...c, archived, status: archived ? 'inactive' : 'active', updatedAt: nowISO() } : c,
        ),
      }))
    },

    advanceClientStage(clientId, stageId, options = {}) {
      const { overrideReason, applyTemplate = true, mode = 'create_missing' } = options
      update((prev) => {
        const client = prev.clients.find((c) => c.id === clientId)
        const stage = prev.stages.find((s) => s.id === stageId)
        if (!client || !stage) return prev
        const now = nowISO()

        const history = prev.stageHistory.map((h) =>
          h.clientId === clientId && h.exitedAt === null ? { ...h, exitedAt: now } : h,
        )
        history.push({
          id: uid('hist'),
          clientId,
          stageId,
          enteredAt: now,
          exitedAt: null,
          byUserId: prev.currentUserId,
          overrideReason: overrideReason ?? null,
        })

        let next: AppState = {
          ...prev,
          clients: prev.clients.map((c) =>
            c.id === clientId ? { ...c, currentStageId: stageId, updatedAt: now } : c,
          ),
          stageHistory: history,
        }

        next = withActivity(
          next,
          makeActivity('stage_changed', prev.currentUserId,
            `${client.firstName} ${client.lastName} moved into ${stage.name}`,
            overrideReason ? 'Advanced with an override' : 'Stage requirements met',
            { clientId, stageId }),
        )
        if (overrideReason) {
          next = withActivity(
            next,
            makeActivity('stage_overridden', prev.currentUserId,
              `Override used to advance ${client.firstName} ${client.lastName}`,
              overrideReason, { clientId, stageId }),
          )
        }
        if (applyTemplate) {
          next = applyTemplateInternal(next, clientId, stageId, mode).state
        }
        return next
      })
    },

    checkStageReadiness(clientId) {
      const s = read()
      const client = s.clients.find((c) => c.id === clientId)
      if (!client) return { ready: false, blockers: [] }
      const stage = s.stages.find((x) => x.id === client.currentStageId)
      if (!stage) return { ready: true, blockers: [] }
      const rules = stage.completionRules
      const complete = completeStatusIds(s)
      const blockers: StageReadiness['blockers'] = []

      const stageTasks = s.tasks.filter(
        (t) => t.clientId === clientId && t.stageId === stage.id && !t.deleted && !t.archived,
      )

      if (rules.requireRequiredTasks) {
        stageTasks
          .filter((t) => t.requiredForStageCompletion && !complete.has(t.statusId))
          .forEach((t) =>
            blockers.push({ kind: 'task', label: t.title, detail: 'Required task is not complete' }),
          )
      }
      if (rules.requireRequiredDocuments) {
        s.documents
          .filter(
            (d) =>
              d.clientId === clientId &&
              d.stageId === stage.id &&
              d.required &&
              (d.status === 'required' || d.status === 'missing'),
          )
          .forEach((d) =>
            blockers.push({ kind: 'document', label: d.name, detail: `Document is ${d.status}` }),
          )
      }
      if (rules.requireApprovals) {
        stageTasks
          .filter((t) => t.requiresApproval && !complete.has(t.statusId))
          .forEach((t) =>
            blockers.push({ kind: 'approval', label: t.title, detail: 'Approval has not been recorded' }),
          )
      }
      rules.requiredDates.forEach((key) => {
        if (!client.importantDates[key]) {
          const label = s.dateFields.find((f) => f.key === key)?.label ?? key
          blockers.push({ kind: 'date', label, detail: 'Required date is empty on the client record' })
        }
      })
      if (rules.requireNoBlockers) {
        stageTasks
          .filter((t) => t.blockedBy.length > 0 && !complete.has(t.statusId))
          .forEach((t) => {
            const unresolved = t.blockedBy
              .map((id) => s.tasks.find((x) => x.id === id))
              .filter((x): x is Task => Boolean(x) && !complete.has(x!.statusId))
            unresolved.forEach((b) =>
              blockers.push({ kind: 'blocker', label: t.title, detail: `Blocked by "${b.title}"` }),
            )
          })
      }

      return { ready: blockers.length === 0, blockers }
    },

    /* ---------------- templates ---------------- */
    previewStageTemplate(clientId, stageId, mode) {
      const s = read()
      const client = s.clients.find((c) => c.id === clientId)
      const stage = s.stages.find((x) => x.id === stageId)
      const template = s.stageTemplates.find((t) => t.stageId === stageId && t.status === 'published')
      if (!client || !stage || !template) return { rows: [], template: null }
      const property = s.properties.find((p) => p.id === client.propertyId)
      const entry = s.stageHistory
        .filter((h) => h.clientId === clientId && h.stageId === stageId)
        .sort((a, b) => (a.enteredAt < b.enteredAt ? 1 : -1))[0]
      const stageEnteredDate = (entry?.enteredAt ?? nowISO()).slice(0, 10)
      const rows = previewTemplate({
        client, property, stage, template, team: s.team, milestones: s.milestones,
        workspace: s.workspace, stageEnteredDate, existingTasks: s.tasks, mode, statuses: s.statuses,
      })
      return { rows, template }
    },

    applyStageTemplate(clientId, stageId, mode) {
      let count = 0
      update((prev) => {
        const result = applyTemplateInternal(prev, clientId, stageId, mode)
        count = result.count
        return result.state
      })
      return count
    },

    updateTemplate(id, changes) {
      update((prev) =>
        withActivity(
          {
            ...prev,
            stageTemplates: prev.stageTemplates.map((t) =>
              t.id === id ? { ...t, ...changes, updatedAt: nowISO(), updatedBy: prev.currentUserId } : t,
            ),
          },
          makeActivity('template_updated', prev.currentUserId,
            `Updated ${prev.stageTemplates.find((t) => t.id === id)?.name ?? 'template'}`,
            Object.keys(changes).join(', ')),
        ),
      )
    },

    publishTemplate(id) {
      update((prev) => {
        const target = prev.stageTemplates.find((t) => t.id === id)
        if (!target) return prev
        const now = nowISO()
        const templates = prev.stageTemplates.map((t) => {
          if (t.id === id) {
            return { ...t, status: 'published' as const, publishedAt: now, updatedAt: now, updatedBy: prev.currentUserId }
          }
          // Only one published template per stage.
          if (t.stageId === target.stageId && t.status === 'published') {
            return { ...t, status: 'draft' as const }
          }
          return t
        })
        return withActivity(
          { ...prev, stageTemplates: templates },
          makeActivity('template_updated', prev.currentUserId,
            `Published ${target.name} v${target.version}`,
            'New applications use this version. Existing client tasks are unchanged.',
            { stageId: target.stageId }),
        )
      })
    },

    duplicateTemplate(id) {
      update((prev) => {
        const src = prev.stageTemplates.find((t) => t.id === id)
        if (!src) return prev
        const highest = Math.max(...prev.stageTemplates.filter((t) => t.stageId === src.stageId).map((t) => t.version))
        const copy: StageTemplate = {
          ...src,
          id: uid('tpl'),
          version: highest + 1,
          status: 'draft',
          publishedAt: null,
          updatedAt: nowISO(),
          updatedBy: prev.currentUserId,
          tasks: src.tasks.map((t) => ({ ...t })),
        }
        return withActivity(
          { ...prev, stageTemplates: [...prev.stageTemplates, copy] },
          makeActivity('template_updated', prev.currentUserId, `Duplicated ${src.name} as draft v${copy.version}`),
        )
      })
    },

    addTemplateTask(templateId, task) {
      update((prev) => ({
        ...prev,
        stageTemplates: prev.stageTemplates.map((t) => {
          if (t.id !== templateId) return t
          const newTask: TemplateTask = {
            id: uid('tt'),
            order: t.tasks.length + 1,
            title: 'New template task',
            descriptionTemplate: '',
            dueRule: {
              anchor: 'stage_entered', direction: 'after', amount: 1, unit: 'business_days',
              anchorTemplateTaskId: null, milestoneName: null, manualDate: null,
            },
            defaultStatusId: prev.statuses.find((s) => !s.countsAsComplete)?.id ?? prev.statuses[0].id,
            priorityId: prev.priorities.find((p) => p.name === 'Medium')?.id ?? prev.priorities[0].id,
            assigneeId: null,
            assigneeRoleId: null,
            categoryId: null,
            estimatedHours: null,
            dependsOn: [],
            blockedBy: [],
            tags: [],
            requiredDocuments: [],
            subtasks: [],
            requiredForStageCompletion: false,
            requiresApproval: false,
            notifyAssigneeOnCreate: true,
            condition: null,
            ...task,
          }
          return { ...t, tasks: [...t.tasks, newTask], updatedAt: nowISO(), updatedBy: prev.currentUserId }
        }),
      }))
    },

    updateTemplateTask(templateId, taskId, changes) {
      update((prev) => ({
        ...prev,
        stageTemplates: prev.stageTemplates.map((t) =>
          t.id === templateId
            ? {
                ...t,
                tasks: t.tasks.map((tt) => (tt.id === taskId ? { ...tt, ...changes } : tt)),
                updatedAt: nowISO(),
                updatedBy: prev.currentUserId,
              }
            : t,
        ),
      }))
    },

    removeTemplateTask(templateId, taskId) {
      update((prev) => ({
        ...prev,
        stageTemplates: prev.stageTemplates.map((t) =>
          t.id === templateId
            ? { ...t, tasks: t.tasks.filter((tt) => tt.id !== taskId), updatedAt: nowISO() }
            : t,
        ),
      }))
    },

    reorderTemplateTasks(templateId, orderedIds) {
      update((prev) => ({
        ...prev,
        stageTemplates: prev.stageTemplates.map((t) => {
          if (t.id !== templateId) return t
          const orderMap = new Map(orderedIds.map((id, i) => [id, i + 1]))
          return {
            ...t,
            tasks: t.tasks
              .map((tt) => ({ ...tt, order: orderMap.get(tt.id) ?? tt.order }))
              .sort((a, b) => a.order - b.order),
            updatedAt: nowISO(),
          }
        }),
      }))
    },

    importTemplateTasks(targetId, sourceId) {
      update((prev) => {
        const source = prev.stageTemplates.find((t) => t.id === sourceId)
        if (!source) return prev
        return {
          ...prev,
          stageTemplates: prev.stageTemplates.map((t) => {
            if (t.id !== targetId) return t
            const imported = source.tasks.map((tt, i) => ({
              ...tt,
              id: uid('tt'),
              order: t.tasks.length + i + 1,
              dependsOn: [],
              blockedBy: [],
              dueRule: tt.dueRule.anchor === 'another_task'
                ? { ...tt.dueRule, anchor: 'stage_entered' as const, anchorTemplateTaskId: null }
                : tt.dueRule,
            }))
            return { ...t, tasks: [...t.tasks, ...imported], updatedAt: nowISO() }
          }),
        }
      })
    },

    /* ---------------- recurring ---------------- */
    createRecurringRule(partial) {
      const s = read()
      const rule: RecurringRule = {
        id: uid('rr'),
        name: 'New recurring rule',
        description: '',
        frequency: 'weekly',
        interval: 1,
        weekdays: [1],
        dayOfMonth: null,
        relative: null,
        monthOfYear: null,
        startDate: todayISO(),
        endDate: null,
        neverEnds: true,
        paused: false,
        scope: 'global',
        clientId: null,
        journey: null,
        stageId: null,
        defaults: {
          title: 'New recurring task',
          description: '',
          statusId: s.statuses.find((x) => !x.countsAsComplete)?.id ?? s.statuses[0].id,
          priorityId: s.priorities.find((p) => p.name === 'Medium')?.id ?? s.priorities[0].id,
          assigneeId: s.currentUserId,
          categoryId: null,
          estimatedHours: null,
          project: 'Brokerage operations',
          tags: [],
        },
        lastGeneratedThrough: null,
        createdAt: nowISO(),
        createdBy: s.currentUserId,
        ...partial,
      }
      update((prev) =>
        withActivity(
          { ...prev, recurringRules: [rule, ...prev.recurringRules] },
          makeActivity('recurring_rule_changed', prev.currentUserId, `Created recurring rule "${rule.name}"`),
        ),
      )
      return rule
    },

    updateRecurringRule(id, changes) {
      update((prev) =>
        withActivity(
          {
            ...prev,
            recurringRules: prev.recurringRules.map((r) => (r.id === id ? { ...r, ...changes } : r)),
          },
          makeActivity('recurring_rule_changed', prev.currentUserId,
            `Updated recurring rule "${prev.recurringRules.find((r) => r.id === id)?.name ?? ''}"`,
            'Future instances only — existing tasks are preserved'),
        ),
      )
    },

    deleteRecurringRule(id) {
      update((prev) => ({
        ...prev,
        recurringRules: prev.recurringRules.filter((r) => r.id !== id),
        // Instances already generated stay put; they are real tasks now.
        tasks: prev.tasks.map((t) => (t.recurringRuleId === id ? { ...t, recurringRuleId: null } : t)),
      }))
    },

    toggleRecurringRule(id) {
      update((prev) => ({
        ...prev,
        recurringRules: prev.recurringRules.map((r) => (r.id === id ? { ...r, paused: !r.paused } : r)),
      }))
    },

    generateRecurringInstances(throughDate) {
      let created = 0
      update((prev) => {
        const clientLookup = new Map(
          prev.clients.map((c) => [
            c.id,
            { journey: c.journey, propertyId: c.propertyId, label: `${c.firstName} ${c.lastName}` },
          ]),
        )
        const next = materialiseRecurring({
          rules: prev.recurringRules,
          tasks: prev.tasks,
          from: todayISO(),
          through: throughDate,
          actorId: prev.currentUserId,
          clientLookup,
        })
        created = next.length
        if (!next.length) return prev
        return withActivity(
          { ...prev, tasks: [...prev.tasks, ...next] },
          makeActivity('task_created', prev.currentUserId,
            `Generated ${next.length} recurring task instance${next.length === 1 ? '' : 's'}`,
            `Through ${throughDate}`),
        )
      })
      return created
    },

    /* ---------------- documents ---------------- */
    uploadDocument(clientId, partial) {
      update((prev) => {
        const client = prev.clients.find((c) => c.id === clientId)
        if (!client) return prev
        const fileId = `1DrV_${client.drive.folderId.slice(-4)}_${uid('f').slice(-6)}`
        const doc: DriveDocument = {
          id: uid('doc'),
          clientId,
          name: partial.name,
          categoryId: partial.categoryId ?? null,
          stageId: partial.stageId ?? client.currentStageId,
          taskId: partial.taskId ?? null,
          status: partial.status ?? 'received',
          required: partial.required ?? false,
          driveFileId: fileId,
          driveFolderId: client.drive.folderId,
          driveUrl: `https://drive.google.com/file/d/${fileId}/view`,
          mimeType: partial.mimeType ?? 'application/pdf',
          sizeKb: partial.sizeKb ?? 480,
          version: 1,
          versions: [{
            version: 1, driveFileId: fileId, uploadedAt: nowISO(),
            uploadedBy: prev.currentUserId, sizeKb: partial.sizeKb ?? 480, note: 'Initial upload',
          }],
          uploadedBy: prev.currentUserId,
          uploadedAt: nowISO(),
          updatedAt: nowISO(),
          approvedBy: null,
          notes: partial.notes ?? '',
        }
        let tasks = prev.tasks
        if (doc.taskId) {
          tasks = prev.tasks.map((t) =>
            t.id === doc.taskId
              ? {
                  ...t,
                  documentIds: [...new Set([...t.documentIds, doc.id])],
                  requiredDocuments: t.requiredDocuments.map((rd) =>
                    !rd.documentId && rd.name.toLowerCase() === doc.name.toLowerCase()
                      ? { ...rd, documentId: doc.id }
                      : rd,
                  ),
                  updatedAt: nowISO(),
                }
              : t,
          )
        }
        return withActivity(
          { ...prev, documents: [doc, ...prev.documents], tasks },
          makeActivity('document_uploaded', prev.currentUserId, `Uploaded ${doc.name}`,
            `Stored in Google Drive · ${client.drive.folderName}`,
            { clientId, documentId: doc.id, taskId: doc.taskId, stageId: doc.stageId }),
        )
      })
    },

    addExistingDriveFile(clientId, partial) {
      update((prev) => {
        const client = prev.clients.find((c) => c.id === clientId)
        if (!client) return prev
        const doc: DriveDocument = {
          id: uid('doc'),
          clientId,
          name: partial.name,
          categoryId: partial.categoryId,
          stageId: partial.stageId ?? client.currentStageId,
          taskId: partial.taskId,
          status: 'received',
          required: false,
          driveFileId: partial.driveFileId,
          driveFolderId: client.drive.folderId,
          driveUrl: `https://drive.google.com/file/d/${partial.driveFileId}/view`,
          mimeType: 'application/pdf',
          sizeKb: 0,
          version: 1,
          versions: [{
            version: 1, driveFileId: partial.driveFileId, uploadedAt: nowISO(),
            uploadedBy: prev.currentUserId, sizeKb: 0, note: 'Linked from Google Drive',
          }],
          uploadedBy: prev.currentUserId,
          uploadedAt: nowISO(),
          updatedAt: nowISO(),
          approvedBy: null,
          notes: 'Linked from an existing Drive file — no copy was made.',
        }
        return withActivity(
          { ...prev, documents: [doc, ...prev.documents] },
          makeActivity('document_linked', prev.currentUserId, `Linked ${doc.name} from Google Drive`,
            `Drive file ${partial.driveFileId}`, { clientId, documentId: doc.id }),
        )
      })
    },

    updateDocument(id, changes) {
      update((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => (d.id === id ? { ...d, ...changes, updatedAt: nowISO() } : d)),
      }))
    },

    replaceDocumentVersion(id, note) {
      update((prev) => {
        const doc = prev.documents.find((d) => d.id === id)
        if (!doc) return prev
        const version = doc.version + 1
        const fileId = `${doc.driveFileId || 'file'}_v${version}`
        const next: DriveDocument = {
          ...doc,
          version,
          driveFileId: fileId,
          driveUrl: `https://drive.google.com/file/d/${fileId}/view`,
          status: doc.status === 'required' || doc.status === 'missing' ? 'received' : doc.status,
          uploadedAt: nowISO(),
          uploadedBy: prev.currentUserId,
          updatedAt: nowISO(),
          versions: [
            ...doc.versions.map((v) => ({ ...v, note: v.note === 'Current version' ? 'Superseded' : v.note })),
            { version, driveFileId: fileId, uploadedAt: nowISO(), uploadedBy: prev.currentUserId, sizeKb: doc.sizeKb, note: note || 'Current version' },
          ],
        }
        return withActivity(
          { ...prev, documents: prev.documents.map((d) => (d.id === id ? next : d)) },
          makeActivity('document_replaced', prev.currentUserId, `Replaced ${doc.name}`,
            `Now version ${version}${note ? ` · ${note}` : ''}`, { clientId: doc.clientId, documentId: id }),
        )
      })
    },

    setDocumentStatus(id, docStatus) {
      update((prev) => {
        const doc = prev.documents.find((d) => d.id === id)
        if (!doc) return prev
        const next = {
          ...doc,
          status: docStatus,
          approvedBy: docStatus === 'approved' ? prev.currentUserId : null,
          updatedAt: nowISO(),
        }
        return withActivity(
          { ...prev, documents: prev.documents.map((d) => (d.id === id ? next : d)) },
          makeActivity(docStatus === 'approved' ? 'document_approved' : 'document_uploaded',
            prev.currentUserId, `${doc.name} marked ${docStatus}`, '', {
              clientId: doc.clientId, documentId: id,
            }),
        )
      })
    },

    deleteDocument(id) {
      update((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== id),
        tasks: prev.tasks.map((t) =>
          t.documentIds.includes(id)
            ? {
                ...t,
                documentIds: t.documentIds.filter((x) => x !== id),
                requiredDocuments: t.requiredDocuments.map((rd) =>
                  rd.documentId === id ? { ...rd, documentId: null } : rd,
                ),
              }
            : t,
        ),
      }))
    },

    /* ---------------- settings ---------------- */
    updateWorkspace(changes) {
      update((prev) =>
        withActivity({ ...prev, workspace: { ...prev.workspace, ...changes } },
          makeActivity('settings_changed', prev.currentUserId, 'Workspace settings updated', Object.keys(changes).join(', '))),
      )
    },

    updateDrive(changes) {
      update((prev) =>
        withActivity({ ...prev, drive: { ...prev.drive, ...changes } },
          makeActivity('settings_changed', prev.currentUserId, 'Google Drive settings updated', Object.keys(changes).join(', '))),
      )
    },

    upsertStatus(status) {
      update((prev) => {
        const exists = prev.statuses.some((s) => s.id === status.id)
        return withActivity(
          {
            ...prev,
            statuses: exists
              ? prev.statuses.map((s) => (s.id === status.id ? status : s))
              : [...prev.statuses, status],
          },
          makeActivity('settings_changed', prev.currentUserId, `${exists ? 'Updated' : 'Added'} status "${status.name}"`),
        )
      })
    },

    removeStatus(id) {
      update((prev) => {
        if (prev.tasks.some((t) => t.statusId === id)) return prev
        return { ...prev, statuses: prev.statuses.filter((s) => s.id !== id) }
      })
    },

    upsertPriority(priority) {
      update((prev) => {
        const exists = prev.priorities.some((p) => p.id === priority.id)
        return {
          ...prev,
          priorities: exists
            ? prev.priorities.map((p) => (p.id === priority.id ? priority : p))
            : [...prev.priorities, priority],
        }
      })
    },

    removePriority(id) {
      update((prev) =>
        prev.tasks.some((t) => t.priorityId === id)
          ? prev
          : { ...prev, priorities: prev.priorities.filter((p) => p.id !== id) },
      )
    },

    upsertCategory(category) {
      update((prev) => {
        const exists = prev.categories.some((c) => c.id === category.id)
        return {
          ...prev,
          categories: exists
            ? prev.categories.map((c) => (c.id === category.id ? category : c))
            : [...prev.categories, category],
        }
      })
    },

    removeCategory(id) {
      update((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
        tasks: prev.tasks.map((t) => (t.categoryId === id ? { ...t, categoryId: null } : t)),
      }))
    },

    upsertTag(tag) {
      update((prev) => {
        const exists = prev.tags.some((t) => t.id === tag.id)
        return {
          ...prev,
          tags: exists ? prev.tags.map((t) => (t.id === tag.id ? tag : t)) : [...prev.tags, tag],
        }
      })
    },

    removeTag(id) {
      update((prev) => ({
        ...prev,
        tags: prev.tags.filter((t) => t.id !== id),
        tasks: prev.tasks.map((t) => ({ ...t, tags: t.tags.filter((x) => x !== id) })),
      }))
    },

    upsertDocumentCategory(cat) {
      update((prev) => {
        const exists = prev.documentCategories.some((c) => c.id === cat.id)
        return {
          ...prev,
          documentCategories: exists
            ? prev.documentCategories.map((c) => (c.id === cat.id ? cat : c))
            : [...prev.documentCategories, cat],
        }
      })
    },

    upsertStage(stage) {
      update((prev) => {
        const exists = prev.stages.some((s) => s.id === stage.id)
        return withActivity(
          {
            ...prev,
            stages: exists ? prev.stages.map((s) => (s.id === stage.id ? stage : s)) : [...prev.stages, stage],
          },
          makeActivity('settings_changed', prev.currentUserId, `${exists ? 'Updated' : 'Added'} stage "${stage.name}"`),
        )
      })
    },

    removeStage(id) {
      update((prev) => {
        if (prev.clients.some((c) => c.currentStageId === id)) return prev
        return { ...prev, stages: prev.stages.filter((s) => s.id !== id) }
      })
    },

    reorderStages(journey, orderedIds) {
      update((prev) => {
        const orderMap = new Map(orderedIds.map((id, i) => [id, i + 1]))
        return {
          ...prev,
          stages: prev.stages.map((s) =>
            s.journey === journey && orderMap.has(s.id) ? { ...s, order: orderMap.get(s.id)! } : s,
          ),
        }
      })
    },

    upsertTeamMember(member) {
      update((prev) => {
        const exists = prev.team.some((m) => m.id === member.id)
        return {
          ...prev,
          team: exists ? prev.team.map((m) => (m.id === member.id ? member : m)) : [...prev.team, member],
        }
      })
    },

    removeTeamMember(id) {
      update((prev) => ({
        ...prev,
        team: prev.team.map((m) => (m.id === id ? { ...m, active: false } : m)),
      }))
    },

    upsertRole(role) {
      update((prev) => ({
        ...prev,
        roles: prev.roles.some((r) => r.id === role.id)
          ? prev.roles.map((r) => (r.id === role.id ? role : r))
          : [...prev.roles, role],
      }))
    },

    setCurrentUser(id) {
      update((prev) => ({ ...prev, currentUserId: id }))
    },

    /* ---------------- views + system ---------------- */
    saveView(view) {
      update((prev) => ({
        ...prev,
        savedViews: [
          { ...view, id: uid('sv'), createdBy: prev.currentUserId, createdAt: nowISO() },
          ...prev.savedViews,
        ],
      }))
    },

    deleteSavedView(id) {
      update((prev) => ({ ...prev, savedViews: prev.savedViews.filter((v) => v.id !== id) }))
    },

    markNotificationRead(id) {
      update((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }))
    },

    markAllNotificationsRead() {
      update((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, read: true })),
      }))
    },

    resetWorkspace() {
      window.localStorage.removeItem(STORAGE_KEY)
      update(() => createSeedState())
    },

    exportState() {
      return JSON.stringify({ version: STORAGE_VERSION, state: read() }, null, 2)
    },

    importState(json) {
      const parsed = JSON.parse(json) as { version: number; state: AppState }
      if (!parsed.state || !Array.isArray(parsed.state.tasks)) {
        throw new Error('That file does not look like an AGAM workspace export.')
      }
      update(() => parsed.state)
    },
  }
}

/** Horizon used when materialising recurring instances on demand. */
export const RECURRING_HORIZON = () => addDays(todayISO(), 60)
