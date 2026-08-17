import { useMemo, useState } from 'react'
import { useStore } from '../store/AppStore'
import { useLookups } from '../store/selectors'
import { formatDateTime } from '../lib/dates'
import {
  ANCHOR_LABELS, describeDueRule, diffTemplates, MERGE_FIELDS, UNIT_LABELS,
} from '../lib/templates'
import {
  Avatar, ConfirmDialog, EmptyState, Field, Modal, SectionCard, Tabs, useToast,
} from '../components/ui'
import { Icon } from '../components/Icons'
import { TemplatePreviewModal } from './ClientDetail'
import type {
  DueAnchor, ID, JourneyKey, OffsetDirection, OffsetUnit, StageTemplate, TemplateApplyMode, TemplateTask,
} from '../types'

export function JourneyTemplates() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()

  const [journey, setJourney] = useState<JourneyKey>('seller')
  const stages = state.stages.filter((s) => s.journey === journey).sort((a, b) => a.order - b.order)
  const [stageId, setStageId] = useState<ID>(stages[0]?.id ?? '')
  const [templateId, setTemplateId] = useState<ID | null>(null)
  const [expanded, setExpanded] = useState<Set<ID>>(new Set())
  const [dragId, setDragId] = useState<ID | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [previewClientId, setPreviewClientId] = useState<ID | null>(null)
  const [previewMode, setPreviewMode] = useState<TemplateApplyMode>('create_missing')
  const [compareOpen, setCompareOpen] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState<TemplateTask | null>(null)

  const activeStageId = stages.some((s) => s.id === stageId) ? stageId : (stages[0]?.id ?? '')
  const stageTemplates = state.stageTemplates.filter((t) => t.stageId === activeStageId)
  const template =
    stageTemplates.find((t) => t.id === templateId) ??
    stageTemplates.find((t) => t.status === 'published') ??
    stageTemplates[0]

  const publishedForStage = stageTemplates.find((t) => t.status === 'published')
  const clientsInStage = state.clients.filter((c) => !c.archived && c.currentStageId === activeStageId)

  const taskCounts = useMemo(() => {
    const map = new Map<ID, number>()
    state.stages.forEach((s) => {
      const t = state.stageTemplates.find((x) => x.stageId === s.id && x.status === 'published')
      map.set(s.id, t?.tasks.length ?? 0)
    })
    return map
  }, [state.stages, state.stageTemplates])

  const toggleExpand = (id: ID) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const reorder = (targetId: ID) => {
    if (!template || !dragId || dragId === targetId) return
    const ids = [...template.tasks].sort((a, b) => a.order - b.order).map((t) => t.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(targetId)
    if (from === -1 || to === -1) return
    ids.splice(to, 0, ids.splice(from, 1)[0])
    actions.reorderTemplateTasks(template.id, ids)
    setDragId(null)
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Journey Templates</h2>
          <p className="page__desc">
            A stage template is a package of tasks applied automatically when a client enters that stage. Due dates are
            calculated from stage entry, milestones and other tasks, and merge fields fill in the client’s own details.
          </p>
        </div>
        <div className="page__actions">
          {template && (
            <>
              <button type="button" className="btn btn--sm" onClick={() => setCompareOpen(true)}>
                <Icon name="layers" size={12} /> Compare & apply to clients
              </button>
              <button type="button" className="btn btn--sm" onClick={() => { actions.duplicateTemplate(template.id); toast.push('Draft copy created', 'success') }}>
                <Icon name="copy" size={12} /> Duplicate
              </button>
              <button type="button" className="btn btn--sm" onClick={() => setImportOpen(true)}>
                <Icon name="download" size={12} /> Import tasks
              </button>
              {template.status === 'draft' && (
                <button
                  type="button" className="btn btn--gold"
                  onClick={() => { actions.publishTemplate(template.id); toast.push(`${template.name} v${template.version} published`, 'success') }}
                >
                  <Icon name="check" size={13} /> Publish v{template.version}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <Tabs
        idPrefix="tpl-journey"
        active={journey}
        onChange={(j) => {
          setJourney(j)
          const first = state.stages.filter((s) => s.journey === j).sort((a, b) => a.order - b.order)[0]
          setStageId(first?.id ?? '')
          setTemplateId(null)
        }}
        tabs={[
          { id: 'seller' as JourneyKey, label: 'Seller Journey', icon: 'home' },
          { id: 'buyer' as JourneyKey, label: 'Buyer Journey', icon: 'key' },
        ]}
      />

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 250px) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <SectionCard title="Stages" description="Task count per stage" flush>
          <div className="list-rows">
            {stages.map((s) => {
              const count = taskCounts.get(s.id) ?? 0
              const hasDraft = state.stageTemplates.some((t) => t.stageId === s.id && t.status === 'draft')
              return (
                <button
                  key={s.id}
                  type="button"
                  className="list-row"
                  style={{
                    width: '100%', textAlign: 'left', border: 'none', cursor: 'pointer',
                    background: s.id === activeStageId ? 'var(--teal-50)' : 'transparent',
                  }}
                  aria-current={s.id === activeStageId}
                  onClick={() => { setStageId(s.id); setTemplateId(null); setExpanded(new Set()) }}
                >
                  <span className="badge__dot" style={{ background: s.color }} />
                  <div className="list-row__main">
                    <div className="list-row__title" style={{ fontSize: 12.5 }}>{s.order}. {s.name}</div>
                    <div className="list-row__sub">{count} task{count === 1 ? '' : 's'}</div>
                  </div>
                  {hasDraft && <span className="badge badge--gold" style={{ fontSize: 10 }}>draft</span>}
                </button>
              )
            })}
          </div>
        </SectionCard>

        <div className="stack" style={{ gap: 14 }}>
          {!template ? (
            <div className="card">
              <EmptyState
                icon="layers"
                title="No template for this stage yet"
                description="Create one and add the tasks that should be generated whenever a client enters this stage."
                action={
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => toast.push('Duplicate an existing stage template to start a new one.', 'default')}
                  >
                    <Icon name="plus" size={13} /> Start a template
                  </button>
                }
              />
            </div>
          ) : (
            <>
              <SectionCard
                title={template.name}
                description={template.description}
                actions={
                  <>
                    {stageTemplates.length > 1 && (
                      <select
                        className="select select--sm" style={{ width: 190 }}
                        value={template.id}
                        aria-label="Template version"
                        onChange={(e) => setTemplateId(e.target.value)}
                      >
                        {stageTemplates.map((t) => (
                          <option key={t.id} value={t.id}>v{t.version} · {t.status}</option>
                        ))}
                      </select>
                    )}
                    <span className={`badge ${template.status === 'published' ? 'badge--success' : 'badge--gold'}`}>
                      {template.status === 'published' ? 'Published' : 'Draft'} v{template.version}
                    </span>
                  </>
                }
              >
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row row--tight">
                    <span className="badge badge--muted">{template.tasks.length} template tasks</span>
                    <span className="badge badge--muted">
                      {template.tasks.filter((t) => t.requiredForStageCompletion).length} required before stage completion
                    </span>
                    <span className="badge badge--muted">
                      {template.tasks.reduce((sum, t) => sum + t.requiredDocuments.length, 0)} document requirements
                    </span>
                    <span className="meta">
                      Updated {formatDateTime(template.updatedAt)} by {lookups.memberById.get(template.updatedBy)?.name ?? 'Unknown'}
                    </span>
                  </div>
                  <div className="row row--tight">
                    <select
                      className="select select--sm" style={{ width: 200 }} defaultValue=""
                      aria-label="Preview against a client"
                      onChange={(e) => { if (e.target.value) { setPreviewClientId(e.target.value); e.target.value = '' } }}
                    >
                      <option value="">Preview against a client…</option>
                      {state.clients.filter((c) => !c.archived && c.journey === journey).map((c) => (
                        <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
                      ))}
                    </select>
                    <button
                      type="button" className="btn btn--sm btn--primary"
                      onClick={() => { actions.updateTemplate(template.id, {}); toast.push('Template saved', 'success') }}
                    >
                      <Icon name="save" size={12} /> Save
                    </button>
                  </div>
                </div>

                {template.status === 'published' && (
                  <div className="callout" style={{ marginTop: 12 }}>
                    <Icon name="info" size={15} className="callout__icon" />
                    <span>
                      Changes affect <strong>new applications only</strong>. Tasks already on client records stay exactly as they are
                      until you deliberately apply an update — use <em>Compare &amp; apply to clients</em> to see the difference first.
                    </span>
                  </div>
                )}
              </SectionCard>

              <div className="stack" style={{ gap: 9 }}>
                {[...template.tasks].sort((a, b) => a.order - b.order).map((tt) => (
                  <div
                    key={tt.id}
                    draggable
                    onDragStart={() => setDragId(tt.id)}
                    onDragEnd={() => setDragId(null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => reorder(tt.id)}
                  >
                    <TemplateTaskCard
                      templateId={template.id}
                      task={tt}
                      allTasks={template.tasks}
                      expanded={expanded.has(tt.id)}
                      isDragging={dragId === tt.id}
                      onToggle={() => toggleExpand(tt.id)}
                      onRemove={() => setConfirmRemove(tt)}
                    />
                  </div>
                ))}
                {template.tasks.length === 0 && (
                  <div className="card"><EmptyState icon="checklist" title="This template has no tasks yet" description="Add the first task below." /></div>
                )}
              </div>

              <button
                type="button"
                className="btn btn--block"
                onClick={() => { actions.addTemplateTask(template.id); toast.push('Template task added', 'success') }}
              >
                <Icon name="plus" size={13} /> Add template task
              </button>
            </>
          )}
        </div>
      </div>

      {importOpen && template && (
        <Modal
          title="Import tasks from another stage template"
          description="Tasks are copied in. Task-to-task due rules are reset to the stage-entry anchor."
          onClose={() => setImportOpen(false)}
          footer={<button type="button" className="btn" onClick={() => setImportOpen(false)}>Close</button>}
        >
          <div className="list-rows">
            {state.stageTemplates
              .filter((t) => t.id !== template.id)
              .map((t) => {
                const stage = lookups.stageById.get(t.stageId)
                return (
                  <div className="list-row" key={t.id}>
                    <div className="list-row__main">
                      <div className="list-row__title">{t.name}</div>
                      <div className="list-row__sub">
                        {stage?.journey === 'seller' ? 'Seller' : 'Buyer'} · {stage?.name} · v{t.version} · {t.tasks.length} tasks
                      </div>
                    </div>
                    <button
                      type="button" className="btn btn--sm"
                      onClick={() => {
                        actions.importTemplateTasks(template.id, t.id)
                        toast.push(`${t.tasks.length} tasks imported`, 'success')
                        setImportOpen(false)
                      }}
                    >
                      Import {t.tasks.length}
                    </button>
                  </div>
                )
              })}
          </div>
        </Modal>
      )}

      {previewClientId && template && (
        <TemplatePreviewModal
          title="Template preview"
          description={`${template.name} v${template.version} against ${
            state.clients.find((c) => c.id === previewClientId)?.firstName ?? ''
          } ${state.clients.find((c) => c.id === previewClientId)?.lastName ?? ''}`}
          rows={actions.previewStageTemplate(previewClientId, activeStageId, previewMode).rows}
          mode={previewMode}
          onModeChange={setPreviewMode}
          showModePicker
          onClose={() => setPreviewClientId(null)}
          onApply={() => {
            const count = actions.applyStageTemplate(previewClientId, activeStageId, previewMode)
            toast.push(count > 0 ? `${count} task${count === 1 ? '' : 's'} created` : 'No new tasks were needed', 'success')
            setPreviewClientId(null)
          }}
          applyLabel="Apply to this client"
        />
      )}

      {compareOpen && template && (
        <CompareApplyModal
          template={template}
          published={publishedForStage}
          clients={clientsInStage}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {confirmRemove && template && (
        <ConfirmDialog
          title="Remove this template task?"
          message={`“${confirmRemove.title}” will no longer be created when a client enters this stage. Tasks already on client records are unaffected.`}
          confirmLabel="Remove task"
          danger
          onCancel={() => setConfirmRemove(null)}
          onConfirm={() => {
            actions.removeTemplateTask(template.id, confirmRemove.id)
            toast.push('Template task removed', 'default')
            setConfirmRemove(null)
          }}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Template task editor                                                */
/* ------------------------------------------------------------------ */

const ANCHORS: DueAnchor[] = [
  'stage_entered', 'stage_target', 'contract_date', 'closing_date', 'photography_date',
  'listing_date', 'inspection_date', 'another_task', 'milestone', 'manual',
]

function TemplateTaskCard({
  templateId, task, allTasks, expanded, isDragging, onToggle, onRemove,
}: {
  templateId: ID
  task: TemplateTask
  allTasks: TemplateTask[]
  expanded: boolean
  isDragging: boolean
  onToggle: () => void
  onRemove: () => void
}) {
  const { state, actions } = useStore()
  const set = (changes: Partial<TemplateTask>) => actions.updateTemplateTask(templateId, task.id, changes)
  const setRule = (changes: Partial<TemplateTask['dueRule']>) => set({ dueRule: { ...task.dueRule, ...changes } })
  const anchorTask = task.dueRule.anchorTemplateTaskId
    ? allTasks.find((t) => t.id === task.dueRule.anchorTemplateTaskId)
    : undefined
  const [docDraft, setDocDraft] = useState('')
  const [subDraft, setSubDraft] = useState('')

  const insertMerge = (field: string) => {
    set({ descriptionTemplate: `${task.descriptionTemplate}${task.descriptionTemplate ? ' ' : ''}${field}` })
  }

  return (
    <div className={`tpl-task${isDragging ? ' is-dragging' : ''}`}>
      <div className="tpl-task__head">
        <span style={{ color: 'var(--ink-300)', cursor: 'grab' }} aria-hidden="true"><Icon name="grip" size={15} /></span>
        <span className="tpl-task__order">{task.order}</span>
        <input
          className="cell-input tpl-task__title"
          value={task.title}
          aria-label="Template task title"
          onChange={(e) => set({ title: e.target.value })}
        />
        {task.requiredForStageCompletion && <span className="badge badge--gold">Required</span>}
        {task.requiresApproval && <span className="badge badge--info">Approval</span>}
        {task.condition && <span className="badge badge--muted">Conditional</span>}
        <button type="button" className={`expander${expanded ? ' is-open' : ''}`} onClick={onToggle}
          aria-expanded={expanded} aria-label={expanded ? 'Collapse task' : 'Expand task'}>
          <Icon name="chevronRight" size={14} />
        </button>
        <button type="button" className="btn btn--ghost btn--icon" onClick={onRemove} aria-label={`Remove ${task.title}`}>
          <Icon name="trash" size={14} />
        </button>
      </div>

      <div className="row row--tight">
        <span className="tpl-task__rule"><Icon name="calendar" size={11} /> {describeDueRule(task.dueRule, anchorTask?.title)}</span>
        {task.estimatedHours ? <span className="badge badge--muted"><Icon name="clock" size={10} /> {task.estimatedHours}h</span> : null}
        {task.requiredDocuments.length > 0 && (
          <span className="badge badge--muted"><Icon name="file" size={10} /> {task.requiredDocuments.length} doc{task.requiredDocuments.length === 1 ? '' : 's'}</span>
        )}
        {task.subtasks.length > 0 && (
          <span className="badge badge--muted"><Icon name="checklist" size={10} /> {task.subtasks.length} subtask{task.subtasks.length === 1 ? '' : 's'}</span>
        )}
      </div>

      {expanded && (
        <div className="stack" style={{ gap: 14, marginTop: 6 }}>
          <div className="field">
            <span className="field__label">Description template</span>
            <textarea
              className="textarea"
              value={task.descriptionTemplate}
              aria-label="Description template"
              onChange={(e) => set({ descriptionTemplate: e.target.value })}
              placeholder="Call {{Client Name}} about {{Property Address}}…"
            />
            <div className="row row--tight" style={{ marginTop: 5 }}>
              <span className="field__hint">Merge fields:</span>
              {MERGE_FIELDS.map((f) => (
                <button key={f} type="button" className="merge-field" onClick={() => insertMerge(f)} title={`Insert ${f}`}>
                  {f}
                </button>
              ))}
            </div>
          </div>

          <SectionCard title="Relative due-date rule">
            <div className="tpl-task__grid">
              <Field label="Anchor" id={`anchor-${task.id}`}>
                <select id={`anchor-${task.id}`} className="select select--sm" value={task.dueRule.anchor}
                  onChange={(e) => setRule({ anchor: e.target.value as DueAnchor })}>
                  {ANCHORS.map((a) => <option key={a} value={a}>{ANCHOR_LABELS[a]}</option>)}
                </select>
              </Field>
              {task.dueRule.anchor === 'another_task' && (
                <Field label="Anchor task" id={`anchortask-${task.id}`}>
                  <select id={`anchortask-${task.id}`} className="select select--sm" value={task.dueRule.anchorTemplateTaskId ?? ''}
                    onChange={(e) => setRule({ anchorTemplateTaskId: e.target.value || null })}>
                    <option value="">Choose a task…</option>
                    {allTasks.filter((t) => t.id !== task.id).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                  </select>
                </Field>
              )}
              {task.dueRule.anchor === 'milestone' && (
                <Field label="Milestone name" id={`ms-${task.id}`}>
                  <input id={`ms-${task.id}`} className="input input--sm" value={task.dueRule.milestoneName ?? ''}
                    onChange={(e) => setRule({ milestoneName: e.target.value })} placeholder="Closing" />
                </Field>
              )}
              {task.dueRule.anchor === 'manual' && (
                <Field label="Selected date" id={`manual-${task.id}`}>
                  <input id={`manual-${task.id}`} type="date" className="input input--sm" value={task.dueRule.manualDate ?? ''}
                    onChange={(e) => setRule({ manualDate: e.target.value || null })} />
                </Field>
              )}
              <Field label="Offset" id={`dir-${task.id}`}>
                <select id={`dir-${task.id}`} className="select select--sm" value={task.dueRule.direction}
                  onChange={(e) => setRule({ direction: e.target.value as OffsetDirection })}>
                  <option value="same">Same day</option>
                  <option value="before">Before</option>
                  <option value="after">After</option>
                </select>
              </Field>
              <Field label="Amount" id={`amt-${task.id}`}>
                <input id={`amt-${task.id}`} type="number" min={0} max={365} className="input input--sm"
                  value={task.dueRule.amount} disabled={task.dueRule.direction === 'same'}
                  onChange={(e) => setRule({ amount: Math.max(0, Number(e.target.value)) })} />
              </Field>
              <Field label="Unit" id={`unit-${task.id}`}>
                <select id={`unit-${task.id}`} className="select select--sm" value={task.dueRule.unit}
                  disabled={task.dueRule.direction === 'same'}
                  onChange={(e) => setRule({ unit: e.target.value as OffsetUnit })}>
                  {Object.entries(UNIT_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
            </div>
            <p className="field__hint" style={{ marginTop: 8 }}>
              Result: <strong>{describeDueRule(task.dueRule, anchorTask?.title)}</strong>
            </p>
          </SectionCard>

          <SectionCard title="Defaults">
            <div className="tpl-task__grid">
              <Field label="Default status" id={`st-${task.id}`}>
                <select id={`st-${task.id}`} className="select select--sm" value={task.defaultStatusId}
                  onChange={(e) => set({ defaultStatusId: e.target.value })}>
                  {state.statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              <Field label="Priority" id={`pr-${task.id}`}>
                <select id={`pr-${task.id}`} className="select select--sm" value={task.priorityId}
                  onChange={(e) => set({ priorityId: e.target.value })}>
                  {state.priorities.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </Field>
              <Field label="Assignee role" id={`role-${task.id}`} hint="Resolved to a real person when applied.">
                <select id={`role-${task.id}`} className="select select--sm" value={task.assigneeRoleId ?? ''}
                  onChange={(e) => set({ assigneeRoleId: e.target.value || null, assigneeId: null })}>
                  <option value="">Client owner</option>
                  {state.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </Field>
              <Field label="Or a specific person" id={`assignee-${task.id}`}>
                <select id={`assignee-${task.id}`} className="select select--sm" value={task.assigneeId ?? ''}
                  onChange={(e) => set({ assigneeId: e.target.value || null })}>
                  <option value="">Use the role above</option>
                  {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </Field>
              <Field label="Category" id={`cat-${task.id}`}>
                <select id={`cat-${task.id}`} className="select select--sm" value={task.categoryId ?? ''}
                  onChange={(e) => set({ categoryId: e.target.value || null })}>
                  <option value="">None</option>
                  {state.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Estimated time (hours)" id={`hrs-${task.id}`}>
                <input id={`hrs-${task.id}`} type="number" step="0.25" min="0" className="input input--sm"
                  value={task.estimatedHours ?? ''}
                  onChange={(e) => set({ estimatedHours: e.target.value === '' ? null : Number(e.target.value) })} />
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="Dependencies, tags and toggles">
            <div className="tpl-task__grid">
              <Field label="Depends on" id={`dep-${task.id}`}>
                <select
                  id={`dep-${task.id}`} className="select select--sm" multiple size={3}
                  value={task.dependsOn}
                  onChange={(e) => set({ dependsOn: [...e.target.selectedOptions].map((o) => o.value) })}
                >
                  {allTasks.filter((t) => t.id !== task.id).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </Field>
              <Field label="Blocked by" id={`blk-${task.id}`}>
                <select
                  id={`blk-${task.id}`} className="select select--sm" multiple size={3}
                  value={task.blockedBy}
                  onChange={(e) => set({ blockedBy: [...e.target.selectedOptions].map((o) => o.value) })}
                >
                  {allTasks.filter((t) => t.id !== task.id).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </Field>
              <Field label="Tags" id={`tags-${task.id}`}>
                <select
                  id={`tags-${task.id}`} className="select select--sm" multiple size={3}
                  value={task.tags}
                  onChange={(e) => set({ tags: [...e.target.selectedOptions].map((o) => o.value) })}
                >
                  {state.tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </Field>
            </div>
            <div className="stack" style={{ gap: 0, marginTop: 10 }}>
              <label className="switch-row">
                <input type="checkbox" className="checkbox" checked={task.requiredForStageCompletion}
                  onChange={(e) => set({ requiredForStageCompletion: e.target.checked })} />
                <span>
                  <span className="switch-row__label">Required before stage completion</span>
                  <span className="switch-row__desc">The client cannot advance until this task is complete.</span>
                </span>
              </label>
              <label className="switch-row">
                <input type="checkbox" className="checkbox" checked={task.requiresApproval}
                  onChange={(e) => set({ requiresApproval: e.target.checked })} />
                <span>
                  <span className="switch-row__label">Requires an approval</span>
                  <span className="switch-row__desc">Counts towards the stage’s approval requirement.</span>
                </span>
              </label>
              <label className="switch-row">
                <input type="checkbox" className="checkbox" checked={task.notifyAssigneeOnCreate}
                  onChange={(e) => set({ notifyAssigneeOnCreate: e.target.checked })} />
                <span>
                  <span className="switch-row__label">Notify the assignee when created</span>
                  <span className="switch-row__desc">Sends an in-app notification on template application.</span>
                </span>
              </label>
            </div>
          </SectionCard>

          <SectionCard title="Conditional rule" description="Only create this task when the condition is met.">
            <div className="tpl-task__grid">
              <Field label="Field" id={`cf-${task.id}`}>
                <select id={`cf-${task.id}`} className="select select--sm" value={task.condition?.field ?? 'always'}
                  onChange={(e) => set({
                    condition: e.target.value === 'always'
                      ? null
                      : { field: e.target.value as NonNullable<TemplateTask['condition']>['field'], operator: task.condition?.operator ?? 'equals', value: task.condition?.value ?? '' },
                  })}>
                  <option value="always">Always create</option>
                  <option value="propertyType">Property type</option>
                  <option value="listPrice">List price</option>
                  <option value="source">Lead source</option>
                  <option value="journey">Journey</option>
                </select>
              </Field>
              {task.condition && (
                <>
                  <Field label="Operator" id={`co-${task.id}`}>
                    <select id={`co-${task.id}`} className="select select--sm" value={task.condition.operator}
                      onChange={(e) => set({ condition: { ...task.condition!, operator: e.target.value as NonNullable<TemplateTask['condition']>['operator'] } })}>
                      <option value="equals">equals</option>
                      <option value="not_equals">does not equal</option>
                      <option value="greater_than">is greater than</option>
                      <option value="less_than">is less than</option>
                    </select>
                  </Field>
                  <Field label="Value" id={`cv-${task.id}`}>
                    <input id={`cv-${task.id}`} className="input input--sm" value={task.condition.value}
                      onChange={(e) => set({ condition: { ...task.condition!, value: e.target.value } })} />
                  </Field>
                </>
              )}
            </div>
          </SectionCard>

          <div className="grid grid--2">
            <SectionCard title="Required documents">
              <div className="stack" style={{ gap: 6 }}>
                {task.requiredDocuments.map((doc) => (
                  <div className="subtask" key={doc.id}>
                    <Icon name="file" size={13} />
                    <span>{doc.name}</span>
                    <button type="button" className="btn btn--ghost btn--icon" aria-label={`Remove ${doc.name}`}
                      onClick={() => set({ requiredDocuments: task.requiredDocuments.filter((d) => d.id !== doc.id) })}>
                      <Icon name="x" size={12} />
                    </button>
                  </div>
                ))}
                {task.requiredDocuments.length === 0 && <p className="meta">No document requirements.</p>}
                <form
                  className="row row--tight"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!docDraft.trim()) return
                    set({
                      requiredDocuments: [
                        ...task.requiredDocuments,
                        { id: `rd_${Math.random().toString(36).slice(2, 8)}`, name: docDraft.trim(), categoryId: null },
                      ],
                    })
                    setDocDraft('')
                  }}
                >
                  <input className="input input--sm" placeholder="Add a required document…" aria-label="New required document"
                    value={docDraft} onChange={(e) => setDocDraft(e.target.value)} />
                  <button type="submit" className="btn btn--sm"><Icon name="plus" size={12} /></button>
                </form>
              </div>
            </SectionCard>

            <SectionCard title="Subtasks">
              <div className="stack" style={{ gap: 6 }}>
                {task.subtasks.map((st, i) => (
                  <div className="subtask" key={`${st}-${i}`}>
                    <Icon name="checklist" size={13} />
                    <span>{st}</span>
                    <button type="button" className="btn btn--ghost btn--icon" aria-label={`Remove ${st}`}
                      onClick={() => set({ subtasks: task.subtasks.filter((_, idx) => idx !== i) })}>
                      <Icon name="x" size={12} />
                    </button>
                  </div>
                ))}
                {task.subtasks.length === 0 && <p className="meta">No subtasks.</p>}
                <form
                  className="row row--tight"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (!subDraft.trim()) return
                    set({ subtasks: [...task.subtasks, subDraft.trim()] })
                    setSubDraft('')
                  }}
                >
                  <input className="input input--sm" placeholder="Add a subtask…" aria-label="New subtask"
                    value={subDraft} onChange={(e) => setSubDraft(e.target.value)} />
                  <button type="submit" className="btn btn--sm"><Icon name="plus" size={12} /></button>
                </form>
              </div>
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Compare & apply to existing clients                                 */
/* ------------------------------------------------------------------ */

function CompareApplyModal({
  template, published, clients, onClose,
}: {
  template: StageTemplate
  published: StageTemplate | undefined
  clients: { id: ID; firstName: string; lastName: string; avatarColor: string }[]
  onClose: () => void
}) {
  const { actions } = useStore()
  const toast = useToast()
  const [mode, setMode] = useState<TemplateApplyMode>('create_missing')
  const [selected, setSelected] = useState<ID[]>([])

  const diff = published && published.id !== template.id ? diffTemplates(published, template) : []
  const changed = diff.filter((d) => d.change !== 'unchanged')

  return (
    <Modal
      title="Compare and apply to existing clients"
      description="Template changes affect new applications by default. Review the difference before touching live client tasks."
      onClose={onClose}
      width="wide"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={selected.length === 0}
            onClick={() => {
              let total = 0
              selected.forEach((clientId) => {
                total += actions.applyStageTemplate(clientId, template.stageId, mode)
              })
              toast.push(
                `Applied to ${selected.length} client${selected.length === 1 ? '' : 's'} · ${total} task change${total === 1 ? '' : 's'}`,
                'success',
              )
              onClose()
            }}
          >
            Apply to {selected.length} client{selected.length === 1 ? '' : 's'}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 16 }}>
        <SectionCard
          title="What changed"
          description={
            published && published.id !== template.id
              ? `Comparing published v${published.version} with v${template.version}.`
              : 'This is the currently published version — nothing to compare against.'
          }
        >
          {changed.length === 0 ? (
            <p className="meta">No differences to show.</p>
          ) : (
            <div>
              {changed.map((row, i) => (
                <div className="diff-row" key={i}>
                  <span className="diff-badge">
                    <span className={`badge ${row.change === 'added' ? 'badge--success' : row.change === 'removed' ? 'badge--danger' : 'badge--warning'}`}>
                      {row.change}
                    </span>
                  </span>
                  <div>
                    <strong>{row.title}</strong>
                    <ul style={{ marginTop: 3, paddingLeft: 16, listStyle: 'disc' }}>
                      {row.details.map((d, j) => <li key={j} className="meta">{d}</li>)}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <div className="field">
          <span className="field__label">How should existing tasks be handled?</span>
          <div className="row row--tight">
            {([
              ['keep_existing', 'Keep existing tasks'],
              ['create_missing', 'Create only missing tasks'],
              ['reset_incomplete', 'Reset incomplete tasks'],
              ['apply_as_new_set', 'Apply latest template as a new set'],
            ] as const).map(([value, label]) => (
              <button key={value} type="button" className={`chip${mode === value ? ' is-active' : ''}`}
                aria-pressed={mode === value} onClick={() => setMode(value)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <SectionCard title={`Clients currently in this stage (${clients.length})`}>
          {clients.length === 0 ? (
            <EmptyState icon="users" title="No clients are in this stage right now" />
          ) : (
            <div className="list-rows">
              {clients.map((c) => (
                <label className="list-row" key={c.id} style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={selected.includes(c.id)}
                    onChange={() => setSelected((prev) => prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id])}
                  />
                  <Avatar name={`${c.firstName} ${c.lastName}`} color={c.avatarColor} size="sm" />
                  <div className="list-row__main">
                    <div className="list-row__title">{c.firstName} {c.lastName}</div>
                  </div>
                </label>
              ))}
            </div>
          )}
        </SectionCard>

        <div className="callout callout--warn">
          <Icon name="alertTriangle" size={15} className="callout__icon" />
          <span>Nothing is changed on a client record until you press apply. Every application is written to the activity history.</span>
        </div>
      </div>
    </Modal>
  )
}
