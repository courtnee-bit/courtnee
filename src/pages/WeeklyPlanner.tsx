import { useMemo, useState } from 'react'
import { useStore } from '../store/AppStore'
import { isComplete, useLookups } from '../store/selectors'
import { addDays, DAY_NAMES, formatDate, parseISO, startOfWeek, todayISO, weekDates } from '../lib/dates'
import { Avatar, EmptyState, Field, ModeSwitch, Progress, SectionCard, useToast } from '../components/ui'
import { Icon } from '../components/Icons'
import type { ID, Task } from '../types'

export function WeeklyPlanner() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const today = todayISO()

  const [anchor, setAnchor] = useState(today)
  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [showCompleted, setShowCompleted] = useState(true)
  const [dragId, setDragId] = useState<ID | null>(null)
  const [overDay, setOverDay] = useState<string | null>(null)

  const days = weekDates(anchor, 0)
  const weekStart = days[0]
  const weekEnd = days[6]

  const scoped = useMemo(
    () => state.tasks
      .filter((t) => !t.deleted && !t.archived)
      .filter((t) => (assigneeFilter ? t.assigneeId === assigneeFilter : true))
      .filter((t) => (showCompleted ? true : !isComplete(t, lookups))),
    [state.tasks, assigneeFilter, showCompleted, lookups],
  )

  const byDay = useMemo(() => {
    const map = new Map<string, Task[]>()
    days.forEach((d) => map.set(d, []))
    scoped.forEach((t) => {
      if (t.dueDate && map.has(t.dueDate)) map.get(t.dueDate)!.push(t)
    })
    map.forEach((list) => list.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)))
    return map
  }, [scoped, days])

  const carryover = scoped.filter((t) => t.dueDate && t.dueDate < weekStart && !isComplete(t, lookups))

  const weekTasks = days.flatMap((d) => byDay.get(d) ?? [])
  const weekHours = weekTasks.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0)
  const weekDone = weekTasks.filter((t) => isComplete(t, lookups)).length
  const completionPct = weekTasks.length ? Math.round((weekDone / weekTasks.length) * 100) : 0

  const capacity = assigneeFilter
    ? (state.team.find((m) => m.id === assigneeFilter)?.capacityHoursPerWeek ?? 40)
    : state.team.filter((m) => m.active).reduce((sum, m) => sum + m.capacityHoursPerWeek, 0)

  const workload = state.team
    .filter((m) => m.active)
    .map((m) => {
      const mine = weekTasks.filter((t) => t.assigneeId === m.id && !isComplete(t, lookups))
      const hours = mine.reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0)
      return { member: m, count: mine.length, hours, pct: Math.round((hours / m.capacityHoursPerWeek) * 100) }
    })
    .filter((w) => w.count > 0)
    .sort((a, b) => b.pct - a.pct)

  const exportWeek = () => {
    const header = ['Date', 'Task', 'Client', 'Stage', 'Status', 'Priority', 'Assignee', 'Estimated hours', 'Project']
    const rows = days.flatMap((d) =>
      (byDay.get(d) ?? []).map((t) => {
        const client = t.clientId ? lookups.clientById.get(t.clientId) : undefined
        return [
          d,
          t.title,
          client ? `${client.firstName} ${client.lastName}` : '',
          t.stageId ? (lookups.stageById.get(t.stageId)?.name ?? '') : '',
          lookups.statusById.get(t.statusId)?.name ?? '',
          lookups.priorityById.get(t.priorityId)?.name ?? '',
          t.assigneeId ? (lookups.memberById.get(t.assigneeId)?.name ?? '') : 'Unassigned',
          t.estimatedHours ?? '',
          t.project,
        ]
      }),
    )
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `agam-week-${weekStart}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.push('Week exported as CSV', 'success')
  }

  const handleDrop = (day: string) => {
    if (!dragId) return
    actions.moveTaskToDate(dragId, day)
    setDragId(null)
    setOverDay(null)
    toast.push(`Moved to ${formatDate(day, 'medium')}`, 'default')
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Weekly Planner</h2>
          <p className="page__desc">
            Seven days side by side. Drag a task between days to reschedule it — the record updates everywhere.
          </p>
        </div>
        <div className="page__actions">
          <div className="btn-group">
            <button type="button" className="btn btn--sm" onClick={() => setAnchor(addDays(anchor, -7))} aria-label="Previous week">
              <Icon name="chevronLeft" size={13} /> Previous
            </button>
            <button
              type="button"
              className={`btn btn--sm${startOfWeek(anchor, 0) === startOfWeek(today, 0) ? ' is-active' : ''}`}
              onClick={() => setAnchor(today)}
            >
              This week
            </button>
            <button type="button" className="btn btn--sm" onClick={() => setAnchor(addDays(anchor, 7))} aria-label="Next week">
              Next <Icon name="chevronRight" size={13} />
            </button>
          </div>
          <input type="date" className="input input--sm" style={{ width: 155 }} value={anchor}
            aria-label="Jump to a week" onChange={(e) => setAnchor(e.target.value || today)} />
          <ModeSwitch mode={mode} onChange={setMode} idPrefix="weekly" />
          <button type="button" className="btn btn--sm" onClick={exportWeek}>
            <Icon name="download" size={12} /> Export week
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card__body" style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>
              {formatDate(weekStart, 'medium')} – {formatDate(weekEnd, 'medium')}
            </h3>
            <p className="meta">{weekTasks.length} tasks scheduled · {carryover.length} overdue carried in</p>
          </div>
          <div className="spacer" />
          <Field label="Assignee" id="wk-assignee">
            <select id="wk-assignee" className="select select--sm" style={{ width: 170 }} value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}>
              <option value="">Whole team</option>
              {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <button
            type="button"
            className={`chip${showCompleted ? ' is-active' : ''}`}
            aria-pressed={showCompleted}
            onClick={() => setShowCompleted((v) => !v)}
          >
            Show completed
          </button>
          <div style={{ minWidth: 200 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="meta">Completed {completionPct}%</span>
              <span className="meta">{Math.round(weekHours * 10) / 10}h of {capacity}h</span>
            </div>
            <Progress value={completionPct} />
            <div style={{ marginTop: 5 }}>
              <div className={`capacity-bar${weekHours > capacity ? ' is-over' : ''}`}>
                <span style={{ width: `${Math.min(100, (weekHours / Math.max(1, capacity)) * 100)}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {carryover.length > 0 && (
        <SectionCard
          title={`Overdue carryover — ${carryover.length}`}
          description="These are due before this week and are still open."
          actions={
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                actions.bulkUpdateTasks(carryover.map((t) => t.id), { dueDate: weekStart }, 'Carried overdue tasks into the week')
                toast.push(`${carryover.length} tasks moved into this week`, 'success')
              }}
            >
              Move all into this week
            </button>
          }
        >
          <div className="row row--tight">
            {carryover.slice(0, 14).map((t) => (
              <span
                key={t.id}
                className="chip"
                draggable
                onDragStart={() => setDragId(t.id)}
                onDragEnd={() => setDragId(null)}
                style={{ borderLeft: '3px solid var(--danger)' }}
                title={`Due ${formatDate(t.dueDate!, 'medium')} — drag onto a day to reschedule`}
              >
                {t.title}
              </span>
            ))}
            {carryover.length > 14 && <span className="meta">+{carryover.length - 14} more</span>}
          </div>
        </SectionCard>
      )}

      <div className="planner">
        {days.map((day) => {
          const list = byDay.get(day) ?? []
          const dayHours = list.filter((t) => !isComplete(t, lookups)).reduce((sum, t) => sum + (t.estimatedHours ?? 0), 0)
          const dailyCapacity = assigneeFilter ? capacity / 5 : capacity / 5
          const weekend = [0, 6].includes(parseISO(day).getDay())
          const done = list.filter((t) => isComplete(t, lookups)).length
          return (
            <div
              key={day}
              className={[
                'planner__day',
                day === today ? 'is-today' : '',
                overDay === day ? 'is-over' : '',
                weekend ? 'is-weekend' : '',
              ].filter(Boolean).join(' ')}
              onDragOver={(e) => { e.preventDefault(); setOverDay(day) }}
              onDragLeave={() => setOverDay((d) => (d === day ? null : d))}
              onDrop={() => handleDrop(day)}
            >
              <div className="planner__day-head">
                <div className="planner__dow">{DAY_NAMES[parseISO(day).getDay()].slice(0, 3)}</div>
                <div className="planner__date">{parseISO(day).getDate()}</div>
                <div className="planner__load">
                  {list.length} task{list.length === 1 ? '' : 's'} · {Math.round(dayHours * 10) / 10}h
                  {done > 0 && ` · ${done} done`}
                </div>
                <div className={`capacity-bar${dayHours > dailyCapacity ? ' is-over' : ''}`}>
                  <span style={{ width: `${Math.min(100, (dayHours / Math.max(1, dailyCapacity)) * 100)}%` }} />
                </div>
              </div>

              <div className="planner__body">
                {list.length === 0 && <p className="meta" style={{ textAlign: 'center', padding: '14px 0' }}>No tasks</p>}
                {list.map((task) => (
                  <PlannerTask
                    key={task.id}
                    task={task}
                    lookups={lookups}
                    mode={mode}
                    onDragStart={() => setDragId(task.id)}
                    onDragEnd={() => setDragId(null)}
                    isDragging={dragId === task.id}
                  />
                ))}
              </div>

              {mode === 'edit' && (
                <div className="planner__foot">
                  <button
                    type="button"
                    className="btn btn--xs btn--block"
                    onClick={() => {
                      actions.createTask({
                        title: 'New task',
                        dueDate: day,
                        assigneeId: assigneeFilter || state.currentUserId,
                      })
                      toast.push(`Task added on ${formatDate(day, 'medium')}`, 'success')
                    }}
                  >
                    <Icon name="plus" size={11} /> Add task
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <SectionCard title="Capacity and workload" description="Estimated hours against weekly capacity for this week.">
        {workload.length === 0 ? (
          <EmptyState icon="users" title="No assigned work this week" />
        ) : (
          <div className="list-rows">
            {workload.map((w) => (
              <div className="list-row" key={w.member.id}>
                <Avatar name={w.member.name} color={w.member.color} size="sm" />
                <div className="list-row__main">
                  <div className="list-row__title">{w.member.name}</div>
                  <div className="list-row__sub">
                    {w.count} open · {Math.round(w.hours * 10) / 10}h of {w.member.capacityHoursPerWeek}h
                    {w.pct > 100 && <span style={{ color: 'var(--danger)', fontWeight: 600 }}> · over capacity</span>}
                  </div>
                  <div style={{ marginTop: 5 }}>
                    <div className={`capacity-bar${w.pct > 100 ? ' is-over' : ''}`}>
                      <span style={{ width: `${Math.min(100, w.pct)}%` }} />
                    </div>
                  </div>
                </div>
                <span className="badge badge--muted">{w.pct}%</span>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  )
}

function PlannerTask({
  task, lookups, mode, onDragStart, onDragEnd, isDragging,
}: {
  task: Task
  lookups: ReturnType<typeof useLookups>
  mode: 'view' | 'edit'
  onDragStart: () => void
  onDragEnd: () => void
  isDragging: boolean
}) {
  const { state, actions } = useStore()
  const complete = isComplete(task, lookups)
  const client = task.clientId ? lookups.clientById.get(task.clientId) : undefined
  const stage = task.stageId ? lookups.stageById.get(task.stageId) : undefined
  const priority = lookups.priorityById.get(task.priorityId)
  const assignee = task.assigneeId ? lookups.memberById.get(task.assigneeId) : undefined

  return (
    <div
      className={`mini-task${complete ? ' is-complete' : ''}${isDragging ? ' is-dragging' : ''}`}
      style={{ borderLeftColor: priority?.color ?? 'var(--ink-200)' }}
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
        <input
          type="checkbox"
          className="checkbox"
          checked={complete}
          aria-label={`Complete ${task.title}`}
          onChange={() => actions.toggleTaskComplete(task.id)}
        />
        <span className="mini-task__title">{task.title}</span>
      </div>
      <div className="mini-task__meta">
        {client && <span>{client.lastName}</span>}
        {stage && <span>· {stage.name}</span>}
        {task.estimatedHours ? <span>· {task.estimatedHours}h</span> : null}
        <span style={{ marginLeft: 'auto' }}>
          <Avatar name={assignee?.name ?? null} color={assignee?.color} size="sm" />
        </span>
      </div>
      {mode === 'edit' && (
        <select
          className="select select--sm"
          value={task.assigneeId ?? ''}
          aria-label={`Reassign ${task.title}`}
          onChange={(e) => actions.updateTask(task.id, { assigneeId: e.target.value || null })}
        >
          <option value="">Unassigned</option>
          {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      )}
    </div>
  )
}
