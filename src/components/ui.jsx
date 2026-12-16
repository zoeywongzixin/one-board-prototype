import { useEffect, useId, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useStore } from '../store/StoreContext.jsx'

export { AnimatePresence }

/** Critically damped spring: no overshoot. Used for everything that is not flung. */
export const SPRING = { type: 'spring', bounce: 0, duration: 0.4 }

const PATHS = {
  today: 'M8 2v3M16 2v3M3.5 9h17M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6A1.5 1.5 0 0 1 5 4.5zM8 13h3v3H8z',
  timetable: 'M4 4.5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1zM3 9.5h18M8.5 9.5v10M14.5 9.5v10',
  deadline: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  archive: 'M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15zM16 16l4.5 4.5',
  bell: 'M6 16v-5a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  post: 'M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3zM14.5 7.5l2 2',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.5 20.5v-.5a6.5 6.5 0 0 1 13 0v.5M16 3.6a4 4 0 0 1 0 7.8M21.5 20.5v-.5a6.5 6.5 0 0 0-4-6',
  course: 'M4 19.5V5a2 2 0 0 1 2-2h14v14H6a2 2 0 0 0-2 2.5zM4 19.5A2 2 0 0 0 6 21h14v-4',
  enrol: 'M15.5 20.5v-1.5a4.5 4.5 0 0 0-4.5-4.5H6a4.5 4.5 0 0 0-4.5 4.5v1.5M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19.5 8v6M22.5 11h-6',
  megaphone: 'M3 10.5v3a1 1 0 0 0 1 1h2l5.5 4.5v-14L6 9.5H4a1 1 0 0 0-1 1zM15.5 9a3.5 3.5 0 0 1 0 6M18.5 6a7.5 7.5 0 0 1 0 12',
  home: 'M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6.5H9V21H4.5a1 1 0 0 1-1-1z',
  logout: 'M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 16.5 14.5 12 10 7.5M14.5 12H3.5',
  online: 'M4 5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8.5 20h7M12 16v4',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  check: 'M4.5 12.5l5 5L19.5 7',
  checkCircle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.7 2.7L16 9.8',
  alert: 'M12 9v4.5M12 17h.01M10.3 3.9 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  chevL: 'M15 5.5 8.5 12l6.5 6.5',
  chevR: 'M9 5.5l6.5 6.5L9 18.5',
  plus: 'M12 5v14M5 12h14',
  sync: 'M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4',
}

export function Icon({ name, size = 18, title, strokeWidth = 1.8 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title ? <title>{title}</title> : null}
      <path d={PATHS[name]} />
    </svg>
  )
}

export function BrandMark({ size = 30 }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 18 18">
        <rect x="2" y="3" width="14" height="2.4" rx="1.2" fill="#fff" />
        <rect x="2" y="7.8" width="9" height="2.4" rx="1.2" fill="#ff453a" />
        <rect x="2" y="12.6" width="14" height="2.4" rx="1.2" fill="#fff" />
      </svg>
    </span>
  )
}

export function Avatar({ user, size = 34 }) {
  const initials = user.Full_Name.replace(/^(Assoc\. Prof\. )?Dr\. /, '').split(' ').filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join('')
  return <span className={`avatar ${user.Role}`} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">{initials}</span>
}

function useIsNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 820px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 820px)')
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return narrow
}

/**
 * Sheet: a modal task. Dims the page behind it (dim to focus).
 * Desktop: scales up from slightly smaller. Phone: rises from the bottom edge
 * and leaves the same way (enter and exit along the same path).
 * Wrap the call site in <AnimatePresence> so the exit animation can play.
 */
export function Sheet({ title, onClose, children, footer }) {
  const ref = useRef(null)
  const narrow = useIsNarrow()
  const reduce = useReducedMotion()
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    ref.current?.querySelector('input, select, textarea')?.focus({ preventScroll: true })
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const hidden = reduce ? { opacity: 0 } : narrow ? { y: '100%' } : { opacity: 0, scale: 0.96, y: 10 }
  const shown = reduce ? { opacity: 1 } : narrow ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }

  return (
    <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div className="sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref} initial={hidden} animate={shown} exit={hidden} transition={SPRING}>
        <div className="sheet-head">
          <h2 className="title-3">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close" style={{ width: 30, height: 30 }}>
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer ? <div className="sheet-foot">{footer}</div> : null}
      </motion.div>
    </motion.div>
  )
}

/** Completion feedback: a short HUD that materialises (blur + scale), then leaves the way it came. */
export function Toast() {
  const { toast } = useStore()
  const reduce = useReducedMotion()
  const from = reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.94, filter: 'blur(6px)' }
  return (
    <div className="toast-wrap" aria-live="polite">
      <AnimatePresence>
        {toast ? (
          <motion.div key={toast.id} className="toast" role="status" initial={from} animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }} exit={from} transition={SPRING}>
            <Icon name="checkCircle" size={18} />
            {toast.message}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/** iOS-style segmented control; the white thumb slides between options on a spring. */
export function Segmented({ options, value, onChange, label }) {
  const id = useId()
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {value === o.value ? <motion.span layoutId={`thumb-${id}`} className="thumb" transition={SPRING} /> : null}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/** One system colour per course, used as a small marker so courses are easy to tell apart. */
const COURSE_COLORS = ['#007aff', '#ff9500', '#af52de', '#34c759', '#5856d6', '#ff2d55', '#30b0c7', '#a2845e']
// Fixed colours for the demo courses so no two look alike; others get one by hash.
const KNOWN = { WIA2001: '#007aff', WIA2003: '#ff2d55', WIA2004: '#ff9500', WIA2005: '#af52de', WIA2006: '#5856d6', WIX2002: '#34c759' }
export function courseColor(code) {
  if (!code) return '#8e8e93'
  if (KNOWN[code]) return KNOWN[code]
  let h = 0
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return COURSE_COLORS[h % COURSE_COLORS.length]
}

export function ModeBadge({ session }) {
  if (session.status === 'cancelled') return <span className="badge red">Cancelled</span>
  if (session.mode === 'Online') return <span className="badge blue">Online</span>
  return null // in person is the normal case, so it needs no label
}

export function ChangeBadge({ type }) {
  const map = { Cancel: ['red', 'Cancelled'], Reschedule: ['orange', 'New time'], Room: ['orange', 'Room change'], Online: ['blue', 'Moved online'] }
  const [tone, label] = map[type] || ['', type]
  return <span className={`badge ${tone}`}>{label}</span>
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

/** Card section with a header row. */
export function Card({ title, action, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {title || action ? (
        <div className="card-head">
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  )
}
