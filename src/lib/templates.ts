import type {
  Client,
  DateKey,
  ID,
  ISODate,
  JourneyStage,
  Milestone,
  Property,
  StageTemplate,
  Subtask,
  Task,
  TeamMember,
  TemplateApplyMode,
  TemplateTask,
  Workspace,
} from '../types'
import { addDays, applyOffset, nowISO, type BusinessDayConfig } from './dates'
import { uid } from './id'

/* ------------------------------------------------------------------ */
/* Merge fields                                                        */
/* ------------------------------------------------------------------ */

export const MERGE_FIELDS = [
  '{{Client Name}}',
  '{{Property Address}}',
  '{{Agent Name}}',
  '{{Stage Name}}',
  '{{Contract Date}}',
  '{{Closing Date}}',
  '{{Photography Date}}',
  '{{Listing Date}}',
  '{{Inspection Date}}',
  '{{Journey}}',
] as const

export interface MergeContext {
  client: Client
  property: Property | undefined
  stage: JourneyStage
  agent: TeamMember | undefined
}

export function mergeValues(ctx: MergeContext): Record<string, string> {
  const d = ctx.client.importantDates
  return {
    '{{Client Name}}': `${ctx.client.firstName} ${ctx.client.lastName}`,
    '{{Property Address}}': ctx.property?.address ?? 'the property',
    '{{Agent Name}}': ctx.agent?.name ?? 'the assigned agent',
    '{{Stage Name}}': ctx.stage.name,
    '{{Contract Date}}': d.contractDate ?? 'TBD',
    '{{Closing Date}}': d.closingDate ?? 'TBD',
    '{{Photography Date}}': d.photographyDate ?? 'TBD',
    '{{Listing Date}}': d.listingDate ?? 'TBD',
    '{{Inspection Date}}': d.inspectionDate ?? 'TBD',
    '{{Journey}}': ctx.client.journey === 'seller' ? 'Seller Journey' : 'Buyer Journey',
  }
}

export function applyMergeFields(text: string, ctx: MergeContext): string {
  const values = mergeValues(ctx)
  return Object.entries(values).reduce(
    (acc, [token, value]) => acc.split(token).join(value),
    text,
  )
}

/* ------------------------------------------------------------------ */
/* Due-date resolution                                                 */
/* ------------------------------------------------------------------ */

const ANCHOR_DATE_KEYS: Partial<Record<string, DateKey>> = {
  contract_date: 'contractDate',
  closing_date: 'closingDate',
  photography_date: 'photographyDate',
  listing_date: 'listingDate',
  inspection_date: 'inspectionDate',
}

export const ANCHOR_LABELS: Record<string, string> = {
  stage_entered: 'Stage entered',
  stage_target: 'Stage target date',
  contract_date: 'Contract date',
  closing_date: 'Closing date',
  photography_date: 'Photography date',
  listing_date: 'Listing date',
  inspection_date: 'Inspection date',
  another_task: 'Another task',
  milestone: 'A milestone',
  manual: 'Manually selected date',
}

export const UNIT_LABELS: Record<string, string> = {
  calendar_days: 'calendar days',
  business_days: 'business days',
  hours: 'hours',
  weeks: 'weeks',
}

export function describeDueRule(rule: TemplateTask['dueRule'], anchorTaskTitle?: string): string {
  const anchor =
    rule.anchor === 'another_task'
      ? anchorTaskTitle
        ? `"${anchorTaskTitle}" completing`
        : 'another task'
      : rule.anchor === 'milestone'
        ? rule.milestoneName || 'a milestone'
        : rule.anchor === 'manual'
          ? rule.manualDate || 'a selected date'
          : ANCHOR_LABELS[rule.anchor].toLowerCase()
  if (rule.direction === 'same') return `Same day as ${anchor}`
  const unit = UNIT_LABELS[rule.unit]
  const plural = rule.amount === 1 ? unit.replace(/s$/, '') : unit
  return `${rule.amount} ${plural} ${rule.direction} ${anchor}`
}

export interface ResolveDueContext {
  client: Client
  stage: JourneyStage
  stageEnteredDate: ISODate
  milestones: Milestone[]
  workspace: Workspace
}

function businessCfg(workspace: Workspace): BusinessDayConfig {
  return {
    workweek: workspace.workweek,
    holidays: workspace.dateRules.holidays,
    skipHolidays: workspace.dateRules.businessDaysSkipHolidays,
  }
}

export interface ResolvedDue {
  dueDate: ISODate | null
  /** Set when the anchor date is not yet known on the client record. */
  awaiting: string | null
}

/**
 * Resolve every template task's due date, handling task-to-task anchors by
 * walking the chain (with cycle protection).
 */
export function resolveTemplateDueDates(
  tasks: TemplateTask[],
  ctx: ResolveDueContext,
): Map<ID, ResolvedDue> {
  const cfg = businessCfg(ctx.workspace)
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const result = new Map<ID, ResolvedDue>()

  const resolve = (task: TemplateTask, seen: Set<ID>): ResolvedDue => {
    const cached = result.get(task.id)
    if (cached) return cached
    if (seen.has(task.id)) {
      const cyc: ResolvedDue = { dueDate: null, awaiting: 'circular task dependency' }
      result.set(task.id, cyc)
      return cyc
    }
    seen.add(task.id)

    const rule = task.dueRule
    let anchorDate: ISODate | null = null
    let awaiting: string | null = null

    switch (rule.anchor) {
      case 'stage_entered':
        anchorDate = ctx.stageEnteredDate
        break
      case 'stage_target':
        anchorDate = addDays(ctx.stageEnteredDate, ctx.stage.targetDays)
        break
      case 'another_task': {
        const anchorTask = rule.anchorTemplateTaskId ? byId.get(rule.anchorTemplateTaskId) : undefined
        if (!anchorTask) {
          awaiting = 'anchor task'
        } else {
          const upstream = resolve(anchorTask, seen)
          anchorDate = upstream.dueDate
          if (!anchorDate) awaiting = upstream.awaiting ?? 'anchor task'
        }
        break
      }
      case 'milestone': {
        const ms = ctx.milestones.find(
          (m) => m.clientId === ctx.client.id && m.name.toLowerCase() === (rule.milestoneName ?? '').toLowerCase(),
        )
        if (ms) anchorDate = ms.date
        else awaiting = rule.milestoneName || 'milestone'
        break
      }
      case 'manual':
        anchorDate = rule.manualDate
        if (!anchorDate) awaiting = 'a selected date'
        break
      default: {
        const key = ANCHOR_DATE_KEYS[rule.anchor]
        const value = key ? ctx.client.importantDates[key] : undefined
        if (value) anchorDate = value
        else awaiting = ANCHOR_LABELS[rule.anchor].toLowerCase()
      }
    }

    const resolved: ResolvedDue = anchorDate
      ? { dueDate: applyOffset(anchorDate, rule.direction, rule.amount, rule.unit, cfg), awaiting: null }
      : { dueDate: null, awaiting }
    result.set(task.id, resolved)
    return resolved
  }

  tasks.forEach((t) => resolve(t, new Set()))
  return result
}

/* ------------------------------------------------------------------ */
/* Conditions & assignee resolution                                    */
/* ------------------------------------------------------------------ */

export function conditionMatches(
  condition: TemplateTask['condition'],
  client: Client,
  property: Property | undefined,
): boolean {
  if (!condition || condition.field === 'always') return true
  let actual: string | number = ''
  switch (condition.field) {
    case 'propertyType':
      actual = property?.propertyType ?? ''
      break
    case 'listPrice':
      actual = property?.listPrice ?? 0
      break
    case 'source':
      actual = client.source
      break
    case 'journey':
      actual = client.journey
      break
  }
  const expected = condition.operator === 'greater_than' || condition.operator === 'less_than'
    ? Number(condition.value)
    : condition.value
  switch (condition.operator) {
    case 'equals':
      return String(actual).toLowerCase() === String(expected).toLowerCase()
    case 'not_equals':
      return String(actual).toLowerCase() !== String(expected).toLowerCase()
    case 'greater_than':
      return Number(actual) > Number(expected)
    case 'less_than':
      return Number(actual) < Number(expected)
    default:
      return true
  }
}

export function resolveAssignee(
  templateTask: TemplateTask,
  client: Client,
  team: TeamMember[],
): ID | null {
  if (templateTask.assigneeId) {
    const direct = team.find((m) => m.id === templateTask.assigneeId && m.active)
    if (direct) return direct.id
  }
  if (templateTask.assigneeRoleId) {
    // Prefer the client owner when they hold the role, then any active member.
    const owner = team.find((m) => m.id === client.ownerId)
    if (owner?.roleId === templateTask.assigneeRoleId && owner.active) return owner.id
    const match = team.find((m) => m.roleId === templateTask.assigneeRoleId && m.active)
    if (match) return match.id
  }
  return client.ownerId ?? null
}

/* ------------------------------------------------------------------ */
/* Preview & apply                                                     */
/* ------------------------------------------------------------------ */

export interface PreviewRow {
  templateTask: TemplateTask
  title: string
  description: string
  dueDate: ISODate | null
  awaiting: string | null
  assigneeId: ID | null
  included: boolean
  /** Why the row is excluded, or how it will be treated on apply. */
  note: string
  existingTaskId: ID | null
  action: 'create' | 'skip_existing' | 'reset' | 'skip_condition'
}

export interface PreviewOptions {
  client: Client
  property: Property | undefined
  stage: JourneyStage
  template: StageTemplate
  team: TeamMember[]
  milestones: Milestone[]
  workspace: Workspace
  stageEnteredDate: ISODate
  existingTasks: Task[]
  mode: TemplateApplyMode
  statuses: { id: ID; countsAsComplete: boolean }[]
}

export function previewTemplate(opts: PreviewOptions): PreviewRow[] {
  const {
    client, property, stage, template, team, milestones, workspace,
    stageEnteredDate, existingTasks, mode, statuses,
  } = opts

  const due = resolveTemplateDueDates(template.tasks, {
    client, stage, stageEnteredDate, milestones, workspace,
  })
  const agent = team.find((m) => m.id === client.ownerId)
  const mergeCtx: MergeContext = { client, property, stage, agent }
  const completeIds = new Set(statuses.filter((s) => s.countsAsComplete).map((s) => s.id))

  const clientStageTasks = existingTasks.filter(
    (t) => t.clientId === client.id && t.stageId === stage.id && !t.deleted,
  )

  return [...template.tasks]
    .sort((a, b) => a.order - b.order)
    .map((tt) => {
      const resolved = due.get(tt.id) ?? { dueDate: null, awaiting: null }
      const title = applyMergeFields(tt.title, mergeCtx)
      const description = applyMergeFields(tt.descriptionTemplate, mergeCtx)
      const passesCondition = conditionMatches(tt.condition, client, property)
      const existing = clientStageTasks.find(
        (t) => t.templateTaskId === tt.id || t.title.toLowerCase() === title.toLowerCase(),
      )

      let action: PreviewRow['action'] = 'create'
      let note = 'New task will be created'
      let included = true

      if (!passesCondition) {
        action = 'skip_condition'
        note = 'Skipped — conditional rule not met'
        included = false
      } else if (existing) {
        if (mode === 'keep_existing') {
          action = 'skip_existing'
          note = 'Already exists — keeping current task'
          included = false
        } else if (mode === 'create_missing') {
          action = 'skip_existing'
          note = 'Already exists — no change'
          included = false
        } else if (mode === 'reset_incomplete') {
          if (completeIds.has(existing.statusId)) {
            action = 'skip_existing'
            note = 'Already completed — left untouched'
            included = false
          } else {
            action = 'reset'
            note = 'Incomplete — dates and defaults will be reset'
          }
        } else {
          action = 'create'
          note = 'Duplicate created as a new set'
        }
      }

      return {
        templateTask: tt,
        title,
        description,
        dueDate: resolved.dueDate,
        awaiting: resolved.awaiting,
        assigneeId: resolveAssignee(tt, client, team),
        included,
        note,
        existingTaskId: existing?.id ?? null,
        action,
      }
    })
}

export interface ApplyResult {
  created: Task[]
  updated: { id: ID; changes: Partial<Task> }[]
  skipped: number
  notifyAssigneeIds: ID[]
}

export function buildTasksFromPreview(
  rows: PreviewRow[],
  opts: PreviewOptions & { actorId: ID },
): ApplyResult {
  const { client, stage, template, actorId } = opts
  const now = nowISO()
  const created: Task[] = []
  const updated: ApplyResult['updated'] = []
  const notifyAssigneeIds: ID[] = []
  let skipped = 0

  // Template-task id -> new task id, so dependencies can be rewired.
  const idMap = new Map<ID, ID>()
  rows.forEach((row) => {
    if (row.action === 'create') idMap.set(row.templateTask.id, uid('task'))
    else if (row.existingTaskId) idMap.set(row.templateTask.id, row.existingTaskId)
  })

  rows.forEach((row, index) => {
    const tt = row.templateTask
    if (row.action === 'skip_condition' || row.action === 'skip_existing') {
      skipped += 1
      return
    }
    const mapIds = (ids: ID[]) => ids.map((i) => idMap.get(i)).filter((v): v is ID => Boolean(v))

    if (row.action === 'reset' && row.existingTaskId) {
      updated.push({
        id: row.existingTaskId,
        changes: {
          dueDate: row.dueDate,
          priorityId: tt.priorityId,
          statusId: tt.defaultStatusId,
          assigneeId: row.assigneeId,
          categoryId: tt.categoryId,
          estimatedHours: tt.estimatedHours,
          requiredForStageCompletion: tt.requiredForStageCompletion,
          templateVersion: template.version,
          stageTemplateId: template.id,
          templateTaskId: tt.id,
          updatedAt: now,
        },
      })
      if (tt.notifyAssigneeOnCreate && row.assigneeId) notifyAssigneeIds.push(row.assigneeId)
      return
    }

    const id = idMap.get(tt.id) ?? uid('task')
    const subtasks: Subtask[] = tt.subtasks.map((title) => ({ id: uid('sub'), title, done: false }))

    created.push({
      id,
      title: row.title,
      description: row.description,
      clientId: client.id,
      journey: client.journey,
      stageId: stage.id,
      propertyId: client.propertyId,
      project: `${client.lastName} — ${stage.name}`,
      statusId: tt.defaultStatusId,
      priorityId: tt.priorityId,
      assigneeId: row.assigneeId,
      startDate: null,
      dueDate: row.dueDate,
      categoryId: tt.categoryId,
      estimatedHours: tt.estimatedHours,
      actualHours: null,
      dependsOn: mapIds(tt.dependsOn),
      blockedBy: mapIds(tt.blockedBy),
      tags: [...tt.tags],
      notes: '',
      subtasks,
      requiredDocuments: tt.requiredDocuments.map((rd) => ({
        id: uid('req'),
        name: rd.name,
        categoryId: rd.categoryId,
        documentId: null,
      })),
      links: [],
      documentIds: [],
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      recurringRuleId: null,
      stageTemplateId: template.id,
      templateTaskId: tt.id,
      templateVersion: template.version,
      requiredForStageCompletion: tt.requiredForStageCompletion,
      requiresApproval: tt.requiresApproval,
      approvedBy: null,
      order: index,
      archived: false,
      deleted: false,
      deletedAt: null,
    })

    if (tt.notifyAssigneeOnCreate && row.assigneeId) notifyAssigneeIds.push(row.assigneeId)
  })

  return { created, updated, skipped, notifyAssigneeIds }
}

/* ------------------------------------------------------------------ */
/* Template diffing (before updating an existing client's tasks)       */
/* ------------------------------------------------------------------ */

export interface TemplateDiffRow {
  title: string
  change: 'added' | 'removed' | 'changed' | 'unchanged'
  details: string[]
}

export function diffTemplates(prev: StageTemplate, next: StageTemplate): TemplateDiffRow[] {
  const rows: TemplateDiffRow[] = []
  const prevById = new Map(prev.tasks.map((t) => [t.id, t]))
  const nextById = new Map(next.tasks.map((t) => [t.id, t]))

  next.tasks.forEach((nt) => {
    const pt = prevById.get(nt.id)
    if (!pt) {
      rows.push({ title: nt.title, change: 'added', details: ['New template task'] })
      return
    }
    const details: string[] = []
    if (pt.title !== nt.title) details.push(`Title: "${pt.title}" → "${nt.title}"`)
    if (describeDueRule(pt.dueRule) !== describeDueRule(nt.dueRule)) {
      details.push(`Due rule: ${describeDueRule(pt.dueRule)} → ${describeDueRule(nt.dueRule)}`)
    }
    if (pt.priorityId !== nt.priorityId) details.push('Priority changed')
    if (pt.defaultStatusId !== nt.defaultStatusId) details.push('Default status changed')
    if (pt.categoryId !== nt.categoryId) details.push('Category changed')
    if (pt.estimatedHours !== nt.estimatedHours) details.push('Estimated time changed')
    if (pt.requiredForStageCompletion !== nt.requiredForStageCompletion) {
      details.push(`Required before stage completion: ${pt.requiredForStageCompletion ? 'yes' : 'no'} → ${nt.requiredForStageCompletion ? 'yes' : 'no'}`)
    }
    if (pt.subtasks.join('|') !== nt.subtasks.join('|')) details.push('Subtasks changed')
    if (pt.requiredDocuments.map((d) => d.name).join('|') !== nt.requiredDocuments.map((d) => d.name).join('|')) {
      details.push('Required documents changed')
    }
    rows.push({
      title: nt.title,
      change: details.length ? 'changed' : 'unchanged',
      details: details.length ? details : ['No changes'],
    })
  })

  prev.tasks.forEach((pt) => {
    if (!nextById.has(pt.id)) {
      rows.push({ title: pt.title, change: 'removed', details: ['No longer in the template'] })
    }
  })

  return rows
}
