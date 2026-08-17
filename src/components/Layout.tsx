import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { isOverdue, useLookups } from '../store/selectors'
import { todayISO } from '../lib/dates'
import { Avatar } from './ui'
import { Icon, type IconName } from './Icons'

interface NavLeaf { to: string; label: string; icon?: IconName; end?: boolean }
interface NavGroup { id: string; label: string; icon: IconName; children: NavLeaf[] }
type NavEntry = ({ kind: 'leaf' } & NavLeaf) | ({ kind: 'group' } & NavGroup)

const NAV: NavEntry[] = [
  { kind: 'leaf', to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { kind: 'leaf', to: '/clients', label: 'Clients', icon: 'users' },
  {
    kind: 'group', id: 'tasks', label: 'Task Tracking', icon: 'checklist',
    children: [
      { to: '/tasks/variable', label: 'Variable Tasks' },
      { to: '/tasks/recurring', label: 'Recurring Tasks' },
      { to: '/tasks/daily', label: 'Daily Tasks' },
      { to: '/tasks/weekly', label: 'Weekly Planner' },
      { to: '/tasks/monthly', label: 'Monthly Calendar' },
      { to: '/tasks/kanban', label: 'Kanban Board' },
    ],
  },
  {
    kind: 'group', id: 'help', label: 'Help & Instructions', icon: 'help',
    children: [
      { to: '/help/quick-start', label: 'Quick Start Guide' },
      { to: '/help/tab-by-tab', label: 'Tab by Tab' },
    ],
  },
  {
    kind: 'group', id: 'setup', label: 'Set Up', icon: 'settings',
    children: [
      { to: '/setup/journey-templates', label: 'Journey Templates' },
      { to: '/setup', label: 'Set Up' },
      { to: '/settings', label: 'Settings' },
    ],
  },
]

export function Layout() {
  const { state, currentUser } = useStore()
  const lookups = useLookups()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    tasks: true, help: false, setup: false,
  }))

  // Open the group that contains the current route.
  useEffect(() => {
    NAV.forEach((entry) => {
      if (entry.kind !== 'group') return
      if (entry.children.some((c) => location.pathname === c.to || location.pathname.startsWith(`${c.to}/`))) {
        setOpenGroups((prev) => (prev[entry.id] ? prev : { ...prev, [entry.id]: true }))
      }
    })
    setSidebarOpen(false)
  }, [location.pathname])

  const today = todayISO()
  const overdueCount = state.tasks.filter((t) => isOverdue(t, lookups, today)).length
  const clientCount = state.clients.filter((c) => !c.archived).length
  const unread = state.notifications.filter((n) => !n.read).length

  const counts: Record<string, { value: number; alert?: boolean }> = {
    '/clients': { value: clientCount },
    '/tasks/variable': { value: overdueCount, alert: overdueCount > 0 },
  }

  const role = state.roles.find((r) => r.id === currentUser?.roleId)

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>

      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}

      <aside className={`sidebar${sidebarOpen ? ' is-open' : ''}`} aria-label="Primary navigation">
        <div className="sidebar__brand">
          <span className="sidebar__mark" aria-hidden="true">AG</span>
          <div>
            <div className="sidebar__wordmark">AGAM</div>
            <div className="sidebar__sub">Journey Tracker</div>
          </div>
        </div>

        <nav className="sidebar__nav">
          {NAV.map((entry) => {
            if (entry.kind === 'leaf') {
              const count = counts[entry.to]
              return (
                <NavLink
                  key={entry.to}
                  to={entry.to}
                  end={entry.end}
                  className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}
                >
                  <span className="nav-item__icon"><Icon name={entry.icon ?? 'dashboard'} size={16} /></span>
                  {entry.label}
                  {count && count.value > 0 && (
                    <span className={`nav-item__count${count.alert ? ' nav-item__count--alert' : ''}`}>{count.value}</span>
                  )}
                </NavLink>
              )
            }
            const open = openGroups[entry.id]
            return (
              <div key={entry.id} className={`nav-group${open ? ' is-open' : ''}`}>
                <button
                  type="button"
                  className="nav-item nav-group__toggle"
                  aria-expanded={open}
                  aria-controls={`nav-group-${entry.id}`}
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))}
                >
                  <span className="nav-item__icon"><Icon name={entry.icon} size={16} /></span>
                  {entry.label}
                  <span className="nav-group__chevron"><Icon name="chevronRight" size={13} /></span>
                </button>
                {open && (
                  <div className="nav-group__children" id={`nav-group-${entry.id}`}>
                    {entry.children.map((child) => (
                      <NavLink
                        key={child.to}
                        to={child.to}
                        end
                        className={({ isActive }) => `nav-sub${isActive ? ' is-active' : ''}`}
                      >
                        {child.label}
                        {counts[child.to] && counts[child.to].value > 0 && (
                          <span
                            className={`nav-item__count${counts[child.to].alert ? ' nav-item__count--alert' : ''}`}
                            style={{ float: 'right' }}
                          >
                            {counts[child.to].value}
                          </span>
                        )}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__user">
            <Avatar name={currentUser?.name ?? null} color={currentUser?.color} size="sm" />
            <div className="sidebar__user-meta">
              <div className="sidebar__user-name">{currentUser?.name}</div>
              <div className="sidebar__user-role">{role?.name ?? 'Team member'}</div>
            </div>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="app-header">
          <button
            type="button"
            className="hamburger"
            aria-label="Open navigation"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((o) => !o)}
          >
            <Icon name="menu" size={18} />
          </button>
          <div className="app-header__titles">
            <h1>AGAM Journey Task Tracker</h1>
            <p className="app-header__tagline">Every client. Every stage. Every next step.</p>
          </div>
          <div className="app-header__spacer" />
          <div className="app-header__aside">
            {unread > 0 && (
              <span className="badge badge--gold" title={`${unread} unread notifications`}>
                <Icon name="bell" size={12} /> {unread}
              </span>
            )}
            <span className="badge" style={{ background: 'rgba(255,255,255,0.12)', color: '#e6f2f2', borderColor: 'rgba(255,255,255,0.2)' }}>
              {state.workspace.name}
            </span>
          </div>
        </header>

        <main className="page" id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
