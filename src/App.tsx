import { Component, type ErrorInfo, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppStoreProvider, useStore } from './store/AppStore'
import { ToastProvider } from './components/ui'
import { Layout } from './components/Layout'
import { Dashboard } from './pages/Dashboard'
import { Clients } from './pages/Clients'
import { ClientDetail } from './pages/ClientDetail'
import { VariableTasks } from './pages/VariableTasks'
import { RecurringTasks } from './pages/RecurringTasks'
import { DailyTasks } from './pages/DailyTasks'
import { WeeklyPlanner } from './pages/WeeklyPlanner'
import { MonthlyCalendar } from './pages/MonthlyCalendar'
import { KanbanBoard } from './pages/KanbanBoard'
import { JourneyTemplates } from './pages/JourneyTemplates'
import { SetUp } from './pages/SetUp'
import { Settings } from './pages/Settings'
import { QuickStartGuide, TabByTab } from './pages/Help'
import { EmptyState } from './components/ui'

/* ------------------------------------------------------------------ */
/* Error boundary                                                      */
/* ------------------------------------------------------------------ */

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AGAM Journey Task Tracker crashed:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="loading-screen">
          <div className="card" style={{ maxWidth: 520, padding: 8 }}>
            <div className="error-panel" role="alert" style={{ margin: 10 }}>
              <strong>Something went wrong</strong>
              <p style={{ fontSize: 13 }}>{this.state.error.message}</p>
              <div className="row">
                <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
                  Reload the workspace
                </button>
              </div>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

/* ------------------------------------------------------------------ */
/* Boot screen                                                         */
/* ------------------------------------------------------------------ */

function Boot({ children }: { children: ReactNode }) {
  const { status } = useStore()
  if (status.loading) {
    return (
      <div className="loading-screen" role="status" aria-live="polite">
        <span className="spinner" />
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--font-display)', fontSize: 17, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            AGAM Journey Task Tracker
          </p>
          <p className="meta" style={{ marginTop: 4 }}>Loading the workspace…</p>
        </div>
      </div>
    )
  }
  return <>{children}</>
}

/* ------------------------------------------------------------------ */

function NotFound() {
  return (
    <div className="card">
      <EmptyState
        icon="alertCircle"
        title="Page not found"
        description="That link does not lead anywhere in this workspace."
      />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppStoreProvider>
        <ToastProvider>
          <Boot>
            <HashRouter>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="clients" element={<Clients />} />
                  <Route path="clients/:clientId" element={<ClientDetail />} />
                  <Route path="tasks/variable" element={<VariableTasks />} />
                  <Route path="tasks/recurring" element={<RecurringTasks />} />
                  <Route path="tasks/daily" element={<DailyTasks />} />
                  <Route path="tasks/weekly" element={<WeeklyPlanner />} />
                  <Route path="tasks/monthly" element={<MonthlyCalendar />} />
                  <Route path="tasks/kanban" element={<KanbanBoard />} />
                  <Route path="help/quick-start" element={<QuickStartGuide />} />
                  <Route path="help/tab-by-tab" element={<TabByTab />} />
                  <Route path="setup/journey-templates" element={<JourneyTemplates />} />
                  <Route path="setup" element={<SetUp />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="tasks" element={<Navigate to="/tasks/variable" replace />} />
                  <Route path="help" element={<Navigate to="/help/quick-start" replace />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </HashRouter>
          </Boot>
        </ToastProvider>
      </AppStoreProvider>
    </ErrorBoundary>
  )
}
