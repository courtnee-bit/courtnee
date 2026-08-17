import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useStore } from '../store/AppStore'
import { clientSummary, useLookups, type ClientSummary } from '../store/selectors'
import { addDays, formatDate, relativeDay, todayISO } from '../lib/dates'
import {
  Avatar, EmptyState, Field, Modal, Progress, SearchInput, TableSkeleton, Tabs, useToast,
} from '../components/ui'
import { Icon } from '../components/Icons'
import type { JourneyKey } from '../types'

type ViewMode = 'list' | 'pipeline'
type JourneyTab = 'all' | 'seller' | 'buyer'

export function Clients() {
  const { state, status, actions } = useStore()
  const lookups = useLookups()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const today = todayISO()

  const [tab, setTab] = useState<JourneyTab>((params.get('journey') as JourneyTab) ?? 'all')
  const [view, setView] = useState<ViewMode>(params.get('view') === 'pipeline' ? 'pipeline' : 'list')
  const [search, setSearch] = useState('')
  const [stageId, setStageId] = useState(params.get('stage') ?? '')
  const [propertyId, setPropertyId] = useState('')
  const [ownerId, setOwnerId] = useState('')
  const [clientStatus, setClientStatus] = useState<'all' | 'active' | 'inactive'>('all')
  const [flag, setFlag] = useState<'none' | 'overdue' | 'missing-docs' | 'at-risk' | 'blockers' | 'dates'>(
    (params.get('filter') as 'overdue' | 'missing-docs' | 'at-risk' | 'blockers') ?? 'none',
  )
  const [showNew, setShowNew] = useState(false)

  const summaries = useMemo(
    () => state.clients.filter((c) => !c.archived).map((c) => clientSummary(state, lookups, c, today)),
    [state, lookups, today],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return summaries.filter((s) => {
      const c = s.client
      if (tab !== 'all' && c.journey !== tab) return false
      if (stageId && c.currentStageId !== stageId) return false
      if (propertyId && c.propertyId !== propertyId) return false
      if (ownerId && c.ownerId !== ownerId) return false
      if (clientStatus !== 'all' && c.status !== clientStatus) return false
      if (flag === 'overdue' && s.overdue === 0) return false
      if (flag === 'missing-docs' && s.missingDocuments === 0) return false
      if (flag === 'at-risk' && !s.atRisk) return false
      if (flag === 'blockers' && s.blockers === 0) return false
      if (flag === 'dates') {
        const soon = Object.values(c.importantDates).some((d) => d && d >= today && d <= addDays(today, 14))
        if (!soon) return false
      }
      if (term) {
        const property = c.propertyId ? lookups.propertyById.get(c.propertyId) : undefined
        const hay = [
          c.firstName, c.lastName, c.email, c.phone, c.source, c.notes,
          property?.address ?? '',
        ].join(' ').toLowerCase()
        if (!hay.includes(term)) return false
      }
      return true
    })
  }, [summaries, tab, stageId, propertyId, ownerId, clientStatus, flag, search, today, lookups])

  const syncParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  if (status.loading) {
    return (
      <div className="stack">
        <div className="page__head"><div><h2 className="page__title">Clients</h2></div></div>
        <TableSkeleton rows={8} />
      </div>
    )
  }

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="page__head">
        <div>
          <h2 className="page__title">Clients</h2>
          <p className="page__desc">
            Clients are the permanent records. Everything else — stages, tasks, documents and dates — hangs off them.
          </p>
        </div>
        <div className="page__actions">
          <div className="btn-group">
            <button type="button" className={`btn btn--sm${view === 'list' ? ' is-active' : ''}`} onClick={() => { setView('list'); syncParam('view', '') }}>
              <Icon name="checklist" size={13} /> List
            </button>
            <button type="button" className={`btn btn--sm${view === 'pipeline' ? ' is-active' : ''}`} onClick={() => { setView('pipeline'); syncParam('view', 'pipeline') }}>
              <Icon name="columns" size={13} /> Stage pipeline
            </button>
          </div>
          <button type="button" className="btn btn--primary" onClick={() => setShowNew(true)}>
            <Icon name="plus" size={14} /> New client
          </button>
        </div>
      </div>

      <Tabs
        idPrefix="clients"
        active={tab}
        onChange={(t) => { setTab(t); setStageId(''); syncParam('journey', t === 'all' ? '' : t) }}
        tabs={[
          { id: 'all', label: 'All Clients', icon: 'users', count: summaries.length },
          { id: 'seller', label: 'Seller Journey', icon: 'home', count: summaries.filter((s) => s.client.journey === 'seller').length },
          { id: 'buyer', label: 'Buyer Journey', icon: 'key', count: summaries.filter((s) => s.client.journey === 'buyer').length },
        ]}
      />

      <div className="toolbar">
        <div className="filter-bar" style={{ flex: 1 }}>
          <div className="field" style={{ width: 230 }}>
            <span className="field__label">Client name</span>
            <SearchInput value={search} onChange={setSearch} placeholder="Name, email, property…" width={230} label="Search clients" />
          </div>
          <Field label="Current stage" id="cl-stage">
            <select id="cl-stage" className="select select--sm" style={{ width: 180 }} value={stageId}
              onChange={(e) => { setStageId(e.target.value); syncParam('stage', e.target.value) }}>
              <option value="">All stages</option>
              {state.stages
                .filter((s) => tab === 'all' || s.journey === tab)
                .sort((a, b) => (a.journey === b.journey ? a.order - b.order : a.journey === 'seller' ? -1 : 1))
                .map((s) => (
                  <option key={s.id} value={s.id}>{s.journey === 'seller' ? 'Seller' : 'Buyer'} · {s.name}</option>
                ))}
            </select>
          </Field>
          <Field label="Property" id="cl-prop">
            <select id="cl-prop" className="select select--sm" style={{ width: 180 }} value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}>
              <option value="">All properties</option>
              {state.properties.map((p) => <option key={p.id} value={p.id}>{p.address}</option>)}
            </select>
          </Field>
          <Field label="Assigned owner" id="cl-owner">
            <select id="cl-owner" className="select select--sm" style={{ width: 160 }} value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}>
              <option value="">Everyone</option>
              {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Status" id="cl-status">
            <select id="cl-status" className="select select--sm" style={{ width: 120 }} value={clientStatus}
              onChange={(e) => setClientStatus(e.target.value as 'all' | 'active' | 'inactive')}>
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </Field>
          <div className="field" style={{ width: 'auto' }}>
            <span className="field__label">Flags</span>
            <div className="row row--tight">
              {([
                ['overdue', 'Overdue tasks'],
                ['missing-docs', 'Missing documents'],
                ['dates', 'Important dates ≤ 14d'],
                ['blockers', 'Blocked'],
                ['at-risk', 'At risk'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`chip${flag === key ? ' is-active' : ''}`}
                  aria-pressed={flag === key}
                  onClick={() => { const next = flag === key ? 'none' : key; setFlag(next); syncParam('filter', next === 'none' ? '' : next) }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="toolbar__group">
          <span className="meta">{filtered.length} of {summaries.length} clients</span>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => {
              setSearch(''); setStageId(''); setPropertyId(''); setOwnerId('')
              setClientStatus('all'); setFlag('none'); setParams(new URLSearchParams(), { replace: true })
            }}
          >
            <Icon name="x" size={12} /> Clear filters
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="users"
            title="No clients match these filters"
            description="Try clearing a filter, or add the client as a new permanent record."
            action={<button type="button" className="btn btn--primary" onClick={() => setShowNew(true)}>
              <Icon name="plus" size={14} /> New client
            </button>}
          />
        </div>
      ) : view === 'list' ? (
        <ClientList rows={filtered} today={today} />
      ) : (
        <ClientPipeline rows={filtered} tab={tab} />
      )}

      {showNew && (
        <NewClientModal
          onClose={() => setShowNew(false)}
          onCreate={(payload) => {
            const client = actions.createClient(payload)
            setShowNew(false)
            toast.push(`${client.firstName} ${client.lastName} added. A Google Drive folder was reserved.`, 'success')
          }}
        />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */

function ClientList({ rows, today }: { rows: ClientSummary[]; today: string }) {
  const lookups = useLookups()
  return (
    <div className="table-wrap table-wrap--bordered">
      <table className="grid-table">
        <caption className="sr-only">Clients</caption>
        <thead>
          <tr>
            <th scope="col">Client</th>
            <th scope="col">Journey</th>
            <th scope="col">Current stage</th>
            <th scope="col">Property</th>
            <th scope="col">Owner</th>
            <th scope="col">Status</th>
            <th scope="col">Journey completion</th>
            <th scope="col">Tasks</th>
            <th scope="col">Documents</th>
            <th scope="col">Next date</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const c = s.client
            const property = c.propertyId ? lookups.propertyById.get(c.propertyId) : undefined
            const owner = lookups.memberById.get(c.ownerId)
            const nextDate = Object.entries(c.importantDates)
              .filter(([, d]) => d && d >= today)
              .sort((a, b) => (a[1]! < b[1]! ? -1 : 1))[0]
            return (
              <tr key={c.id}>
                <td>
                  <Link to={`/clients/${c.id}`} style={{ display: 'inline-flex', gap: 9, alignItems: 'center' }}>
                    <Avatar name={`${c.firstName} ${c.lastName}`} color={c.avatarColor} />
                    <span>
                      <span className="cell-title">{c.firstName} {c.lastName}</span>
                      <span className="cell-title__sub">{c.email}</span>
                    </span>
                  </Link>
                </td>
                <td><span className="badge badge--muted">{c.journey === 'seller' ? 'Seller' : 'Buyer'}</span></td>
                <td>
                  <span className="badge badge--teal">{s.stage?.name ?? '—'}</span>
                  <div className="meta meta--tiny" style={{ marginTop: 2 }}>Day {s.daysInStage} of ~{s.stage?.targetDays ?? '—'}</div>
                </td>
                <td>
                  <span className="truncate" style={{ maxWidth: 180, display: 'block' }}>
                    {property?.address ?? <span className="meta">No property yet</span>}
                  </span>
                </td>
                <td>
                  <span style={{ display: 'inline-flex', gap: 7, alignItems: 'center' }}>
                    <Avatar name={owner?.name ?? null} color={owner?.color} size="sm" />
                    <span className="truncate" style={{ maxWidth: 110 }}>{owner?.name ?? '—'}</span>
                  </span>
                </td>
                <td>
                  <span className={`badge ${c.status === 'active' ? 'badge--success' : 'badge--muted'}`}>
                    {c.status === 'active' ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td style={{ minWidth: 140 }}>
                  <Progress value={s.completion} />
                  <div className="meta meta--tiny" style={{ marginTop: 3 }}>
                    {s.completion}% · stage {s.stageIndex + 1} of {s.stageCount}
                  </div>
                </td>
                <td>
                  <div className="row row--tight" style={{ flexWrap: 'nowrap' }}>
                    <span className="badge badge--muted" title="Open tasks">{s.open} open</span>
                    {s.overdue > 0 && <span className="badge badge--danger" title="Overdue tasks">{s.overdue}</span>}
                  </div>
                  <div className="meta meta--tiny" style={{ marginTop: 2 }}>{s.dueThisWeek} due this week</div>
                </td>
                <td>
                  {s.missingDocuments > 0
                    ? <span className="badge badge--warning">{s.missingDocuments} missing</span>
                    : <span className="badge badge--success">Complete</span>}
                </td>
                <td>
                  {nextDate
                    ? <span className="meta">{formatDate(nextDate[1]!, 'medium')}<br /><span className="meta--tiny">{relativeDay(nextDate[1]!, today)}</span></span>
                    : <span className="meta">—</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function ClientPipeline({ rows, tab }: { rows: ClientSummary[]; tab: JourneyTab }) {
  const { state } = useStore()
  const journeys: JourneyKey[] = tab === 'all' ? ['seller', 'buyer'] : [tab]

  return (
    <div className="stack" style={{ gap: 18 }}>
      {journeys.map((journey) => {
        const stages = state.stages.filter((s) => s.journey === journey).sort((a, b) => a.order - b.order)
        return (
          <div key={journey}>
            <h3 className="card__title" style={{ marginBottom: 9 }}>
              {journey === 'seller' ? 'Seller Journey' : 'Buyer Journey'}
            </h3>
            <div className="pipeline">
              {stages.map((stage) => {
                const inStage = rows.filter((r) => r.client.currentStageId === stage.id)
                return (
                  <div className="pipeline__col" key={stage.id}>
                    <div className="pipeline__head">
                      <span className="badge__dot" style={{ background: stage.color }} />
                      <span className="pipeline__title">{stage.name}</span>
                      <span className="pipeline__count">{inStage.length}</span>
                    </div>
                    <div className="pipeline__body">
                      {inStage.map((s) => (
                        <Link className="mini-client" key={s.client.id} to={`/clients/${s.client.id}`}>
                          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <Avatar name={`${s.client.firstName} ${s.client.lastName}`} color={s.client.avatarColor} size="sm" />
                            <span className="mini-client__name truncate">{s.client.firstName} {s.client.lastName}</span>
                          </span>
                          <span className="mini-client__sub truncate">
                            {s.client.propertyId
                              ? state.properties.find((p) => p.id === s.client.propertyId)?.address
                              : 'No property yet'}
                          </span>
                          <Progress value={s.completion} />
                          <span className="row row--tight">
                            {s.overdue > 0 && <span className="badge badge--danger">{s.overdue} overdue</span>}
                            {s.missingDocuments > 0 && <span className="badge badge--warning">{s.missingDocuments} docs</span>}
                            {s.overdue === 0 && s.missingDocuments === 0 && <span className="badge badge--success">On track</span>}
                          </span>
                        </Link>
                      ))}
                      {inStage.length === 0 && <p className="meta" style={{ padding: '10px 4px', textAlign: 'center' }}>No clients</p>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */

function NewClientModal({
  onClose, onCreate,
}: {
  onClose: () => void
  onCreate: (payload: {
    firstName: string; lastName: string; journey: JourneyKey
    email: string; phone: string; ownerId: string; source: string; propertyId: string | null
  }) => void
}) {
  const { state } = useStore()
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [journey, setJourney] = useState<JourneyKey>('seller')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [ownerId, setOwnerId] = useState(state.currentUserId)
  const [source, setSource] = useState('Direct')
  const [propertyId, setPropertyId] = useState('')
  const [touched, setTouched] = useState(false)

  const valid = firstName.trim() && lastName.trim()
  const firstStage = state.stages.filter((s) => s.journey === journey).sort((a, b) => a.order - b.order)[0]

  return (
    <Modal
      title="New client"
      description="Creates the permanent client record and reserves a Google Drive folder."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setTouched(true)
              if (!valid) return
              onCreate({
                firstName: firstName.trim(), lastName: lastName.trim(), journey,
                email: email.trim(), phone: phone.trim(), ownerId, source,
                propertyId: propertyId || null,
              })
            }}
          >
            Create client
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 14 }}>
        <div className="grid grid--2">
          <Field label="First name(s)" id="nc-first">
            <input id="nc-first" className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Marcus & Elena" />
            {touched && !firstName.trim() && <span className="field__error">First name is required.</span>}
          </Field>
          <Field label="Last name" id="nc-last">
            <input id="nc-last" className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Whitcomb" />
            {touched && !lastName.trim() && <span className="field__error">Last name is required.</span>}
          </Field>
        </div>
        <div className="grid grid--2">
          <Field label="Journey" id="nc-journey">
            <select id="nc-journey" className="select" value={journey} onChange={(e) => setJourney(e.target.value as JourneyKey)}>
              <option value="seller">Seller Journey</option>
              <option value="buyer">Buyer Journey</option>
            </select>
          </Field>
          <Field label="Starting stage" id="nc-stage" hint="New clients always start at the first stage of their journey.">
            <input id="nc-stage" className="input" value={firstStage?.name ?? ''} readOnly disabled />
          </Field>
        </div>
        <div className="grid grid--2">
          <Field label="Email" id="nc-email">
            <input id="nc-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
          </Field>
          <Field label="Phone" id="nc-phone">
            <input id="nc-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(626) 555-0100" />
          </Field>
        </div>
        <div className="grid grid--2">
          <Field label="Assigned owner" id="nc-owner">
            <select id="nc-owner" className="select" value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
              {state.team.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
          <Field label="Lead source" id="nc-source">
            <input id="nc-source" className="input" value={source} onChange={(e) => setSource(e.target.value)} />
          </Field>
        </div>
        <Field label="Property (optional)" id="nc-property" hint="A property can be attached later from the client record.">
          <select id="nc-property" className="select" value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
            <option value="">No property yet</option>
            {state.properties.map((p) => <option key={p.id} value={p.id}>{p.address}</option>)}
          </select>
        </Field>
        <div className="callout">
          <Icon name="folder" size={15} className="callout__icon" />
          <span>
            A Drive folder will be reserved inside <strong>{state.drive.rootFolderName}</strong> with the
            standard sub-folder structure. Documents stay in Google Drive — this workspace stores the link and metadata.
          </span>
        </div>
      </div>
    </Modal>
  )
}
