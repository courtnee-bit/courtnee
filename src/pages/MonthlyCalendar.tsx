import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { isComplete, useLookups } from '../store/selectors'
import {
  addMonths, DAY_NAMES, formatDate, formatMonthYear, monthGrid, parseISO, startOfMonth, todayISO,
} from '../lib/dates'
import { Avatar, ColorBadge, EmptyState, Field, SectionCard, useToast } from '../components/ui'
import { Icon } from '../components/Icons'
import type { ID, Milestone, Task } from '../types'

export function MonthlyCalendar() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const today = todayISO()

  const [anchor, setAnchor] = useState(startOfMonth(today))
  const [selected, setSelected] = useState(today)
  const [dragId, setDragId] = useState<ID | null>(null)
  const [overDay, setOverDay] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')

  const [project, setProject] = useState('')
  const [clientId, setClientId] = useState('')
  const [journey, setJourney] = useState('')
  const [stageId, setStageId] = useState('')
  const [assigneeId, setAssigneeId] = useState('')

  const grid = monthGrid(anchor, 0)
  const monthIndex = parseISO(anchor).getMonth()

  const tasks = useMemo(
    () => state.tasks
      .filter((t) => !t.deleted && !t.archived && t.dueDate)
      .filter((t) => (project ? t.project.toLowerCase().includes(project.toLowerCase()) : true))
      .filter((t) => (clientId ? t.clientId === clientId : true))
      .filter((t) => (journey ? t.journey === journey : true))
      .filter((t) => (stageId ? t.stageId === stageId : true))
      .filter((t) => (assigneeId ? t.assigneeId === assigneeId : true)),
    [state.tasks, project, clientId, journey, stageId, assigneeId],
  )

  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>()
    tasks.forEach((t) => {
      const list = map.get(t.dueDate!) ?? []
      list.push(t)
      map.set(t.dueDate!, list)
    })
    return map
  }, [tasks])

  const milestonesByDay = useMemo(() => {
    const map = new Map<string, Milestone[]>()
    state.milestones
      .filter((m) => (clientId ? m.clientId === clientId : true))
      .forEach((m) => {
        const list = map.get(m.date) ?? []
        list.push(m)
        map.set(m.date, list)
      })
    return map
  }, [state.milestones, clientId])

  const selectedTasks = (byDay.get(selected) ?? []).sort((a, b) => a.order - b.order)
  const selectedMilestones = milestonesByDay.get(selected) ?? []

  const monthTasks = tasks.filter((t) => parseISO(t.dueDate!).getMonth() === monthIndex)
  const monthHours = monthTasks.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0)

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Monthly Calendar</h2>
          <p className="page__desc">
            The whole month at a glance — tasks, recurring instances, milestones and overdue work. Drag a task to reschedule it.
          </p>
        </div>
        <div className="page__actions">
          <div className="btn-group">
            <button type="button" className="btn btn--sm" onClick={() => setAnchor(addMonths(anchor, -1))} aria-label="Previous month">
              <Icon name="chevronLeft" size={13} /> Previous
            </button>
            <button
              type="button"
              className={`btn btn--sm${anchor === startOfMonth(today) ? ' is-active' : ''}`}
              onClick={() => { setAnchor(startOfMonth(today)); setSelected(today) }}
            >
              Today
            </button>
            <button type="button" className="btn btn--sm" onClick={() => setAnchor(addMonths(anchor, 1))} aria-label="Next month">
              Next <Icon name="chevronRight" size={13} />
            </button>
          </div>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-bar" style={{ flex: 1 }}>
          <Field label="Project" id="mc-project">
            <input id="mc-project" className="input input--sm" style={{ width: 160 }} value={project}
              placeholder="Any project" onChange={(e) => setProject(e.target.value)} />
          </Field>
          <Field label="Client" id="mc-client">
            <select id="mc-client" className="select select--sm" style={{ width: 175 }} value={clientId}
              onChange={(e) => setClientId(e.target.value)}>
              <option value="">All clients</option>
              {state.clients.filter((c) => !c.archived).map((c) => (
                <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
              ))}
            </select>
          </Field>
          <Field label="Journey" id="mc-journey">
            <select id="mc-journey" className="select select--sm" style={{ width: 130 }} value={journey}
              onChange={(e) => { setJourney(e.target.value); setStageId('') }}>
              <option value="">All journeys</option>
              <option value="seller">Seller</option>
              <option value="buyer">Buyer</option>
            </select>
          </Field>
          <Field label="Stage" id="mc-stage">
            <select id="mc-stage" className="select select--sm" style={{ width: 175 }} value={stageId}
              onChange={(e) => setStageId(e.target.value)}>
              <option value="">All stages</option>
              {state.stages
                .filter((s) => !journey || s.journey === journey)
                .sort((a, b) => (a.journey === b.journey ? a.order - b.order : a.journey === 'seller' ? -1 : 1))
                .map((s) => <option key={s.id} value={s.id}>{s.journey === 'seller' ? 'S' : 'B'} · {s.name}</option>)}
            </select>
          </Field>
          <Field label="Assignee" id="mc-assignee">
            <select id="mc-assignee" className="select select--sm" style={{ width: 165 }} value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Everyone</option>
              {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        </div>
        <div className="toolbar__group">
          <span className="meta">{monthTasks.length} tasks · {Math.round(monthHours * 10) / 10}h estimated this month</span>
          <button type="button" className="btn btn--sm" onClick={() => { setProject(''); setClientId(''); setJourney(''); setStageId(''); setAssigneeId('') }}>
            <Icon name="x" size={12} /> Clear
          </button>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 2.6fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, marginBottom: 9 }}>{formatMonthYear(anchor)}</h3>
          <div className="calendar">
            {DAY_NAMES.map((d) => <div className="calendar__dow" key={d}>{d.slice(0, 3)}</div>)}
            {grid.map((day) => {
              const list = byDay.get(day) ?? []
              const ms = milestonesByDay.get(day) ?? []
              const outside = parseISO(day).getMonth() !== monthIndex
              const overdueCount = list.filter((t) => day < today && !isComplete(t, lookups)).length
              const hours = list.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0)
              return (
                <button
                  type="button"
                  key={day}
                  className={[
                    'calendar__cell',
                    outside ? 'is-outside' : '',
                    day === today ? 'is-today' : '',
                    day === selected ? 'is-selected' : '',
                    overDay === day ? 'is-over' : '',
                  ].filter(Boolean).join(' ')}
                  onClick={() => setSelected(day)}
                  onDragOver={(e) => { e.preventDefault(); setOverDay(day) }}
                  onDragLeave={() => setOverDay((d) => (d === day ? null : d))}
                  onDrop={() => {
                    if (!dragId) return
                    actions.moveTaskToDate(dragId, day)
                    toast.push(`Rescheduled to ${formatDate(day, 'medium')}`, 'default')
                    setDragId(null)
                    setOverDay(null)
                  }}
                  aria-label={`${formatDate(day, 'long')} — ${list.length} tasks`}
                  aria-pressed={day === selected}
                >
                  <span className="calendar__num">
                    {parseISO(day).getDate()}
                    {list.length > 0 && <span className="badge badge--muted">{list.length}</span>}
                    {overdueCount > 0 && <span className="badge badge--danger">{overdueCount}</span>}
                    {hours > 0 && <span className="meta meta--tiny" style={{ marginLeft: 'auto' }}>{Math.round(hours * 10) / 10}h</span>}
                  </span>
                  {ms.slice(0, 1).map((m) => (
                    <span className="calendar__chip is-milestone" key={m.id} title={`${m.name} milestone`}>
                      <Icon name="flag" size={9} /> {m.name}
                    </span>
                  ))}
                  {list.slice(0, 3).map((t) => {
                    const done = isComplete(t, lookups)
                    const overdue = !done && day < today
                    return (
                      <span
                        key={t.id}
                        className={`calendar__chip${overdue ? ' is-overdue' : done ? ' is-done' : ''}`}
                        draggable
                        onDragStart={(e) => { e.stopPropagation(); setDragId(t.id) }}
                        onDragEnd={() => setDragId(null)}
                        title={t.title}
                      >
                        {t.recurringRuleId ? '↻ ' : ''}{t.title}
                      </span>
                    )
                  })}
                  {list.length > 3 && <span className="meta meta--tiny">+{list.length - 3} more</span>}
                </button>
              )
            })}
          </div>
        </div>

        <div className="stack" style={{ gap: 14 }}>
          <SectionCard
            title={formatDate(selected, 'long')}
            description={`${selectedTasks.length} task${selectedTasks.length === 1 ? '' : 's'} · ${selectedMilestones.length} milestone${selectedMilestones.length === 1 ? '' : 's'}`}
          >
            <form
              className="row row--tight"
              style={{ marginBottom: 12 }}
              onSubmit={(e) => {
                e.preventDefault()
                if (!newTitle.trim()) return
                actions.createTask({
                  title: newTitle.trim(),
                  dueDate: selected,
                  clientId: clientId || null,
                  assigneeId: assigneeId || state.currentUserId,
                })
                setNewTitle('')
                toast.push(`Task added for ${formatDate(selected, 'medium')}`, 'success')
              }}
            >
              <input
                className="input input--sm"
                style={{ flex: 1 }}
                placeholder="Add a task for this date…"
                aria-label="Add task for the selected date"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
              <button type="submit" className="btn btn--sm btn--primary"><Icon name="plus" size={12} /></button>
            </form>

            {selectedMilestones.length > 0 && (
              <div className="stack" style={{ gap: 6, marginBottom: 12 }}>
                {selectedMilestones.map((m) => {
                  const client = lookups.clientById.get(m.clientId)
                  return (
                    <Link key={m.id} className="callout callout--gold" to={`/clients/${m.clientId}`} style={{ textDecoration: 'none' }}>
                      <Icon name="flag" size={14} className="callout__icon" />
                      <span><strong>{m.name}</strong> — {client?.firstName} {client?.lastName}</span>
                    </Link>
                  )
                })}
              </div>
            )}

            {selectedTasks.length === 0 ? (
              <EmptyState icon="calendar" title="Nothing scheduled" description="Add a task above or drag one onto this date." />
            ) : (
              <div className="stack" style={{ gap: 7 }}>
                {selectedTasks.map((t) => {
                  const client = t.clientId ? lookups.clientById.get(t.clientId) : undefined
                  const stage = t.stageId ? lookups.stageById.get(t.stageId) : undefined
                  const priority = lookups.priorityById.get(t.priorityId)
                  const assignee = t.assigneeId ? lookups.memberById.get(t.assigneeId) : undefined
                  const done = isComplete(t, lookups)
                  return (
                    <div className="mini-task" key={t.id} style={{ borderLeftColor: priority?.color, cursor: 'default' }}>
                      <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start' }}>
                        <input
                          type="checkbox" className="checkbox" checked={done}
                          aria-label={`Complete ${t.title}`}
                          onChange={() => actions.toggleTaskComplete(t.id)}
                        />
                        <span className="mini-task__title" style={done ? { textDecoration: 'line-through', color: 'var(--ink-400)' } : undefined}>
                          {t.title}
                        </span>
                      </div>
                      <div className="mini-task__meta">
                        {client && <Link to={`/clients/${client.id}`}>{client.firstName} {client.lastName}</Link>}
                        {stage && <span>· {stage.name}</span>}
                        {t.estimatedHours ? <span>· {t.estimatedHours}h</span> : null}
                        {t.recurringRuleId && <span title="Recurring instance">· <Icon name="repeat" size={10} /></span>}
                        <span style={{ marginLeft: 'auto' }}>
                          <Avatar name={assignee?.name ?? null} color={assignee?.color} size="sm" />
                        </span>
                      </div>
                      {priority && <ColorBadge label={priority.name} color={priority.color} />}
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Legend">
            <div className="stack" style={{ gap: 7 }}>
              <span className="calendar__chip">Scheduled task</span>
              <span className="calendar__chip is-overdue">Overdue task</span>
              <span className="calendar__chip is-done">Completed task</span>
              <span className="calendar__chip is-milestone"><Icon name="flag" size={9} /> Milestone</span>
              <span className="meta">↻ marks an instance generated by a recurring rule.</span>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
