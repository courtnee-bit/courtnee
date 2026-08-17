import type {
  CategoryDef,
  DateFieldDef,
  DocumentCategoryDef,
  DriveIntegration,
  Journey,
  JourneyStage,
  PermissionKey,
  PermissionLevel,
  PriorityDef,
  Role,
  StatusDef,
  TagDef,
  TeamMember,
  Workspace,
} from '../types'

export const workspace: Workspace = {
  id: 'ws_agam',
  name: 'AGAM Real Estate Group',
  brokerage: 'AGAM Properties · Certified TCS',
  timezone: 'America/Los_Angeles',
  workweek: [1, 2, 3, 4, 5],
  businessHours: { start: '08:30', end: '17:30' },
  dateRules: {
    businessDaysSkipWeekends: true,
    businessDaysSkipHolidays: true,
    holidays: [],
    weekendRollover: 'forward',
  },
  notifications: {
    taskAssigned: true,
    taskDueSoon: true,
    taskOverdue: true,
    documentUploaded: true,
    stageChanged: true,
    templateApplied: true,
    dailyDigest: true,
    digestHour: 7,
  },
}

export const driveIntegration: DriveIntegration = {
  connected: true,
  accountEmail: 'operations@agamproperties.com',
  rootFolderId: '1AgAm_RooT_ClIeNtS_0001',
  rootFolderName: 'AGAM · Client Files',
  rootFolderUrl: 'https://drive.google.com/drive/folders/1AgAm_RooT_ClIeNtS_0001',
  defaultFolderStructure: [
    '01 Agreements',
    '02 Disclosures',
    '03 Marketing',
    '04 Photos & Media',
    '05 Offers',
    '06 Contract & Addenda',
    '07 Inspections',
    '08 Escrow & Title',
    '09 Closing',
  ],
  autoCreateClientFolders: true,
  lastSyncedAt: new Date(Date.now() - 1000 * 60 * 22).toISOString(),
}

/* ------------------------------------------------------------------ */
/* Roles & permissions                                                 */
/* ------------------------------------------------------------------ */

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  clientAccess: 'Client access',
  taskManagement: 'Task creation & editing',
  taskReassignment: 'Task reassignment',
  templateEditing: 'Template editing',
  stageMovement: 'Stage movement',
  documentAccess: 'Document access',
  settingsAccess: 'Settings access',
  reporting: 'Reporting',
  overrides: 'Overrides',
  userManagement: 'User management',
}

export const PERMISSION_LEVELS: PermissionLevel[] = ['none', 'view', 'edit', 'full']

function perms(overrides: Partial<Record<PermissionKey, PermissionLevel>>): Record<PermissionKey, PermissionLevel> {
  const base: Record<PermissionKey, PermissionLevel> = {
    clientAccess: 'view',
    taskManagement: 'view',
    taskReassignment: 'none',
    templateEditing: 'none',
    stageMovement: 'none',
    documentAccess: 'view',
    settingsAccess: 'none',
    reporting: 'view',
    overrides: 'none',
    userManagement: 'none',
  }
  return { ...base, ...overrides }
}

export const roles: Role[] = [
  {
    id: 'role_admin',
    name: 'Administrator',
    description: 'Full control of the workspace, settings, templates and users.',
    system: true,
    permissions: perms({
      clientAccess: 'full', taskManagement: 'full', taskReassignment: 'full', templateEditing: 'full',
      stageMovement: 'full', documentAccess: 'full', settingsAccess: 'full', reporting: 'full',
      overrides: 'full', userManagement: 'full',
    }),
  },
  {
    id: 'role_ops',
    name: 'Operations Manager',
    description: 'Runs day-to-day operations, templates and team workload.',
    system: true,
    permissions: perms({
      clientAccess: 'full', taskManagement: 'full', taskReassignment: 'full', templateEditing: 'full',
      stageMovement: 'full', documentAccess: 'full', settingsAccess: 'edit', reporting: 'full',
      overrides: 'edit', userManagement: 'edit',
    }),
  },
  {
    id: 'role_tc',
    name: 'Transaction Coordinator',
    description: 'Owns contract-to-close: escrow, contingencies, documents and deadlines.',
    system: true,
    permissions: perms({
      clientAccess: 'edit', taskManagement: 'full', taskReassignment: 'edit', stageMovement: 'edit',
      documentAccess: 'full', reporting: 'view', overrides: 'edit',
    }),
  },
  {
    id: 'role_listing',
    name: 'Listing Coordinator',
    description: 'Owns pre-listing through active listing, marketing and MLS.',
    system: true,
    permissions: perms({
      clientAccess: 'edit', taskManagement: 'full', taskReassignment: 'edit', stageMovement: 'edit',
      documentAccess: 'edit', reporting: 'view',
    }),
  },
  {
    id: 'role_buyer',
    name: 'Buyer Coordinator',
    description: 'Owns buyer onboarding, pre-approval, search and offer preparation.',
    system: true,
    permissions: perms({
      clientAccess: 'edit', taskManagement: 'full', taskReassignment: 'edit', stageMovement: 'edit',
      documentAccess: 'edit', reporting: 'view',
    }),
  },
  {
    id: 'role_agent',
    name: 'Agent',
    description: 'Works their own clients, updates tasks and moves stages.',
    system: true,
    permissions: perms({
      clientAccess: 'edit', taskManagement: 'edit', taskReassignment: 'edit', stageMovement: 'edit',
      documentAccess: 'edit', reporting: 'view',
    }),
  },
  {
    id: 'role_marketing',
    name: 'Marketing Coordinator',
    description: 'Produces media, listing copy and campaign assets.',
    system: true,
    permissions: perms({
      clientAccess: 'view', taskManagement: 'edit', documentAccess: 'edit', reporting: 'view',
    }),
  },
  {
    id: 'role_viewer',
    name: 'Viewer',
    description: 'Read-only access to clients, tasks and reports.',
    system: true,
    permissions: perms({}),
  },
]

export const team: TeamMember[] = [
  { id: 'tm_courtnee', name: 'Courtnee Alvarez', email: 'courtnee@certifiedtcs.com', initials: 'CA', color: '#0F5C63', roleId: 'role_admin', title: 'Director of Operations', active: true, capacityHoursPerWeek: 38 },
  { id: 'tm_marisol', name: 'Marisol Vega', email: 'marisol@agamproperties.com', initials: 'MV', color: '#B4832C', roleId: 'role_ops', title: 'Operations Manager', active: true, capacityHoursPerWeek: 40 },
  { id: 'tm_derek', name: 'Derek Lawson', email: 'derek@agamproperties.com', initials: 'DL', color: '#2F6E8F', roleId: 'role_tc', title: 'Transaction Coordinator', active: true, capacityHoursPerWeek: 40 },
  { id: 'tm_priya', name: 'Priya Raman', email: 'priya@agamproperties.com', initials: 'PR', color: '#5B7C5A', roleId: 'role_listing', title: 'Listing Coordinator', active: true, capacityHoursPerWeek: 36 },
  { id: 'tm_tomas', name: 'Tomás Rivera', email: 'tomas@agamproperties.com', initials: 'TR', color: '#8A5A3B', roleId: 'role_buyer', title: 'Buyer Coordinator', active: true, capacityHoursPerWeek: 36 },
  { id: 'tm_alicia', name: 'Alicia Nomura', email: 'alicia@agamproperties.com', initials: 'AN', color: '#6B4E8F', roleId: 'role_agent', title: 'Listing Agent', active: true, capacityHoursPerWeek: 30 },
  { id: 'tm_grant', name: 'Grant Whitfield', email: 'grant@agamproperties.com', initials: 'GW', color: '#3F5E7A', roleId: 'role_agent', title: 'Buyer Agent', active: true, capacityHoursPerWeek: 30 },
  { id: 'tm_jules', name: 'Jules Okafor', email: 'jules@agamproperties.com', initials: 'JO', color: '#A8553F', roleId: 'role_marketing', title: 'Marketing Coordinator', active: true, capacityHoursPerWeek: 32 },
]

export const currentUserId = 'tm_courtnee'

/* ------------------------------------------------------------------ */
/* Journeys & stages                                                   */
/* ------------------------------------------------------------------ */

export const journeys: Journey[] = [
  {
    id: 'seller',
    name: 'Seller Journey',
    shortName: 'Seller',
    description: 'From first seller conversation through post-close follow up.',
  },
  {
    id: 'buyer',
    name: 'Buyer Journey',
    shortName: 'Buyer',
    description: 'From first buyer conversation through post-close follow up.',
  },
]

const TEAL = ['#0B4A50', '#0F5C63', '#126C74', '#157A82', '#1B8A90']

function stage(
  id: string,
  journey: 'seller' | 'buyer',
  name: string,
  order: number,
  targetDays: number,
  description: string,
  rules: Partial<JourneyStage['completionRules']> = {},
): JourneyStage {
  return {
    id,
    journey,
    name,
    order,
    description,
    targetDays,
    color: TEAL[order % TEAL.length],
    completionRules: {
      requireRequiredTasks: true,
      requireRequiredDocuments: false,
      requireApprovals: false,
      requiredDates: [],
      requireNoBlockers: true,
      ...rules,
    },
  }
}

export const stages: JourneyStage[] = [
  // Seller journey
  stage('sel_new_lead', 'seller', 'New Lead', 1, 3, 'A new seller enquiry has been captured and needs qualifying.'),
  stage('sel_consultation', 'seller', 'Consultation', 2, 7, 'Listing consultation scheduled, held and recapped.', { requiredDates: ['consultationDate'] }),
  stage('sel_pre_listing', 'seller', 'Pre-Listing', 3, 10, 'Agreement signed, disclosures opened, vendors lined up.', { requireRequiredDocuments: true, requiredDates: ['agreementDate'] }),
  stage('sel_listing_prep', 'seller', 'Listing Prep', 4, 12, 'Property prepared, photographed and listing copy approved.', { requiredDates: ['photographyDate'] }),
  stage('sel_active_listing', 'seller', 'Active Listing', 5, 30, 'Live on MLS with showings, feedback and marketing running.', { requiredDates: ['listingDate'] }),
  stage('sel_offer_contract', 'seller', 'Offer & Contract', 6, 7, 'Offers reviewed, negotiated and fully executed.', { requireApprovals: true, requiredDates: ['contractDate'] }),
  stage('sel_escrow', 'seller', 'Escrow', 7, 21, 'Escrow opened, contingencies and repairs tracked to release.', { requireRequiredDocuments: true }),
  stage('sel_closing', 'seller', 'Closing', 8, 10, 'Signing, funding, recording and key handoff.', { requireRequiredDocuments: true, requiredDates: ['closingDate'] }),
  stage('sel_post_close', 'seller', 'Post-Close', 9, 30, 'File archived, review requested, long-term follow up scheduled.'),

  // Buyer journey
  stage('buy_new_lead', 'buyer', 'New Lead', 1, 3, 'A new buyer enquiry has been captured and needs qualifying.'),
  stage('buy_consultation', 'buyer', 'Consultation', 2, 7, 'Buyer consultation held, needs and budget documented.', { requiredDates: ['consultationDate'] }),
  stage('buy_pre_approval', 'buyer', 'Pre-Approval', 3, 10, 'Lender engaged and pre-approval letter on file.', { requireRequiredDocuments: true, requiredDates: ['preApprovalDate'] }),
  stage('buy_agreement', 'buyer', 'Buyer Agreement', 4, 5, 'Buyer representation agreement signed and filed.', { requireRequiredDocuments: true, requiredDates: ['agreementDate'] }),
  stage('buy_home_search', 'buyer', 'Home Search', 5, 45, 'Search set up, tours running, feedback captured.'),
  stage('buy_offer', 'buyer', 'Offer', 6, 7, 'Offer strategy, drafting, submission and negotiation.', { requiredDates: ['offerDate'] }),
  stage('buy_under_contract', 'buyer', 'Under Contract', 7, 10, 'Acceptance, escrow opening and earnest money delivered.', { requireRequiredDocuments: true, requiredDates: ['contractDate'] }),
  stage('buy_inspections', 'buyer', 'Inspections & Contingencies', 8, 17, 'Inspections, appraisal, loan and contingency releases.', { requireApprovals: true, requiredDates: ['inspectionDate'] }),
  stage('buy_closing', 'buyer', 'Closing', 9, 10, 'Final walkthrough, signing, funding and keys.', { requireRequiredDocuments: true, requiredDates: ['closingDate'] }),
  stage('buy_post_close', 'buyer', 'Post-Close', 10, 30, 'File archived, review requested, anniversary plan set.'),
]

export const dateFields: DateFieldDef[] = [
  { key: 'consultationDate', label: 'Consultation date', journeys: ['seller', 'buyer'] },
  { key: 'agreementDate', label: 'Agreement signed', journeys: ['seller', 'buyer'] },
  { key: 'preApprovalDate', label: 'Pre-approval date', journeys: ['buyer'] },
  { key: 'photographyDate', label: 'Photography date', journeys: ['seller'] },
  { key: 'listingDate', label: 'Listing date', journeys: ['seller'] },
  { key: 'offerDate', label: 'Offer date', journeys: ['buyer'] },
  { key: 'contractDate', label: 'Contract date', journeys: ['seller', 'buyer'] },
  { key: 'inspectionDate', label: 'Inspection date', journeys: ['seller', 'buyer'] },
  { key: 'appraisalDate', label: 'Appraisal date', journeys: ['seller', 'buyer'] },
  { key: 'loanApprovalDate', label: 'Loan approval date', journeys: ['buyer'] },
  { key: 'closingDate', label: 'Closing date', journeys: ['seller', 'buyer'] },
  { key: 'possessionDate', label: 'Possession date', journeys: ['seller', 'buyer'] },
]

/* ------------------------------------------------------------------ */
/* Statuses, priorities, categories, tags                              */
/* ------------------------------------------------------------------ */

export const statuses: StatusDef[] = [
  { id: 'st_new', name: 'New Request', description: 'Captured but not yet triaged.', color: '#6B7C8C', order: 1, countsAsComplete: false, showOnKanban: true, wipLimit: null },
  { id: 'st_review', name: 'Needs Review', description: 'Waiting on operations to review and scope.', color: '#8A6BB5', order: 2, countsAsComplete: false, showOnKanban: true, wipLimit: null },
  { id: 'st_assigned', name: 'Assigned', description: 'Owner set, not started yet.', color: '#2F6E8F', order: 3, countsAsComplete: false, showOnKanban: true, wipLimit: null },
  { id: 'st_progress', name: 'In Progress', description: 'Actively being worked.', color: '#0F5C63', order: 4, countsAsComplete: false, showOnKanban: true, wipLimit: 8 },
  { id: 'st_wait_client', name: 'Waiting on Client', description: 'Blocked pending client response or signature.', color: '#B4832C', order: 5, countsAsComplete: false, showOnKanban: true, wipLimit: null },
  { id: 'st_wait_agent', name: 'Waiting on Agent', description: 'Blocked pending the agent.', color: '#A8553F', order: 6, countsAsComplete: false, showOnKanban: true, wipLimit: null },
  { id: 'st_wait_leadership', name: 'Waiting on Leadership', description: 'Escalated for a leadership decision.', color: '#8A5A3B', order: 7, countsAsComplete: false, showOnKanban: true, wipLimit: null },
  { id: 'st_ready_review', name: 'Ready for Review', description: 'Work is done and awaiting approval.', color: '#5B7C5A', order: 8, countsAsComplete: false, showOnKanban: true, wipLimit: 6 },
  { id: 'st_complete', name: 'Completed', description: 'Finished. Counts as complete everywhere.', color: '#2E7D5B', order: 9, countsAsComplete: true, showOnKanban: true, wipLimit: null },
  { id: 'st_archived', name: 'Archived', description: 'Closed out without action. Counts as complete.', color: '#8A94A0', order: 10, countsAsComplete: true, showOnKanban: false, wipLimit: null, isArchiveStatus: true },
]

export const priorities: PriorityDef[] = [
  { id: 'pr_urgent', name: 'Urgent', color: '#B4372F', order: 1, responseHours: 2 },
  { id: 'pr_high', name: 'High', color: '#C4761F', order: 2, responseHours: 8 },
  { id: 'pr_medium', name: 'Medium', color: '#2F6E8F', order: 3, responseHours: 24 },
  { id: 'pr_low', name: 'Low', color: '#6E8090', order: 4, responseHours: 72 },
  { id: 'pr_none', name: 'No Priority', color: '#A3AEB8', order: 5, responseHours: null },
]

export const categories: CategoryDef[] = [
  { id: 'cat_intake', name: 'Intake & Qualifying', color: '#2F6E8F' },
  { id: 'cat_docs', name: 'Documents & Signatures', color: '#0F5C63' },
  { id: 'cat_marketing', name: 'Marketing & Media', color: '#A8553F' },
  { id: 'cat_showings', name: 'Showings & Tours', color: '#5B7C5A' },
  { id: 'cat_offers', name: 'Offers & Negotiation', color: '#B4832C' },
  { id: 'cat_escrow', name: 'Escrow & Title', color: '#6B4E8F' },
  { id: 'cat_inspection', name: 'Inspections & Repairs', color: '#8A5A3B' },
  { id: 'cat_lending', name: 'Lending & Appraisal', color: '#3F5E7A' },
  { id: 'cat_closing', name: 'Closing & Handoff', color: '#2E7D5B' },
  { id: 'cat_followup', name: 'Follow Up & Care', color: '#8A6BB5' },
  { id: 'cat_admin', name: 'Admin & Compliance', color: '#6E8090' },
]

export const tags: TagDef[] = [
  { id: 'tag_compliance', name: 'Compliance', color: '#B4372F' },
  { id: 'tag_client_facing', name: 'Client Facing', color: '#0F5C63' },
  { id: 'tag_vendor', name: 'Vendor', color: '#8A5A3B' },
  { id: 'tag_deadline', name: 'Hard Deadline', color: '#C4761F' },
  { id: 'tag_signature', name: 'Signature Needed', color: '#6B4E8F' },
  { id: 'tag_luxury', name: 'Luxury', color: '#B4832C' },
  { id: 'tag_relocation', name: 'Relocation', color: '#2F6E8F' },
  { id: 'tag_referral', name: 'Referral', color: '#5B7C5A' },
]

export const documentCategories: DocumentCategoryDef[] = [
  { id: 'dc_agreement', name: 'Agreements', description: 'Listing, buyer representation and referral agreements.' },
  { id: 'dc_disclosure', name: 'Disclosures', description: 'Statutory and property disclosures.' },
  { id: 'dc_marketing', name: 'Marketing', description: 'Listing copy, flyers, campaign assets.' },
  { id: 'dc_media', name: 'Photos & Media', description: 'Photography, video, floor plans, drone.' },
  { id: 'dc_offer', name: 'Offers', description: 'Offers received or submitted, counters.' },
  { id: 'dc_contract', name: 'Contract & Addenda', description: 'Executed purchase agreement and addenda.' },
  { id: 'dc_inspection', name: 'Inspections', description: 'Inspection reports, bids, repair requests.' },
  { id: 'dc_escrow', name: 'Escrow & Title', description: 'Escrow instructions, title reports, receipts.' },
  { id: 'dc_lending', name: 'Lending', description: 'Pre-approval letters, loan approval, appraisal.' },
  { id: 'dc_closing', name: 'Closing', description: 'Settlement statements, final docs, keys receipt.' },
]

export const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  required: 'Required',
  missing: 'Missing',
  received: 'Received',
  signed: 'Signed',
  approved: 'Approved',
}
