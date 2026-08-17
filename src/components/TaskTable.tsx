import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { ID, Task } from '../types'
import { useStore } from '../store/AppStore'
import {
  isComplete, isOverdue, subtaskProgress, taskDocumentState,
  type GroupKey, type Lookups, type SortKey, type TaskGroup,
} from '../store/selectors'
import { formatDate, formatDateTime, relativeDay, timeAgo, todayISO } from '../lib/dates'
import { Avatar, ColorBadge, EmptyState, useToast } from './ui'
import { Icon } from './Icons'

export type ColumnKey =
  | 'select' | 'expand' | 'title' | 'client' | 'journey' | 'stage' | 'property'
  | 'project' | 'status' | 'priority' | 'assignee' | 'startDate' | 'dueDate'
  | 'category' | 'documents' | 'actions'

const COLUMN_LABELS: Record<ColumnKey, string> = {
  select: '', expand: '', title: 'Task', client: 'Client', journey: 'Journey',
  stage: 'Stage', property: 'Property', project: 'Project', status: 'Status',
  priority: 'Priority', assignee: 'Assignee', startDate: 'Start date',
  dueDate: 'Due date', category: 'Category', documents: 'Documents', actions: 'Actions',
}

const SORTABLE: Partial<Record<ColumnKey, SortKey>> = {
  title: 'title', client: 'client', stage: 'stage', status: 'status',
  priority: 'priority', assignee: 'assignee', dueDate: 'dueDate', startDate: 'createdAt',
}

export const FULL_COLUMNS: ColumnKey[] = [
  'select', 'expand', 'title', 'client', 'journey', 'stage', 'property', 'project',
  'status', 'priority', 'assignee', 'startDate', 'dueDate', 'category', 'documents', 'actions',
]

export const CLIENT_COLUMNS: ColumnKey[] = [
  'select', 'expand', 'title', 'stage', 'status', 'priority', 'assignee', 'dueDate', 'category', 'documents', 'actions',
]

interface TaskTableProps {
  groups: TaskGroup[]
  lookups: Lookups
  columns?: ColumnKey[]
  mode: 'view' | 'edit'
  selected: Set<ID>
  onSelectedChange: (next: Set<ID>) => void
  sortKey?: SortKey
  sortDir?: 'asc' | 'desc'
  onSortChange?: (key: SortKey) => void
  groupBy?: GroupKey
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
}

export function TaskTable({
  groups, lookups, columns = FULL_COLUMNS, mode, selected, onSelectedChange,
  sortKey, sortDir, onSortChange, groupBy = 'none',
  emptyTitle = 'No tasks match these filters',
  emptyDescription = 'Adjust or clear the filters to see more of the task database.',
  emptyAction,
}: TaskTableProps) {
  const { actions } = useStore()
  const toast = useToast()
  const [expanded, setExpanded] = useState<Set<ID>>(new Set())
  const today = todayISO()

  const allTasks = groups.flatMap((g) => g.tasks)
  const allSelected = allTasks.length > 0 && allTasks.every((t) => selected.has(t.id))

  const toggleAll = () => {
    if (allSelected) onSelectedChange(new Set())
    else onSelectedChange(new Set(allTasks.map((t) => t.id)))
  }

  const toggleOne = (id: ID) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onSelectedChange(next)
  }

  const toggleExpand = (id: ID) => {
    const next = new Set(expanded)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setExpanded(next)
  }

  if (allTasks.length === 0) {
    return (
      <div className="card">
        <EmptyState icon="checklist" title={emptyTitle} description={emptyDescription} action={emptyAction} />
      </div>
    )
  }

  return (
    <div className="table-wrap table-wrap--bordered">
      <table className="grid-table">
        <caption className="sr-only">
          Task database — {allTasks.length} tasks{groupBy !== 'none' ? `, grouped by ${groupBy}` : ''}
        </caption>
        <thead>
          <tr>
            {columns.map((col) => {
              if (col === 'select') {
                return (
                  <th key={col} className="col-narrow" scope="col">
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all visible tasks"
                    />
                  </th>
                )
              }
              if (col === 'expand') return <th key={col} className="col-narrow" scope="col"><span className="sr-only">Expand</span></th>
              const sortable = SORTABLE[col]
              return (
                <th
                  key={col}
                  scope="col"
                  className={`${sortable && onSortChange ? 'is-sortable' : ''}${col === 'actions' ? ' col-actions' : ''}`}
                  onClick={sortable && onSortChange ? () => onSortChange(sortable) : undefined}
                  aria-sort={sortable && sortKey === sortable ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {COLUMN_LABELS[col]}
                  {sortable && sortKey === sortable && (
                    <span className="sort-caret">{sortDir === 'asc' ? '▲' : '▼'}</span>
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <TaskGroupRows
              key={group.key}
              group={group}
              showHeader={groupBy !== 'none'}
              columns={columns}
              lookups={lookups}
              mode={mode}
              selected={selected}
              expanded={expanded}
              today={today}
              onToggleSelect={toggleOne}
              onToggleExpand={toggleExpand}
              onDuplicate={(id) => { actions.duplicateTask(id); toast.push('Task duplicated', 'success') }}
              onArchive={(t) => {
                actions.archiveTask(t.id, !t.archived)
                toast.push(t.archived ? 'Task restored from archive' : 'Task archived', 'default')
              }}
              onDelete={(t) => {
                actions.deleteTask([t.id])
                toast.push('Task moved to trash', 'default', {
                  label: 'Undo',
                  onClick: () => actions.restoreTask([t.id]),
                })
              }}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function TaskGroupRows({
  group, showHeader, columns, lookups, mode, selected, expanded, today,
  onToggleSelect, onToggleExpand, onDuplicate, onArchive, onDelete,
}: {
  group: TaskGroup
  showHeader: boolean
  columns: ColumnKey[]
  lookups: Lookups
  mode: 'view' | 'edit'
  selected: Set<ID>
  expanded: Set<ID>
  today: string
  onToggleSelect: (id: ID) => void
  onToggleExpand: (id: ID) => void
  onDuplicate: (id: ID) => void
  onArchive: (task: Task) => void
  onDelete: (task: Task) => void
}) {
  const done = group.tasks.filter((t) => isComplete(t, lookups)).length
  return (
    <>
      {showHeader && (
        <tr className="is-group-head">
          <td colSpan={columns.length}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {group.color && <span className="badge__dot" style={{ background: group.color }} />}
              {group.label}
              <span className="badge badge--muted">{group.tasks.length}</span>
              <span className="meta">{done} complete</span>
            </span>
          </td>
        </tr>
      )}
      {group.tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          columns={columns}
          lookups={lookups}
          mode={mode}
          isSelected={selected.has(task.id)}
          isExpanded={expanded.has(task.id)}
          today={today}
          onToggleSelect={onToggleSelect}
          onToggleExpand={onToggleExpand}
          onDuplicate={onDuplicate}
          onArchive={onArchive}
          onDelete={onDelete}
        />
      ))}
    </>
  )
}

function TaskRow({
  task, columns, lookups, mode, isSelected, isExpanded, today,
  onToggleSelect, onToggleExpand, onDuplicate, onArchive, onDelete,
}: {
  task: Task
  columns: ColumnKey[]
  lookups: Lookups
  mode: 'view' | 'edit'
  isSelected: boolean
  isExpanded: boolean
  today: string
  onToggleSelect: (id: ID) => void
  onToggleExpand: (id: ID) => void
  onDuplicate: (id: ID) => void
  onArchive: (task: Task) => void
  onDelete: (task: Task) => void
}) {
  const { state, actions } = useStore()
  const complete = isComplete(task, lookups)
  const overdue = isOverdue(task, lookups, today)
  const client = task.clientId ? lookups.clientById.get(task.clientId) : undefined
  const stage = task.stageId ? lookups.stageById.get(task.stageId) : undefined
  const property = task.propertyId ? lookups.propertyById.get(task.propertyId) : undefined
  const status = lookups.statusById.get(task.statusId)
  const priority = lookups.priorityById.get(task.priorityId)
  const assignee = task.assigneeId ? lookups.memberById.get(task.assigneeId) : undefined
  const category = task.categoryId ? lookups.categoryById.get(task.categoryId) : undefined
  const docs = taskDocumentState(task, lookups)
  const subs = subtaskProgress(task)

  const editable = mode === 'edit'
  const stageOptions = state.stages.filter((s) => !task.journey || s.journey === task.journey)

  const cell = (col: ColumnKey): ReactNode => {
    switch (col) {
      case 'select':
        return (
          <input
            type="checkbox"
            className="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect(task.id)}
            aria-label={`Select ${task.title}`}
          />
        )
      case 'expand':
        return (
          <button
            type="button"
            className={`expander${isExpanded ? ' is-open' : ''}`}
            onClick={() => onToggleExpand(task.id)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? `Collapse ${task.title}` : `Expand ${task.title}`}
          >
            <Icon name="chevronRight" size={14} />
          </button>
        )
      case 'title':
        return editable ? (
          <input
            className="cell-input"
            value={task.title}
            aria-label="Task title"
            onChange={(e) => actions.updateTask(task.id, { title: e.target.value })}
          />
        ) : (
          <div style={{ minWidth: 220 }}>
            <div className="cell-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="expander"
                title={complete ? 'Mark as not complete' : 'Mark complete'}
                aria-label={complete ? `Reopen ${task.title}` : `Complete ${task.title}`}
                onClick={() => actions.toggleTaskComplete(task.id)}
                style={{ color: complete ? 'var(--success)' : 'var(--ink-300)' }}
              >
                <Icon name={complete ? 'checkCircle' : 'check'} size={15} />
              </button>
              <span>{task.title}</span>
              {task.requiredForStageCompletion && (
                <span className="badge badge--gold" title="Required before this stage can complete">Required</span>
              )}
              {task.recurringRuleId && <Icon name="repeat" size={12} />}
            </div>
            {(subs.total > 0 || task.description) && (
              <div className="cell-title__sub truncate" style={{ maxWidth: 380 }}>
                {subs.total > 0 && `${subs.done}/${subs.total} subtasks · `}
                {task.description}
              </div>
            )}
          </div>
        )
      case 'client':
        return client ? (
          <Link to={`/clients/${client.id}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Avatar name={`${client.firstName} ${client.lastName}`} color={client.avatarColor} size="sm" />
            <span className="truncate" style={{ maxWidth: 140 }}>{client.firstName} {client.lastName}</span>
          </Link>
        ) : <span className="meta">Internal</span>
      case 'journey':
        return task.journey
          ? <span className="badge badge--muted">{task.journey === 'seller' ? 'Seller' : 'Buyer'}</span>
          : <span className="meta">—</span>
      case 'stage':
        return editable ? (
          <select
            className="cell-input cell-select"
            value={task.stageId ?? ''}
            aria-label="Stage"
            onChange={(e) => actions.updateTask(task.id, { stageId: e.target.value || null })}
          >
            <option value="">No stage</option>
            {stageOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        ) : stage ? (
          <span className="badge badge--teal">{stage.name}</span>
        ) : <span className="meta">—</span>
      case 'property':
        return property ? (
          <span className="truncate" style={{ maxWidth: 170, display: 'block' }} title={property.address}>
            {property.address}
          </span>
        ) : <span className="meta">—</span>
      case 'project':
        return editable ? (
          <input
            className="cell-input"
            value={task.project}
            aria-label="Project"
            onChange={(e) => actions.updateTask(task.id, { project: e.target.value })}
          />
        ) : <span className="truncate" style={{ maxWidth: 150, display: 'block' }}>{task.project}</span>
      case 'status':
        return editable ? (
          <select
            className="cell-input cell-select"
            value={task.statusId}
            aria-label="Status"
            onChange={(e) => actions.updateTask(task.id, { statusId: e.target.value })}
          >
            {state.statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        ) : status ? <ColorBadge label={status.name} color={status.color} /> : null
      case 'priority':
        return editable ? (
          <select
            className="cell-input cell-select"
            value={task.priorityId}
            aria-label="Priority"
            onChange={(e) => actions.updateTask(task.id, { priorityId: e.target.value })}
          >
            {state.priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        ) : priority ? <ColorBadge label={priority.name} color={priority.color} /> : null
      case 'assignee':
        return editable ? (
          <select
            className="cell-input cell-select"
            value={task.assigneeId ?? ''}
            aria-label="Assignee"
            onChange={(e) => actions.updateTask(task.id, { assigneeId: e.target.value || null })}
          >
            <option value="">Unassigned</option>
            {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        ) : (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Avatar name={assignee?.name ?? null} color={assignee?.color} size="sm" />
            <span className="truncate" style={{ maxWidth: 110 }}>{assignee?.name ?? 'Unassigned'}</span>
          </span>
        )
      case 'startDate':
        return editable ? (
          <input
            type="date"
            className="cell-input"
            value={task.startDate ?? ''}
            aria-label="Start date"
            onChange={(e) => actions.updateTask(task.id, { startDate: e.target.value || null })}
          />
        ) : <span className="meta">{task.startDate ? formatDate(task.startDate, 'medium') : '—'}</span>
      case 'dueDate':
        return editable ? (
          <input
            type="date"
            className="cell-input"
            value={task.dueDate ?? ''}
            aria-label="Due date"
            onChange={(e) => actions.updateTask(task.id, { dueDate: e.target.value || null })}
          />
        ) : (
          <span
            style={{
              color: overdue ? 'var(--danger)' : task.dueDate === today ? 'var(--gold-700)' : 'var(--ink-600)',
              fontWeight: overdue || task.dueDate === today ? 600 : 400,
              fontSize: 12.5, whiteSpace: 'nowrap',
            }}
            title={task.dueDate ? relativeDay(task.dueDate, today) : 'No due date'}
          >
            {task.dueDate ? formatDate(task.dueDate, 'medium') : '—'}
          </span>
        )
      case 'category':
        return editable ? (
          <select
            className="cell-input cell-select"
            value={task.categoryId ?? ''}
            aria-label="Category"
            onChange={(e) => actions.updateTask(task.id, { categoryId: e.target.value || null })}
          >
            <option value="">None</option>
            {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        ) : category ? <ColorBadge label={category.name} color={category.color} /> : <span className="meta">—</span>
      case 'documents':
        if (docs.required === 0 && task.documentIds.length === 0) return <span className="meta">—</span>
        return (
          <span
            className={`badge ${docs.missing > 0 ? 'badge--danger' : 'badge--success'}`}
            title={`${docs.satisfied} of ${docs.required} required documents on file`}
          >
            <Icon name="file" size={11} />
            {docs.required > 0 ? `${docs.satisfied}/${docs.required}` : task.documentIds.length}
          </span>
        )
      case 'actions':
        return (
          <span className="row row--tight" style={{ flexWrap: 'nowrap' }}>
            <button type="button" className="btn btn--ghost btn--icon" title="Duplicate task"
              aria-label={`Duplicate ${task.title}`} onClick={() => onDuplicate(task.id)}>
              <Icon name="copy" size={14} />
            </button>
            <button type="button" className="btn btn--ghost btn--icon"
              title={task.archived ? 'Restore from archive' : 'Archive task'}
              aria-label={task.archived ? `Restore ${task.title}` : `Archive ${task.title}`}
              onClick={() => onArchive(task)}>
              <Icon name="archive" size={14} />
            </button>
            <button type="button" className="btn btn--ghost btn--icon" title="Move to trash"
              aria-label={`Delete ${task.title}`} onClick={() => onDelete(task)}>
              <Icon name="trash" size={14} />
            </button>
          </span>
        )
      default:
        return null
    }
  }

  return (
    <>
      <tr
        className={[
          isSelected ? 'is-selected' : '',
          overdue ? 'is-overdue' : '',
          complete ? 'is-complete' : '',
          isExpanded ? 'is-expanded' : '',
        ].filter(Boolean).join(' ')}
      >
        {columns.map((col) => (
          <td
            key={col}
            className={col === 'select' || col === 'expand' ? 'col-narrow' : col === 'actions' ? 'col-actions' : ''}
          >
            {cell(col)}
          </td>
        ))}
      </tr>
      {isExpanded && (
        <tr className="detail-row">
          <td colSpan={columns.length}>
            <TaskDetail task={task} lookups={lookups} editable={editable} />
          </td>
        </tr>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Expanded task detail                                                */
/* ------------------------------------------------------------------ */

export function TaskDetail({
  task, lookups, editable,
}: { task: Task; lookups: Lookups; editable: boolean }) {
  const { state, actions } = useStore()
  const [subtaskDraft, setSubtaskDraft] = useState('')
  const [commentDraft, setCommentDraft] = useState('')

  const comments = state.comments
    .filter((c) => c.taskId === task.id)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
  const history = state.activity.filter((a) => a.taskId === task.id).slice(0, 8)
  const createdBy = lookups.memberById.get(task.createdBy)
  const template = task.stageTemplateId
    ? state.stageTemplates.find((t) => t.id === task.stageTemplateId)
    : undefined
  const rule = task.recurringRuleId
    ? state.recurringRules.find((r) => r.id === task.recurringRuleId)
    : undefined

  const relatedTitles = (ids: ID[]) =>
    ids.map((id) => lookups.taskById.get(id)?.title).filter(Boolean) as string[]

  return (
    <div className="detail">
      <div className="stack" style={{ gap: 16 }}>
        <div className="detail__section">
          <span className="detail__heading"><Icon name="file" size={12} /> Description</span>
          {editable ? (
            <textarea
              className="textarea"
              value={task.description}
              aria-label="Task description"
              onChange={(e) => actions.updateTask(task.id, { description: e.target.value })}
            />
          ) : (
            <p style={{ fontSize: 13, color: 'var(--ink-700)', whiteSpace: 'pre-wrap' }}>
              {task.description || <span className="meta">No description recorded.</span>}
            </p>
          )}
        </div>

        <div className="detail__section">
          <span className="detail__heading"><Icon name="checklist" size={12} /> Subtasks</span>
          <div className="subtask-list">
            {task.subtasks.map((st) => (
              <div key={st.id} className={`subtask${st.done ? ' is-done' : ''}`}>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={st.done}
                  aria-label={st.title}
                  onChange={() => actions.toggleSubtask(task.id, st.id)}
                />
                <span>{st.title}</span>
                {editable && (
                  <button type="button" className="btn btn--ghost btn--icon" aria-label={`Remove ${st.title}`}
                    onClick={() => actions.removeSubtask(task.id, st.id)}>
                    <Icon name="x" size={12} />
                  </button>
                )}
              </div>
            ))}
            {task.subtasks.length === 0 && <p className="meta">No subtasks.</p>}
          </div>
          <form
            className="row row--tight"
            onSubmit={(e) => {
              e.preventDefault()
              if (!subtaskDraft.trim()) return
              actions.addSubtask(task.id, subtaskDraft.trim())
              setSubtaskDraft('')
            }}
          >
            <input
              className="input input--sm"
              style={{ maxWidth: 280 }}
              placeholder="Add a subtask…"
              aria-label="New subtask"
              value={subtaskDraft}
              onChange={(e) => setSubtaskDraft(e.target.value)}
            />
            <button type="submit" className="btn btn--sm"><Icon name="plus" size={12} /> Add</button>
          </form>
        </div>

        <div className="detail__section">
          <span className="detail__heading"><Icon name="folder" size={12} /> Required documents</span>
          {task.requiredDocuments.length === 0 && <p className="meta">No document requirements on this task.</p>}
          <div className="list-rows">
            {task.requiredDocuments.map((rd) => {
              const doc = rd.documentId ? lookups.documentById.get(rd.documentId) : undefined
              const satisfied = doc && doc.status !== 'missing' && doc.status !== 'required'
              return (
                <div className="list-row" key={rd.id} style={{ padding: '7px 0' }}>
                  <span className={`doc-icon${satisfied ? '' : ' doc-icon--required'}`} style={{ width: 26, height: 26, flexBasis: 26 }}>
                    <Icon name="file" size={13} />
                  </span>
                  <div className="list-row__main">
                    <div className="list-row__title" style={{ fontSize: 12.5 }}>{rd.name}</div>
                    <div className="list-row__sub">
                      {doc ? `${doc.status} · v${doc.version}` : 'Not yet received'}
                    </div>
                  </div>
                  {doc?.driveUrl && (
                    <a className="btn btn--xs" href={doc.driveUrl} target="_blank" rel="noreferrer">
                      <Icon name="externalLink" size={11} /> Open
                    </a>
                  )}
                </div>
              )
            })}
          </div>
          {task.links.length > 0 && (
            <div className="row row--tight">
              {task.links.map((l) => (
                <a key={l.id} className="chip" href={l.url} target="_blank" rel="noreferrer">
                  <Icon name="link" size={11} /> {l.label}
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="detail__section">
          <span className="detail__heading"><Icon name="activity" size={12} /> Comments</span>
          {comments.map((c) => {
            const author = lookups.memberById.get(c.authorId)
            return (
              <div className="comment" key={c.id}>
                <Avatar name={author?.name ?? 'Unknown'} color={author?.color} size="sm" />
                <div className="comment__body">
                  <span className="comment__who">{author?.name ?? 'Unknown'}</span>{' '}
                  <span className="comment__when">{timeAgo(c.createdAt)}</span>
                  <p className="comment__text">{c.body}</p>
                </div>
              </div>
            )
          })}
          {comments.length === 0 && <p className="meta">No comments yet.</p>}
          <form
            className="row row--tight"
            onSubmit={(e) => {
              e.preventDefault()
              if (!commentDraft.trim()) return
              actions.addComment(task.id, commentDraft.trim())
              setCommentDraft('')
            }}
          >
            <input
              className="input input--sm"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="Add a comment…"
              aria-label="New comment"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
            />
            <button type="submit" className="btn btn--sm btn--primary">Comment</button>
          </form>
        </div>
      </div>

      <div className="stack" style={{ gap: 16 }}>
        <div className="detail__section">
          <span className="detail__heading"><Icon name="clock" size={12} /> Time & effort</span>
          <div className="detail__meta-grid">
            <div className="detail__meta-item">
              <span className="detail__meta-label">Estimated</span>
              {editable ? (
                <input
                  type="number" step="0.25" min="0" className="input input--sm"
                  value={task.estimatedHours ?? ''}
                  aria-label="Estimated hours"
                  onChange={(e) => actions.updateTask(task.id, { estimatedHours: e.target.value === '' ? null : Number(e.target.value) })}
                />
              ) : <span className="detail__meta-value">{task.estimatedHours ? `${task.estimatedHours} h` : '—'}</span>}
            </div>
            <div className="detail__meta-item">
              <span className="detail__meta-label">Actual</span>
              {editable ? (
                <input
                  type="number" step="0.25" min="0" className="input input--sm"
                  value={task.actualHours ?? ''}
                  aria-label="Actual hours"
                  onChange={(e) => actions.updateTask(task.id, { actualHours: e.target.value === '' ? null : Number(e.target.value) })}
                />
              ) : <span className="detail__meta-value">{task.actualHours ? `${task.actualHours} h` : '—'}</span>}
            </div>
          </div>
        </div>

        <div className="detail__section">
          <span className="detail__heading"><Icon name="link" size={12} /> Dependencies</span>
          <div className="detail__meta-grid">
            <div className="detail__meta-item">
              <span className="detail__meta-label">Depends on</span>
              <span className="detail__meta-value">
                {relatedTitles(task.dependsOn).join(', ') || '—'}
              </span>
            </div>
            <div className="detail__meta-item">
              <span className="detail__meta-label">Blocked by</span>
              <span className="detail__meta-value">
                {relatedTitles(task.blockedBy).join(', ') || '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="detail__section">
          <span className="detail__heading"><Icon name="tag" size={12} /> Tags & notes</span>
          <div className="row row--tight">
            {task.tags.map((tid) => {
              const tag = lookups.tagById.get(tid)
              return tag ? <ColorBadge key={tid} label={tag.name} color={tag.color} /> : null
            })}
            {task.tags.length === 0 && <span className="meta">No tags</span>}
          </div>
          {editable ? (
            <textarea
              className="textarea" style={{ minHeight: 56 }}
              value={task.notes}
              aria-label="Notes"
              placeholder="Internal notes…"
              onChange={(e) => actions.updateTask(task.id, { notes: e.target.value })}
            />
          ) : task.notes ? (
            <p style={{ fontSize: 12.5, color: 'var(--ink-600)', whiteSpace: 'pre-wrap' }}>{task.notes}</p>
          ) : null}
        </div>

        <div className="detail__section">
          <span className="detail__heading"><Icon name="info" size={12} /> Record</span>
          <div className="detail__meta-grid">
            <div className="detail__meta-item">
              <span className="detail__meta-label">Created by</span>
              <span className="detail__meta-value">{createdBy?.name ?? '—'}</span>
            </div>
            <div className="detail__meta-item">
              <span className="detail__meta-label">Created</span>
              <span className="detail__meta-value">{formatDateTime(task.createdAt)}</span>
            </div>
            <div className="detail__meta-item">
              <span className="detail__meta-label">Updated</span>
              <span className="detail__meta-value">{formatDateTime(task.updatedAt)}</span>
            </div>
            <div className="detail__meta-item">
              <span className="detail__meta-label">Stage template</span>
              <span className="detail__meta-value">
                {template ? `${template.name} v${task.templateVersion ?? template.version}` : '—'}
              </span>
            </div>
            <div className="detail__meta-item">
              <span className="detail__meta-label">Recurring rule</span>
              <span className="detail__meta-value">{rule?.name ?? '—'}</span>
            </div>
          </div>
        </div>

        <div className="detail__section">
          <span className="detail__heading"><Icon name="activity" size={12} /> Activity history</span>
          {history.length === 0 && <p className="meta">No recorded activity yet.</p>}
          {history.map((a) => {
            const actor = lookups.memberById.get(a.actorId)
            return (
              <div key={a.id} style={{ display: 'flex', gap: 8, fontSize: 12, padding: '4px 0' }}>
                <Avatar name={actor?.name ?? 'System'} color={actor?.color} size="sm" />
                <div style={{ flex: 1 }}>
                  <div>{a.summary}</div>
                  <div className="meta meta--tiny">{a.detail} · {timeAgo(a.at)}</div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
