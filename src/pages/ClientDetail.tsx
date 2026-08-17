import { useMemo, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import {
  clientSummary, emptyFilters, filterTasks, groupTasks, isComplete, sortTasks,
  useLookups, type GroupKey, type SortKey, type TaskFilters,
} from '../store/selectors'
import { formatDate, formatDateTime, relativeDay, timeAgo, todayISO } from '../lib/dates'
import {
  Avatar, ColorBadge, ConfirmDialog, EmptyState, Field, Modal, ModeSwitch,
  Ring, SearchInput, SectionCard, Tabs, useToast,
} from '../components/ui'
import { Icon } from '../components/Icons'
import { CLIENT_COLUMNS, TaskTable } from '../components/TaskTable'
import type { DocumentStatus, DriveDocument, ID, Property, TemplateApplyMode } from '../types'
import { describeDueRule, type PreviewRow } from '../lib/templates'

type ClientTab = 'overview' | 'tasks' | 'documents' | 'activity'

export function ClientDetail() {
  const { clientId } = useParams<{ clientId: string }>()
  const { state } = useStore()
  const lookups = useLookups()
  const today = todayISO()
  const [tab, setTab] = useState<ClientTab>('overview')
  const [taskStageFilter, setTaskStageFilter] = useState('')

  const client = state.clients.find((c) => c.id === clientId)

  const summary = useMemo(
    () => (client ? clientSummary(state, lookups, client, today) : null),
    [client, state, lookups, today],
  )

  if (!client || !summary) {
    return (
      <div className="card">
        <EmptyState
          icon="alertCircle"
          title="Client not found"
          description="This record may have been removed, or the link is out of date."
          action={<Link className="btn btn--primary" to="/clients">Back to clients</Link>}
        />
      </div>
    )
  }

  const property = client.propertyId ? lookups.propertyById.get(client.propertyId) : undefined
  const owner = lookups.memberById.get(client.ownerId)
  const path = state.stages.filter((s) => s.journey === client.journey).sort((a, b) => a.order - b.order)
  const clientTasks = state.tasks.filter((t) => t.clientId === client.id && !t.deleted)
  const clientDocs = state.documents.filter((d) => d.clientId === client.id)

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row" style={{ gap: 8 }}>
        <Link className="btn btn--ghost btn--sm" to="/clients"><Icon name="chevronLeft" size={13} /> All clients</Link>
        <span className="meta">/ {client.firstName} {client.lastName}</span>
      </div>

      <ClientHeader
        clientId={client.id}
        summary={summary}
        property={property}
        ownerName={owner?.name ?? '—'}
        ownerColor={owner?.color}
      />

      <JourneyTracker
        stages={path}
        currentStageId={client.currentStageId}
        onSelect={(stageId) => {
          setTaskStageFilter(stageId)
          setTab('tasks')
        }}
      />

      <Tabs
        idPrefix="client"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview', icon: 'info' },
          { id: 'tasks', label: 'Tasks', icon: 'checklist', count: clientTasks.filter((t) => !isComplete(t, lookups)).length },
          { id: 'documents', label: 'Documents', icon: 'folder', count: clientDocs.length },
          { id: 'activity', label: 'Activity', icon: 'activity' },
        ]}
      />

      <div id={`client-panel-${tab}`} role="tabpanel" aria-labelledby={`client-tab-${tab}`}>
        {tab === 'overview' && <OverviewTab clientId={client.id} />}
        {tab === 'tasks' && (
          <ClientTasksTab
            key={`${client.id}:${taskStageFilter}`}
            clientId={client.id}
            initialStageId={taskStageFilter}
          />
        )}
        {tab === 'documents' && <DocumentsTab clientId={client.id} />}
        {tab === 'activity' && <ActivityTab clientId={client.id} />}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */

function ClientHeader({
  clientId, summary, property, ownerName, ownerColor,
}: {
  clientId: ID
  summary: ReturnType<typeof clientSummary>
  property: Property | undefined
  ownerName: string
  ownerColor?: string
}) {
  const { state, actions } = useStore()
  const toast = useToast()
  const client = summary.client
  const [advanceOpen, setAdvanceOpen] = useState(false)

  const path = state.stages.filter((s) => s.journey === client.journey).sort((a, b) => a.order - b.order)
  const nextStage = path[summary.stageIndex + 1]

  return (
    <section className="card">
      <div className="card__body" style={{ display: 'grid', gap: 16 }}>
        <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
          <Avatar name={`${client.firstName} ${client.lastName}`} color={client.avatarColor} size="lg" />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="row row--tight">
              <h2 style={{ fontSize: 20 }}>{client.firstName} {client.lastName}</h2>
              <span className="badge badge--muted">{client.journey === 'seller' ? 'Seller Journey' : 'Buyer Journey'}</span>
              <span className="badge badge--gold">{summary.stage?.name}</span>
              <span className={`badge ${client.status === 'active' ? 'badge--success' : 'badge--muted'}`}>
                {client.status === 'active' ? 'Active' : 'Inactive'}
              </span>
              {summary.atRisk && <span className="badge badge--danger"><Icon name="alertTriangle" size={11} /> At risk</span>}
            </div>
            {client.secondaryContact && <p className="meta" style={{ marginTop: 3 }}>Secondary contact: {client.secondaryContact}</p>}
            <div className="row" style={{ marginTop: 9, gap: 16 }}>
              <span className="meta"><Icon name="mapPin" size={12} /> {property?.address ?? 'No property attached'}</span>
              <a className="meta" href={`mailto:${client.email}`}><Icon name="mail" size={12} /> {client.email}</a>
              <a className="meta" href={`tel:${client.phone}`}><Icon name="phone" size={12} /> {client.phone}</a>
              <span className="meta">
                <Avatar name={ownerName} color={ownerColor} size="sm" /> {ownerName}
              </span>
              <span className="meta"><Icon name="calendar" size={12} /> Started {formatDate(client.startDate, 'medium')}</span>
            </div>
          </div>
          <div style={{ display: 'grid', justifyItems: 'center', gap: 6 }}>
            <Ring value={summary.completion} size={64} />
            <span className="meta meta--tiny">Journey completion</span>
          </div>
        </div>

        <div className="grid grid--4" style={{ gap: 12 }}>
          <div className="stat" style={{ cursor: 'default' }}>
            <span className="stat__label">Open tasks</span>
            <span className="stat__value" style={{ fontSize: 22 }}>{summary.open}</span>
            <span className="stat__foot">{summary.completed} completed of {summary.total}</span>
          </div>
          <div className={`stat${summary.overdue ? ' stat--alert' : ''}`} style={{ cursor: 'default' }}>
            <span className="stat__label">Overdue</span>
            <span className="stat__value" style={{ fontSize: 22 }}>{summary.overdue}</span>
            <span className="stat__foot">{summary.dueThisWeek} due this week</span>
          </div>
          <div className={`stat${summary.missingDocuments ? ' stat--warn' : ''}`} style={{ cursor: 'default' }}>
            <span className="stat__label">Missing documents</span>
            <span className="stat__value" style={{ fontSize: 22 }}>{summary.missingDocuments}</span>
            <span className="stat__foot">Required but not received</span>
          </div>
          <div className="stat" style={{ cursor: 'default' }}>
            <span className="stat__label">Stage progress</span>
            <span className="stat__value" style={{ fontSize: 22 }}>{summary.stageIndex + 1}/{summary.stageCount}</span>
            <span className="stat__foot">Day {summary.daysInStage} of ~{summary.stage?.targetDays ?? '—'}</span>
          </div>
        </div>

        <div className="row">
          <button
            type="button"
            className="btn btn--gold"
            disabled={!nextStage}
            onClick={() => setAdvanceOpen(true)}
          >
            <Icon name="arrowRight" size={14} />
            {nextStage ? `Advance to ${nextStage.name}` : 'Journey complete'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              actions.archiveClient(client.id, client.status === 'active')
              toast.push(client.status === 'active' ? 'Client marked inactive' : 'Client reactivated', 'default')
            }}
          >
            <Icon name={client.status === 'active' ? 'archive' : 'refresh'} size={14} />
            {client.status === 'active' ? 'Mark inactive' : 'Reactivate'}
          </button>
          <a className="btn" href={client.drive.folderUrl} target="_blank" rel="noreferrer">
            <Icon name="folder" size={14} /> Open Drive folder
          </a>
          <span className="drive-note"><Icon name="lock" size={12} /> Stored securely in Google Drive · Retrieve here anytime</span>
        </div>
      </div>

      {advanceOpen && nextStage && (
        <AdvanceStageFlow clientId={clientId} nextStageId={nextStage.id} onClose={() => setAdvanceOpen(false)} />
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Journey tracker                                                     */
/* ------------------------------------------------------------------ */

function JourneyTracker({
  stages, currentStageId, onSelect,
}: {
  stages: { id: string; name: string; order: number }[]
  currentStageId: string
  onSelect: (stageId: string) => void
}) {
  const currentIndex = stages.findIndex((s) => s.id === currentStageId)
  return (
    <section className="card">
      <div className="card__body" style={{ paddingBottom: 6 }}>
        <div className="journey-track" role="list" aria-label="Journey stage tracker">
          {stages.map((stage, i) => {
            const state = i < currentIndex ? 'is-done' : i === currentIndex ? 'is-current' : ''
            return (
              <button
                key={stage.id}
                type="button"
                role="listitem"
                className={`journey-step ${state}`}
                onClick={() => onSelect(stage.id)}
                aria-current={i === currentIndex ? 'step' : undefined}
                title={i < currentIndex ? `${stage.name} — complete` : i === currentIndex ? `${stage.name} — active` : `${stage.name} — upcoming`}
              >
                <span className="journey-step__dot">
                  {i < currentIndex ? <Icon name="check" size={13} /> : stage.order}
                </span>
                <span className="journey-step__name">{stage.name}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Advance stage: readiness → template preview → apply                 */
/* ------------------------------------------------------------------ */

function AdvanceStageFlow({
  clientId, nextStageId, onClose,
}: { clientId: ID; nextStageId: ID; onClose: () => void }) {
  const { state, actions } = useStore()
  const toast = useToast()
  const [step, setStep] = useState<'check' | 'override' | 'preview'>('check')
  const [mode, setMode] = useState<TemplateApplyMode>('create_missing')

  const client = state.clients.find((c) => c.id === clientId)!
  const nextStage = state.stages.find((s) => s.id === nextStageId)!
  const readiness = actions.checkStageReadiness(clientId)

  const existingApplication = state.templateApplications.find(
    (a) => a.clientId === clientId && state.stageTemplates.find((t) => t.id === a.stageTemplateId)?.stageId === nextStageId,
  )
  const preview = actions.previewStageTemplate(clientId, nextStageId, mode)

  const doAdvance = (overrideReason?: string) => {
    actions.advanceClientStage(clientId, nextStageId, { overrideReason, applyTemplate: false })
    setStep('preview')
  }

  if (step === 'check' && !readiness.ready) {
    return (
      <Modal
        title={`${nextStage.name} — stage requirements not met`}
        description="These items must be resolved before the client can move forward. An authorised override is available."
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn--danger" onClick={() => setStep('override')}>
              <Icon name="shield" size={13} /> Override and advance
            </button>
          </>
        }
      >
        <div className="stack" style={{ gap: 12 }}>
          <div className="callout callout--warn">
            <Icon name="alertTriangle" size={15} className="callout__icon" />
            <span>{readiness.blockers.length} outstanding item{readiness.blockers.length === 1 ? '' : 's'} in {state.stages.find((s) => s.id === client.currentStageId)?.name}.</span>
          </div>
          <div className="list-rows">
            {readiness.blockers.map((b, i) => (
              <div className="list-row" key={i}>
                <span className={`doc-icon ${b.kind === 'document' ? 'doc-icon--required' : ''}`} style={{ width: 26, height: 26, flexBasis: 26 }}>
                  <Icon name={b.kind === 'document' ? 'file' : b.kind === 'date' ? 'calendar' : b.kind === 'approval' ? 'checkCircle' : 'checklist'} size={13} />
                </span>
                <div className="list-row__main">
                  <div className="list-row__title">{b.label}</div>
                  <div className="list-row__sub">{b.detail}</div>
                </div>
                <span className="badge badge--muted">{b.kind}</span>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    )
  }

  if (step === 'override') {
    return (
      <ConfirmDialog
        title="Override stage requirements"
        message={`Advancing ${client.firstName} ${client.lastName} to ${nextStage.name} with outstanding requirements. This is recorded in the activity history.`}
        confirmLabel="Override and advance"
        danger
        requireReason
        reasonLabel="Override reason (required)"
        onCancel={onClose}
        onConfirm={(reason) => doAdvance(reason)}
      />
    )
  }

  if (step === 'check' && readiness.ready) {
    return (
      <Modal
        title={`Advance to ${nextStage.name}`}
        description="All stage requirements are met."
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn--primary" onClick={() => doAdvance()}>
              <Icon name="arrowRight" size={13} /> Move client forward
            </button>
          </>
        }
      >
        <div className="callout">
          <Icon name="checkCircle" size={15} className="callout__icon" />
          <span>
            Required tasks, documents, approvals and dates for{' '}
            <strong>{state.stages.find((s) => s.id === client.currentStageId)?.name}</strong> are complete.
            After moving, you will preview the {nextStage.name} template before any tasks are created.
          </span>
        </div>
      </Modal>
    )
  }

  // step === 'preview'
  return (
    <TemplatePreviewModal
      title={`${nextStage.name} template preview`}
      description={
        preview.template
          ? `${preview.template.name} v${preview.template.version} · ${preview.rows.filter((r) => r.included).length} of ${preview.rows.length} tasks will be created.`
          : 'No published template exists for this stage yet.'
      }
      rows={preview.rows}
      mode={mode}
      onModeChange={setMode}
      showModePicker={Boolean(existingApplication)}
      onClose={onClose}
      onApply={() => {
        const count = actions.applyStageTemplate(clientId, nextStageId, mode)
        toast.push(
          count > 0
            ? `${count} task${count === 1 ? '' : 's'} created for ${nextStage.name}`
            : 'No new tasks were needed',
          'success',
        )
        onClose()
      }}
    />
  )
}

export function TemplatePreviewModal({
  title, description, rows, mode, onModeChange, showModePicker, onClose, onApply, applyLabel = 'Apply template',
}: {
  title: string
  description: string
  rows: PreviewRow[]
  mode: TemplateApplyMode
  onModeChange: (m: TemplateApplyMode) => void
  showModePicker: boolean
  onClose: () => void
  onApply: () => void
  applyLabel?: string
}) {
  const lookups = useLookups()
  const included = rows.filter((r) => r.included).length

  return (
    <Modal
      title={title}
      description={description}
      onClose={onClose}
      width="wide"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn--primary" onClick={onApply} disabled={rows.length === 0}>
            <Icon name="layers" size={13} /> {applyLabel} ({included})
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 14 }}>
        {showModePicker && (
          <div className="callout callout--gold">
            <Icon name="alertTriangle" size={15} className="callout__icon" />
            <div style={{ display: 'grid', gap: 8 }}>
              <span>This client has already had this stage template applied. Choose how to handle the existing tasks.</span>
              <div className="row row--tight">
                {([
                  ['keep_existing', 'Keep existing tasks'],
                  ['create_missing', 'Create only missing tasks'],
                  ['reset_incomplete', 'Reset incomplete tasks'],
                  ['apply_as_new_set', 'Apply latest template as a new set'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`chip${mode === value ? ' is-active' : ''}`}
                    aria-pressed={mode === value}
                    onClick={() => onModeChange(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {rows.length === 0 ? (
          <EmptyState
            icon="layers"
            title="No published template for this stage"
            description="Build and publish a stage template under Set Up · Journey Templates, then apply it here."
          />
        ) : (
          <div className="table-wrap table-wrap--bordered">
            <table className="grid-table" style={{ minWidth: 760 }}>
              <thead>
                <tr>
                  <th scope="col">Task</th>
                  <th scope="col">Due date</th>
                  <th scope="col">Assignee</th>
                  <th scope="col">Priority</th>
                  <th scope="col">Outcome</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const assignee = row.assigneeId ? lookups.memberById.get(row.assigneeId) : undefined
                  const priority = lookups.priorityById.get(row.templateTask.priorityId)
                  return (
                    <tr key={row.templateTask.id} style={{ opacity: row.included ? 1 : 0.55 }}>
                      <td>
                        <div className="cell-title">{row.title}</div>
                        <div className="cell-title__sub truncate" style={{ maxWidth: 420 }}>
                          {describeDueRule(row.templateTask.dueRule)}
                          {row.templateTask.requiredForStageCompletion && ' · required before stage completion'}
                        </div>
                      </td>
                      <td>
                        {row.dueDate
                          ? <span>{formatDate(row.dueDate, 'medium')}</span>
                          : <span className="badge badge--warning" title="The anchor date is not on the client record yet">
                              Awaiting {row.awaiting ?? 'date'}
                            </span>}
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                          <Avatar name={assignee?.name ?? null} color={assignee?.color} size="sm" />
                          <span className="truncate" style={{ maxWidth: 110 }}>{assignee?.name ?? 'Unassigned'}</span>
                        </span>
                      </td>
                      <td>{priority && <ColorBadge label={priority.name} color={priority.color} />}</td>
                      <td>
                        <span className={`badge ${row.action === 'create' ? 'badge--success' : row.action === 'reset' ? 'badge--warning' : 'badge--muted'}`}>
                          {row.note}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Overview tab                                                        */
/* ------------------------------------------------------------------ */

function OverviewTab({ clientId }: { clientId: ID }) {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const today = todayISO()
  const client = state.clients.find((c) => c.id === clientId)!
  const summary = clientSummary(state, lookups, client, today)
  const property = client.propertyId ? lookups.propertyById.get(client.propertyId) : undefined
  const owner = lookups.memberById.get(client.ownerId)
  const dateFields = state.dateFields.filter((f) => f.journeys.includes(client.journey))
  const stageEntries = state.stageHistory
    .filter((h) => h.clientId === clientId)
    .sort((a, b) => (a.enteredAt < b.enteredAt ? -1 : 1))

  const nextTasks = state.tasks
    .filter((t) => t.clientId === clientId && !t.deleted && !t.archived && !isComplete(t, lookups) && t.dueDate)
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))
    .slice(0, 6)

  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 16 }}>
      <div className="stack" style={{ gap: 16 }}>
        <SectionCard title="Client record" description="The permanent source of truth for this relationship.">
          <div className="def-list">
            <DefRow label="Journey">{client.journey === 'seller' ? 'Seller Journey' : 'Buyer Journey'}</DefRow>
            <DefRow label="Current stage">
              <span className="badge badge--gold">{summary.stage?.name}</span>{' '}
              <span className="meta">entered {stageEntries.length ? timeAgo(stageEntries[stageEntries.length - 1].enteredAt) : '—'}</span>
            </DefRow>
            <DefRow label="Status">
              <select
                className="select select--sm"
                style={{ width: 140 }}
                value={client.status}
                aria-label="Client status"
                onChange={(e) => actions.updateClient(clientId, { status: e.target.value as 'active' | 'inactive' })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </DefRow>
            <DefRow label="Property">
              <select
                className="select select--sm"
                style={{ width: 260 }}
                value={client.propertyId ?? ''}
                aria-label="Property"
                onChange={(e) => actions.updateClient(clientId, { propertyId: e.target.value || null })}
              >
                <option value="">No property attached</option>
                {state.properties.map((p) => <option key={p.id} value={p.id}>{p.address}</option>)}
              </select>
              {property && (
                <div className="meta" style={{ marginTop: 4 }}>
                  {property.city}, {property.state} {property.zip} · {property.propertyType}
                  {property.beds ? ` · ${property.beds} bd / ${property.baths} ba / ${property.sqft?.toLocaleString()} sq ft` : ''}
                  {property.listPrice ? ` · $${property.listPrice.toLocaleString()}` : ''}
                  {property.mlsNumber ? ` · MLS ${property.mlsNumber}` : ''}
                </div>
              )}
            </DefRow>
            <DefRow label="Email"><a href={`mailto:${client.email}`}>{client.email}</a></DefRow>
            <DefRow label="Phone"><a href={`tel:${client.phone}`}>{client.phone}</a></DefRow>
            <DefRow label="Assigned owner">
              <select
                className="select select--sm"
                style={{ width: 200 }}
                value={client.ownerId}
                aria-label="Assigned owner"
                onChange={(e) => actions.updateClient(clientId, { ownerId: e.target.value })}
              >
                {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
              <span className="meta" style={{ marginLeft: 8 }}>{owner?.title}</span>
            </DefRow>
            <DefRow label="Start date">{formatDate(client.startDate, 'long')}</DefRow>
            <DefRow label="Lead source">{client.source}</DefRow>
            <DefRow label="Notes">
              <textarea
                className="textarea"
                style={{ minHeight: 64 }}
                value={client.notes}
                aria-label="Client notes"
                onChange={(e) => actions.updateClient(clientId, { notes: e.target.value })}
              />
            </DefRow>
          </div>
        </SectionCard>

        <SectionCard
          title="Important dates"
          description="These dates drive every relative due-date rule in the stage templates."
        >
          <div className="grid grid--3" style={{ gap: 12 }}>
            {dateFields.map((f) => (
              <Field key={f.key} label={f.label} id={`date-${f.key}`}>
                <input
                  id={`date-${f.key}`}
                  type="date"
                  className="input input--sm"
                  value={client.importantDates[f.key] ?? ''}
                  onChange={(e) =>
                    actions.updateClient(clientId, {
                      importantDates: { ...client.importantDates, [f.key]: e.target.value || undefined },
                    })
                  }
                />
              </Field>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="stack" style={{ gap: 16 }}>
        <SectionCard title="Next up" description="The soonest open work on this file.">
          {nextTasks.length === 0 ? (
            <EmptyState icon="checkCircle" title="Nothing scheduled" description="No open tasks with a due date." />
          ) : (
            <div className="list-rows">
              {nextTasks.map((t) => {
                const overdue = t.dueDate! < today
                const stage = t.stageId ? lookups.stageById.get(t.stageId) : undefined
                return (
                  <div className="list-row" key={t.id}>
                    <div className="list-row__main">
                      <div className="list-row__title">{t.title}</div>
                      <div className="list-row__sub">{stage?.name}</div>
                    </div>
                    <span className={`badge ${overdue ? 'badge--danger' : 'badge--muted'}`}>
                      {relativeDay(t.dueDate!, today)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Stage history" description="Every move, with who made it.">
          <div className="stack" style={{ gap: 0 }}>
            {stageEntries.map((h) => {
              const stage = lookups.stageById.get(h.stageId)
              const by = lookups.memberById.get(h.byUserId)
              return (
                <div className="activity-item" key={h.id}>
                  <span className="activity-item__icon"><Icon name="arrowRight" size={13} /></span>
                  <div className="activity-item__body">
                    <div className="activity-item__summary">{stage?.name}</div>
                    <div className="activity-item__detail">
                      {by?.name ?? 'System'} · {formatDateTime(h.enteredAt)}
                      {h.overrideReason && ` · override: ${h.overrideReason}`}
                    </div>
                  </div>
                  <span className="activity-item__when">
                    {h.exitedAt ? `${Math.max(1, Math.round((new Date(h.exitedAt).getTime() - new Date(h.enteredAt).getTime()) / 86400000))}d` : 'current'}
                  </span>
                </div>
              )
            })}
          </div>
        </SectionCard>

        <SectionCard title="Google Drive" description="Documents live in Drive. This workspace stores the pointers.">
          <div className="stack" style={{ gap: 10 }}>
            <div className="def-list">
              <DefRow label="Folder name">{client.drive.folderName}</DefRow>
              <DefRow label="Folder ID"><span className="mono">{client.drive.folderId}</span></DefRow>
            </div>
            <div className="row row--tight">
              <a className="btn btn--sm" href={client.drive.folderUrl} target="_blank" rel="noreferrer">
                <Icon name="externalLink" size={12} /> Open in Drive
              </a>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => navigator.clipboard?.writeText(client.drive.folderUrl)}
              >
                <Icon name="copy" size={12} /> Copy link
              </button>
            </div>
            <span className="drive-note"><Icon name="lock" size={12} /> Stored securely in Google Drive · Retrieve here anytime</span>
          </div>
        </SectionCard>
      </div>
    </div>
  )
}

function DefRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="def-row">
      <span className="def-row__label">{label}</span>
      <span className="def-row__value">{children}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tasks tab                                                           */
/* ------------------------------------------------------------------ */

function ClientTasksTab({ clientId, initialStageId }: { clientId: ID; initialStageId: string }) {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const today = todayISO()

  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [filters, setFilters] = useState<TaskFilters>({
    ...emptyFilters,
    stageIds: initialStageId ? [initialStageId] : [],
  })
  const [groupBy, setGroupBy] = useState<GroupKey>('stage')
  const [sortKey, setSortKey] = useState<SortKey>('dueDate')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selected, setSelected] = useState<Set<ID>>(new Set())
  const [quickTitle, setQuickTitle] = useState('')

  const client = state.clients.find((c) => c.id === clientId)!
  const stages = state.stages.filter((s) => s.journey === client.journey).sort((a, b) => a.order - b.order)

  const tasks = useMemo(() => {
    const scoped = state.tasks.filter((t) => t.clientId === clientId)
    return sortTasks(filterTasks(scoped, filters, lookups, today), sortKey, sortDir, lookups)
  }, [state.tasks, clientId, filters, lookups, today, sortKey, sortDir])

  const groups = useMemo(() => groupTasks(tasks, groupBy, lookups), [tasks, groupBy, lookups])

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="toolbar">
        <form
          className="quick-add"
          style={{ flex: 1 }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!quickTitle.trim()) return
            actions.createTask({
              title: quickTitle.trim(),
              clientId,
              journey: client.journey,
              stageId: client.currentStageId,
              propertyId: client.propertyId,
              project: `${client.lastName} — ${lookups.stageById.get(client.currentStageId)?.name ?? ''}`,
              assigneeId: client.ownerId,
              dueDate: today,
            })
            setQuickTitle('')
            toast.push('Task added to this client', 'success')
          }}
        >
          <input
            className="input"
            placeholder={`Add a task for ${client.firstName} ${client.lastName}…`}
            aria-label="Quick add task"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
          />
          <button type="submit" className="btn btn--primary"><Icon name="plus" size={13} /> Add task</button>
        </form>
        <div className="toolbar__group">
          <ModeSwitch mode={mode} onChange={setMode} idPrefix="client-tasks" />
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-bar" style={{ flex: 1 }}>
          <div className="field" style={{ width: 210 }}>
            <span className="field__label">Search</span>
            <SearchInput value={filters.search} onChange={(v) => setFilters({ ...filters, search: v })} width={210} placeholder="Search this client’s tasks" />
          </div>
          <Field label="Stage" id="ct-stage">
            <select id="ct-stage" className="select select--sm" style={{ width: 170 }}
              value={filters.stageIds[0] ?? ''}
              onChange={(e) => setFilters({ ...filters, stageIds: e.target.value ? [e.target.value] : [] })}>
              <option value="">All stages</option>
              {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Status" id="ct-status">
            <select id="ct-status" className="select select--sm" style={{ width: 160 }}
              value={filters.statusIds[0] ?? ''}
              onChange={(e) => setFilters({ ...filters, statusIds: e.target.value ? [e.target.value] : [] })}>
              <option value="">All statuses</option>
              {state.statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="Priority" id="ct-priority">
            <select id="ct-priority" className="select select--sm" style={{ width: 130 }}
              value={filters.priorityIds[0] ?? ''}
              onChange={(e) => setFilters({ ...filters, priorityIds: e.target.value ? [e.target.value] : [] })}>
              <option value="">All</option>
              {state.priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Assignee" id="ct-assignee">
            <select id="ct-assignee" className="select select--sm" style={{ width: 150 }}
              value={filters.assigneeIds[0] ?? ''}
              onChange={(e) => setFilters({ ...filters, assigneeIds: e.target.value ? [e.target.value] : [] })}>
              <option value="">Everyone</option>
              <option value="unassigned">Unassigned</option>
              {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Due date" id="ct-due">
            <select id="ct-due" className="select select--sm" style={{ width: 140 }}
              value={filters.dueFilter}
              onChange={(e) => setFilters({ ...filters, dueFilter: e.target.value as TaskFilters['dueFilter'] })}>
              <option value="all">Any</option>
              <option value="overdue">Overdue</option>
              <option value="today">Today</option>
              <option value="this_week">This week</option>
              <option value="next_week">Next week</option>
              <option value="no_date">No due date</option>
            </select>
          </Field>
          <Field label="Category" id="ct-category">
            <select id="ct-category" className="select select--sm" style={{ width: 170 }}
              value={filters.categoryIds[0] ?? ''}
              onChange={(e) => setFilters({ ...filters, categoryIds: e.target.value ? [e.target.value] : [] })}>
              <option value="">All categories</option>
              {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Group by" id="ct-group">
            <select id="ct-group" className="select select--sm" style={{ width: 130 }} value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as GroupKey)}>
              <option value="stage">Stage</option>
              <option value="status">Status</option>
              <option value="assignee">Assignee</option>
              <option value="category">Category</option>
              <option value="none">No grouping</option>
            </select>
          </Field>
        </div>
        <div className="toolbar__group">
          <span className="meta">{tasks.length} tasks</span>
          <button type="button" className="btn btn--sm" onClick={() => setFilters({ ...emptyFilters })}>
            <Icon name="x" size={12} /> Clear
          </button>
        </div>
      </div>

      {selected.size > 0 && (
        <BulkBar
          selected={selected}
          onClear={() => setSelected(new Set())}
          onApply={(changes, note) => {
            actions.bulkUpdateTasks([...selected], changes, note)
            toast.push(`${selected.size} task${selected.size === 1 ? '' : 's'} updated`, 'success')
            setSelected(new Set())
          }}
          onDelete={() => {
            const ids = [...selected]
            actions.deleteTask(ids)
            setSelected(new Set())
            toast.push(`${ids.length} task${ids.length === 1 ? '' : 's'} moved to trash`, 'default', {
              label: 'Undo', onClick: () => actions.restoreTask(ids),
            })
          }}
        />
      )}

      <TaskTable
        groups={groups}
        lookups={lookups}
        columns={CLIENT_COLUMNS}
        mode={mode}
        selected={selected}
        onSelectedChange={setSelected}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={(k) => {
          if (k === sortKey) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
          else { setSortKey(k); setSortDir('asc') }
        }}
        groupBy={groupBy}
        emptyTitle="No tasks for this client yet"
        emptyDescription="Apply a stage template or add a task with the quick-add bar above."
      />
    </div>
  )
}

export function BulkBar({
  selected, onClear, onApply, onDelete,
}: {
  selected: Set<ID>
  onClear: () => void
  onApply: (changes: Record<string, unknown>, note: string) => void
  onDelete: () => void
}) {
  const { state } = useStore()
  return (
    <div className="bulk-bar" role="region" aria-label="Bulk actions">
      <span className="bulk-bar__count">{selected.size} selected</span>
      <select
        className="select select--sm" style={{ width: 160 }} defaultValue=""
        aria-label="Set status"
        onChange={(e) => { if (e.target.value) { onApply({ statusId: e.target.value }, 'Bulk status change'); e.target.value = '' } }}
      >
        <option value="">Set status…</option>
        {state.statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select
        className="select select--sm" style={{ width: 140 }} defaultValue=""
        aria-label="Set priority"
        onChange={(e) => { if (e.target.value) { onApply({ priorityId: e.target.value }, 'Bulk priority change'); e.target.value = '' } }}
      >
        <option value="">Set priority…</option>
        {state.priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <select
        className="select select--sm" style={{ width: 160 }} defaultValue=""
        aria-label="Set assignee"
        onChange={(e) => { if (e.target.value) { onApply({ assigneeId: e.target.value === 'none' ? null : e.target.value }, 'Bulk reassignment'); e.target.value = '' } }}
      >
        <option value="">Reassign to…</option>
        <option value="none">Unassigned</option>
        {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
      <select
        className="select select--sm" style={{ width: 160 }} defaultValue=""
        aria-label="Set stage"
        onChange={(e) => { if (e.target.value) { onApply({ stageId: e.target.value }, 'Bulk stage change'); e.target.value = '' } }}
      >
        <option value="">Set stage…</option>
        {state.stages.map((s) => <option key={s.id} value={s.id}>{s.journey === 'seller' ? 'S' : 'B'} · {s.name}</option>)}
      </select>
      <select
        className="select select--sm" style={{ width: 170 }} defaultValue=""
        aria-label="Set category"
        onChange={(e) => { if (e.target.value) { onApply({ categoryId: e.target.value }, 'Bulk category change'); e.target.value = '' } }}
      >
        <option value="">Set category…</option>
        {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <input
        type="date" className="input input--sm" style={{ width: 148 }}
        aria-label="Set due date"
        onChange={(e) => { if (e.target.value) onApply({ dueDate: e.target.value }, 'Bulk due-date change') }}
      />
      <div className="spacer" />
      <button type="button" className="btn btn--sm btn--danger" onClick={onDelete}>
        <Icon name="trash" size={12} /> Delete
      </button>
      <button type="button" className="btn btn--sm" onClick={onClear}>Clear selection</button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Documents tab                                                       */
/* ------------------------------------------------------------------ */

const DOC_STATUS_TONE: Record<DocumentStatus, string> = {
  required: 'badge--warning',
  missing: 'badge--danger',
  received: 'badge--info',
  signed: 'badge--teal',
  approved: 'badge--success',
}

function DocumentsTab({ clientId }: { clientId: ID }) {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const client = state.clients.find((c) => c.id === clientId)!

  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [docStatus, setDocStatus] = useState('')
  const [stageId, setStageId] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<DriveDocument | null>(null)

  const docs = state.documents
    .filter((d) => d.clientId === clientId)
    .filter((d) => (categoryId ? d.categoryId === categoryId : true))
    .filter((d) => (docStatus ? d.status === docStatus : true))
    .filter((d) => (stageId ? d.stageId === stageId : true))
    .filter((d) => (search ? d.name.toLowerCase().includes(search.toLowerCase()) : true))
    .sort((a, b) => a.name.localeCompare(b.name))

  const missing = state.documents.filter(
    (d) => d.clientId === clientId && d.required && (d.status === 'missing' || d.status === 'required'),
  ).length

  return (
    <div className="stack" style={{ gap: 14 }}>
      <SectionCard
        title="Google Drive folder"
        description="Documents are stored in Google Drive on the backend and stay retrievable from this record."
        actions={
          <>
            <a className="btn btn--sm" href={client.drive.folderUrl} target="_blank" rel="noreferrer">
              <Icon name="externalLink" size={12} /> Open folder
            </a>
            <button type="button" className="btn btn--sm" onClick={() => { navigator.clipboard?.writeText(client.drive.folderUrl); toast.push('Drive folder link copied', 'success') }}>
              <Icon name="copy" size={12} /> Copy link
            </button>
          </>
        }
      >
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row row--tight">
            <span className="doc-icon"><Icon name="folder" size={15} /></span>
            <div>
              <div className="doc-row__name">{client.drive.folderName}</div>
              <div className="doc-row__meta">
                <span className="mono">{client.drive.folderId}</span>
                <span>{state.documents.filter((d) => d.clientId === clientId && d.driveFileId).length} files</span>
                {missing > 0 && <span style={{ color: 'var(--danger)' }}>{missing} required document{missing === 1 ? '' : 's'} outstanding</span>}
              </div>
            </div>
          </div>
          <span className="drive-note"><Icon name="lock" size={12} /> Stored securely in Google Drive · Retrieve here anytime</span>
        </div>
      </SectionCard>

      <div className="toolbar">
        <div className="filter-bar" style={{ flex: 1 }}>
          <div className="field" style={{ width: 220 }}>
            <span className="field__label">Search documents</span>
            <SearchInput value={search} onChange={setSearch} width={220} placeholder="Document name…" />
          </div>
          <Field label="Category" id="doc-cat">
            <select id="doc-cat" className="select select--sm" style={{ width: 180 }} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">All categories</option>
              {state.documentCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Status" id="doc-status">
            <select id="doc-status" className="select select--sm" style={{ width: 150 }} value={docStatus} onChange={(e) => setDocStatus(e.target.value)}>
              <option value="">Any status</option>
              <option value="required">Required</option>
              <option value="missing">Missing</option>
              <option value="received">Received</option>
              <option value="signed">Signed</option>
              <option value="approved">Approved</option>
            </select>
          </Field>
          <Field label="Stage" id="doc-stage">
            <select id="doc-stage" className="select select--sm" style={{ width: 170 }} value={stageId} onChange={(e) => setStageId(e.target.value)}>
              <option value="">All stages</option>
              {state.stages.filter((s) => s.journey === client.journey).sort((a, b) => a.order - b.order).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="toolbar__group">
          <button type="button" className="btn btn--sm" onClick={() => setLinkOpen(true)}>
            <Icon name="link" size={12} /> Add existing Drive file
          </button>
          <button type="button" className="btn btn--sm btn--primary" onClick={() => setUploadOpen(true)}>
            <Icon name="upload" size={12} /> Upload document
          </button>
        </div>
      </div>

      <div className="card card__body--flush">
        {docs.length === 0 ? (
          <EmptyState
            icon="folder"
            title="No documents match these filters"
            description="Upload a new document or link an existing Google Drive file to this client."
            action={<button type="button" className="btn btn--primary" onClick={() => setUploadOpen(true)}>
              <Icon name="upload" size={13} /> Upload document
            </button>}
          />
        ) : (
          docs.map((doc) => {
            const category = doc.categoryId ? lookups.docCategoryById.get(doc.categoryId) : undefined
            const stage = doc.stageId ? lookups.stageById.get(doc.stageId) : undefined
            const task = doc.taskId ? lookups.taskById.get(doc.taskId) : undefined
            const uploader = doc.uploadedBy ? lookups.memberById.get(doc.uploadedBy) : undefined
            const hasFile = Boolean(doc.driveFileId)
            return (
              <div className="doc-row" key={doc.id}>
                <span className={`doc-icon${doc.status === 'missing' ? ' doc-icon--missing' : doc.status === 'required' ? ' doc-icon--required' : ''}`}>
                  <Icon name="file" size={15} />
                </span>
                <div className="doc-row__main">
                  <div className="doc-row__name">
                    {doc.name}
                    {doc.required && <span className="badge badge--muted" style={{ marginLeft: 7 }}>Required</span>}
                  </div>
                  <div className="doc-row__meta">
                    {category && <span>{category.name}</span>}
                    {stage && <span>· {stage.name}</span>}
                    {task && <span>· linked to “{task.title}”</span>}
                    {hasFile && <span>· v{doc.version}</span>}
                    {doc.uploadedAt && <span>· {uploader?.name ?? 'Unknown'} {timeAgo(doc.uploadedAt)}</span>}
                    {hasFile && doc.sizeKb > 0 && <span>· {(doc.sizeKb / 1024).toFixed(1)} MB</span>}
                  </div>
                </div>
                <select
                  className="select select--sm"
                  style={{ width: 130 }}
                  aria-label={`Status for ${doc.name}`}
                  value={doc.status}
                  onChange={(e) => actions.setDocumentStatus(doc.id, e.target.value as DocumentStatus)}
                >
                  <option value="required">Required</option>
                  <option value="missing">Missing</option>
                  <option value="received">Received</option>
                  <option value="signed">Signed</option>
                  <option value="approved">Approved</option>
                </select>
                <span className={`badge ${DOC_STATUS_TONE[doc.status]}`} style={{ width: 84, justifyContent: 'center' }}>
                  {doc.status}
                </span>
                <div className="doc-row__actions">
                  <a
                    className="btn btn--ghost btn--icon"
                    href={hasFile ? doc.driveUrl : undefined}
                    target="_blank"
                    rel="noreferrer"
                    aria-disabled={!hasFile}
                    title={hasFile ? 'Open in Google Drive' : 'No file yet'}
                    style={{ opacity: hasFile ? 1 : 0.4, pointerEvents: hasFile ? 'auto' : 'none' }}
                  >
                    <Icon name="externalLink" size={14} />
                  </a>
                  <a
                    className="btn btn--ghost btn--icon"
                    href={hasFile ? `${doc.driveUrl}?export=download` : undefined}
                    title="Download"
                    style={{ opacity: hasFile ? 1 : 0.4, pointerEvents: hasFile ? 'auto' : 'none' }}
                  >
                    <Icon name="download" size={14} />
                  </a>
                  <button
                    type="button" className="btn btn--ghost btn--icon" title="Copy Drive link"
                    disabled={!hasFile}
                    onClick={() => { navigator.clipboard?.writeText(doc.driveUrl); toast.push('Drive link copied', 'success') }}
                  >
                    <Icon name="link" size={14} />
                  </button>
                  <button
                    type="button" className="btn btn--ghost btn--icon" title="Replace version"
                    onClick={() => { actions.replaceDocumentVersion(doc.id, 'Replaced from the client record'); toast.push(`${doc.name} is now version ${doc.version + 1}`, 'success') }}
                  >
                    <Icon name="refresh" size={14} />
                  </button>
                  <button
                    type="button" className="btn btn--ghost btn--icon" title="Remove document link"
                    onClick={() => setConfirmDelete(doc)}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {uploadOpen && (
        <DocumentModal
          title="Upload document"
          description="The file is stored in Google Drive. This workspace saves the Drive file ID, folder, URL and metadata only."
          clientId={clientId}
          onClose={() => setUploadOpen(false)}
          onSubmit={(payload) => {
            actions.uploadDocument(clientId, payload)
            setUploadOpen(false)
            toast.push(`${payload.name} uploaded to ${client.drive.folderName}`, 'success')
          }}
        />
      )}

      {linkOpen && (
        <DocumentModal
          title="Add an existing Drive file"
          description="Point at a file that already lives in Google Drive. Nothing is copied or duplicated."
          clientId={clientId}
          requireDriveId
          onClose={() => setLinkOpen(false)}
          onSubmit={(payload) => {
            actions.addExistingDriveFile(clientId, {
              name: payload.name,
              driveFileId: payload.driveFileId ?? '',
              categoryId: payload.categoryId ?? null,
              stageId: payload.stageId ?? null,
              taskId: payload.taskId ?? null,
            })
            setLinkOpen(false)
            toast.push(`${payload.name} linked from Google Drive`, 'success')
          }}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Remove document from this record?"
          message={
            <>
              <p>“{confirmDelete.name}” will be unlinked from this client and any task requirement.</p>
              <p style={{ marginTop: 8 }}><strong>The file itself stays in Google Drive</strong> — nothing is deleted from Drive.</p>
            </>
          }
          confirmLabel="Remove link"
          danger
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            actions.deleteDocument(confirmDelete.id)
            toast.push('Document unlinked from this client', 'default')
            setConfirmDelete(null)
          }}
        />
      )}
    </div>
  )
}

interface DocPayload {
  name: string
  categoryId: ID | null
  stageId: ID | null
  taskId: ID | null
  status: DocumentStatus
  required: boolean
  driveFileId?: string
}

function DocumentModal({
  title, description, clientId, requireDriveId, onClose, onSubmit,
}: {
  title: string
  description: string
  clientId: ID
  requireDriveId?: boolean
  onClose: () => void
  onSubmit: (payload: DocPayload) => void
}) {
  const { state } = useStore()
  const client = state.clients.find((c) => c.id === clientId)!
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState<string>(state.documentCategories[0]?.id ?? '')
  const [stageId, setStageId] = useState<string>(client.currentStageId)
  const [taskId, setTaskId] = useState('')
  const [docStatus, setDocStatus] = useState<DocumentStatus>('received')
  const [required, setRequired] = useState(false)
  const [driveFileId, setDriveFileId] = useState('')
  const [touched, setTouched] = useState(false)

  const clientTasks = state.tasks.filter((t) => t.clientId === clientId && !t.deleted)
  const valid = name.trim().length > 1 && (!requireDriveId || driveFileId.trim().length > 4)

  return (
    <Modal
      title={title}
      description={description}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setTouched(true)
              if (!valid) return
              onSubmit({
                name: name.trim(),
                categoryId: categoryId || null,
                stageId: stageId || null,
                taskId: taskId || null,
                status: docStatus,
                required,
                driveFileId: driveFileId.trim(),
              })
            }}
          >
            {requireDriveId ? 'Link file' : 'Upload'}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 13 }}>
        <Field label="Document name" id="doc-name">
          <input id="doc-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Transfer Disclosure Statement" />
          {touched && name.trim().length < 2 && <span className="field__error">Give the document a recognisable name.</span>}
        </Field>
        {requireDriveId && (
          <Field label="Google Drive file ID" id="doc-drive" hint="Copy the ID from the Drive file URL.">
            <input id="doc-drive" className="input mono" value={driveFileId} onChange={(e) => setDriveFileId(e.target.value)} placeholder="1AbCdEfGhIjKlMnOpQrStUv" />
            {touched && driveFileId.trim().length < 5 && <span className="field__error">A Drive file ID is required to link an existing file.</span>}
          </Field>
        )}
        <div className="grid grid--2">
          <Field label="Category" id="doc-mcat">
            <select id="doc-mcat" className="select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">Uncategorised</option>
              {state.documentCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Associated stage" id="doc-mstage">
            <select id="doc-mstage" className="select" value={stageId} onChange={(e) => setStageId(e.target.value)}>
              <option value="">No stage</option>
              {state.stages.filter((s) => s.journey === client.journey).sort((a, b) => a.order - b.order).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Associated task" id="doc-mtask" hint="Linking a task satisfies that task’s document requirement.">
          <select id="doc-mtask" className="select" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
            <option value="">No task</option>
            {clientTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </select>
        </Field>
        <div className="grid grid--2">
          <Field label="Status" id="doc-mstatus">
            <select id="doc-mstatus" className="select" value={docStatus} onChange={(e) => setDocStatus(e.target.value as DocumentStatus)}>
              <option value="received">Received</option>
              <option value="signed">Signed</option>
              <option value="approved">Approved</option>
              <option value="required">Required</option>
              <option value="missing">Missing</option>
            </select>
          </Field>
          <div className="field">
            <span className="field__label">Compliance</span>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <input type="checkbox" className="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
              Required for stage completion
            </label>
          </div>
        </div>
        <div className="callout">
          <Icon name="lock" size={15} className="callout__icon" />
          <span>Stored securely in Google Drive · Retrieve here anytime. Only the Drive file ID, folder ID, URL and metadata are held in this workspace.</span>
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Activity tab                                                        */
/* ------------------------------------------------------------------ */

function ActivityTab({ clientId }: { clientId: ID }) {
  const { state } = useStore()
  const lookups = useLookups()
  const [typeFilter, setTypeFilter] = useState('')

  const events = state.activity
    .filter((a) => a.clientId === clientId)
    .filter((a) => (typeFilter ? a.type === typeFilter : true))

  const types = [...new Set(state.activity.filter((a) => a.clientId === clientId).map((a) => a.type))]

  return (
    <SectionCard
      title="Activity history"
      description="An audit-friendly record of every change on this client — person, date, time, action and affected record."
      actions={
        <select className="select select--sm" style={{ width: 200 }} value={typeFilter}
          aria-label="Filter activity by type" onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All activity</option>
          {types.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
        </select>
      }
    >
      {events.length === 0 ? (
        <EmptyState icon="activity" title="No activity recorded" description="Actions on this client will appear here." />
      ) : (
        <div className="stack" style={{ gap: 0 }}>
          {events.map((a) => {
            const actor = lookups.memberById.get(a.actorId)
            const stage = a.stageId ? lookups.stageById.get(a.stageId) : undefined
            return (
              <div className="activity-item" key={a.id}>
                <Avatar name={actor?.name ?? 'System'} color={actor?.color} size="sm" />
                <div className="activity-item__body">
                  <div className="activity-item__summary">{a.summary}</div>
                  <div className="activity-item__detail">
                    {actor?.name ?? 'System'}
                    {a.detail ? ` · ${a.detail}` : ''}
                    {stage ? ` · ${stage.name}` : ''}
                    {' · '}
                    <span className="badge badge--muted" style={{ fontSize: 10 }}>{a.type.replace(/_/g, ' ')}</span>
                  </div>
                </div>
                <span className="activity-item__when" title={formatDateTime(a.at)}>{formatDateTime(a.at)}</span>
              </div>
            )
          })}
        </div>
      )}
    </SectionCard>
  )
}
