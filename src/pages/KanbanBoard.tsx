import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { isComplete, subtaskProgress, taskDocumentState, useLookups } from '../store/selectors'
import { formatDate, relativeDay, todayISO } from '../lib/dates'
import { Avatar, ColorBadge, Field, Modal, ModeSwitch, MultiSelect, useToast } from '../components/ui'
import { Icon } from '../components/Icons'
import { TaskDetail } from '../components/TaskTable'
import type { ID, Task } from '../types'

export function KanbanBoard() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const today = todayISO()

  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [dragId, setDragId] = useState<ID | null>(null)
  const [overCol, setOverCol] = useState<ID | null>(null)
  const [detailId, setDetailId] = useState<ID | null>(null)
  const [hidden, setHidden] = useState<ID[]>(
    state.statuses.filter((s) => !s.showOnKanban).map((s) => s.id),
  )

  const [project, setProject] = useState('')
  const [clientIds, setClientIds] = useState<string[]>([])
  const [journey, setJourney] = useState('')
  const [stageIds, setStageIds] = useState<string[]>([])
  const [priorityIds, setPriorityIds] = useState<string[]>([])
  const [assigneeIds, setAssigneeIds] = useState<string[]>([])

  const columns = state.statuses
    .filter((s) => !hidden.includes(s.id))
    .sort((a, b) => a.order - b.order)

  const tasks = useMemo(
    () => state.tasks
      .filter((t) => !t.deleted && !t.archived)
      .filter((t) => (project ? t.project.toLowerCase().includes(project.toLowerCase()) : true))
      .filter((t) => (clientIds.length ? clientIds.includes(t.clientId ?? 'none') : true))
      .filter((t) => (journey ? t.journey === journey : true))
      .filter((t) => (stageIds.length ? stageIds.includes(t.stageId ?? '') : true))
      .filter((t) => (priorityIds.length ? priorityIds.includes(t.priorityId) : true))
      .filter((t) => (assigneeIds.length ? assigneeIds.includes(t.assigneeId ?? 'unassigned') : true)),
    [state.tasks, project, clientIds, journey, stageIds, priorityIds, assigneeIds],
  )

  const byStatus = useMemo(() => {
    const map = new Map<ID, Task[]>()
    columns.forEach((c) => map.set(c.id, []))
    tasks.forEach((t) => { if (map.has(t.statusId)) map.get(t.statusId)!.push(t) })
    map.forEach((list) => list.sort((a, b) => a.order - b.order || (a.dueDate ?? 'z').localeCompare(b.dueDate ?? 'z')))
    return map
  }, [tasks, columns])

  const detailTask = detailId ? state.tasks.find((t) => t.id === detailId) : null

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Kanban Board</h2>
          <p className="page__desc">
            Columns come straight from the configurable status definitions in Settings. Drag a card to change its status —
            the same task record updates in every other view.
          </p>
        </div>
        <div className="page__actions">
          <ModeSwitch mode={mode} onChange={setMode} idPrefix="kanban" />
          <button type="button" className="btn btn--sm" onClick={() => window.print()}>
            <Icon name="printer" size={12} /> Print view
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-bar" style={{ flex: 1 }}>
          <Field label="Project" id="kb-project">
            <input id="kb-project" className="input input--sm" style={{ width: 150 }} value={project}
              placeholder="Any project" onChange={(e) => setProject(e.target.value)} />
          </Field>
          <MultiSelect
            label="Client"
            options={[
              { value: 'none', label: 'No client' },
              ...state.clients.filter((c) => !c.archived).map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName}`, color: c.avatarColor })),
            ]}
            selected={clientIds}
            onChange={setClientIds}
          />
          <Field label="Journey" id="kb-journey">
            <select id="kb-journey" className="select select--sm" style={{ width: 130 }} value={journey}
              onChange={(e) => { setJourney(e.target.value); setStageIds([]) }}>
              <option value="">All journeys</option>
              <option value="seller">Seller</option>
              <option value="buyer">Buyer</option>
            </select>
          </Field>
          <MultiSelect
            label="Stage"
            options={state.stages
              .filter((s) => !journey || s.journey === journey)
              .sort((a, b) => (a.journey === b.journey ? a.order - b.order : a.journey === 'seller' ? -1 : 1))
              .map((s) => ({ value: s.id, label: `${s.journey === 'seller' ? 'S' : 'B'} · ${s.name}`, color: s.color }))}
            selected={stageIds}
            onChange={setStageIds}
          />
          <MultiSelect
            label="Priority"
            options={state.priorities.map((p) => ({ value: p.id, label: p.name, color: p.color }))}
            selected={priorityIds}
            onChange={setPriorityIds}
            width={140}
          />
          <MultiSelect
            label="Assignee"
            options={[
              { value: 'unassigned', label: 'Unassigned' },
              ...state.team.filter((m) => m.active).map((m) => ({ value: m.id, label: m.name, color: m.color })),
            ]}
            selected={assigneeIds}
            onChange={setAssigneeIds}
          />
          <div className="field" style={{ width: 220 }}>
            <span className="field__label">Columns</span>
            <div className="row row--tight">
              {state.statuses.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`chip${hidden.includes(s.id) ? '' : ' is-active'}`}
                  aria-pressed={!hidden.includes(s.id)}
                  title={hidden.includes(s.id) ? `Show ${s.name}` : `Hide ${s.name}`}
                  onClick={() => setHidden((prev) => prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id])}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="toolbar__group">
          <span className="meta">{tasks.length} cards</span>
          <button
            type="button" className="btn btn--sm"
            onClick={() => { setProject(''); setClientIds([]); setJourney(''); setStageIds([]); setPriorityIds([]); setAssigneeIds([]) }}
          >
            <Icon name="x" size={12} /> Clear filters
          </button>
        </div>
      </div>

      <div className="kanban">
        {columns.map((col) => {
          const list = byStatus.get(col.id) ?? []
          const overWip = col.wipLimit !== null && list.length > col.wipLimit
          return (
            <div
              key={col.id}
              className={`kanban__col${overCol === col.id ? ' is-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOverCol(col.id) }}
              onDragLeave={() => setOverCol((c) => (c === col.id ? null : c))}
              onDrop={() => {
                if (!dragId) return
                actions.updateTask(dragId, { statusId: col.id })
                toast.push(`Moved to ${col.name}`, 'default')
                setDragId(null)
                setOverCol(null)
              }}
            >
              <div className="kanban__head">
                <span className="kanban__swatch" style={{ background: col.color }} />
                <span className="kanban__title">{col.name}</span>
                <span className="kanban__count">{list.length}</span>
              </div>
              {col.wipLimit !== null && (
                <div style={{ padding: '4px 12px 0' }}>
                  <span className={`kanban__wip${overWip ? ' is-over' : ''}`}>
                    WIP limit {col.wipLimit}{overWip ? ` — over by ${list.length - col.wipLimit}` : ''}
                  </span>
                </div>
              )}

              <div className="kanban__body">
                {list.map((task) => (
                  <KanbanCard
                    key={task.id}
                    task={task}
                    lookups={lookups}
                    today={today}
                    isDragging={dragId === task.id}
                    onDragStart={() => setDragId(task.id)}
                    onDragEnd={() => setDragId(null)}
                    onOpen={() => setDetailId(task.id)}
                  />
                ))}
                {list.length === 0 && <p className="meta" style={{ textAlign: 'center', padding: '12px 0' }}>Empty</p>}
              </div>

              {mode === 'edit' && (
                <div className="kanban__foot">
                  <button
                    type="button"
                    className="btn btn--xs btn--block"
                    onClick={() => {
                      actions.createTask({
                        title: 'New task',
                        statusId: col.id,
                        clientId: clientIds.length === 1 && clientIds[0] !== 'none' ? clientIds[0] : null,
                        assigneeId: assigneeIds.length === 1 && assigneeIds[0] !== 'unassigned' ? assigneeIds[0] : null,
                      })
                      toast.push(`Task added to ${col.name}`, 'success')
                    }}
                  >
                    <Icon name="plus" size={11} /> Add to {col.name}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {detailTask && (
        <Modal
          title={detailTask.title}
          description={detailTask.project}
          onClose={() => setDetailId(null)}
          width="wide"
          footer={<button type="button" className="btn" onClick={() => setDetailId(null)}>Close</button>}
        >
          <TaskDetail task={detailTask} lookups={lookups} editable={mode === 'edit'} />
        </Modal>
      )}
    </div>
  )
}

function KanbanCard({
  task, lookups, today, isDragging, onDragStart, onDragEnd, onOpen,
}: {
  task: Task
  lookups: ReturnType<typeof useLookups>
  today: string
  isDragging: boolean
  onDragStart: () => void
  onDragEnd: () => void
  onOpen: () => void
}) {
  const client = task.clientId ? lookups.clientById.get(task.clientId) : undefined
  const property = task.propertyId ? lookups.propertyById.get(task.propertyId) : undefined
  const priority = lookups.priorityById.get(task.priorityId)
  const assignee = task.assigneeId ? lookups.memberById.get(task.assigneeId) : undefined
  const docs = taskDocumentState(task, lookups)
  const subs = subtaskProgress(task)
  const complete = isComplete(task, lookups)
  const overdue = Boolean(task.dueDate) && task.dueDate! < today && !complete

  return (
    <div
      className={`kcard${isDragging ? ' is-dragging' : ''}`}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      style={{ borderLeft: `3px solid ${priority?.color ?? 'var(--ink-200)'}` }}
    >
      <button
        type="button"
        className="kcard__title"
        style={{ background: 'none', border: 'none', textAlign: 'left', padding: 0, cursor: 'pointer', font: 'inherit' }}
        onClick={onOpen}
      >
        {task.title}
      </button>

      <div className="kcard__row">
        {client ? (
          <Link className="kcard__client" to={`/clients/${client.id}`} onClick={(e) => e.stopPropagation()}>
            {client.firstName} {client.lastName}
          </Link>
        ) : <span className="kcard__prop">Internal</span>}
      </div>
      {property && <span className="kcard__prop truncate">{property.address}</span>}

      <div className="kcard__row">
        {priority && <ColorBadge label={priority.name} color={priority.color} />}
        {task.dueDate && (
          <span className={`badge ${overdue ? 'badge--danger' : task.dueDate === today ? 'badge--gold' : 'badge--muted'}`}
            title={relativeDay(task.dueDate, today)}>
            <Icon name="clock" size={10} /> {formatDate(task.dueDate, 'short')}
          </span>
        )}
        {docs.required > 0 && (
          <span className={`badge ${docs.missing > 0 ? 'badge--danger' : 'badge--success'}`} title="Required documents">
            <Icon name="file" size={10} /> {docs.satisfied}/{docs.required}
          </span>
        )}
        {task.recurringRuleId && <span className="badge badge--muted" title="Recurring instance"><Icon name="repeat" size={10} /></span>}
        <span style={{ marginLeft: 'auto' }}>
          <Avatar name={assignee?.name ?? null} color={assignee?.color} size="sm" />
        </span>
      </div>

      {subs.total > 0 && (
        <>
          <div className="kcard__bar"><span style={{ width: `${(subs.done / subs.total) * 100}%` }} /></div>
          <span className="meta meta--tiny">{subs.done} of {subs.total} subtasks</span>
        </>
      )}
    </div>
  )
}
