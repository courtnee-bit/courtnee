import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { dashboardMetrics, useLookups } from '../store/selectors'
import { formatDate, relativeDay, timeAgo, todayISO } from '../lib/dates'
import { Avatar, CardsSkeleton, EmptyState, Progress, Ring, SectionCard, TableSkeleton, ErrorPanel } from '../components/ui'
import { Icon, type IconName } from '../components/Icons'
import type { ActivityType } from '../types'

const ACTIVITY_ICON: Partial<Record<ActivityType, IconName>> = {
  client_created: 'users',
  client_updated: 'edit',
  stage_changed: 'arrowRight',
  stage_overridden: 'shield',
  template_applied: 'layers',
  template_updated: 'layers',
  task_created: 'plus',
  task_reassigned: 'user',
  task_status_changed: 'refresh',
  task_due_date_changed: 'calendar',
  task_completed: 'checkCircle',
  task_archived: 'archive',
  task_deleted: 'trash',
  task_restored: 'refresh',
  comment_added: 'activity',
  document_uploaded: 'upload',
  document_replaced: 'copy',
  document_approved: 'checkCircle',
  document_linked: 'link',
  settings_changed: 'settings',
  recurring_rule_changed: 'repeat',
}

export function Dashboard() {
  const { state, status } = useStore()
  const lookups = useLookups()
  const today = todayISO()
  const m = useMemo(() => dashboardMetrics(state, lookups, today), [state, lookups, today])

  if (status.error) return <ErrorPanel message={status.error} onRetry={() => window.location.reload()} />

  if (status.loading) {
    return (
      <div className="stack">
        <div className="page__head"><div><h2 className="page__title">Dashboard</h2></div></div>
        <CardsSkeleton count={4} />
        <TableSkeleton rows={7} />
      </div>
    )
  }

  const sellerStages = m.clientsByStage.filter((s) => s.stage.journey === 'seller')
  const buyerStages = m.clientsByStage.filter((s) => s.stage.journey === 'buyer')

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Dashboard</h2>
          <p className="page__desc">
            Operational health across every client, stage and deadline. Each card links to the records behind it.
          </p>
        </div>
        <div className="page__actions">
          <Link className="btn" to="/clients"><Icon name="users" size={14} /> All clients</Link>
          <Link className="btn btn--primary" to="/tasks/variable"><Icon name="checklist" size={14} /> Task database</Link>
        </div>
      </div>

      <div className="grid grid--4">
        <Link className="stat" to="/clients">
          <span className="stat__label">Active clients</span>
          <span className="stat__value">{m.activeClients}</span>
          <span className="stat__foot">{m.sellerClients} seller · {m.buyerClients} buyer</span>
        </Link>
        <Link className="stat" to="/tasks/variable">
          <span className="stat__label">Open tasks</span>
          <span className="stat__value">{m.openTasks}</span>
          <span className="stat__foot">{m.completedThisWeek} completed this week</span>
        </Link>
        <Link className="stat stat--warn" to="/tasks/daily">
          <span className="stat__label">Due today</span>
          <span className="stat__value">{m.dueToday}</span>
          <span className="stat__foot">{formatDate(today, 'long')}</span>
        </Link>
        <Link className="stat stat--alert" to="/tasks/variable?due=overdue">
          <span className="stat__label">Overdue</span>
          <span className="stat__value">{m.overdue}</span>
          <span className="stat__foot">
            {m.overdue === 0 ? 'Nothing past due' : 'Needs attention now'}
          </span>
        </Link>
      </div>

      <div className="grid grid--4">
        <Link className="stat" to="/clients?filter=missing-docs">
          <span className="stat__label">Missing documents</span>
          <span className="stat__value">{m.missingDocuments}</span>
          <span className="stat__foot"><Icon name="folder" size={12} /> Required but not received</span>
        </Link>
        <Link className="stat" to="/clients?filter=blockers">
          <span className="stat__label">Stage blockers</span>
          <span className="stat__value">{m.stageBlockers}</span>
          <span className="stat__foot">Unresolved dependencies</span>
        </Link>
        <Link className="stat stat--gold" to="/clients">
          <span className="stat__label">Journey completion</span>
          <span className="stat__value">{m.averageCompletion}%</span>
          <span className="stat__foot">Average across active clients</span>
          <span className="stat__bar"><span style={{ width: `${m.averageCompletion}%` }} /></span>
        </Link>
        <Link className="stat" to="/clients?filter=at-risk">
          <span className="stat__label">At-risk clients</span>
          <span className="stat__value">{m.atRisk.length}</span>
          <span className="stat__foot">Overdue, blocked or stalled</span>
        </Link>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)' }}>
        <SectionCard
          title="Clients by stage"
          description="Where every active client sits in their journey right now."
          actions={<Link className="btn btn--sm" to="/clients?view=pipeline">Open pipeline</Link>}
        >
          <div className="stack" style={{ gap: 16 }}>
            <StageBars title="Seller Journey" rows={sellerStages} />
            <StageBars title="Buyer Journey" rows={buyerStages} />
          </div>
        </SectionCard>

        <SectionCard title="Workload by team member" description="Open tasks and estimated hours.">
          <div className="list-rows">
            {m.workload.map((w) => {
              const load = w.capacity ? Math.round((w.hours / w.capacity) * 100) : 0
              return (
                <Link
                  key={w.memberId}
                  className="list-row"
                  to={`/tasks/variable?assignee=${w.memberId}`}
                  style={{ color: 'inherit', textDecoration: 'none' }}
                >
                  <Avatar name={w.name} color={w.color} size="sm" />
                  <div className="list-row__main">
                    <div className="list-row__title">{w.name}</div>
                    <div className="list-row__sub">
                      {w.open} open · {w.hours}h of {w.capacity}h capacity
                      {w.overdue > 0 && <span style={{ color: 'var(--danger)', fontWeight: 600 }}> · {w.overdue} overdue</span>}
                    </div>
                    <div style={{ marginTop: 5 }}><Progress value={load} gold={load > 100} /></div>
                  </div>
                </Link>
              )
            })}
            {m.workload.length === 0 && <EmptyState icon="users" title="No active team members" />}
          </div>
        </SectionCard>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)' }}>
        <SectionCard
          title="At-risk clients"
          description="Overdue work, missing documents or a stalled stage."
          actions={<Link className="btn btn--sm" to="/clients">View all</Link>}
        >
          {m.atRisk.length === 0 ? (
            <EmptyState icon="checkCircle" title="Nothing at risk" description="Every active client is on track today." />
          ) : (
            <div className="list-rows">
              {m.atRisk.slice(0, 6).map((s) => (
                <Link key={s.client.id} className="list-row" to={`/clients/${s.client.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                  <Avatar name={`${s.client.firstName} ${s.client.lastName}`} color={s.client.avatarColor} size="sm" />
                  <div className="list-row__main">
                    <div className="list-row__title">{s.client.firstName} {s.client.lastName}</div>
                    <div className="list-row__sub">{s.stage?.name} · day {s.daysInStage}</div>
                  </div>
                  <div className="row row--tight" style={{ flexWrap: 'nowrap' }}>
                    {s.overdue > 0 && <span className="badge badge--danger">{s.overdue} overdue</span>}
                    {s.missingDocuments > 0 && <span className="badge badge--warning">{s.missingDocuments} docs</span>}
                    {s.blockers > 0 && <span className="badge badge--muted">{s.blockers} blocked</span>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Upcoming milestones" description="The next 30 days across all files.">
          {m.upcomingMilestones.length === 0 ? (
            <EmptyState icon="calendar" title="No milestones in the next 30 days" />
          ) : (
            <div className="list-rows">
              {m.upcomingMilestones.map((ms, i) => (
                <Link key={`${ms.clientId}-${ms.name}-${i}`} className="list-row" to={`/clients/${ms.clientId}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                  <span className="doc-icon" style={{ width: 28, height: 28, flexBasis: 28 }}>
                    <Icon name="flag" size={13} />
                  </span>
                  <div className="list-row__main">
                    <div className="list-row__title">{ms.name}</div>
                    <div className="list-row__sub">{ms.label}</div>
                  </div>
                  <span className="meta" style={{ whiteSpace: 'nowrap' }}>{relativeDay(ms.date, today)}</span>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Recent activity"
          description="Who did what, and when."
          actions={<Link className="btn btn--sm" to="/setup">Full audit</Link>}
        >
          <div className="stack" style={{ gap: 0 }}>
            {state.activity.slice(0, 9).map((a) => {
              const actor = lookups.memberById.get(a.actorId)
              return (
                <div className="activity-item" key={a.id}>
                  <span className="activity-item__icon"><Icon name={ACTIVITY_ICON[a.type] ?? 'activity'} size={13} /></span>
                  <div className="activity-item__body">
                    <div className="activity-item__summary">{a.summary}</div>
                    <div className="activity-item__detail">{actor?.name ?? 'System'}{a.detail ? ` · ${a.detail}` : ''}</div>
                  </div>
                  <span className="activity-item__when">{timeAgo(a.at)}</span>
                </div>
              )
            })}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Quick links" description="Jump straight to a filtered view.">
        <div className="row">
          <Link className="chip" to="/tasks/variable?due=overdue"><Icon name="alertTriangle" size={12} /> Everything overdue</Link>
          <Link className="chip" to="/tasks/daily"><Icon name="sun" size={12} /> Today’s focus list</Link>
          <Link className="chip" to="/tasks/weekly"><Icon name="calendarWeek" size={12} /> This week’s plan</Link>
          <Link className="chip" to="/tasks/kanban"><Icon name="columns" size={12} /> Kanban by status</Link>
          <Link className="chip" to="/clients?journey=seller"><Icon name="home" size={12} /> Seller journey clients</Link>
          <Link className="chip" to="/clients?journey=buyer"><Icon name="key" size={12} /> Buyer journey clients</Link>
          <Link className="chip" to="/clients?filter=missing-docs"><Icon name="folder" size={12} /> Clients missing documents</Link>
          <Link className="chip" to="/setup/journey-templates"><Icon name="layers" size={12} /> Journey templates</Link>
        </div>
      </SectionCard>
    </div>
  )
}

function StageBars({ title, rows }: { title: string; rows: { stage: { id: string; name: string; color: string }; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <div>
      <p className="detail__heading" style={{ marginBottom: 8 }}>{title}</p>
      <div className="stack" style={{ gap: 7 }}>
        {rows.map((r) => (
          <Link
            key={r.stage.id}
            to={`/clients?stage=${r.stage.id}`}
            style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'inherit', textDecoration: 'none' }}
          >
            <span style={{ flex: '0 0 168px', fontSize: 12.5 }}>{r.stage.name}</span>
            <span style={{ flex: 1, height: 18, background: 'var(--ink-50)', borderRadius: 5, overflow: 'hidden' }}>
              <span
                style={{
                  display: 'block', height: '100%', width: `${(r.count / max) * 100}%`,
                  background: r.count ? r.stage.color : 'transparent', borderRadius: 5,
                  transition: 'width 0.3s ease',
                }}
              />
            </span>
            <span className="meta" style={{ flex: '0 0 22px', textAlign: 'right', fontWeight: 600 }}>{r.count}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function DashboardRing({ value }: { value: number }) {
  return <Ring value={value} />
}
