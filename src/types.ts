/**
 * AGAM Journey Task Tracker — domain model.
 *
 * One source of truth. Every view in the application (Variable Tasks, Daily,
 * Weekly, Monthly, Kanban, Client Tasks, Dashboard, Reports) reads the same
 * `Task` records from this model. No view keeps its own copy of task data.
 */

export type ID = string
export type ISODate = string // 'YYYY-MM-DD'
export type ISODateTime = string // full ISO timestamp

/* ------------------------------------------------------------------ */
/* Workspace & configuration                                           */
/* ------------------------------------------------------------------ */

export interface Workspace {
  id: ID
  name: string
  brokerage: string
  timezone: string
  /** 0 = Sunday … 6 = Saturday */
  workweek: number[]
  businessHours: { start: string; end: string }
  dateRules: {
    /** Skip weekends when a rule asks for business days. */
    businessDaysSkipWeekends: boolean
    /** Also skip the holiday list below. */
    businessDaysSkipHolidays: boolean
    holidays: ISODate[]
    /** When a calculated due date lands on a non-work day. */
    weekendRollover: 'none' | 'forward' | 'backward'
  }
  notifications: {
    taskAssigned: boolean
    taskDueSoon: boolean
    taskOverdue: boolean
    documentUploaded: boolean
    stageChanged: boolean
    templateApplied: boolean
    dailyDigest: boolean
    digestHour: number
  }
}

export interface DriveIntegration {
  connected: boolean
  accountEmail: string
  rootFolderId: string
  rootFolderName: string
  rootFolderUrl: string
  /** Sub-folders created inside each new client folder. */
  defaultFolderStructure: string[]
  autoCreateClientFolders: boolean
  lastSyncedAt: ISODateTime | null
}

export type PermissionKey =
  | 'clientAccess'
  | 'taskManagement'
  | 'taskReassignment'
  | 'templateEditing'
  | 'stageMovement'
  | 'documentAccess'
  | 'settingsAccess'
  | 'reporting'
  | 'overrides'
  | 'userManagement'

export type PermissionLevel = 'none' | 'view' | 'edit' | 'full'

export interface Role {
  id: ID
  name: string
  description: string
  system: boolean
  permissions: Record<PermissionKey, PermissionLevel>
}

export interface TeamMember {
  id: ID
  name: string
  email: string
  initials: string
  color: string
  roleId: ID
  title: string
  active: boolean
  capacityHoursPerWeek: number
}

/* ------------------------------------------------------------------ */
/* Journeys & stages                                                   */
/* ------------------------------------------------------------------ */

export type JourneyKey = 'seller' | 'buyer'

export interface Journey {
  id: JourneyKey
  name: string
  shortName: string
  description: string
}

export interface StageCompletionRules {
  requireRequiredTasks: boolean
  requireRequiredDocuments: boolean
  requireApprovals: boolean
  /** Keys of `Client.importantDates` that must be filled before advancing. */
  requiredDates: DateKey[]
  requireNoBlockers: boolean
}

export interface JourneyStage {
  id: ID
  journey: JourneyKey
  name: string
  order: number
  description: string
  /** Typical number of days a client spends here — powers "at risk" flags. */
  targetDays: number
  color: string
  completionRules: StageCompletionRules
}

export type DateKey =
  | 'consultationDate'
  | 'agreementDate'
  | 'preApprovalDate'
  | 'photographyDate'
  | 'listingDate'
  | 'offerDate'
  | 'contractDate'
  | 'inspectionDate'
  | 'appraisalDate'
  | 'loanApprovalDate'
  | 'closingDate'
  | 'possessionDate'

export interface DateFieldDef {
  key: DateKey
  label: string
  journeys: JourneyKey[]
}

/* ------------------------------------------------------------------ */
/* Task configuration                                                  */
/* ------------------------------------------------------------------ */

export interface StatusDef {
  id: ID
  name: string
  description: string
  color: string
  order: number
  /** A status flagged this way counts the task as finished everywhere. */
  countsAsComplete: boolean
  /** Status definitions drive the Kanban columns directly. */
  showOnKanban: boolean
  wipLimit: number | null
  isArchiveStatus?: boolean
}

export interface PriorityDef {
  id: ID
  name: string
  color: string
  order: number
  /** Optional response-time expectation, in hours. */
  responseHours: number | null
}

export interface CategoryDef {
  id: ID
  name: string
  color: string
}

export interface TagDef {
  id: ID
  name: string
  color: string
}

export interface DocumentCategoryDef {
  id: ID
  name: string
  description: string
}

/* ------------------------------------------------------------------ */
/* Clients & properties                                                */
/* ------------------------------------------------------------------ */

export interface Property {
  id: ID
  address: string
  city: string
  state: string
  zip: string
  propertyType: string
  listPrice: number | null
  mlsNumber: string | null
  beds: number | null
  baths: number | null
  sqft: number | null
}

export interface Client {
  id: ID
  firstName: string
  lastName: string
  secondaryContact: string | null
  journey: JourneyKey
  currentStageId: ID
  status: 'active' | 'inactive'
  propertyId: ID | null
  email: string
  phone: string
  ownerId: ID
  startDate: ISODate
  importantDates: Partial<Record<DateKey, ISODate>>
  drive: {
    folderId: string
    folderName: string
    folderUrl: string
  }
  avatarColor: string
  source: string
  notes: string
  archived: boolean
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface ClientStageHistory {
  id: ID
  clientId: ID
  stageId: ID
  enteredAt: ISODateTime
  exitedAt: ISODateTime | null
  byUserId: ID
  overrideReason: string | null
}

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

export interface Subtask {
  id: ID
  title: string
  done: boolean
}

export interface TaskLink {
  id: ID
  label: string
  url: string
}

/** A document the task expects — resolved against real Drive documents. */
export interface RequiredDocument {
  id: ID
  name: string
  categoryId: ID | null
  documentId: ID | null
}

export interface Task {
  id: ID
  title: string
  description: string

  clientId: ID | null
  journey: JourneyKey | null
  stageId: ID | null
  propertyId: ID | null
  project: string

  statusId: ID
  priorityId: ID
  assigneeId: ID | null
  startDate: ISODate | null
  dueDate: ISODate | null
  categoryId: ID | null

  estimatedHours: number | null
  actualHours: number | null
  dependsOn: ID[]
  blockedBy: ID[]
  tags: ID[]
  notes: string
  subtasks: Subtask[]
  requiredDocuments: RequiredDocument[]
  links: TaskLink[]
  documentIds: ID[]

  createdBy: ID
  createdAt: ISODateTime
  updatedAt: ISODateTime
  completedAt: ISODateTime | null

  /** Provenance — which recurring rule or stage template produced this task. */
  recurringRuleId: ID | null
  stageTemplateId: ID | null
  templateTaskId: ID | null
  templateVersion: number | null

  requiredForStageCompletion: boolean
  requiresApproval: boolean
  approvedBy: ID | null

  /** Ordering inside a day column / planner lane. */
  order: number
  archived: boolean
  deleted: boolean
  deletedAt: ISODateTime | null
}

export interface Comment {
  id: ID
  taskId: ID
  authorId: ID
  body: string
  createdAt: ISODateTime
}

export interface TaskDependency {
  id: ID
  taskId: ID
  dependsOnTaskId: ID
  type: 'depends_on' | 'blocked_by'
}

/* ------------------------------------------------------------------ */
/* Recurring rules                                                     */
/* ------------------------------------------------------------------ */

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'

export interface RecurringRule {
  id: ID
  name: string
  description: string
  frequency: RecurrenceFrequency
  /** Every N days/weeks/months/years. */
  interval: number
  /** For weekly / custom rules: 0 = Sunday … 6 = Saturday. */
  weekdays: number[]
  /** For monthly rules — absolute day of month. */
  dayOfMonth: number | null
  /** For monthly rules — "second Tuesday" style relative date. */
  relative: { nth: number; weekday: number } | null
  /** For yearly rules. */
  monthOfYear: number | null

  startDate: ISODate
  endDate: ISODate | null
  neverEnds: boolean
  paused: boolean

  scope: 'global' | 'client' | 'stage'
  clientId: ID | null
  journey: JourneyKey | null
  stageId: ID | null

  defaults: {
    title: string
    description: string
    statusId: ID
    priorityId: ID
    assigneeId: ID | null
    categoryId: ID | null
    estimatedHours: number | null
    project: string
    tags: ID[]
  }

  /** Instances materialised from this rule keep their own edits. */
  lastGeneratedThrough: ISODate | null
  createdAt: ISODateTime
  createdBy: ID
}

/* ------------------------------------------------------------------ */
/* Journey templates                                                   */
/* ------------------------------------------------------------------ */

export type DueAnchor =
  | 'stage_entered'
  | 'stage_target'
  | 'contract_date'
  | 'closing_date'
  | 'photography_date'
  | 'listing_date'
  | 'inspection_date'
  | 'another_task'
  | 'milestone'
  | 'manual'

export type OffsetUnit = 'calendar_days' | 'business_days' | 'hours' | 'weeks'
export type OffsetDirection = 'same' | 'before' | 'after'

export interface DueDateRule {
  anchor: DueAnchor
  direction: OffsetDirection
  amount: number
  unit: OffsetUnit
  /** Template-task id when the anchor is `another_task`. */
  anchorTemplateTaskId: ID | null
  milestoneName: string | null
  manualDate: ISODate | null
}

export interface TemplateTaskCondition {
  field: 'propertyType' | 'listPrice' | 'source' | 'journey' | 'always'
  operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than'
  value: string
}

export interface TemplateTask {
  id: ID
  order: number
  title: string
  descriptionTemplate: string
  dueRule: DueDateRule
  defaultStatusId: ID
  priorityId: ID
  /** Either a concrete member or a role that is resolved on apply. */
  assigneeId: ID | null
  assigneeRoleId: ID | null
  categoryId: ID | null
  estimatedHours: number | null
  dependsOn: ID[]
  blockedBy: ID[]
  tags: ID[]
  requiredDocuments: { id: ID; name: string; categoryId: ID | null }[]
  subtasks: string[]
  requiredForStageCompletion: boolean
  requiresApproval: boolean
  notifyAssigneeOnCreate: boolean
  condition: TemplateTaskCondition | null
}

export interface StageTemplate {
  id: ID
  journey: JourneyKey
  stageId: ID
  name: string
  description: string
  version: number
  status: 'published' | 'draft'
  tasks: TemplateTask[]
  updatedAt: ISODateTime
  updatedBy: ID
  publishedAt: ISODateTime | null
}

export type TemplateApplyMode =
  | 'keep_existing'
  | 'create_missing'
  | 'reset_incomplete'
  | 'apply_as_new_set'

export interface TemplateApplication {
  id: ID
  clientId: ID
  stageTemplateId: ID
  templateVersion: number
  mode: TemplateApplyMode
  taskIds: ID[]
  appliedAt: ISODateTime
  appliedBy: ID
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

export type DocumentStatus = 'required' | 'missing' | 'received' | 'signed' | 'approved'

export interface DocumentVersion {
  version: number
  driveFileId: string
  uploadedAt: ISODateTime
  uploadedBy: ID
  sizeKb: number
  note: string
}

export interface DriveDocument {
  id: ID
  clientId: ID
  name: string
  categoryId: ID | null
  stageId: ID | null
  taskId: ID | null
  status: DocumentStatus
  required: boolean

  /** Drive is the store of record. We only keep pointers + metadata. */
  driveFileId: string
  driveFolderId: string
  driveUrl: string
  mimeType: string
  sizeKb: number
  version: number
  versions: DocumentVersion[]

  uploadedBy: ID | null
  uploadedAt: ISODateTime | null
  updatedAt: ISODateTime
  approvedBy: ID | null
  notes: string
}

/* ------------------------------------------------------------------ */
/* Milestones, comments, notifications, saved views, activity          */
/* ------------------------------------------------------------------ */

export interface Milestone {
  id: ID
  clientId: ID
  name: string
  date: ISODate
  stageId: ID | null
  dateKey: DateKey | null
  complete: boolean
}

export interface Notification {
  id: ID
  userId: ID
  title: string
  body: string
  taskId: ID | null
  clientId: ID | null
  createdAt: ISODateTime
  read: boolean
}

export interface SavedView {
  id: ID
  name: string
  page: string
  filters: Record<string, unknown>
  createdBy: ID
  createdAt: ISODateTime
  shared: boolean
}

export type ActivityType =
  | 'client_created'
  | 'client_updated'
  | 'stage_changed'
  | 'stage_overridden'
  | 'template_applied'
  | 'template_updated'
  | 'task_created'
  | 'task_reassigned'
  | 'task_status_changed'
  | 'task_due_date_changed'
  | 'task_completed'
  | 'task_archived'
  | 'task_deleted'
  | 'task_restored'
  | 'comment_added'
  | 'document_uploaded'
  | 'document_replaced'
  | 'document_approved'
  | 'document_linked'
  | 'settings_changed'
  | 'recurring_rule_changed'

export interface ActivityEvent {
  id: ID
  type: ActivityType
  actorId: ID
  at: ISODateTime
  clientId: ID | null
  taskId: ID | null
  documentId: ID | null
  stageId: ID | null
  summary: string
  detail: string
}

/* ------------------------------------------------------------------ */
/* Root state                                                          */
/* ------------------------------------------------------------------ */

export interface AppState {
  workspace: Workspace
  drive: DriveIntegration
  roles: Role[]
  team: TeamMember[]
  currentUserId: ID

  journeys: Journey[]
  stages: JourneyStage[]
  dateFields: DateFieldDef[]

  statuses: StatusDef[]
  priorities: PriorityDef[]
  categories: CategoryDef[]
  tags: TagDef[]
  documentCategories: DocumentCategoryDef[]

  properties: Property[]
  clients: Client[]
  stageHistory: ClientStageHistory[]

  tasks: Task[]
  comments: Comment[]
  recurringRules: RecurringRule[]

  stageTemplates: StageTemplate[]
  templateApplications: TemplateApplication[]

  documents: DriveDocument[]
  milestones: Milestone[]
  notifications: Notification[]
  savedViews: SavedView[]
  activity: ActivityEvent[]
}
