import { useStore } from '../store/AppStore'
import { emptyFilters, type GroupKey, type SortKey, type TaskFilters } from '../store/selectors'
import { Icon } from './Icons'
import { MultiSelect, SearchInput, type Option } from './ui'

export type FilterKey =
  | 'search' | 'status' | 'priority' | 'assignee' | 'client' | 'journey'
  | 'stage' | 'property' | 'category' | 'tag' | 'project' | 'due' | 'completed'

const DUE_OPTIONS: { value: TaskFilters['dueFilter']; label: string }[] = [
  { value: 'all', label: 'Any due date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Due today' },
  { value: 'tomorrow', label: 'Due tomorrow' },
  { value: 'this_week', label: 'This week' },
  { value: 'next_week', label: 'Next week' },
  { value: 'no_date', label: 'No due date' },
  { value: 'custom', label: 'Custom range' },
]

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'dueDate', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
  { value: 'status', label: 'Status' },
  { value: 'client', label: 'Client' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'stage', label: 'Stage' },
  { value: 'title', label: 'Task name' },
  { value: 'createdAt', label: 'Created' },
  { value: 'updatedAt', label: 'Last updated' },
  { value: 'manual', label: 'Manual order' },
]

const GROUP_OPTIONS: { value: GroupKey; label: string }[] = [
  { value: 'none', label: 'No grouping' },
  { value: 'client', label: 'Client' },
  { value: 'stage', label: 'Stage' },
  { value: 'status', label: 'Status' },
  { value: 'assignee', label: 'Assignee' },
  { value: 'priority', label: 'Priority' },
  { value: 'journey', label: 'Journey' },
  { value: 'category', label: 'Category' },
  { value: 'project', label: 'Project' },
  { value: 'dueDate', label: 'Due date' },
]

interface Props {
  filters: TaskFilters
  onChange: (next: TaskFilters) => void
  show?: FilterKey[]
  sortKey?: SortKey
  sortDir?: 'asc' | 'desc'
  onSortKey?: (k: SortKey) => void
  onSortDir?: (d: 'asc' | 'desc') => void
  groupBy?: GroupKey
  onGroupBy?: (g: GroupKey) => void
  searchPlaceholder?: string
}

const ALL: FilterKey[] = [
  'search', 'status', 'priority', 'assignee', 'client', 'journey',
  'stage', 'property', 'category', 'tag', 'project', 'due', 'completed',
]

export function TaskFilterBar({
  filters, onChange, show = ALL, sortKey, sortDir, onSortKey, onSortDir,
  groupBy, onGroupBy, searchPlaceholder = 'Search tasks, clients, notes…',
}: Props) {
  const { state } = useStore()
  const set = (patch: Partial<TaskFilters>) => onChange({ ...filters, ...patch })
  const visible = (k: FilterKey) => show.includes(k)

  const statusOptions: Option[] = state.statuses.map((s) => ({ value: s.id, label: s.name, color: s.color }))
  const priorityOptions: Option[] = state.priorities.map((p) => ({ value: p.id, label: p.name, color: p.color }))
  const assigneeOptions: Option[] = [
    { value: 'unassigned', label: 'Unassigned' },
    ...state.team.filter((m) => m.active).map((m) => ({ value: m.id, label: m.name, color: m.color })),
  ]
  const clientOptions: Option[] = [
    { value: 'none', label: 'No client (internal)' },
    ...state.clients.filter((c) => !c.archived).map((c) => ({
      value: c.id, label: `${c.firstName} ${c.lastName}`, color: c.avatarColor,
    })),
  ]
  const stageOptions: Option[] = state.stages
    .filter((s) => !filters.journeys.length || filters.journeys.includes(s.journey))
    .sort((a, b) => (a.journey === b.journey ? a.order - b.order : a.journey === 'seller' ? -1 : 1))
    .map((s) => ({ value: s.id, label: `${s.journey === 'seller' ? 'S' : 'B'} · ${s.name}`, color: s.color }))
  const propertyOptions: Option[] = state.properties.map((p) => ({ value: p.id, label: p.address }))
  const categoryOptions: Option[] = state.categories.map((c) => ({ value: c.id, label: c.name, color: c.color }))
  const tagOptions: Option[] = state.tags.map((t) => ({ value: t.id, label: t.name, color: t.color }))

  const activeCount = [
    filters.statusIds, filters.priorityIds, filters.assigneeIds, filters.clientIds,
    filters.journeys, filters.stageIds, filters.propertyIds, filters.categoryIds, filters.tagIds,
  ].reduce((sum, arr) => sum + arr.length, 0)
    + (filters.search ? 1 : 0)
    + (filters.project ? 1 : 0)
    + (filters.dueFilter !== 'all' ? 1 : 0)

  return (
    <div className="toolbar">
      <div className="filter-bar" style={{ flex: 1 }}>
        {visible('search') && (
          <div className="field" style={{ width: 250 }}>
            <span className="field__label">Search</span>
            <SearchInput value={filters.search} onChange={(v) => set({ search: v })} placeholder={searchPlaceholder} width={250} />
          </div>
        )}
        {visible('status') && (
          <MultiSelect label="Status" options={statusOptions} selected={filters.statusIds} onChange={(v) => set({ statusIds: v })} />
        )}
        {visible('priority') && (
          <MultiSelect label="Priority" options={priorityOptions} selected={filters.priorityIds} onChange={(v) => set({ priorityIds: v })} width={140} />
        )}
        {visible('assignee') && (
          <MultiSelect label="Assignee" options={assigneeOptions} selected={filters.assigneeIds} onChange={(v) => set({ assigneeIds: v })} />
        )}
        {visible('client') && (
          <MultiSelect label="Client" options={clientOptions} selected={filters.clientIds} onChange={(v) => set({ clientIds: v })} />
        )}
        {visible('journey') && (
          <div className="field" style={{ width: 132 }}>
            <label className="field__label" htmlFor="filter-journey">Journey</label>
            <select
              id="filter-journey"
              className="select select--sm"
              value={filters.journeys[0] ?? ''}
              onChange={(e) => set({ journeys: e.target.value ? [e.target.value] : [], stageIds: [] })}
            >
              <option value="">All journeys</option>
              <option value="seller">Seller</option>
              <option value="buyer">Buyer</option>
            </select>
          </div>
        )}
        {visible('stage') && (
          <MultiSelect label="Stage" options={stageOptions} selected={filters.stageIds} onChange={(v) => set({ stageIds: v })} />
        )}
        {visible('property') && (
          <MultiSelect label="Property" options={propertyOptions} selected={filters.propertyIds} onChange={(v) => set({ propertyIds: v })} width={180} />
        )}
        {visible('category') && (
          <MultiSelect label="Category" options={categoryOptions} selected={filters.categoryIds} onChange={(v) => set({ categoryIds: v })} />
        )}
        {visible('tag') && (
          <MultiSelect label="Tags" options={tagOptions} selected={filters.tagIds} onChange={(v) => set({ tagIds: v })} width={140} />
        )}
        {visible('project') && (
          <div className="field" style={{ width: 150 }}>
            <label className="field__label" htmlFor="filter-project">Project</label>
            <input
              id="filter-project"
              className="input input--sm"
              value={filters.project}
              placeholder="Any project"
              onChange={(e) => set({ project: e.target.value })}
            />
          </div>
        )}
        {visible('due') && (
          <div className="field" style={{ width: 150 }}>
            <label className="field__label" htmlFor="filter-due">Due date</label>
            <select
              id="filter-due"
              className="select select--sm"
              value={filters.dueFilter}
              onChange={(e) => set({ dueFilter: e.target.value as TaskFilters['dueFilter'] })}
            >
              {DUE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        )}
        {visible('due') && filters.dueFilter === 'custom' && (
          <>
            <div className="field" style={{ width: 140 }}>
              <label className="field__label" htmlFor="filter-due-from">From</label>
              <input id="filter-due-from" type="date" className="input input--sm" value={filters.dueFrom ?? ''}
                onChange={(e) => set({ dueFrom: e.target.value || null })} />
            </div>
            <div className="field" style={{ width: 140 }}>
              <label className="field__label" htmlFor="filter-due-to">To</label>
              <input id="filter-due-to" type="date" className="input input--sm" value={filters.dueTo ?? ''}
                onChange={(e) => set({ dueTo: e.target.value || null })} />
            </div>
          </>
        )}
        {onSortKey && (
          <div className="field" style={{ width: 148 }}>
            <label className="field__label" htmlFor="filter-sort">Sort by</label>
            <select id="filter-sort" className="select select--sm" value={sortKey}
              onChange={(e) => onSortKey(e.target.value as SortKey)}>
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        )}
        {onSortDir && (
          <div className="field" style={{ width: 92 }}>
            <span className="field__label">Order</span>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => onSortDir(sortDir === 'asc' ? 'desc' : 'asc')}
              aria-label={`Sort ${sortDir === 'asc' ? 'descending' : 'ascending'}`}
            >
              <Icon name={sortDir === 'asc' ? 'arrowUp' : 'arrowDown'} size={12} />
              {sortDir === 'asc' ? 'Asc' : 'Desc'}
            </button>
          </div>
        )}
        {onGroupBy && (
          <div className="field" style={{ width: 148 }}>
            <label className="field__label" htmlFor="filter-group">Group by</label>
            <select id="filter-group" className="select select--sm" value={groupBy}
              onChange={(e) => onGroupBy(e.target.value as GroupKey)}>
              {GROUP_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        )}
        {visible('completed') && (
          <div className="field" style={{ width: 150 }}>
            <span className="field__label">Include</span>
            <div className="row row--tight">
              <button
                type="button"
                className={`chip${filters.showCompleted ? ' is-active' : ''}`}
                aria-pressed={filters.showCompleted}
                onClick={() => set({ showCompleted: !filters.showCompleted })}
              >
                Completed
              </button>
              <button
                type="button"
                className={`chip${filters.showArchived ? ' is-active' : ''}`}
                aria-pressed={filters.showArchived}
                onClick={() => set({ showArchived: !filters.showArchived })}
              >
                Archived
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="toolbar__group">
        <button
          type="button"
          className="btn btn--sm"
          onClick={() => onChange({ ...emptyFilters })}
          disabled={activeCount === 0}
        >
          <Icon name="x" size={12} /> Clear filters{activeCount ? ` (${activeCount})` : ''}
        </button>
      </div>
    </div>
  )
}
