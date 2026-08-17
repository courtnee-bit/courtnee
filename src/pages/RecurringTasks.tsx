import { useMemo, useState } from 'react'
import { useStore } from '../store/AppStore'
import { useLookups } from '../store/selectors'
import { addDays, formatDate, todayISO } from '../lib/dates'
import { describeRecurrence, generateOccurrences } from '../lib/recurrence'
import {
  Avatar, ColorBadge, ConfirmDialog, EmptyState, Field, Modal, SectionCard, useToast,
} from '../components/ui'
import { Icon } from '../components/Icons'
import type { ID, RecurringRule } from '../types'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function RecurringTasks() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const today = todayISO()

  const [editingId, setEditingId] = useState<ID | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<RecurringRule | null>(null)
  const [horizonDays, setHorizonDays] = useState(30)

  const editing = state.recurringRules.find((r) => r.id === editingId) ?? null

  const generatedCounts = useMemo(() => {
    const map = new Map<ID, number>()
    state.tasks.forEach((t) => {
      if (!t.recurringRuleId || t.deleted) return
      map.set(t.recurringRuleId, (map.get(t.recurringRuleId) ?? 0) + 1)
    })
    return map
  }, [state.tasks])

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Recurring Tasks</h2>
          <p className="page__desc">
            Rules, not pre-created backlogs. Each rule materialises real task records that appear in Variable Tasks,
            Daily, Weekly, Monthly, Kanban, deadlines and reporting — and keeps any edits you make to an instance.
          </p>
        </div>
        <div className="page__actions">
          <Field label="Generate through" id="horizon">
            <select id="horizon" className="select select--sm" style={{ width: 150 }} value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}>
              <option value={14}>Next 14 days</option>
              <option value={30}>Next 30 days</option>
              <option value={60}>Next 60 days</option>
              <option value={90}>Next 90 days</option>
            </select>
          </Field>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const created = actions.generateRecurringInstances(addDays(today, horizonDays))
              toast.push(
                created > 0 ? `${created} task instance${created === 1 ? '' : 's'} generated` : 'Everything is already generated',
                created > 0 ? 'success' : 'default',
              )
            }}
          >
            <Icon name="refresh" size={13} /> Generate instances
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => { const r = actions.createRecurringRule(); setEditingId(r.id) }}
          >
            <Icon name="plus" size={14} /> New rule
          </button>
        </div>
      </div>

      {state.recurringRules.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="repeat"
            title="No recurring rules yet"
            description="Create a rule for anything that repeats — daily stand-ups, weekly seller updates, monthly compliance audits."
            action={<button type="button" className="btn btn--primary" onClick={() => { const r = actions.createRecurringRule(); setEditingId(r.id) }}>
              <Icon name="plus" size={13} /> New rule
            </button>}
          />
        </div>
      ) : (
        <div className="grid grid--2">
          {state.recurringRules.map((rule) => {
            const upcoming = generateOccurrences(rule, today, addDays(today, 60)).slice(0, 5)
            const assignee = rule.defaults.assigneeId ? lookups.memberById.get(rule.defaults.assigneeId) : undefined
            const client = rule.clientId ? lookups.clientById.get(rule.clientId) : undefined
            const stage = rule.stageId ? lookups.stageById.get(rule.stageId) : undefined
            const priority = lookups.priorityById.get(rule.defaults.priorityId)
            return (
              <SectionCard
                key={rule.id}
                title={rule.name}
                description={rule.description}
                actions={
                  <>
                    <span className={`badge ${rule.paused ? 'badge--muted' : 'badge--success'}`}>
                      {rule.paused ? 'Paused' : 'Active'}
                    </span>
                    <button type="button" className="btn btn--ghost btn--icon"
                      title={rule.paused ? 'Resume rule' : 'Pause rule'}
                      aria-label={rule.paused ? `Resume ${rule.name}` : `Pause ${rule.name}`}
                      onClick={() => { actions.toggleRecurringRule(rule.id); toast.push(rule.paused ? 'Rule resumed' : 'Rule paused', 'default') }}>
                      <Icon name={rule.paused ? 'play' : 'pause'} size={14} />
                    </button>
                    <button type="button" className="btn btn--ghost btn--icon" title="Edit rule"
                      aria-label={`Edit ${rule.name}`} onClick={() => setEditingId(rule.id)}>
                      <Icon name="edit" size={14} />
                    </button>
                    <button type="button" className="btn btn--ghost btn--icon" title="Delete rule"
                      aria-label={`Delete ${rule.name}`} onClick={() => setConfirmDelete(rule)}>
                      <Icon name="trash" size={14} />
                    </button>
                  </>
                }
              >
                <div className="stack" style={{ gap: 11 }}>
                  <div className="row row--tight">
                    <span className="badge badge--teal"><Icon name="repeat" size={11} /> {describeRecurrence(rule)}</span>
                    <span className="badge badge--muted">
                      {rule.scope === 'global' ? 'Global' : rule.scope === 'client' ? `Client · ${client?.firstName ?? ''} ${client?.lastName ?? ''}` : `Stage · ${stage?.name ?? ''}`}
                    </span>
                    {priority && <ColorBadge label={priority.name} color={priority.color} />}
                    <span className="badge badge--muted">{generatedCounts.get(rule.id) ?? 0} instances</span>
                  </div>

                  <div className="def-list">
                    <div className="def-row">
                      <span className="def-row__label">Creates</span>
                      <span className="def-row__value">{rule.defaults.title}</span>
                    </div>
                    <div className="def-row">
                      <span className="def-row__label">Default assignee</span>
                      <span className="def-row__value" style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
                        <Avatar name={assignee?.name ?? null} color={assignee?.color} size="sm" />
                        {assignee?.name ?? 'Unassigned'}
                      </span>
                    </div>
                    <div className="def-row">
                      <span className="def-row__label">Window</span>
                      <span className="def-row__value">
                        {formatDate(rule.startDate, 'medium')} → {rule.neverEnds ? 'never ends' : rule.endDate ? formatDate(rule.endDate, 'medium') : 'no end date'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="detail__heading" style={{ marginBottom: 5 }}>Next occurrences</span>
                    {upcoming.length === 0 ? (
                      <p className="meta">{rule.paused ? 'Paused — nothing will be generated.' : 'No occurrences in the next 60 days.'}</p>
                    ) : (
                      <div className="row row--tight">
                        {upcoming.map((d) => <span key={d} className="chip" style={{ cursor: 'default' }}>{formatDate(d, 'medium')}</span>)}
                      </div>
                    )}
                  </div>
                </div>
              </SectionCard>
            )
          })}
        </div>
      )}

      {editing && <RuleEditor rule={editing} onClose={() => setEditingId(null)} />}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this recurring rule?"
          message={
            <>
              <p>“{confirmDelete.name}” will stop generating new tasks.</p>
              <p style={{ marginTop: 8 }}>
                <strong>Existing instances are preserved</strong> — they stay in the task database and simply lose their link to this rule.
              </p>
            </>
          }
          confirmLabel="Delete rule"
          danger
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            actions.deleteRecurringRule(confirmDelete.id)
            toast.push('Recurring rule deleted — existing tasks kept', 'default')
            setConfirmDelete(null)
          }}
        />
      )}
    </div>
  )
}

function RuleEditor({ rule, onClose }: { rule: RecurringRule; onClose: () => void }) {
  const { state, actions } = useStore()
  const toast = useToast()
  const [draft, setDraft] = useState<RecurringRule>(rule)
  const set = (patch: Partial<RecurringRule>) => setDraft({ ...draft, ...patch })
  const setDefaults = (patch: Partial<RecurringRule['defaults']>) =>
    setDraft({ ...draft, defaults: { ...draft.defaults, ...patch } })

  const preview = generateOccurrences(draft, todayISO(), addDays(todayISO(), 90)).slice(0, 8)

  return (
    <Modal
      title="Recurring rule"
      description="Editing a rule affects future instances only. Instances already created keep their own edits."
      onClose={onClose}
      width="wide"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => { actions.updateRecurringRule(rule.id, draft); toast.push('Recurring rule saved', 'success'); onClose() }}
          >
            Save rule
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 16 }}>
        <div className="grid grid--2">
          <Field label="Rule name" id="rr-name">
            <input id="rr-name" className="input" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Task title created" id="rr-title">
            <input id="rr-title" className="input" value={draft.defaults.title} onChange={(e) => setDefaults({ title: e.target.value })} />
          </Field>
        </div>

        <Field label="Description" id="rr-desc">
          <textarea id="rr-desc" className="textarea" style={{ minHeight: 56 }} value={draft.description}
            onChange={(e) => set({ description: e.target.value })} />
        </Field>

        <SectionCard title="Schedule">
          <div className="stack" style={{ gap: 12 }}>
            <div className="grid grid--3">
              <Field label="Frequency" id="rr-freq">
                <select id="rr-freq" className="select" value={draft.frequency}
                  onChange={(e) => set({ frequency: e.target.value as RecurringRule['frequency'] })}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom</option>
                </select>
              </Field>
              <Field label="Repeat every" id="rr-interval" hint={`${draft.interval} ${draft.frequency === 'weekly' ? 'week(s)' : draft.frequency === 'monthly' ? 'month(s)' : draft.frequency === 'yearly' ? 'year(s)' : 'day(s)'}`}>
                <input id="rr-interval" type="number" min={1} max={30} className="input" value={draft.interval}
                  onChange={(e) => set({ interval: Math.max(1, Number(e.target.value)) })} />
              </Field>
              <Field label="Start date" id="rr-start">
                <input id="rr-start" type="date" className="input" value={draft.startDate}
                  onChange={(e) => set({ startDate: e.target.value })} />
              </Field>
            </div>

            {(draft.frequency === 'weekly' || draft.frequency === 'custom') && (
              <div className="field">
                <span className="field__label">Specific weekdays</span>
                <div className="row row--tight">
                  {WEEKDAYS.map((d, i) => (
                    <button
                      key={d}
                      type="button"
                      className={`chip${draft.weekdays.includes(i) ? ' is-active' : ''}`}
                      aria-pressed={draft.weekdays.includes(i)}
                      onClick={() => set({
                        weekdays: draft.weekdays.includes(i)
                          ? draft.weekdays.filter((w) => w !== i)
                          : [...draft.weekdays, i].sort(),
                      })}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {draft.frequency === 'monthly' && (
              <div className="grid grid--3">
                <Field label="Monthly pattern" id="rr-monthly">
                  <select id="rr-monthly" className="select" value={draft.relative ? 'relative' : 'absolute'}
                    onChange={(e) => set(e.target.value === 'relative'
                      ? { relative: { nth: 2, weekday: 2 }, dayOfMonth: null }
                      : { relative: null, dayOfMonth: 1 })}>
                    <option value="absolute">Day of month</option>
                    <option value="relative">Relative date (e.g. second Tuesday)</option>
                  </select>
                </Field>
                {draft.relative ? (
                  <>
                    <Field label="Which" id="rr-nth">
                      <select id="rr-nth" className="select" value={draft.relative.nth}
                        onChange={(e) => set({ relative: { ...draft.relative!, nth: Number(e.target.value) } })}>
                        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{['first', 'second', 'third', 'fourth', 'fifth'][n - 1]}</option>)}
                      </select>
                    </Field>
                    <Field label="Weekday" id="rr-relday">
                      <select id="rr-relday" className="select" value={draft.relative.weekday}
                        onChange={(e) => set({ relative: { ...draft.relative!, weekday: Number(e.target.value) } })}>
                        {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                      </select>
                    </Field>
                  </>
                ) : (
                  <Field label="Day of month" id="rr-dom">
                    <input id="rr-dom" type="number" min={1} max={31} className="input" value={draft.dayOfMonth ?? 1}
                      onChange={(e) => set({ dayOfMonth: Number(e.target.value) })} />
                  </Field>
                )}
              </div>
            )}

            <div className="grid grid--3">
              <div className="field">
                <span className="field__label">Ending</span>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                  <input type="checkbox" className="checkbox" checked={draft.neverEnds}
                    onChange={(e) => set({ neverEnds: e.target.checked })} />
                  Never ends
                </label>
              </div>
              <Field label="End date" id="rr-end">
                <input id="rr-end" type="date" className="input" value={draft.endDate ?? ''} disabled={draft.neverEnds}
                  onChange={(e) => set({ endDate: e.target.value || null })} />
              </Field>
              <div className="field">
                <span className="field__label">State</span>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
                  <input type="checkbox" className="checkbox" checked={draft.paused}
                    onChange={(e) => set({ paused: e.target.checked })} />
                  Paused
                </label>
              </div>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Scope">
          <div className="grid grid--3">
            <Field label="Applies to" id="rr-scope">
              <select id="rr-scope" className="select" value={draft.scope}
                onChange={(e) => set({ scope: e.target.value as RecurringRule['scope'], clientId: null, stageId: null })}>
                <option value="global">Global — the whole brokerage</option>
                <option value="client">A specific client</option>
                <option value="stage">A specific journey stage</option>
              </select>
            </Field>
            {draft.scope === 'client' && (
              <Field label="Client" id="rr-client">
                <select id="rr-client" className="select" value={draft.clientId ?? ''}
                  onChange={(e) => set({ clientId: e.target.value || null })}>
                  <option value="">Choose a client…</option>
                  {state.clients.filter((c) => !c.archived).map((c) => (
                    <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
                  ))}
                </select>
              </Field>
            )}
            {draft.scope === 'stage' && (
              <Field label="Stage" id="rr-stage">
                <select id="rr-stage" className="select" value={draft.stageId ?? ''}
                  onChange={(e) => {
                    const stage = state.stages.find((s) => s.id === e.target.value)
                    set({ stageId: e.target.value || null, journey: stage?.journey ?? null })
                  }}>
                  <option value="">Choose a stage…</option>
                  {state.stages.sort((a, b) => (a.journey === b.journey ? a.order - b.order : a.journey === 'seller' ? -1 : 1)).map((s) => (
                    <option key={s.id} value={s.id}>{s.journey === 'seller' ? 'Seller' : 'Buyer'} · {s.name}</option>
                  ))}
                </select>
              </Field>
            )}
          </div>
        </SectionCard>

        <SectionCard title="Defaults applied to each generated task">
          <div className="grid grid--3">
            <Field label="Status" id="rr-status">
              <select id="rr-status" className="select" value={draft.defaults.statusId}
                onChange={(e) => setDefaults({ statusId: e.target.value })}>
                {state.statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Priority" id="rr-priority">
              <select id="rr-priority" className="select" value={draft.defaults.priorityId}
                onChange={(e) => setDefaults({ priorityId: e.target.value })}>
                {state.priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Assignee" id="rr-assignee">
              <select id="rr-assignee" className="select" value={draft.defaults.assigneeId ?? ''}
                onChange={(e) => setDefaults({ assigneeId: e.target.value || null })}>
                <option value="">Unassigned</option>
                {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </Field>
            <Field label="Category" id="rr-category">
              <select id="rr-category" className="select" value={draft.defaults.categoryId ?? ''}
                onChange={(e) => setDefaults({ categoryId: e.target.value || null })}>
                <option value="">None</option>
                {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Estimated hours" id="rr-hours">
              <input id="rr-hours" type="number" step="0.25" min="0" className="input"
                value={draft.defaults.estimatedHours ?? ''}
                onChange={(e) => setDefaults({ estimatedHours: e.target.value === '' ? null : Number(e.target.value) })} />
            </Field>
            <Field label="Project" id="rr-project">
              <input id="rr-project" className="input" value={draft.defaults.project}
                onChange={(e) => setDefaults({ project: e.target.value })} />
            </Field>
          </div>
        </SectionCard>

        <div className="callout">
          <Icon name="calendar" size={15} className="callout__icon" />
          <div>
            <strong>{describeRecurrence(draft)}</strong>
            <div style={{ marginTop: 6 }} className="row row--tight">
              {preview.length === 0
                ? <span className="meta">No occurrences in the next 90 days.</span>
                : preview.map((d) => <span key={d} className="chip" style={{ cursor: 'default' }}>{formatDate(d, 'medium')}</span>)}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}
