import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import {
  emptyFilters, filterTasks, groupTasks, isComplete, isDueToday, isOverdue, sortTasks,
  useLookups, type GroupKey, type SortKey, type TaskFilters,
} from '../store/selectors'
import { todayISO } from '../lib/dates'
import { FULL_COLUMNS, TaskTable } from '../components/TaskTable'
import { TaskFilterBar } from '../components/TaskFilterBar'
import { BulkBar } from './ClientDetail'
import { Field, Modal, ModeSwitch, TableSkeleton, useToast } from '../components/ui'
import { Icon } from '../components/Icons'
import type { ID } from '../types'

export function VariableTasks() {
  const { state, status, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const today = todayISO()
  const [params] = useSearchParams()

  const [mode, setMode] = useState<'view' | 'edit'>('view')
  const [filters, setFilters] = useState<TaskFilters>(() => ({
    ...emptyFilters,
    // Open work first: completed tasks are one click away via the Done card.
    showCompleted: false,
    dueFilter: params.get('due') === 'overdue' ? 'overdue' : 'all',
    assigneeIds: params.get('assignee') ? [params.get('assignee')!] : [],
    clientIds: params.get('client') ? [params.get('client')!] : [],
    stageIds: params.get('stage') ? [params.get('stage')!] : [],
  }))
  const [sortKey, setSortKey] = useState<SortKey>('dueDate')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [groupBy, setGroupBy] = useState<GroupKey>('none')
  const [selected, setSelected] = useState<Set<ID>>(new Set())
  const [quickTitle, setQuickTitle] = useState('')
  const [quickClient, setQuickClient] = useState('')
  const [quickAssignee, setQuickAssignee] = useState('')
  const [quickDue, setQuickDue] = useState(today)
  const [saveViewOpen, setSaveViewOpen] = useState(false)

  const liveTasks = useMemo(() => state.tasks.filter((t) => !t.deleted), [state.tasks])

  const summary = useMemo(() => ({
    open: liveTasks.filter((t) => !t.archived && !isComplete(t, lookups)).length,
    dueToday: liveTasks.filter((t) => isDueToday(t, lookups, today)).length,
    overdue: liveTasks.filter((t) => isOverdue(t, lookups, today)).length,
    done: liveTasks.filter((t) => isComplete(t, lookups)).length,
  }), [liveTasks, lookups, today])

  const filtered = useMemo(
    () => sortTasks(filterTasks(liveTasks, filters, lookups, today), sortKey, sortDir, lookups),
    [liveTasks, filters, lookups, today, sortKey, sortDir],
  )
  const groups = useMemo(() => groupTasks(filtered, groupBy, lookups), [filtered, groupBy, lookups])

  const applySavedView = (viewId: string) => {
    const view = state.savedViews.find((v) => v.id === viewId)
    if (!view) return
    const f = view.filters as Partial<TaskFilters> & { groupBy?: GroupKey; sortBy?: SortKey; sortDir?: 'asc' | 'desc' }
    setFilters({ ...emptyFilters, ...f })
    if (f.groupBy) setGroupBy(f.groupBy)
    if (f.sortBy) setSortKey(f.sortBy)
    if (f.sortDir) setSortDir(f.sortDir)
    toast.push(`Applied saved view “${view.name}”`, 'default')
  }

  if (status.loading) {
    return (
      <div className="stack">
        <div className="page__head"><div><h2 className="page__title">Variable Tasks</h2></div></div>
        <TableSkeleton rows={10} />
      </div>
    )
  }

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Variable Tasks</h2>
          <p className="page__desc">
            The central task database. Daily, Weekly, Monthly, Kanban and every client record read these same records —
            change a task here and it changes everywhere.
          </p>
        </div>
        <div className="page__actions">
          <ModeSwitch mode={mode} onChange={setMode} idPrefix="variable" />
        </div>
      </div>

      <div className="grid grid--4">
        <button type="button" className="stat" onClick={() => setFilters({ ...filters, dueFilter: 'all', showCompleted: false })}>
          <span className="stat__label">Open</span>
          <span className="stat__value">{summary.open}</span>
          <span className="stat__foot">Not yet complete</span>
        </button>
        <button type="button" className="stat stat--warn" onClick={() => setFilters({ ...filters, dueFilter: 'today' })}>
          <span className="stat__label">Due today</span>
          <span className="stat__value">{summary.dueToday}</span>
          <span className="stat__foot">Focus list for today</span>
        </button>
        <button type="button" className="stat stat--alert" onClick={() => setFilters({ ...filters, dueFilter: 'overdue' })}>
          <span className="stat__label">Overdue</span>
          <span className="stat__value">{summary.overdue}</span>
          <span className="stat__foot">Past the due date</span>
        </button>
        <button type="button" className="stat stat--good" onClick={() => setFilters({ ...filters, dueFilter: 'all', showCompleted: true })}>
          <span className="stat__label">Done</span>
          <span className="stat__value">{summary.done}</span>
          <span className="stat__foot">Counted as complete</span>
        </button>
      </div>

      <div className="toolbar">
        <form
          className="quick-add"
          style={{ flex: 1 }}
          onSubmit={(e) => {
            e.preventDefault()
            if (!quickTitle.trim()) return
            const client = quickClient ? state.clients.find((c) => c.id === quickClient) : undefined
            actions.createTask({
              title: quickTitle.trim(),
              clientId: client?.id ?? null,
              journey: client?.journey ?? null,
              stageId: client?.currentStageId ?? null,
              propertyId: client?.propertyId ?? null,
              assigneeId: quickAssignee || null,
              dueDate: quickDue || null,
              project: client ? `${client.lastName} — ${lookups.stageById.get(client.currentStageId)?.name ?? ''}` : 'Brokerage operations',
            })
            setQuickTitle('')
            toast.push('Task added to the database', 'success')
          }}
        >
          <input
            className="input"
            placeholder="Quick add a task…"
            aria-label="Quick add task title"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
          />
          <select className="select select--sm" style={{ width: 170 }} value={quickClient}
            aria-label="Quick add client" onChange={(e) => setQuickClient(e.target.value)}>
            <option value="">No client</option>
            {state.clients.filter((c) => !c.archived).map((c) => (
              <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
            ))}
          </select>
          <select className="select select--sm" style={{ width: 160 }} value={quickAssignee}
            aria-label="Quick add assignee" onChange={(e) => setQuickAssignee(e.target.value)}>
            <option value="">Unassigned</option>
            {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <input type="date" className="input input--sm" style={{ width: 150 }} value={quickDue}
            aria-label="Quick add due date" onChange={(e) => setQuickDue(e.target.value)} />
          <button type="submit" className="btn btn--primary"><Icon name="plus" size={13} /> Add task</button>
        </form>
        <div className="toolbar__group">
          <Field label="Saved views" id="saved-views">
            <select id="saved-views" className="select select--sm" style={{ width: 180 }} defaultValue=""
              onChange={(e) => { if (e.target.value) { applySavedView(e.target.value); e.target.value = '' } }}>
              <option value="">Apply a saved view…</option>
              {state.savedViews.filter((v) => v.page === 'variable-tasks').map((v) => (
                <option key={v.id} value={v.id}>{v.name}{v.shared ? ' (shared)' : ''}</option>
              ))}
            </select>
          </Field>
          <button type="button" className="btn btn--sm" onClick={() => setSaveViewOpen(true)}>
            <Icon name="save" size={12} /> Save view
          </button>
        </div>
      </div>

      <TaskFilterBar
        filters={filters}
        onChange={setFilters}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortKey={setSortKey}
        onSortDir={setSortDir}
        groupBy={groupBy}
        onGroupBy={setGroupBy}
      />

      {selected.size > 0 && (
        <BulkBar
          selected={selected}
          onClear={() => setSelected(new Set())}
          onApply={(changes, note) => {
            actions.bulkUpdateTasks([...selected], changes, note)
            toast.push(`${selected.size} task${selected.size === 1 ? '' : 's'} updated`, 'success')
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

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="meta">
          Showing {filtered.length} of {liveTasks.length} task records
          {groupBy !== 'none' && ` · grouped by ${groupBy}`}
        </span>
        <span className="meta">
          <Icon name="info" size={12} /> Deleted tasks are recoverable from Set Up · Trash
        </span>
      </div>

      <TaskTable
        groups={groups}
        lookups={lookups}
        columns={FULL_COLUMNS}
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
      />

      {saveViewOpen && (
        <SaveViewModal
          onClose={() => setSaveViewOpen(false)}
          onSave={(name, shared) => {
            actions.saveView({
              name, page: 'variable-tasks', shared,
              filters: { ...filters, groupBy, sortBy: sortKey, sortDir },
            })
            setSaveViewOpen(false)
            toast.push(`Saved view “${name}” created`, 'success')
          }}
        />
      )}
    </div>
  )
}

function SaveViewModal({ onClose, onSave }: { onClose: () => void; onSave: (name: string, shared: boolean) => void }) {
  const [name, setName] = useState('')
  const [shared, setShared] = useState(true)
  return (
    <Modal
      title="Save this view"
      description="Filters, sorting and grouping are stored together so the team can reuse them."
      onClose={onClose}
      width="narrow"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn--primary" disabled={!name.trim()} onClick={() => onSave(name.trim(), shared)}>
            Save view
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 12 }}>
        <Field label="View name" id="sv-name">
          <input id="sv-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Escrow watchlist" />
        </Field>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
          <input type="checkbox" className="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />
          Share with the whole team
        </label>
      </div>
    </Modal>
  )
}
