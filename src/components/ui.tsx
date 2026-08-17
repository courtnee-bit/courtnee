import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react'
import { Icon, type IconName } from './Icons'

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '—'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function Avatar({
  name, color, size = 'md', title,
}: { name: string | null; color?: string; size?: 'sm' | 'md' | 'lg'; title?: string }) {
  const cls = size === 'sm' ? 'avatar avatar--sm' : size === 'lg' ? 'avatar avatar--lg' : 'avatar'
  if (!name) {
    return (
      <span className={`${cls} avatar--none`} title={title ?? 'Unassigned'} aria-label={title ?? 'Unassigned'}>
        <Icon name="user" size={size === 'lg' ? 22 : 13} />
      </span>
    )
  }
  return (
    <span
      className={cls}
      style={{ background: color ?? 'var(--teal-600)' }}
      title={title ?? name}
      aria-label={title ?? name}
    >
      {initialsOf(name)}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

export function Dot({ color }: { color: string }) {
  return <span className="badge__dot" style={{ background: color }} />
}

export function ColorBadge({
  label, color, title, muted,
}: { label: string; color: string; title?: string; muted?: boolean }) {
  return (
    <span
      className="badge"
      title={title ?? label}
      style={{
        background: muted ? 'var(--ink-50)' : `${color}14`,
        color: muted ? 'var(--ink-500)' : color,
        borderColor: muted ? 'var(--ink-100)' : `${color}33`,
      }}
    >
      <span className="badge__dot" style={{ background: color }} />
      {label}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Progress                                                            */
/* ------------------------------------------------------------------ */

export function Progress({ value, gold }: { value: number; gold?: boolean }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className={`progress${gold ? ' progress--gold' : ''}`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Ring({ value, size = 54, label }: { value: number; size?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, value))
  const r = (size - 7) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${pct}% complete`}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ink-100)" strokeWidth="6" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="var(--teal-500)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
        />
      </svg>
      <span className="ring__label">{label ?? `${pct}%`}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Mode switch (Edit / View)                                           */
/* ------------------------------------------------------------------ */

export function ModeSwitch({
  mode, onChange, idPrefix = 'mode',
}: { mode: 'view' | 'edit'; onChange: (m: 'view' | 'edit') => void; idPrefix?: string }) {
  return (
    <div className="mode-switch" role="group" aria-label="Edit or view mode">
      <button
        type="button"
        id={`${idPrefix}-view`}
        className={mode === 'view' ? 'is-active' : ''}
        aria-pressed={mode === 'view'}
        onClick={() => onChange('view')}
      >
        <Icon name="eye" size={13} /> View Mode
      </button>
      <button
        type="button"
        id={`${idPrefix}-edit`}
        className={mode === 'edit' ? 'is-active is-edit' : ''}
        aria-pressed={mode === 'edit'}
        onClick={() => onChange('edit')}
      >
        <Icon name="edit" size={13} /> Edit Mode
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export function SearchInput({
  value, onChange, placeholder = 'Search…', label, width = 260,
}: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string; width?: number }) {
  return (
    <div className="search-input" style={{ width }}>
      <Icon name="search" size={14} />
      <input
        className="input"
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Multi-select filter                                                 */
/* ------------------------------------------------------------------ */

export interface Option { value: string; label: string; color?: string }

export function MultiSelect({
  label, options, selected, onChange, width = 168, allLabel = 'All',
}: {
  label: string
  options: Option[]
  selected: string[]
  onChange: (next: string[]) => void
  width?: number
  allLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const summary = selected.length === 0
    ? allLabel
    : selected.length === 1
      ? (options.find((o) => o.value === selected[0])?.label ?? '1 selected')
      : `${selected.length} selected`

  const toggle = (value: string) => {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value])
  }

  return (
    <div className="field" style={{ position: 'relative', width }} ref={ref}>
      <span className="field__label">{label}</span>
      <button
        type="button"
        className="input"
        style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="truncate" style={{ flex: 1, color: selected.length ? 'var(--ink-800)' : 'var(--ink-400)' }}>
          {summary}
        </span>
        <Icon name="chevronDown" size={12} />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={label}
          style={{
            position: 'absolute', top: '100%', left: 0, marginTop: 4, zIndex: 70,
            minWidth: '100%', maxWidth: 300, maxHeight: 280, overflowY: 'auto',
            background: 'var(--paper)', border: '1px solid var(--ink-200)',
            borderRadius: 'var(--r-md)', boxShadow: 'var(--shadow-md)', padding: 6,
          }}
        >
          <button type="button" className="btn btn--ghost btn--xs btn--block" onClick={() => onChange([])}>
            Clear selection
          </button>
          {options.map((o) => (
            <label
              key={o.value}
              style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '5px 6px', cursor: 'pointer', borderRadius: 6, fontSize: 12.5 }}
            >
              <input
                type="checkbox"
                className="checkbox"
                checked={selected.includes(o.value)}
                onChange={() => toggle(o.value)}
              />
              {o.color && <span className="badge__dot" style={{ background: o.color }} />}
              <span className="truncate">{o.label}</span>
            </label>
          ))}
          {options.length === 0 && <p className="meta" style={{ padding: 8 }}>Nothing to choose yet.</p>}
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modal + confirm                                                     */
/* ------------------------------------------------------------------ */

export function Modal({
  title, description, onClose, children, footer, width = 'default', labelledBy = 'modal-title',
}: {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: 'narrow' | 'default' | 'wide'
  labelledBy?: string
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const previouslyFocused = document.activeElement as HTMLElement | null
    ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      previouslyFocused?.focus?.()
    }
  }, [onClose])

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div
        className={`modal${width === 'wide' ? ' modal--wide' : width === 'narrow' ? ' modal--narrow' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        ref={ref}
      >
        <div className="modal__head">
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 className="modal__title" id={labelledBy}>{title}</h2>
            {description && <p className="modal__desc">{description}</p>}
          </div>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Close dialog">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__foot">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  title, message, confirmLabel = 'Confirm', danger, onConfirm, onCancel, requireReason, reasonLabel,
}: {
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  onConfirm: (reason?: string) => void
  onCancel: () => void
  requireReason?: boolean
  reasonLabel?: string
}) {
  const [reason, setReason] = useState('')
  const blocked = requireReason && reason.trim().length < 4
  return (
    <Modal title={title} onClose={onCancel} width="narrow" labelledBy="confirm-title"
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button
            type="button"
            className={danger ? 'btn btn--danger' : 'btn btn--primary'}
            disabled={blocked}
            onClick={() => onConfirm(reason.trim() || undefined)}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 12 }}>
        <div style={{ fontSize: 13.5, color: 'var(--ink-700)' }}>{message}</div>
        {requireReason && (
          <label className="field">
            <span className="field__label">{reasonLabel ?? 'Reason (required)'}</span>
            <textarea
              className="textarea"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Recorded in the activity history against this record."
            />
            {blocked && <span className="field__error">Please give at least a short reason.</span>}
          </label>
        )}
      </div>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Empty / loading / error states                                      */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon = 'inbox', title, description, action,
}: { icon?: IconName; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty__icon"><Icon name={icon} size={22} /></span>
      <p className="empty__title">{title}</p>
      {description && <p className="empty__desc">{description}</p>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  )
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error-panel" role="alert">
      <strong style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Icon name="alertTriangle" size={16} /> Something went wrong
      </strong>
      <p style={{ fontSize: 13 }}>{message}</p>
      {onRetry && <div><button type="button" className="btn btn--sm" onClick={onRetry}>Try again</button></div>}
    </div>
  )
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card" style={{ padding: 16 }} aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading records</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton skeleton--row" style={{ opacity: 1 - i * 0.09 }} />
      ))}
    </div>
  )
}

export function CardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid--4" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton skeleton--card" />
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tabs                                                                */
/* ------------------------------------------------------------------ */

export function Tabs<T extends string>({
  tabs, active, onChange, idPrefix,
}: {
  tabs: { id: T; label: string; icon?: IconName; count?: number }[]
  active: T
  onChange: (id: T) => void
  idPrefix: string
}) {
  return (
    <div className="tabs" role="tablist" aria-label="Sections">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${t.id}`}
          aria-selected={active === t.id}
          aria-controls={`${idPrefix}-panel-${t.id}`}
          className={`tab${active === t.id ? ' is-active' : ''}`}
          onClick={() => onChange(t.id)}
        >
          {t.icon && <Icon name={t.icon} size={14} />}
          {t.label}
          {typeof t.count === 'number' && (
            <span className="badge badge--muted" style={{ fontSize: 10.5 }}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Toasts                                                              */
/* ------------------------------------------------------------------ */

interface Toast {
  id: number
  message: string
  tone: 'default' | 'success' | 'error'
  action?: { label: string; onClick: () => void }
}

interface ToastApi {
  push(message: string, tone?: Toast['tone'], action?: Toast['action']): void
}

const ToastContext = createContext<ToastApi | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const seq = useRef(0)

  const push = useCallback((message: string, tone: Toast['tone'] = 'default', action?: Toast['action']) => {
    seq.current += 1
    const id = seq.current
    setToasts((prev) => [...prev, { id, message, tone, action }])
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), action ? 8000 : 4200)
  }, [])

  const api = useMemo<ToastApi>(() => ({ push }), [push])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast${t.tone === 'success' ? ' toast--success' : t.tone === 'error' ? ' toast--error' : ''}`}>
            <Icon name={t.tone === 'error' ? 'alertTriangle' : t.tone === 'success' ? 'checkCircle' : 'info'} size={15} />
            <span style={{ flex: 1 }}>{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="toast__action"
                onClick={() => { t.action!.onClick(); setToasts((prev) => prev.filter((x) => x.id !== t.id)) }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className="toast__close" aria-label="Dismiss" onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}>
              <Icon name="x" size={13} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

export function SectionCard({
  title, description, actions, children, flush,
}: { title?: string; description?: string; actions?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="card">
      {(title || actions) && (
        <header className="card__head">
          <div style={{ minWidth: 0 }}>
            {title && <h3 className="card__title">{title}</h3>}
            {description && <p className="card__desc">{description}</p>}
          </div>
          {actions && <div className="card__actions">{actions}</div>}
        </header>
      )}
      <div className={flush ? 'card__body card__body--flush' : 'card__body'}>{children}</div>
    </section>
  )
}

export function Field({
  label, hint, children, id,
}: { label: string; hint?: string; children: ReactNode; id?: string }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </div>
  )
}
