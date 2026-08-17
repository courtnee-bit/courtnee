import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { isComplete, useLookups } from '../store/selectors'
import { addDays, formatDate, relativeDay, todayISO } from '../lib/dates'
import { Avatar, ColorBadge, EmptyState, Field, SectionCard, useToast } from '../components/ui'
import { Icon } from '../components/Icons'
import type { ID, Task } from '../types'

export function DailyTasks() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const today = todayISO()

  const [date, setDate] = useState(today)
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [dragId, setDragId] = useState<ID | null>(null)
  const [newTitle, setNewTitle] = useState('')

  const live = useMemo(
    () => state.tasks.filter((t) => !t.deleted && !t.archived)
      .filter((t) => (assigneeFilter ? t.assigneeId === assigneeFilter : true)),
    [state.tasks, assigneeFilter],
  )

  const overdue = live
    .filter((t) => t.dueDate && t.dueDate < date && !isComplete(t, lookups))
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))

  const forDay = live
    .filter((t) => t.dueDate === date)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))

  const later = live
    .filter((t) => t.dueDate && t.dueDate > date && t.dueDate <= addDays(date, 7) && !isComplete(t, lookups))
    .sort((a, b) => (a.dueDate! < b.dueDate! ? -1 : 1))

  const estimated = forDay
    .filter((t) => !isComplete(t, lookups))
    .reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0)
  const doneCount = forDay.filter((t) => isComplete(t, lookups)).length

  const handleDrop = (targetId: ID) => {
    if (!dragId || dragId === targetId) return
    const ids = forDay.map((t) => t.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(targetId)
    if (from === -1 || to === -1) return
    ids.splice(to, 0, ids.splice(from, 1)[0])
    actions.reorderTasks(ids)
    setDragId(null)
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Daily Tasks</h2>
          <p className="page__desc">
            A single-day focus list built from the same task records as every other view. Drag to prioritise the day.
          </p>
        </div>
        <div className="page__actions">
          <div className="btn-group">
            <button type="button" className="btn btn--sm" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">
              <Icon name="chevronLeft" size={13} /> Previous
            </button>
            <button type="button" className={`btn btn--sm${date === today ? ' is-active' : ''}`} onClick={() => setDate(today)}>
              Today
            </button>
            <button type="button" className="btn btn--sm" onClick={() => setDate(addDays(date, 1))} aria-label="Next day">
              Next <Icon name="chevronRight" size={13} />
            </button>
          </div>
          <input type="date" className="input input--sm" style={{ width: 155 }} value={date}
            aria-label="Pick a date" onChange={(e) => setDate(e.target.value || today)} />
          <Field label="Assignee" id="daily-assignee">
            <select id="daily-assignee" className="select select--sm" style={{ width: 160 }} value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}>
              <option value="">Everyone</option>
              {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        </div>
      </div>

      <div className="card">
        <div className="card__body" style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 19 }}>{formatDate(date, 'long')}</h3>
            <p className="meta">{date === today ? 'Today' : relativeDay(date, today)}</p>
          </div>
          <div className="spacer" />
          <div className="row" style={{ gap: 18 }}>
            <Metric label="Scheduled" value={forDay.length} />
            <Metric label="Completed" value={doneCount} tone="good" />
            <Metric label="Overdue carried in" value={overdue.length} tone={overdue.length ? 'alert' : undefined} />
            <Metric label="Estimated" value={`${Math.round(estimated * 10) / 10}h`} />
          </div>
        </div>
      </div>

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault()
          if (!newTitle.trim()) return
          actions.createTask({
            title: newTitle.trim(),
            dueDate: date,
            assigneeId: assigneeFilter || state.currentUserId,
          })
          setNewTitle('')
          toast.push(`Task added for ${formatDate(date, 'medium')}`, 'success')
        }}
      >
        <div className="quick-add" style={{ flex: 1 }}>
          <input
            className="input"
            placeholder={`Add a task for ${formatDate(date, 'medium')}…`}
            aria-label="Add task for the selected date"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button type="submit" className="btn btn--primary"><Icon name="plus" size={13} /> Add task</button>
        </div>
      </form>

      {overdue.length > 0 && (
        <SectionCard
          title={`Overdue — ${overdue.length}`}
          description="Carried forward from earlier days. Clear these first."
          actions={
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                actions.bulkUpdateTasks(overdue.map((t) => t.id), { dueDate: date }, 'Pulled overdue tasks into the day')
                toast.push(`${overdue.length} overdue tasks pulled into ${formatDate(date, 'medium')}`, 'success')
              }}
            >
              <Icon name="arrowRight" size={12} /> Pull all into this day
            </button>
          }
          flush
        >
          {overdue.map((task) => (
            <DayRow key={task.id} task={task} date={date} lookups={lookups} />
          ))}
        </SectionCard>
      )}

      <SectionCard
        title={`Scheduled for ${formatDate(date, 'medium')}`}
        description="Drag rows to set the order you will work them."
        flush
      >
        {forDay.length === 0 ? (
          <EmptyState
            icon="sun"
            title="Nothing scheduled for this day"
            description="Add a task above, or pull work forward from another day."
          />
        ) : (
          forDay.map((task) => (
            <div
              key={task.id}
              draggable
              onDragStart={() => setDragId(task.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(task.id)}
              style={{ opacity: dragId === task.id ? 0.45 : 1 }}
            >
              <DayRow task={task} date={date} lookups={lookups} draggable />
            </div>
          ))
        )}
      </SectionCard>

      <SectionCard title="Scheduled later this week" description="Coming up in the next seven days." flush>
        {later.length === 0 ? (
          <EmptyState icon="calendar" title="Nothing else scheduled in the next seven days" />
        ) : (
          later.map((task) => <DayRow key={task.id} task={task} date={date} lookups={lookups} showDue />)
        )}
      </SectionCard>
    </div>
  )
}

function Metric({ label, value, tone }: { label: string; value: string | number; tone?: 'good' | 'alert' }) {
  return (
    <div style={{ display: 'grid', gap: 2 }}>
      <span className="stat__label">{label}</span>
      <span
        style={{
          fontSize: 21, fontWeight: 600, fontFamily: 'var(--font-display)',
          color: tone === 'alert' ? 'var(--danger)' : tone === 'good' ? 'var(--success)' : 'var(--teal-800)',
        }}
      >
        {value}
      </span>
    </div>
  )
}

function DayRow({
  task, date, lookups, draggable, showDue,
}: {
  task: Task
  date: string
  lookups: ReturnType<typeof useLookups>
  draggable?: boolean
  showDue?: boolean
}) {
  const { state, actions } = useStore()
  const toast = useToast()
  const complete = isComplete(task, lookups)
  const client = task.clientId ? lookups.clientById.get(task.clientId) : undefined
  const stage = task.stageId ? lookups.stageById.get(task.stageId) : undefined
  const priority = lookups.priorityById.get(task.priorityId)
  const assignee = task.assigneeId ? lookups.memberById.get(task.assigneeId) : undefined

  return (
    <div className="doc-row" style={{ gap: 10 }}>
      {draggable && (
        <span style={{ color: 'var(--ink-300)', cursor: 'grab' }} aria-hidden="true">
          <Icon name="grip" size={15} />
        </span>
      )}
      <input
        type="checkbox"
        className="checkbox"
        checked={complete}
        aria-label={complete ? `Reopen ${task.title}` : `Complete ${task.title}`}
        onChange={() => actions.toggleTaskComplete(task.id)}
      />
      <div className="doc-row__main">
        <div className="doc-row__name" style={complete ? { textDecoration: 'line-through', color: 'var(--ink-400)' } : undefined}>
          {task.title}
        </div>
        <div className="doc-row__meta">
          {client && <Link to={`/clients/${client.id}`}>{client.firstName} {client.lastName}</Link>}
          {stage && <span>· {stage.name}</span>}
          {task.project && <span>· {task.project}</span>}
          {showDue && task.dueDate && <span>· due {formatDate(task.dueDate, 'medium')}</span>}
          {!showDue && task.dueDate && task.dueDate < date && (
            <span style={{ color: 'var(--danger)', fontWeight: 600 }}>· {relativeDay(task.dueDate, date)}</span>
          )}
        </div>
      </div>

      {priority && <ColorBadge label={priority.name} color={priority.color} />}

      <label className="row row--tight" style={{ gap: 5 }}>
        <span className="sr-only">Estimated hours for {task.title}</span>
        <Icon name="clock" size={13} />
        <input
          type="number" step="0.25" min="0"
          className="input input--sm" style={{ width: 68 }}
          value={task.estimatedHours ?? ''}
          placeholder="—"
          aria-label={`Estimated hours for ${task.title}`}
          onChange={(e) => actions.updateTask(task.id, { estimatedHours: e.target.value === '' ? null : Number(e.target.value) })}
        />
      </label>

      <select
        className="select select--sm" style={{ width: 150 }}
        value={task.assigneeId ?? ''}
        aria-label={`Reassign ${task.title}`}
        onChange={(e) => actions.updateTask(task.id, { assigneeId: e.target.value || null })}
      >
        <option value="">Unassigned</option>
        {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>

      <Avatar name={assignee?.name ?? null} color={assignee?.color} size="sm" />

      <div className="doc-row__actions">
        <button
          type="button" className="btn btn--ghost btn--icon" title="Move to tomorrow"
          aria-label={`Move ${task.title} to tomorrow`}
          onClick={() => {
            actions.moveTaskToDate(task.id, addDays(date, 1))
            toast.push('Moved to tomorrow', 'default')
          }}
        >
          <Icon name="arrowRight" size={14} />
        </button>
        <button
          type="button" className="btn btn--ghost btn--icon" title="Pull into this day"
          aria-label={`Schedule ${task.title} for ${date}`}
          onClick={() => { actions.moveTaskToDate(task.id, date); toast.push('Scheduled for this day', 'default') }}
        >
          <Icon name="calendar" size={14} />
        </button>
      </div>
    </div>
  )
}
