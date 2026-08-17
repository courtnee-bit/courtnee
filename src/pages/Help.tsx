import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { SearchInput, SectionCard, EmptyState } from '../components/ui'
import { Icon, type IconName } from '../components/Icons'

/* ------------------------------------------------------------------ */
/* Quick Start Guide                                                   */
/* ------------------------------------------------------------------ */

interface Step {
  title: string
  body: string
  bullets: string[]
  to: string
  cta: string
}

const STEPS: Step[] = [
  {
    title: 'Configure the workspace',
    body: 'Start in Settings. Set the workspace name, brokerage and time zone so dates and reporting line up with how the team actually works.',
    bullets: [
      'Settings · Workspace details — name, brokerage and time zone.',
      'Settings · Workweek & date rules — which days count as business days.',
      'Use “Acting as” to preview the app as any team member.',
    ],
    to: '/settings', cta: 'Open Settings',
  },
  {
    title: 'Define the team and roles',
    body: 'Add everyone who will own clients or be assigned work, then set what each role is allowed to do.',
    bullets: [
      'Settings · Team members — name, email, title, weekly capacity.',
      'Settings · Team roles & permissions — client access, task work, template editing, stage movement, documents, settings, reporting, overrides and user management.',
      'Capacity drives the workload bars on the Dashboard and Weekly Planner.',
    ],
    to: '/settings', cta: 'Add the team',
  },
  {
    title: 'Connect Google Drive',
    body: 'Documents live in Google Drive. This workspace stores the Drive file ID, folder ID, URL and metadata — never a duplicate copy of the file.',
    bullets: [
      'Settings · Google Drive integration — connect the operations account.',
      'Set the root folder every client folder is created inside.',
      'Set the default sub-folder structure used for each new client.',
    ],
    to: '/settings', cta: 'Connect Drive',
  },
  {
    title: 'Configure buyer and seller stages',
    body: 'Stages are fully configurable. Rename them, reorder them, set how long a stage should typically take, and decide what must be true before a client can move forward.',
    bullets: [
      'Settings · Journey stages — drag to reorder, set target days.',
      'Settings · Stage-completion rules — required tasks, documents, approvals, dates and blockers.',
      'Target days feed the “at risk” flag when a client stalls.',
    ],
    to: '/settings', cta: 'Configure stages',
  },
  {
    title: 'Build stage templates',
    body: 'A stage template is the package of tasks created automatically when a client enters that stage. This is where most of the leverage is.',
    bullets: [
      'Set Up · Journey Templates — pick a journey, then a stage.',
      'Add template tasks with a title, description, merge fields, priority, category, estimated time and an assignee role.',
      'Give each task a relative due-date rule — for example “two business days after entering Listing Prep”, or “three business days before closing”.',
      'Flag the tasks that must be complete before the stage can finish, and list the documents each task requires.',
      'Publish the version when it is ready. Drafts never affect live clients.',
    ],
    to: '/setup/journey-templates', cta: 'Build a template',
  },
  {
    title: 'Add a client',
    body: 'Clients are the permanent records. Everything else hangs off them.',
    bullets: [
      'Clients · New client — name, journey, contact details, owner and lead source.',
      'A Google Drive folder is reserved automatically with the standard sub-folders.',
      'Attach a property now or later from the client’s Overview tab.',
    ],
    to: '/clients', cta: 'Add a client',
  },
  {
    title: 'Move the client into a stage',
    body: 'Open the client and use “Advance to …”. The app checks the current stage’s completion rules first.',
    bullets: [
      'If everything is met, you are asked to confirm and then shown the template preview.',
      'If something is missing, you see exactly what — required tasks, documents, approvals, dates or blockers.',
      'An authorised override is available and always requires a reason, which is written to the activity history.',
    ],
    to: '/clients', cta: 'Open a client',
  },
  {
    title: 'Preview and apply tasks',
    body: 'Nothing is created until you approve the preview. Every due date and assignee is shown before a single task lands.',
    bullets: [
      'Due dates are calculated from stage entry, the client’s milestone dates, or another task in the template.',
      'If an anchor date is not on the client record yet, the row shows what it is waiting for.',
      'Assignee roles are resolved to real people; the client owner is preferred where they hold the role.',
      'If the client has been in this stage before, choose: keep existing tasks, create only missing tasks, reset incomplete tasks, or apply the latest template as a new set.',
    ],
    to: '/setup/journey-templates', cta: 'See a preview',
  },
  {
    title: 'Complete tasks and documents',
    body: 'Work the tasks from whichever view suits the moment — they are all the same records.',
    bullets: [
      'Variable Tasks is the full database with every filter, grouping and bulk action.',
      'Daily Tasks is a single-day focus list. Weekly Planner is a seven-day drag-and-drop plan.',
      'Kanban shows the work by status; Monthly Calendar shows deadlines and milestones.',
      'On the client’s Documents tab, upload a file or link one that already lives in Drive, then mark it received, signed or approved.',
    ],
    to: '/tasks/variable', cta: 'Open the task database',
  },
  {
    title: 'Advance the client',
    body: 'Repeat the cycle. Each move is recorded, each template application is versioned, and the Dashboard shows where the whole book of business stands.',
    bullets: [
      'The Dashboard surfaces overdue work, missing documents, stage blockers and at-risk clients.',
      'Every card on the Dashboard links to the records behind it.',
      'The Activity tab on each client is a full audit trail: person, date, time, action and affected record.',
    ],
    to: '/', cta: 'Open the Dashboard',
  },
]

export function QuickStartGuide() {
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Quick Start Guide</h2>
          <p className="page__desc">
            Ten steps from an empty workspace to a team running every client, stage and deadline in one place.
          </p>
        </div>
      </div>

      <div className="callout">
        <Icon name="info" size={15} className="callout__icon" />
        <span>
          The guiding structure: <strong>clients</strong> are the permanent records, <strong>stages</strong> show where each
          client is, <strong>tasks</strong> show what must happen next, <strong>templates</strong> decide which tasks are
          created automatically, and <strong>documents</strong> live in Google Drive but stay retrievable here.
        </span>
      </div>

      <SectionCard title="The ten steps">
        {STEPS.map((step, i) => (
          <div className="help-step" key={step.title}>
            <span className="help-step__num">{i + 1}</span>
            <div style={{ flex: 1 }}>
              <div className="help-step__title">{step.title}</div>
              <div className="help-step__body">
                <p>{step.body}</p>
                <ul>{step.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>
              </div>
              <div style={{ marginTop: 8 }}>
                <Link className="btn btn--sm" to={step.to}>{step.cta} <Icon name="chevronRight" size={12} /></Link>
              </div>
            </div>
          </div>
        ))}
      </SectionCard>

      <SectionCard title="Everyday habits that keep the system honest">
        <div className="grid grid--2">
          <div className="callout">
            <Icon name="sun" size={15} className="callout__icon" />
            <span>Start each day on <strong>Daily Tasks</strong>. Clear the overdue carryover before anything else.</span>
          </div>
          <div className="callout">
            <Icon name="calendarWeek" size={15} className="callout__icon" />
            <span>Plan Monday on the <strong>Weekly Planner</strong>. Watch the capacity bars before promising anything.</span>
          </div>
          <div className="callout">
            <Icon name="folder" size={15} className="callout__icon" />
            <span>Chase <strong>missing documents</strong> from the Dashboard card. Missing files block stage completion.</span>
          </div>
          <div className="callout">
            <Icon name="layers" size={15} className="callout__icon" />
            <span>Improve a <strong>template</strong> whenever a file surprises you. That is how the process compounds.</span>
          </div>
        </div>
      </SectionCard>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tab by Tab                                                          */
/* ------------------------------------------------------------------ */

interface TabDoc {
  name: string
  path: string
  icon: IconName
  purpose: string
  howTo: string[]
  keywords: string
}

const TAB_DOCS: TabDoc[] = [
  {
    name: 'Dashboard', path: '/', icon: 'dashboard',
    purpose: 'Operational health across every client, task and deadline in one screen.',
    howTo: [
      'Read the top row first: active clients, open tasks, due today, overdue.',
      'The second row covers risk: missing documents, stage blockers, journey completion and at-risk clients.',
      'Every card is a link — click through to the filtered records behind the number.',
      'Workload by team member compares estimated hours against each person’s weekly capacity.',
      'Upcoming milestones lists the next 30 days across all files.',
    ],
    keywords: 'dashboard overview metrics kpi workload milestones activity risk',
  },
  {
    name: 'Clients', path: '/clients', icon: 'users',
    purpose: 'The permanent client records — the source of truth every other view points back to.',
    howTo: [
      'Switch between All Clients, Seller Journey and Buyer Journey with the tabs.',
      'Filter by name, stage, property, assigned owner and status, or by flag: overdue tasks, missing documents, important dates, blocked or at risk.',
      'Toggle between the list view and the stage pipeline view.',
      'Click a client to open their permanent workspace.',
    ],
    keywords: 'clients list pipeline filter seller buyer stage owner property status',
  },
  {
    name: 'Client record', path: '/clients', icon: 'user',
    purpose: 'One client’s full picture: details, journey position, tasks, documents and audit trail.',
    howTo: [
      'The header shows the journey, current stage, status, property, contacts, owner, start date, completion and task counts.',
      'The horizontal tracker shows every stage: completed stages carry a teal check, the active stage is gold, future stages are muted. Click a stage to filter the Tasks tab.',
      'Overview holds the record fields and the important dates that drive template due-date rules.',
      'Tasks shows only this client’s tasks, with Edit and View modes and grouping by stage.',
      'Documents connects to the client’s Google Drive folder.',
      'Activity is the audit trail — person, date, time, action and affected record.',
    ],
    keywords: 'client record overview tasks documents activity journey tracker stage advance override',
  },
  {
    name: 'Variable Tasks', path: '/tasks/variable', icon: 'checklist',
    purpose: 'The central task database. Every other task view reads these same records.',
    howTo: [
      'Use the quick-add bar to create a task with a client, assignee and due date in one line.',
      'Filter by search, status, priority, assignee, client, journey, stage, property, category, tag, project and due date.',
      'Sort by any column, choose ascending or descending, and group by client, stage, status, assignee, priority, journey, category, project or due date.',
      'Switch to Edit Mode to type directly into the grid.',
      'Expand a row for description, time, dependencies, tags, notes, subtasks, required documents, comments and full history.',
      'Select rows for bulk status, priority, assignee, due-date, stage and category changes.',
      'Duplicate, archive, or delete — deletes go to the recoverable trash in Set Up.',
      'Save the current filters, sorting and grouping as a reusable view.',
    ],
    keywords: 'variable tasks database filters sorting grouping bulk edit mode saved views duplicate archive delete trash',
  },
  {
    name: 'Recurring Tasks', path: '/tasks/recurring', icon: 'repeat',
    purpose: 'Rules that generate task instances, instead of pre-creating an endless backlog.',
    howTo: [
      'Create a rule with a daily, weekly, monthly, yearly or custom pattern.',
      'Weekly rules can target specific weekdays; monthly rules can use a day of month or a relative date such as the second Tuesday.',
      'Set a start date and either an end date or “never ends”.',
      'Scope a rule globally, to one client, or to a journey stage.',
      'Set the default status, priority, assignee, category and estimated time for every generated task.',
      'Pause and resume a rule at any time. Deleting a rule preserves the instances it already created.',
      'Generated instances behave like any other task and appear in every view.',
    ],
    keywords: 'recurring rules daily weekly monthly yearly custom pause resume instances scope',
  },
  {
    name: 'Daily Tasks', path: '/tasks/daily', icon: 'sun',
    purpose: 'A single-day focus list with overdue work pulled to the top.',
    howTo: [
      'Move between days with Previous, Today and Next, or pick a date.',
      'Overdue tasks are listed first and can be pulled into the day in one click.',
      'Drag rows to set the order you will work them.',
      'Set the time estimate inline, reassign, mark complete, or move a task to tomorrow.',
      'Scheduled-later shows the next seven days so nothing sneaks up.',
    ],
    keywords: 'daily today focus overdue drag prioritise estimate reassign tomorrow',
  },
  {
    name: 'Weekly Planner', path: '/tasks/weekly', icon: 'calendarWeek',
    purpose: 'Seven days side by side, with capacity and workload in view.',
    howTo: [
      'Move between weeks, or jump to a date.',
      'Drag a task from one day to another to reschedule it.',
      'Overdue carryover sits above the week and can be moved in with one click.',
      'Each day shows its task count, estimated hours and a capacity bar that turns red when overloaded.',
      'Edit Mode adds an “add task” button to each day and an inline assignee picker on each card.',
      'Export the week as a CSV for anyone who lives outside the system.',
    ],
    keywords: 'weekly planner seven days drag capacity workload hours export csv carryover',
  },
  {
    name: 'Monthly Calendar', path: '/tasks/monthly', icon: 'calendar',
    purpose: 'The month in one view: deadlines, recurring instances and milestones.',
    howTo: [
      'Move between months, or jump back to today.',
      'Filter by project, client, journey, stage and assignee.',
      'Each day shows task chips, milestone chips, a task count, an overdue count and estimated hours.',
      'Drag a task chip onto another date to reschedule it.',
      'Click a day to open the detail panel and add a task for that date.',
    ],
    keywords: 'monthly calendar month milestones recurring drag reschedule day detail workload',
  },
  {
    name: 'Kanban Board', path: '/tasks/kanban', icon: 'columns',
    purpose: 'Work by status, with columns built from the configurable status definitions.',
    howTo: [
      'Drag a card between columns to change its status.',
      'Show or hide columns with the column chips; WIP limits warn when a column is over capacity.',
      'Filter by project, client, journey, stage, priority and assignee.',
      'Cards carry the client, property, due date, overdue flag, priority, assignee, document requirements and subtask progress.',
      'Click a card title for the full task detail. Edit Mode adds an “add to column” button.',
      'Print view produces a clean board for a stand-up.',
    ],
    keywords: 'kanban board status columns drag wip limits print cards filters',
  },
  {
    name: 'Journey Templates', path: '/setup/journey-templates', icon: 'layers',
    purpose: 'Reusable task packages applied when a client enters a stage.',
    howTo: [
      'Choose Seller or Buyer, then a stage. Each stage shows its task count and whether a draft exists.',
      'Add, reorder (by dragging) and remove template tasks; import tasks from another stage template.',
      'Each task carries a title, description with merge fields, due-date rule, default status, priority, assignee role or person, category, estimated time, dependencies, tags, required documents, subtasks and toggles.',
      'Due-date rules anchor to stage entry, stage target, contract, closing, photography, listing or inspection dates, another task, a milestone, or a manually selected date — offset by calendar days, business days, hours or weeks, before or after.',
      'Preview a template against a real client to see exactly what would be created.',
      'Publish a version to make it the one used for new applications. Existing client tasks are never rewritten automatically.',
      'Compare & apply to clients shows the difference between versions before anything touches live records.',
    ],
    keywords: 'templates stage template merge fields due date rules offsets business days publish draft version preview import reorder conditional',
  },
  {
    name: 'Set Up', path: '/setup', icon: 'settings',
    purpose: 'The configuration checklist plus trash, archive and notifications.',
    howTo: [
      'The checklist tracks the ten setup steps and links to each one.',
      'Trash holds deleted tasks — restore individually, restore everything, or empty it permanently.',
      'Archived tasks stay in the database but out of the working views; restore any of them.',
      'Notifications lists in-app alerts for whoever you are acting as.',
    ],
    keywords: 'setup checklist trash restore archive notifications recover delete',
  },
  {
    name: 'Settings', path: '/settings', icon: 'sliders',
    purpose: 'Everything configurable — stages, statuses, priorities, people, permissions, Drive, dates and data.',
    howTo: [
      'Workspace details, journey stages, statuses, priorities, categories and tags.',
      'Team members and the role permission matrix.',
      'Workweek, business hours, holidays and how business-day offsets behave.',
      'Notifications, Google Drive integration and the default client folder structure.',
      'Stage-completion rules per stage, template versioning, import/export and the full audit history.',
    ],
    keywords: 'settings workspace stages statuses priorities categories tags team roles permissions workweek business hours holidays notifications drive folders completion rules versioning import export audit',
  },
]

export function TabByTab() {
  const [search, setSearch] = useState('')

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return TAB_DOCS
    return TAB_DOCS.filter((d) =>
      `${d.name} ${d.purpose} ${d.howTo.join(' ')} ${d.keywords}`.toLowerCase().includes(term),
    )
  }, [search])

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Tab by Tab</h2>
          <p className="page__desc">
            What every page does and how to use it. Search to jump straight to the answer.
          </p>
        </div>
        <div className="page__actions">
          <SearchInput value={search} onChange={setSearch} placeholder="Search the help…" width={280} label="Search help" />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="help"
            title="Nothing matches that search"
            description="Try a page name, or a word like “template”, “overdue”, “Drive” or “capacity”."
          />
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 230px) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
          <nav className="card" aria-label="Help contents">
            <div className="card__body">
              <div className="help-toc">
                {filtered.map((d) => (
                  <a key={d.name} href={`#help-${slug(d.name)}`}>{d.name}</a>
                ))}
              </div>
            </div>
          </nav>

          <div className="stack" style={{ gap: 14 }}>
            {filtered.map((d) => (
              <section className="card" key={d.name} id={`help-${slug(d.name)}`}>
                <div className="card__head">
                  <span className="doc-icon"><Icon name={d.icon} size={15} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 className="card__title">{d.name}</h3>
                    <p className="card__desc">{d.purpose}</p>
                  </div>
                  <Link className="btn btn--sm" to={d.path}>Open <Icon name="chevronRight" size={12} /></Link>
                </div>
                <div className="card__body">
                  <ul style={{ paddingLeft: 18, listStyle: 'disc', display: 'grid', gap: 5 }}>
                    {d.howTo.map((h, i) => <li key={i} style={{ fontSize: 13, color: 'var(--ink-700)' }}>{h}</li>)}
                  </ul>
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-')
}
