# AGAM Journey Task Tracker

Every client. Every stage. Every next step.

A real-estate operations workspace for managing clients, journey stages, tasks, documents,
deadlines and team accountability. Built as a local-first React application with realistic
sample data for both seller and buyer journeys.

## Run the local preview

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build locally
```

Nothing is deployed or published. The workspace runs entirely in the browser and persists to
`localStorage`; **Settings → Import / export** moves a workspace between machines, and
**Settings → Reset to sample data** restores the original demonstration workspace.

## Product concept

- **Clients** are the permanent records. Everything else hangs off them.
- **Stages** show where each client is in their journey.
- **Tasks** show what must happen next.
- **Templates** decide which tasks are created automatically when a client enters a stage.
- **Documents** are stored in Google Drive on the backend and stay retrievable from the
  client's record here. Only the Drive file ID, folder ID, URL, metadata and the client, task
  and stage associations are held in this application — never a duplicate copy of the file.

## One source of truth

Every view reads the same `Task` records. Editing a task in the Kanban board changes the same
record shown in Variable Tasks, the Weekly Planner, the Monthly Calendar and the client's own
Tasks tab. There are no per-view copies of task data.

Core entities (`src/types.ts`): Workspace, Role, Team Member, Journey, Journey Stage, Client,
Property, Client Stage History, Task, Subtask, Task Dependency, Recurring Rule, Stage Template,
Template Task, Template Application, Document, Document Requirement, Milestone, Comment,
Notification, Saved View and Activity Event.

## Pages

| Area | Page | What it does |
| --- | --- | --- |
| — | Dashboard | Operational health across all clients; every card links to its records |
| — | Clients | List view and stage-pipeline view, with a permanent workspace per client |
| Task Tracking | Variable Tasks | The central task database — filters, sorting, grouping, bulk actions, saved views |
| Task Tracking | Recurring Tasks | Recurrence rules that materialise real task records |
| Task Tracking | Daily Tasks | Single-day focus list with drag-to-prioritise |
| Task Tracking | Weekly Planner | Seven-day plan with drag between days and capacity bars |
| Task Tracking | Monthly Calendar | Month view with milestones, overdue flags and drag-to-reschedule |
| Task Tracking | Kanban Board | Columns generated from the configurable status definitions |
| Help & Instructions | Quick Start Guide | The ten setup steps, in order |
| Help & Instructions | Tab by Tab | Searchable explanation of every page |
| Set Up | Journey Templates | Build, version, preview and publish stage templates |
| Set Up | Set Up | Setup checklist, trash, archive and notifications |
| Set Up | Settings | Stages, statuses, priorities, categories, tags, team, roles, dates, Drive, rules, data |

## Journey templates

A stage template is the package of tasks applied when a client enters that stage.

**Merge fields** — `{{Client Name}}`, `{{Property Address}}`, `{{Agent Name}}`, `{{Stage Name}}`,
`{{Contract Date}}`, `{{Closing Date}}`, `{{Photography Date}}`, `{{Listing Date}}`,
`{{Inspection Date}}`, `{{Journey}}`.

**Relative due-date rules** anchor to stage entry, the stage target date, the contract, closing,
photography, listing or inspection date, another task in the template, a milestone, or a manually
selected date — offset by calendar days, business days, hours or weeks, before or after, or on
the same day. Business-day offsets respect the configured workweek and holiday list.

**Applying a template** finds the published version for the journey and stage, previews the tasks
before creating anything, then creates client-specific records with the client, property, journey
and stage filled in, due dates calculated, assignee roles resolved to real people, dependencies,
blockers, subtasks, tags and document requirements attached — notifying assignees and recording
which template version produced each task in the activity history.

Template changes affect new applications only. Existing client tasks are never rewritten
automatically; *Compare & apply to clients* shows the difference first. When a client re-enters a
stage you choose between keeping existing tasks, creating only missing tasks, resetting incomplete
tasks, or applying the latest template as a new set.

## Stage completion

A stage can require all required tasks complete, required documents received, required approvals
recorded, required dates entered, and no unresolved blockers. Anything unmet is listed before the
client moves forward. An authorised override is available and always demands a reason, which is
written to the activity history.

## Project layout

```
src/
  types.ts              domain model — the single source of truth
  lib/dates.ts          date maths, business days, offsets
  lib/templates.ts      merge fields, due-date resolution, preview, apply, diff
  lib/recurrence.ts     recurrence patterns and instance materialisation
  data/                 workspace configuration, stage templates, sample clients, seed assembly
  store/AppStore.tsx    application state and every action
  store/selectors.ts    derived data, filtering, sorting, grouping, dashboard metrics
  components/           layout, shared UI, the shared task table
  pages/                one file per page
```

## Sample data

The workspace ships with eleven clients spread across both journeys and every stage, real
seller and buyer stage templates for all nineteen stages, generated tasks with realistic statuses
and due dates, documents in every state, recurring rules, milestones and a populated activity
feed. All dates are generated relative to today, so the workspace always looks current.
