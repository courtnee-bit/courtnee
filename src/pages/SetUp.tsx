import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { useLookups } from '../store/selectors'
import { formatDateTime, timeAgo } from '../lib/dates'
import { Avatar, ConfirmDialog, EmptyState, Progress, SectionCard, Tabs, useToast } from '../components/ui'
import { Icon, type IconName } from '../components/Icons'
import type { ID } from '../types'

type SetupTab = 'checklist' | 'trash' | 'archive' | 'notifications'

export function SetUp() {
  const { state } = useStore()
  const [tab, setTab] = useState<SetupTab>('checklist')

  const trashCount = state.tasks.filter((t) => t.deleted).length
  const archiveCount = state.tasks.filter((t) => t.archived && !t.deleted).length
  const unread = state.notifications.filter((n) => !n.read).length

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Set Up</h2>
          <p className="page__desc">
            Get the workspace configured, then use this page to recover deleted work, review archived tasks and clear notifications.
          </p>
        </div>
        <div className="page__actions">
          <Link className="btn" to="/setup/journey-templates"><Icon name="layers" size={14} /> Journey Templates</Link>
          <Link className="btn btn--primary" to="/settings"><Icon name="settings" size={14} /> Settings</Link>
        </div>
      </div>

      <Tabs
        idPrefix="setup"
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'checklist', label: 'Setup checklist', icon: 'checklist' },
          { id: 'trash', label: 'Trash', icon: 'trash', count: trashCount },
          { id: 'archive', label: 'Archived tasks', icon: 'archive', count: archiveCount },
          { id: 'notifications', label: 'Notifications', icon: 'bell', count: unread },
        ]}
      />

      {tab === 'checklist' && <Checklist />}
      {tab === 'trash' && <Trash />}
      {tab === 'archive' && <ArchivedTasks />}
      {tab === 'notifications' && <Notifications />}
    </div>
  )
}

/* ------------------------------------------------------------------ */

function Checklist() {
  const { state } = useStore()

  const items: { label: string; done: boolean; detail: string; to: string; icon: IconName }[] = useMemo(() => [
    {
      label: 'Configure the workspace',
      done: Boolean(state.workspace.name && state.workspace.brokerage),
      detail: `${state.workspace.name} · ${state.workspace.timezone}`,
      to: '/settings', icon: 'briefcase',
    },
    {
      label: 'Define the team and roles',
      done: state.team.filter((m) => m.active).length >= 2,
      detail: `${state.team.filter((m) => m.active).length} active members across ${state.roles.length} roles`,
      to: '/settings', icon: 'users',
    },
    {
      label: 'Connect Google Drive',
      done: state.drive.connected,
      detail: state.drive.connected
        ? `${state.drive.accountEmail} · ${state.drive.rootFolderName}`
        : 'Not connected yet',
      to: '/settings', icon: 'folder',
    },
    {
      label: 'Configure buyer and seller stages',
      done: state.stages.length >= 10,
      detail: `${state.stages.filter((s) => s.journey === 'seller').length} seller · ${state.stages.filter((s) => s.journey === 'buyer').length} buyer stages`,
      to: '/settings', icon: 'layers',
    },
    {
      label: 'Build stage templates',
      done: state.stageTemplates.filter((t) => t.status === 'published').length >= state.stages.length,
      detail: `${state.stageTemplates.filter((t) => t.status === 'published').length} published templates · ${state.stageTemplates.filter((t) => t.status === 'draft').length} drafts`,
      to: '/setup/journey-templates', icon: 'checklist',
    },
    {
      label: 'Add your clients',
      done: state.clients.length > 0,
      detail: `${state.clients.filter((c) => !c.archived).length} active client records`,
      to: '/clients', icon: 'user',
    },
    {
      label: 'Move clients into their stage',
      done: state.stageHistory.length > 0,
      detail: `${state.stageHistory.length} stage movements recorded`,
      to: '/clients', icon: 'arrowRight',
    },
    {
      label: 'Apply stage templates',
      done: state.templateApplications.length > 0,
      detail: `${state.templateApplications.length} template applications`,
      to: '/setup/journey-templates', icon: 'zap',
    },
    {
      label: 'Work tasks and documents',
      done: state.tasks.some((t) => t.completedAt),
      detail: `${state.tasks.filter((t) => t.completedAt).length} tasks completed · ${state.documents.length} documents tracked`,
      to: '/tasks/variable', icon: 'checkCircle',
    },
    {
      label: 'Set up recurring work',
      done: state.recurringRules.length > 0,
      detail: `${state.recurringRules.filter((r) => !r.paused).length} active rules`,
      to: '/tasks/recurring', icon: 'repeat',
    },
  ], [state])

  const done = items.filter((i) => i.done).length
  const pct = Math.round((done / items.length) * 100)

  return (
    <div className="stack" style={{ gap: 16 }}>
      <SectionCard title="Workspace readiness" description={`${done} of ${items.length} setup steps complete.`}>
        <Progress value={pct} />
        <p className="meta" style={{ marginTop: 8 }}>{pct}% configured</p>
      </SectionCard>

      <SectionCard title="Setup steps" flush>
        <div className="list-rows">
          {items.map((item) => (
            <Link key={item.label} className="list-row" to={item.to} style={{ color: 'inherit', textDecoration: 'none' }}>
              <span
                className="doc-icon"
                style={{
                  background: item.done ? 'var(--success-bg)' : 'var(--ink-50)',
                  color: item.done ? 'var(--success)' : 'var(--ink-400)',
                }}
              >
                <Icon name={item.done ? 'check' : item.icon} size={15} />
              </span>
              <div className="list-row__main">
                <div className="list-row__title">{item.label}</div>
                <div className="list-row__sub">{item.detail}</div>
              </div>
              <span className={`badge ${item.done ? 'badge--success' : 'badge--muted'}`}>
                {item.done ? 'Done' : 'To do'}
              </span>
              <Icon name="chevronRight" size={14} />
            </Link>
          ))}
        </div>
      </SectionCard>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function Trash() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const [confirmPurge, setConfirmPurge] = useState<ID[] | null>(null)

  const deleted = state.tasks.filter((t) => t.deleted).sort((a, b) => (a.deletedAt ?? '') < (b.deletedAt ?? '') ? 1 : -1)

  return (
    <SectionCard
      title="Trash"
      description="Deleted tasks are recoverable. Nothing is permanently removed until you empty the trash."
      actions={
        deleted.length > 0 ? (
          <>
            <button
              type="button" className="btn btn--sm"
              onClick={() => { actions.restoreTask(deleted.map((t) => t.id)); toast.push(`${deleted.length} tasks restored`, 'success') }}
            >
              <Icon name="refresh" size={12} /> Restore all
            </button>
            <button type="button" className="btn btn--sm btn--danger" onClick={() => setConfirmPurge(deleted.map((t) => t.id))}>
              <Icon name="trash" size={12} /> Empty trash
            </button>
          </>
        ) : undefined
      }
      flush
    >
      {deleted.length === 0 ? (
        <EmptyState icon="trash" title="Trash is empty" description="Deleted tasks will appear here and can be restored." />
      ) : (
        <div className="list-rows">
          {deleted.map((t) => {
            const client = t.clientId ? lookups.clientById.get(t.clientId) : undefined
            return (
              <div className="list-row" key={t.id}>
                <span className="doc-icon doc-icon--missing"><Icon name="trash" size={14} /></span>
                <div className="list-row__main">
                  <div className="list-row__title">{t.title}</div>
                  <div className="list-row__sub">
                    {client ? `${client.firstName} ${client.lastName} · ` : ''}{t.project}
                    {t.deletedAt && ` · deleted ${timeAgo(t.deletedAt)}`}
                  </div>
                </div>
                <button type="button" className="btn btn--sm" onClick={() => { actions.restoreTask([t.id]); toast.push('Task restored', 'success') }}>
                  Restore
                </button>
                <button type="button" className="btn btn--sm btn--danger" onClick={() => setConfirmPurge([t.id])}>
                  Delete permanently
                </button>
              </div>
            )
          })}
        </div>
      )}

      {confirmPurge && (
        <ConfirmDialog
          title={confirmPurge.length > 1 ? 'Empty the trash?' : 'Delete this task permanently?'}
          message={
            confirmPurge.length > 1
              ? `${confirmPurge.length} tasks will be permanently deleted. This cannot be undone.`
              : 'This task will be permanently deleted. This cannot be undone.'
          }
          confirmLabel="Delete permanently"
          danger
          onCancel={() => setConfirmPurge(null)}
          onConfirm={() => {
            actions.purgeTask(confirmPurge)
            toast.push('Permanently deleted', 'default')
            setConfirmPurge(null)
          }}
        />
      )}
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function ArchivedTasks() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const archived = state.tasks.filter((t) => t.archived && !t.deleted)

  return (
    <SectionCard
      title="Archived tasks"
      description="Archived tasks stay in the database and out of the way. Restore one at any time."
      flush
    >
      {archived.length === 0 ? (
        <EmptyState icon="archive" title="Nothing archived" description="Archive a task from any task table to move it out of the working views." />
      ) : (
        <div className="list-rows">
          {archived.map((t) => {
            const client = t.clientId ? lookups.clientById.get(t.clientId) : undefined
            return (
              <div className="list-row" key={t.id}>
                <span className="doc-icon"><Icon name="archive" size={14} /></span>
                <div className="list-row__main">
                  <div className="list-row__title">{t.title}</div>
                  <div className="list-row__sub">
                    {client ? `${client.firstName} ${client.lastName} · ` : ''}{t.project} · updated {timeAgo(t.updatedAt)}
                  </div>
                </div>
                <button type="button" className="btn btn--sm" onClick={() => { actions.archiveTask(t.id, false); toast.push('Task restored from archive', 'success') }}>
                  Restore
                </button>
              </div>
            )
          })}
        </div>
      )}
    </SectionCard>
  )
}

/* ------------------------------------------------------------------ */

function Notifications() {
  const { state, actions } = useStore()
  const lookups = useLookups()
  const mine = state.notifications.filter((n) => n.userId === state.currentUserId)

  return (
    <SectionCard
      title="Notifications"
      description="In-app alerts for the person you are acting as."
      actions={
        mine.some((n) => !n.read)
          ? <button type="button" className="btn btn--sm" onClick={() => actions.markAllNotificationsRead()}>Mark all read</button>
          : undefined
      }
      flush
    >
      {mine.length === 0 ? (
        <EmptyState icon="bell" title="No notifications" description="Assignments, deadlines and document activity will show up here." />
      ) : (
        <div className="list-rows">
          {mine.map((n) => {
            const client = n.clientId ? lookups.clientById.get(n.clientId) : undefined
            return (
              <div className="list-row" key={n.id} style={{ background: n.read ? 'transparent' : 'var(--teal-50)' }}>
                <Avatar name={client ? `${client.firstName} ${client.lastName}` : 'AGAM'} color={client?.avatarColor} size="sm" />
                <div className="list-row__main">
                  <div className="list-row__title">{n.title}</div>
                  <div className="list-row__sub">{n.body} · {formatDateTime(n.createdAt)}</div>
                </div>
                {client && <Link className="btn btn--sm" to={`/clients/${client.id}`}>Open client</Link>}
                {!n.read && (
                  <button type="button" className="btn btn--sm" onClick={() => actions.markNotificationRead(n.id)}>
                    Mark read
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </SectionCard>
  )
}
