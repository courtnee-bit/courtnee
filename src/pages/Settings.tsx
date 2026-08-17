import { useRef, useState } from 'react'
import { useStore } from '../store/AppStore'
import { useLookups } from '../store/selectors'
import { formatDateTime } from '../lib/dates'
import { PERMISSION_LABELS, PERMISSION_LEVELS } from '../data/config'
import {
  Avatar, ColorBadge, ConfirmDialog, EmptyState, Field, SectionCard, useToast,
} from '../components/ui'
import { Icon } from '../components/Icons'
import { uid } from '../lib/id'
import type {
  DateKey, ID, JourneyKey, PermissionKey, PermissionLevel, PriorityDef, StatusDef, TeamMember,
} from '../types'

const SECTIONS = [
  { id: 'workspace', label: 'Workspace details', icon: 'briefcase' },
  { id: 'stages', label: 'Journey stages', icon: 'layers' },
  { id: 'statuses', label: 'Statuses', icon: 'columns' },
  { id: 'priorities', label: 'Priorities', icon: 'flag' },
  { id: 'categories', label: 'Categories & tags', icon: 'tag' },
  { id: 'team', label: 'Team members', icon: 'users' },
  { id: 'roles', label: 'Team roles & permissions', icon: 'shield' },
  { id: 'hours', label: 'Workweek & date rules', icon: 'clock' },
  { id: 'notifications', label: 'Notifications', icon: 'bell' },
  { id: 'drive', label: 'Google Drive integration', icon: 'folder' },
  { id: 'completion', label: 'Stage-completion rules', icon: 'checkCircle' },
  { id: 'versioning', label: 'Template versioning', icon: 'copy' },
  { id: 'data', label: 'Import / export', icon: 'download' },
  { id: 'audit', label: 'Audit history', icon: 'activity' },
] as const

type SectionId = (typeof SECTIONS)[number]['id']

export function Settings() {
  const [section, setSection] = useState<SectionId>('workspace')

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Settings</h2>
          <p className="page__desc">
            Everything configurable in one place — stages, statuses, priorities, people, permissions, Drive and date rules.
          </p>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 240px) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <nav className="card" aria-label="Settings sections">
          <div className="list-rows">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                className="list-row"
                style={{
                  width: '100%', border: 'none', cursor: 'pointer', textAlign: 'left',
                  background: section === s.id ? 'var(--teal-50)' : 'transparent',
                  color: section === s.id ? 'var(--teal-800)' : 'inherit',
                  fontWeight: section === s.id ? 600 : 400,
                }}
                aria-current={section === s.id}
                onClick={() => setSection(s.id)}
              >
                <Icon name={s.icon} size={14} />
                <span className="list-row__main" style={{ fontSize: 13 }}>{s.label}</span>
              </button>
            ))}
          </div>
        </nav>

        <div className="stack" style={{ gap: 16 }}>
          {section === 'workspace' && <WorkspaceSection />}
          {section === 'stages' && <StagesSection />}
          {section === 'statuses' && <StatusesSection />}
          {section === 'priorities' && <PrioritiesSection />}
          {section === 'categories' && <CategoriesSection />}
          {section === 'team' && <TeamSection />}
          {section === 'roles' && <RolesSection />}
          {section === 'hours' && <HoursSection />}
          {section === 'notifications' && <NotificationsSection />}
          {section === 'drive' && <DriveSection />}
          {section === 'completion' && <CompletionSection />}
          {section === 'versioning' && <VersioningSection />}
          {section === 'data' && <DataSection />}
          {section === 'audit' && <AuditSection />}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function WorkspaceSection() {
  const { state, actions } = useStore()
  return (
    <SectionCard title="Workspace details" description="Names and defaults used across the application.">
      <div className="grid grid--2">
        <Field label="Workspace name" id="ws-name">
          <input id="ws-name" className="input" value={state.workspace.name}
            onChange={(e) => actions.updateWorkspace({ name: e.target.value })} />
        </Field>
        <Field label="Brokerage" id="ws-brokerage">
          <input id="ws-brokerage" className="input" value={state.workspace.brokerage}
            onChange={(e) => actions.updateWorkspace({ brokerage: e.target.value })} />
        </Field>
        <Field label="Time zone" id="ws-tz">
          <input id="ws-tz" className="input" value={state.workspace.timezone}
            onChange={(e) => actions.updateWorkspace({ timezone: e.target.value })} />
        </Field>
        <Field label="Acting as" id="ws-user" hint="Switch the signed-in team member to preview their permissions.">
          <select id="ws-user" className="select" value={state.currentUserId}
            onChange={(e) => actions.setCurrentUser(e.target.value)}>
            {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </Field>
      </div>
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function StagesSection() {
  const { state, actions } = useStore()
  const toast = useToast()
  const [journey, setJourney] = useState<JourneyKey>('seller')
  const stages = state.stages.filter((s) => s.journey === journey).sort((a, b) => a.order - b.order)
  const [dragId, setDragId] = useState<ID | null>(null)

  const reorder = (targetId: ID) => {
    if (!dragId || dragId === targetId) return
    const ids = stages.map((s) => s.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(targetId)
    ids.splice(to, 0, ids.splice(from, 1)[0])
    actions.reorderStages(journey, ids)
    setDragId(null)
  }

  return (
    <SectionCard
      title="Journey stages"
      description="Stages are configurable. Reorder by dragging; the order drives the journey tracker and completion percentage."
      actions={
        <div className="btn-group">
          <button type="button" className={`btn btn--sm${journey === 'seller' ? ' is-active' : ''}`} onClick={() => setJourney('seller')}>Seller</button>
          <button type="button" className={`btn btn--sm${journey === 'buyer' ? ' is-active' : ''}`} onClick={() => setJourney('buyer')}>Buyer</button>
        </div>
      }
    >
      <div className="stack" style={{ gap: 8 }}>
        {stages.map((stage) => {
          const clientCount = state.clients.filter((c) => c.currentStageId === stage.id && !c.archived).length
          return (
            <div
              key={stage.id}
              className="tpl-task"
              draggable
              onDragStart={() => setDragId(stage.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => reorder(stage.id)}
              style={{ opacity: dragId === stage.id ? 0.45 : 1 }}
            >
              <div className="tpl-task__head">
                <span style={{ color: 'var(--ink-300)', cursor: 'grab' }}><Icon name="grip" size={15} /></span>
                <span className="tpl-task__order">{stage.order}</span>
                <input
                  className="cell-input tpl-task__title" value={stage.name}
                  aria-label="Stage name"
                  onChange={(e) => actions.upsertStage({ ...stage, name: e.target.value })}
                />
                <span className="badge badge--muted">{clientCount} client{clientCount === 1 ? '' : 's'}</span>
                <button
                  type="button" className="btn btn--ghost btn--icon"
                  aria-label={`Delete ${stage.name}`}
                  title={clientCount ? 'Move the clients out of this stage first' : 'Delete stage'}
                  disabled={clientCount > 0}
                  onClick={() => { actions.removeStage(stage.id); toast.push('Stage removed', 'default') }}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
              <div className="tpl-task__grid">
                <Field label="Description" id={`sd-${stage.id}`}>
                  <input id={`sd-${stage.id}`} className="input input--sm" value={stage.description}
                    onChange={(e) => actions.upsertStage({ ...stage, description: e.target.value })} />
                </Field>
                <Field label="Target days in stage" id={`st-${stage.id}`}>
                  <input id={`st-${stage.id}`} type="number" min={1} className="input input--sm" value={stage.targetDays}
                    onChange={(e) => actions.upsertStage({ ...stage, targetDays: Math.max(1, Number(e.target.value)) })} />
                </Field>
                <Field label="Colour" id={`sc-${stage.id}`}>
                  <input id={`sc-${stage.id}`} type="color" className="input input--sm" style={{ padding: 2, height: 30 }}
                    value={stage.color} onChange={(e) => actions.upsertStage({ ...stage, color: e.target.value })} />
                </Field>
              </div>
            </div>
          )
        })}
      </div>
      <button
        type="button"
        className="btn btn--block"
        style={{ marginTop: 12 }}
        onClick={() => {
          const order = stages.length + 1
          actions.upsertStage({
            id: uid('stage'), journey, name: `New stage ${order}`, order, description: '',
            targetDays: 7, color: '#157A82',
            completionRules: {
              requireRequiredTasks: true, requireRequiredDocuments: false, requireApprovals: false,
              requiredDates: [], requireNoBlockers: true,
            },
          })
          toast.push('Stage added', 'success')
        }}
      >
        <Icon name="plus" size={13} /> Add stage to the {journey === 'seller' ? 'Seller' : 'Buyer'} Journey
      </button>
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function StatusesSection() {
  const { state, actions } = useStore()
  const toast = useToast()
  return (
    <SectionCard
      title="Statuses"
      description="Status definitions drive the Kanban columns directly. A status flagged as complete counts a task as finished everywhere."
    >
      <div className="table-wrap">
        <table className="grid-table" style={{ minWidth: 820 }}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Description</th>
              <th scope="col">Colour</th>
              <th scope="col">Order</th>
              <th scope="col">Counts as complete</th>
              <th scope="col">Kanban column</th>
              <th scope="col">WIP limit</th>
              <th scope="col">In use</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {[...state.statuses].sort((a, b) => a.order - b.order).map((s) => {
              const inUse = state.tasks.filter((t) => t.statusId === s.id).length
              const update = (patch: Partial<StatusDef>) => actions.upsertStatus({ ...s, ...patch })
              return (
                <tr key={s.id}>
                  <td><input className="cell-input" value={s.name} aria-label="Status name" onChange={(e) => update({ name: e.target.value })} /></td>
                  <td><input className="cell-input" value={s.description} aria-label="Status description" onChange={(e) => update({ description: e.target.value })} /></td>
                  <td><input type="color" className="cell-input" style={{ width: 44, padding: 0 }} value={s.color} aria-label="Status colour" onChange={(e) => update({ color: e.target.value })} /></td>
                  <td><input type="number" className="cell-input" style={{ width: 56 }} value={s.order} aria-label="Order" onChange={(e) => update({ order: Number(e.target.value) })} /></td>
                  <td>
                    <input type="checkbox" className="checkbox" checked={s.countsAsComplete}
                      aria-label={`${s.name} counts as complete`} onChange={(e) => update({ countsAsComplete: e.target.checked })} />
                  </td>
                  <td>
                    <input type="checkbox" className="checkbox" checked={s.showOnKanban}
                      aria-label={`${s.name} shown on Kanban`} onChange={(e) => update({ showOnKanban: e.target.checked })} />
                  </td>
                  <td>
                    <input type="number" min={0} className="cell-input" style={{ width: 66 }} value={s.wipLimit ?? ''}
                      placeholder="none" aria-label="WIP limit"
                      onChange={(e) => update({ wipLimit: e.target.value === '' ? null : Number(e.target.value) })} />
                  </td>
                  <td><span className="badge badge--muted">{inUse}</span></td>
                  <td>
                    <button
                      type="button" className="btn btn--ghost btn--icon" disabled={inUse > 0}
                      title={inUse ? 'Reassign these tasks before deleting the status' : 'Delete status'}
                      aria-label={`Delete ${s.name}`}
                      onClick={() => { actions.removeStatus(s.id); toast.push('Status removed', 'default') }}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <button
        type="button" className="btn" style={{ marginTop: 12 }}
        onClick={() => actions.upsertStatus({
          id: uid('st'), name: 'New status', description: '', color: '#6B7C8C',
          order: state.statuses.length + 1, countsAsComplete: false, showOnKanban: true, wipLimit: null,
        })}
      >
        <Icon name="plus" size={13} /> Add status
      </button>
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function PrioritiesSection() {
  const { state, actions } = useStore()
  return (
    <SectionCard title="Priorities" description="Each priority carries a label, colour, order and an optional response-time expectation.">
      <div className="table-wrap">
        <table className="grid-table" style={{ minWidth: 640 }}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Colour</th>
              <th scope="col">Order</th>
              <th scope="col">Response time (hours)</th>
              <th scope="col">In use</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {[...state.priorities].sort((a, b) => a.order - b.order).map((p) => {
              const inUse = state.tasks.filter((t) => t.priorityId === p.id).length
              const update = (patch: Partial<PriorityDef>) => actions.upsertPriority({ ...p, ...patch })
              return (
                <tr key={p.id}>
                  <td><input className="cell-input" value={p.name} aria-label="Priority name" onChange={(e) => update({ name: e.target.value })} /></td>
                  <td><input type="color" className="cell-input" style={{ width: 44, padding: 0 }} value={p.color} aria-label="Priority colour" onChange={(e) => update({ color: e.target.value })} /></td>
                  <td><input type="number" className="cell-input" style={{ width: 56 }} value={p.order} aria-label="Order" onChange={(e) => update({ order: Number(e.target.value) })} /></td>
                  <td>
                    <input type="number" min={0} className="cell-input" style={{ width: 80 }} value={p.responseHours ?? ''}
                      placeholder="none" aria-label="Response hours"
                      onChange={(e) => update({ responseHours: e.target.value === '' ? null : Number(e.target.value) })} />
                  </td>
                  <td><span className="badge badge--muted">{inUse}</span></td>
                  <td>
                    <button type="button" className="btn btn--ghost btn--icon" disabled={inUse > 0}
                      aria-label={`Delete ${p.name}`} onClick={() => actions.removePriority(p.id)}>
                      <Icon name="trash" size={14} />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <button
        type="button" className="btn" style={{ marginTop: 12 }}
        onClick={() => actions.upsertPriority({ id: uid('pr'), name: 'New priority', color: '#6E8090', order: state.priorities.length + 1, responseHours: null })}
      >
        <Icon name="plus" size={13} /> Add priority
      </button>
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function CategoriesSection() {
  const { state, actions } = useStore()
  const [catName, setCatName] = useState('')
  const [tagName, setTagName] = useState('')
  const [docCatName, setDocCatName] = useState('')

  return (
    <div className="stack" style={{ gap: 16 }}>
      <SectionCard title="Task categories">
        <div className="row row--tight" style={{ marginBottom: 12 }}>
          {state.categories.map((c) => (
            <span key={c.id} className="chip" style={{ cursor: 'default' }}>
              <span className="badge__dot" style={{ background: c.color }} />
              {c.name}
              <button type="button" className="chip__x" aria-label={`Remove ${c.name}`}
                onClick={() => actions.removeCategory(c.id)}>
                <Icon name="x" size={11} />
              </button>
            </span>
          ))}
        </div>
        <form
          className="row row--tight"
          onSubmit={(e) => {
            e.preventDefault()
            if (!catName.trim()) return
            actions.upsertCategory({ id: uid('cat'), name: catName.trim(), color: '#2F6E8F' })
            setCatName('')
          }}
        >
          <input className="input input--sm" style={{ maxWidth: 240 }} placeholder="New category…" aria-label="New category"
            value={catName} onChange={(e) => setCatName(e.target.value)} />
          <button type="submit" className="btn btn--sm"><Icon name="plus" size={12} /> Add</button>
        </form>
      </SectionCard>

      <SectionCard title="Tags">
        <div className="row row--tight" style={{ marginBottom: 12 }}>
          {state.tags.map((t) => (
            <span key={t.id} className="chip" style={{ cursor: 'default' }}>
              <span className="badge__dot" style={{ background: t.color }} />
              {t.name}
              <button type="button" className="chip__x" aria-label={`Remove ${t.name}`} onClick={() => actions.removeTag(t.id)}>
                <Icon name="x" size={11} />
              </button>
            </span>
          ))}
        </div>
        <form
          className="row row--tight"
          onSubmit={(e) => {
            e.preventDefault()
            if (!tagName.trim()) return
            actions.upsertTag({ id: uid('tag'), name: tagName.trim(), color: '#8A6BB5' })
            setTagName('')
          }}
        >
          <input className="input input--sm" style={{ maxWidth: 240 }} placeholder="New tag…" aria-label="New tag"
            value={tagName} onChange={(e) => setTagName(e.target.value)} />
          <button type="submit" className="btn btn--sm"><Icon name="plus" size={12} /> Add</button>
        </form>
      </SectionCard>

      <SectionCard title="Document categories" description="Used to organise files inside each client’s Drive folder.">
        <div className="list-rows">
          {state.documentCategories.map((c) => (
            <div className="list-row" key={c.id}>
              <span className="doc-icon" style={{ width: 26, height: 26, flexBasis: 26 }}><Icon name="folder" size={13} /></span>
              <div className="list-row__main">
                <div className="list-row__title">{c.name}</div>
                <div className="list-row__sub">{c.description}</div>
              </div>
              <span className="badge badge--muted">
                {state.documents.filter((d) => d.categoryId === c.id).length} files
              </span>
            </div>
          ))}
        </div>
        <form
          className="row row--tight" style={{ marginTop: 12 }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!docCatName.trim()) return
            actions.upsertDocumentCategory({ id: uid('dc'), name: docCatName.trim(), description: '' })
            setDocCatName('')
          }}
        >
          <input className="input input--sm" style={{ maxWidth: 240 }} placeholder="New document category…"
            aria-label="New document category" value={docCatName} onChange={(e) => setDocCatName(e.target.value)} />
          <button type="submit" className="btn btn--sm"><Icon name="plus" size={12} /> Add</button>
        </form>
      </SectionCard>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function TeamSection() {
  const { state, actions } = useStore()
  const toast = useToast()
  const [confirm, setConfirm] = useState<TeamMember | null>(null)

  return (
    <SectionCard title="Team members" description="People who can own clients and be assigned tasks.">
      <div className="table-wrap">
        <table className="grid-table" style={{ minWidth: 820 }}>
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Email</th>
              <th scope="col">Title</th>
              <th scope="col">Role</th>
              <th scope="col">Weekly capacity</th>
              <th scope="col">Open tasks</th>
              <th scope="col">Active</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {state.team.map((m) => {
              const update = (patch: Partial<TeamMember>) => actions.upsertTeamMember({ ...m, ...patch })
              const open = state.tasks.filter((t) => t.assigneeId === m.id && !t.deleted).length
              return (
                <tr key={m.id}>
                  <td>
                    <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                      <Avatar name={m.name} color={m.color} size="sm" />
                      <input className="cell-input" value={m.name} aria-label="Member name" onChange={(e) => update({ name: e.target.value })} />
                    </span>
                  </td>
                  <td><input className="cell-input" value={m.email} aria-label="Email" onChange={(e) => update({ email: e.target.value })} /></td>
                  <td><input className="cell-input" value={m.title} aria-label="Title" onChange={(e) => update({ title: e.target.value })} /></td>
                  <td>
                    <select className="cell-input cell-select" value={m.roleId} aria-label="Role" onChange={(e) => update({ roleId: e.target.value })}>
                      {state.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </td>
                  <td>
                    <input type="number" min={0} className="cell-input" style={{ width: 66 }} value={m.capacityHoursPerWeek}
                      aria-label="Weekly capacity" onChange={(e) => update({ capacityHoursPerWeek: Number(e.target.value) })} />
                  </td>
                  <td><span className="badge badge--muted">{open}</span></td>
                  <td>
                    <input type="checkbox" className="checkbox" checked={m.active}
                      aria-label={`${m.name} active`} onChange={(e) => update({ active: e.target.checked })} />
                  </td>
                  <td>
                    <button type="button" className="btn btn--ghost btn--icon" aria-label={`Deactivate ${m.name}`}
                      onClick={() => setConfirm(m)}>
                      <Icon name="archive" size={14} />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <button
        type="button" className="btn" style={{ marginTop: 12 }}
        onClick={() => actions.upsertTeamMember({
          id: uid('tm'), name: 'New team member', email: '', initials: 'NM', color: '#2F6E8F',
          roleId: 'role_viewer', title: '', active: true, capacityHoursPerWeek: 40,
        })}
      >
        <Icon name="plus" size={13} /> Add team member
      </button>

      {confirm && (
        <ConfirmDialog
          title="Deactivate this team member?"
          message={`${confirm.name} will stop appearing in assignee pickers. Their existing task assignments are preserved.`}
          confirmLabel="Deactivate"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            actions.removeTeamMember(confirm.id)
            toast.push(`${confirm.name} deactivated`, 'default')
            setConfirm(null)
          }}
        />
      )}
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function RolesSection() {
  const { state, actions } = useStore()
  return (
    <SectionCard
      title="Team roles & permissions"
      description="Permissions control client access, task work, templates, stage movement, documents, settings, reporting, overrides and user management."
    >
      <div className="table-wrap">
        <table className="grid-table" style={{ minWidth: 1080 }}>
          <thead>
            <tr>
              <th scope="col">Role</th>
              {(Object.keys(PERMISSION_LABELS) as PermissionKey[]).map((k) => (
                <th key={k} scope="col">{PERMISSION_LABELS[k]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.roles.map((role) => (
              <tr key={role.id}>
                <td>
                  <div className="cell-title">{role.name}</div>
                  <div className="cell-title__sub" style={{ maxWidth: 220, whiteSpace: 'normal' }}>{role.description}</div>
                  <div className="meta meta--tiny" style={{ marginTop: 3 }}>
                    {state.team.filter((m) => m.roleId === role.id && m.active).length} member(s)
                  </div>
                </td>
                {(Object.keys(PERMISSION_LABELS) as PermissionKey[]).map((k) => (
                  <td key={k}>
                    <select
                      className="cell-input cell-select"
                      value={role.permissions[k]}
                      aria-label={`${role.name} — ${PERMISSION_LABELS[k]}`}
                      onChange={(e) => actions.upsertRole({
                        ...role,
                        permissions: { ...role.permissions, [k]: e.target.value as PermissionLevel },
                      })}
                    >
                      {PERMISSION_LEVELS.map((lv) => <option key={lv} value={lv}>{lv}</option>)}
                    </select>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function HoursSection() {
  const { state, actions } = useStore()
  const ws = state.workspace
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return (
    <div className="stack" style={{ gap: 16 }}>
      <SectionCard title="Workweek & business hours" description="Business-day offsets in template rules use this workweek.">
        <div className="field" style={{ marginBottom: 14 }}>
          <span className="field__label">Working days</span>
          <div className="row row--tight">
            {days.map((d, i) => (
              <button
                key={d}
                type="button"
                className={`chip${ws.workweek.includes(i) ? ' is-active' : ''}`}
                aria-pressed={ws.workweek.includes(i)}
                onClick={() => actions.updateWorkspace({
                  workweek: ws.workweek.includes(i) ? ws.workweek.filter((w) => w !== i) : [...ws.workweek, i].sort(),
                })}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid--2">
          <Field label="Business hours start" id="bh-start">
            <input id="bh-start" type="time" className="input" value={ws.businessHours.start}
              onChange={(e) => actions.updateWorkspace({ businessHours: { ...ws.businessHours, start: e.target.value } })} />
          </Field>
          <Field label="Business hours end" id="bh-end">
            <input id="bh-end" type="time" className="input" value={ws.businessHours.end}
              onChange={(e) => actions.updateWorkspace({ businessHours: { ...ws.businessHours, end: e.target.value } })} />
          </Field>
        </div>
      </SectionCard>

      <SectionCard title="Date rules" description="How relative due dates are calculated from anchors.">
        <label className="switch-row">
          <input type="checkbox" className="checkbox" checked={ws.dateRules.businessDaysSkipWeekends}
            onChange={(e) => actions.updateWorkspace({ dateRules: { ...ws.dateRules, businessDaysSkipWeekends: e.target.checked } })} />
          <span>
            <span className="switch-row__label">Business days skip non-working days</span>
            <span className="switch-row__desc">“Two business days after” walks past weekends.</span>
          </span>
        </label>
        <label className="switch-row">
          <input type="checkbox" className="checkbox" checked={ws.dateRules.businessDaysSkipHolidays}
            onChange={(e) => actions.updateWorkspace({ dateRules: { ...ws.dateRules, businessDaysSkipHolidays: e.target.checked } })} />
          <span>
            <span className="switch-row__label">Business days skip holidays</span>
            <span className="switch-row__desc">Uses the holiday list below.</span>
          </span>
        </label>
        <div className="grid grid--2" style={{ marginTop: 12 }}>
          <Field label="Weekend rollover" id="dr-roll" hint="What happens when a calculated date lands on a non-working day.">
            <select id="dr-roll" className="select" value={ws.dateRules.weekendRollover}
              onChange={(e) => actions.updateWorkspace({ dateRules: { ...ws.dateRules, weekendRollover: e.target.value as 'none' | 'forward' | 'backward' } })}>
              <option value="none">Leave it as calculated</option>
              <option value="forward">Roll forward to the next working day</option>
              <option value="backward">Roll back to the previous working day</option>
            </select>
          </Field>
          <Field label="Holidays" id="dr-holidays" hint="Comma-separated YYYY-MM-DD dates.">
            <input
              id="dr-holidays" className="input"
              value={ws.dateRules.holidays.join(', ')}
              placeholder="2026-11-26, 2026-12-25"
              onChange={(e) => actions.updateWorkspace({
                dateRules: {
                  ...ws.dateRules,
                  holidays: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                },
              })}
            />
          </Field>
        </div>
      </SectionCard>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function NotificationsSection() {
  const { state, actions } = useStore()
  const n = state.workspace.notifications
  const rows: { key: keyof typeof n; label: string; desc: string }[] = [
    { key: 'taskAssigned', label: 'Task assigned to me', desc: 'When a task or template application assigns work.' },
    { key: 'taskDueSoon', label: 'Task due soon', desc: 'A reminder the day before a task is due.' },
    { key: 'taskOverdue', label: 'Task overdue', desc: 'When a task passes its due date.' },
    { key: 'documentUploaded', label: 'Document uploaded', desc: 'When a document lands in a client folder.' },
    { key: 'stageChanged', label: 'Stage changed', desc: 'When a client moves forward in their journey.' },
    { key: 'templateApplied', label: 'Template applied', desc: 'When a stage template creates tasks.' },
    { key: 'dailyDigest', label: 'Daily digest', desc: 'A morning summary of today and anything overdue.' },
  ]
  return (
    <SectionCard title="Notifications" description="Control what the team is told about, and when.">
      {rows.map((r) => (
        <label className="switch-row" key={r.key}>
          <input
            type="checkbox" className="checkbox"
            checked={Boolean(n[r.key])}
            onChange={(e) => actions.updateWorkspace({ notifications: { ...n, [r.key]: e.target.checked } })}
          />
          <span>
            <span className="switch-row__label">{r.label}</span>
            <span className="switch-row__desc">{r.desc}</span>
          </span>
        </label>
      ))}
      <div style={{ marginTop: 14, maxWidth: 240 }}>
        <Field label="Daily digest hour" id="digest-hour">
          <input id="digest-hour" type="number" min={0} max={23} className="input" value={n.digestHour}
            onChange={(e) => actions.updateWorkspace({ notifications: { ...n, digestHour: Number(e.target.value) } })} />
        </Field>
      </div>
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function DriveSection() {
  const { state, actions } = useStore()
  const toast = useToast()
  const drive = state.drive
  const [folder, setFolder] = useState('')

  return (
    <div className="stack" style={{ gap: 16 }}>
      <SectionCard
        title="Google Drive integration"
        description="Documents are stored in Google Drive on the backend. This workspace stores the Drive file ID, folder ID, URL, metadata and the client, task and stage associations — never a duplicate copy."
        actions={
          <span className={`badge ${drive.connected ? 'badge--success' : 'badge--danger'}`}>
            {drive.connected ? 'Connected' : 'Not connected'}
          </span>
        }
      >
        <div className="grid grid--2">
          <Field label="Connected account" id="dr-account">
            <input id="dr-account" className="input" value={drive.accountEmail}
              onChange={(e) => actions.updateDrive({ accountEmail: e.target.value })} />
          </Field>
          <Field label="Root folder name" id="dr-root">
            <input id="dr-root" className="input" value={drive.rootFolderName}
              onChange={(e) => actions.updateDrive({ rootFolderName: e.target.value })} />
          </Field>
          <Field label="Root folder ID" id="dr-rootid">
            <input id="dr-rootid" className="input mono" value={drive.rootFolderId}
              onChange={(e) => actions.updateDrive({ rootFolderId: e.target.value })} />
          </Field>
          <Field label="Last synced" id="dr-sync">
            <input id="dr-sync" className="input" value={formatDateTime(drive.lastSyncedAt)} readOnly disabled />
          </Field>
        </div>
        <label className="switch-row" style={{ marginTop: 12 }}>
          <input type="checkbox" className="checkbox" checked={drive.autoCreateClientFolders}
            onChange={(e) => actions.updateDrive({ autoCreateClientFolders: e.target.checked })} />
          <span>
            <span className="switch-row__label">Create a Drive folder automatically for every new client</span>
            <span className="switch-row__desc">Uses the default folder structure below.</span>
          </span>
        </label>
        <div className="row" style={{ marginTop: 12 }}>
          <button
            type="button" className="btn btn--sm"
            onClick={() => { actions.updateDrive({ lastSyncedAt: new Date().toISOString() }); toast.push('Drive metadata refreshed', 'success') }}
          >
            <Icon name="refresh" size={12} /> Refresh connection
          </button>
          <button
            type="button" className={drive.connected ? 'btn btn--sm btn--danger' : 'btn btn--sm btn--primary'}
            onClick={() => { actions.updateDrive({ connected: !drive.connected }); toast.push(drive.connected ? 'Drive disconnected' : 'Drive connected', 'default') }}
          >
            {drive.connected ? 'Disconnect' : 'Connect Google Drive'}
          </button>
        </div>
      </SectionCard>

      <SectionCard title="Default folder structure" description="Sub-folders created inside every new client folder.">
        <div className="stack" style={{ gap: 6 }}>
          {drive.defaultFolderStructure.map((f, i) => (
            <div className="subtask" key={`${f}-${i}`}>
              <Icon name="folder" size={13} />
              <span>{f}</span>
              <button
                type="button" className="btn btn--ghost btn--icon" aria-label={`Remove ${f}`}
                onClick={() => actions.updateDrive({ defaultFolderStructure: drive.defaultFolderStructure.filter((_, idx) => idx !== i) })}
              >
                <Icon name="x" size={12} />
              </button>
            </div>
          ))}
        </div>
        <form
          className="row row--tight" style={{ marginTop: 12 }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!folder.trim()) return
            actions.updateDrive({ defaultFolderStructure: [...drive.defaultFolderStructure, folder.trim()] })
            setFolder('')
          }}
        >
          <input className="input input--sm" style={{ maxWidth: 280 }} placeholder="10 Correspondence"
            aria-label="New default folder" value={folder} onChange={(e) => setFolder(e.target.value)} />
          <button type="submit" className="btn btn--sm"><Icon name="plus" size={12} /> Add folder</button>
        </form>
      </SectionCard>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function CompletionSection() {
  const { state, actions } = useStore()
  const [journey, setJourney] = useState<JourneyKey>('seller')
  const stages = state.stages.filter((s) => s.journey === journey).sort((a, b) => a.order - b.order)
  const dateFields = state.dateFields.filter((f) => f.journeys.includes(journey))

  return (
    <SectionCard
      title="Stage-completion rules"
      description="What must be true before a client can move forward. Anything unmet is shown before the move, and an authorised override requires a reason."
      actions={
        <div className="btn-group">
          <button type="button" className={`btn btn--sm${journey === 'seller' ? ' is-active' : ''}`} onClick={() => setJourney('seller')}>Seller</button>
          <button type="button" className={`btn btn--sm${journey === 'buyer' ? ' is-active' : ''}`} onClick={() => setJourney('buyer')}>Buyer</button>
        </div>
      }
    >
      <div className="stack" style={{ gap: 10 }}>
        {stages.map((stage) => {
          const r = stage.completionRules
          const setRules = (patch: Partial<typeof r>) =>
            actions.upsertStage({ ...stage, completionRules: { ...r, ...patch } })
          return (
            <div className="tpl-task" key={stage.id}>
              <div className="tpl-task__head">
                <span className="tpl-task__order">{stage.order}</span>
                <span className="tpl-task__title">{stage.name}</span>
              </div>
              <div className="row" style={{ gap: 14 }}>
                <label className="row row--tight" style={{ fontSize: 12.5 }}>
                  <input type="checkbox" className="checkbox" checked={r.requireRequiredTasks}
                    onChange={(e) => setRules({ requireRequiredTasks: e.target.checked })} />
                  All required tasks completed
                </label>
                <label className="row row--tight" style={{ fontSize: 12.5 }}>
                  <input type="checkbox" className="checkbox" checked={r.requireRequiredDocuments}
                    onChange={(e) => setRules({ requireRequiredDocuments: e.target.checked })} />
                  Required documents received
                </label>
                <label className="row row--tight" style={{ fontSize: 12.5 }}>
                  <input type="checkbox" className="checkbox" checked={r.requireApprovals}
                    onChange={(e) => setRules({ requireApprovals: e.target.checked })} />
                  Required approvals completed
                </label>
                <label className="row row--tight" style={{ fontSize: 12.5 }}>
                  <input type="checkbox" className="checkbox" checked={r.requireNoBlockers}
                    onChange={(e) => setRules({ requireNoBlockers: e.target.checked })} />
                  No unresolved blockers
                </label>
              </div>
              <div className="field">
                <span className="field__label">Required dates</span>
                <div className="row row--tight">
                  {dateFields.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      className={`chip${r.requiredDates.includes(f.key) ? ' is-active' : ''}`}
                      aria-pressed={r.requiredDates.includes(f.key)}
                      onClick={() => setRules({
                        requiredDates: r.requiredDates.includes(f.key)
                          ? r.requiredDates.filter((k) => k !== f.key)
                          : [...r.requiredDates, f.key as DateKey],
                      })}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function VersioningSection() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()

  return (
    <SectionCard
      title="Template versioning"
      description="Every stage template carries a version. Publishing a version makes it the one used for new applications; existing client tasks are never rewritten automatically."
    >
      <div className="table-wrap">
        <table className="grid-table" style={{ minWidth: 820 }}>
          <thead>
            <tr>
              <th scope="col">Template</th>
              <th scope="col">Journey</th>
              <th scope="col">Stage</th>
              <th scope="col">Version</th>
              <th scope="col">State</th>
              <th scope="col">Tasks</th>
              <th scope="col">Updated</th>
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {state.stageTemplates.map((t) => {
              const stage = lookups.stageById.get(t.stageId)
              return (
                <tr key={t.id}>
                  <td className="cell-title">{t.name}</td>
                  <td>{t.journey === 'seller' ? 'Seller' : 'Buyer'}</td>
                  <td>{stage?.name}</td>
                  <td>v{t.version}</td>
                  <td>
                    <span className={`badge ${t.status === 'published' ? 'badge--success' : 'badge--gold'}`}>{t.status}</span>
                  </td>
                  <td>{t.tasks.length}</td>
                  <td className="meta">{formatDateTime(t.updatedAt)}</td>
                  <td>
                    <div className="row row--tight" style={{ flexWrap: 'nowrap' }}>
                      {t.status === 'draft' && (
                        <button type="button" className="btn btn--xs"
                          onClick={() => { actions.publishTemplate(t.id); toast.push(`${t.name} v${t.version} published`, 'success') }}>
                          Publish
                        </button>
                      )}
                      <button type="button" className="btn btn--xs"
                        onClick={() => { actions.duplicateTemplate(t.id); toast.push('Draft copy created', 'success') }}>
                        Duplicate
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function DataSection() {
  const { actions } = useStore()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <div className="stack" style={{ gap: 16 }}>
      <SectionCard title="Import / export" description="Move the whole workspace between environments as a JSON file.">
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              const blob = new Blob([actions.exportState()], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `agam-workspace-${new Date().toISOString().slice(0, 10)}.json`
              a.click()
              URL.revokeObjectURL(url)
              toast.push('Workspace exported', 'success')
            }}
          >
            <Icon name="download" size={13} /> Export workspace
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={13} /> Import workspace
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="sr-only"
            aria-label="Import workspace file"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try {
                const text = await file.text()
                actions.importState(text)
                setError(null)
                toast.push('Workspace imported', 'success')
              } catch (err) {
                const message = err instanceof Error ? err.message : 'The file could not be read.'
                setError(message)
                toast.push(message, 'error')
              } finally {
                e.target.value = ''
              }
            }}
          />
        </div>
        {error && (
          <div className="callout callout--danger" style={{ marginTop: 12 }}>
            <Icon name="alertTriangle" size={15} className="callout__icon" />
            <span>{error}</span>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Reset the sample workspace" description="Restores the demonstration data. Anything you have changed locally is discarded.">
        <button type="button" className="btn btn--danger" onClick={() => setConfirmReset(true)}>
          <Icon name="refresh" size={13} /> Reset to sample data
        </button>
      </SectionCard>

      {confirmReset && (
        <ConfirmDialog
          title="Reset the workspace?"
          message="Every local change — clients, tasks, documents, templates and settings — will be replaced with the original sample data. This cannot be undone."
          confirmLabel="Reset workspace"
          danger
          onCancel={() => setConfirmReset(false)}
          onConfirm={() => {
            actions.resetWorkspace()
            setConfirmReset(false)
            toast.push('Workspace reset to sample data', 'default')
          }}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */

function AuditSection() {
  const { state } = useStore()
  const lookups = useLookups()
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')

  const events = state.activity
    .filter((a) => (type ? a.type === type : true))
    .filter((a) => (search ? `${a.summary} ${a.detail}`.toLowerCase().includes(search.toLowerCase()) : true))
    .slice(0, 200)

  const types = [...new Set(state.activity.map((a) => a.type))].sort()

  return (
    <SectionCard
      title="Audit history"
      description="Every recorded action across the workspace, newest first."
      actions={
        <>
          <input className="input input--sm" style={{ width: 200 }} placeholder="Search activity…"
            aria-label="Search activity" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="select select--sm" style={{ width: 190 }} value={type}
            aria-label="Filter by activity type" onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {types.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
          </select>
        </>
      }
    >
      {events.length === 0 ? (
        <EmptyState icon="activity" title="No matching activity" />
      ) : (
        <div className="stack" style={{ gap: 0 }}>
          {events.map((a) => {
            const actor = lookups.memberById.get(a.actorId)
            const client = a.clientId ? lookups.clientById.get(a.clientId) : undefined
            return (
              <div className="activity-item" key={a.id}>
                <Avatar name={actor?.name ?? 'System'} color={actor?.color} size="sm" />
                <div className="activity-item__body">
                  <div className="activity-item__summary">{a.summary}</div>
                  <div className="activity-item__detail">
                    {actor?.name ?? 'System'}
                    {client ? ` · ${client.firstName} ${client.lastName}` : ''}
                    {a.detail ? ` · ${a.detail}` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <ColorBadge label={a.type.replace(/_/g, ' ')} color="#5f7889" muted />
                  <div className="activity-item__when">{formatDateTime(a.at)}</div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </SectionCard>
  )
}
