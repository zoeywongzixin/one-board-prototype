import { useEffect, useRef } from 'react'
import { useStore } from '../store/StoreContext.jsx'

const PATHS = {
  today: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  timetable: 'M3 4h18v16H3zM3 9h18M9 9v11M15 9v11',
  deadline: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  archive: 'M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zM16 16l5 5',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  post: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
  course: 'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 19V5',
  enrol: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6',
  megaphone: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12',
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  logout: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3',
  online: 'M3 5h18v11H3zM8 20h8M12 16v4',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M4 12l5 5L20 6',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  arrowL: 'M15 6l-6 6 6 6',
  arrowR: 'M9 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
}

export function Icon({ name, size = 18, title }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title ? <title>{title}</title> : null}
      <path d={PATHS[name]} />
    </svg>
  )
}

export function Modal({ title, onClose, children, footer }) {
  const ref = useRef(null)
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    ref.current?.querySelector('input, select, textarea, button')?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="card-head">
          <h2>{title}</h2>
          <button className="btn secondary small" onClick={onClose} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  )
}

export function Toast() {
  const { toast } = useStore()
  if (!toast) return null
  return (
    <div className="toast" role="status" key={toast.id}>
      {toast.message}
    </div>
  )
}

export function ModeTag({ session }) {
  if (session.status === 'cancelled') return <span className="tag plain">Cancelled</span>
  if (session.mode === 'Online') return <span className="tag blue">Online</span>
  return <span className="tag">Physical</span>
}

export function ChangeTag({ type }) {
  const map = { Cancel: ['red', 'Cancelled'], Reschedule: ['amber', 'Rescheduled'], Room: ['amber', 'Room change'], Online: ['blue', 'Moved online'] }
  const [tone, label] = map[type] || ['plain', type]
  return <span className={`tag ${tone}`}>{label}</span>
}

/** Lookups used across pages. */
export function useLookup() {
  const { state } = useStore()
  const user = (id) => state.users.find((u) => u.User_ID === id)
  const occ = (id) => state.occs.find((o) => o.OCC_ID === id)
  const course = (code) => state.courses.find((c) => c.Course_Code === code)
  const occLabel = (id) => {
    const o = occ(id)
    return o ? `${o.Course_Code} ${o.OCC_Number}` : 'All FCSIT'
  }
  const occName = (id) => {
    const o = occ(id)
    return o ? course(o.Course_Code)?.Course_Name : 'Faculty-wide notice'
  }
  return { user, occ, course, occLabel, occName }
}

export function Highlight({ text, query }) {
  if (!query) return text
  const i = text.toLowerCase().indexOf(query.toLowerCase())
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark className="highlight">{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  )
}

export function EmptyState({ children }) {
  return <div className="empty">{children}</div>
}
