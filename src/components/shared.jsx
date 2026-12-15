import { useMemo, useState } from 'react'
import { useStore } from '../store/StoreContext.jsx'
import { addDays, daysUntil, fmtDateTime, fmtDay, parseDate, startOfWeek, timeAgo, toISODate, WEEKDAYS } from '../lib/dates.js'
import { describeChange, weekSessions } from '../lib/schedule.js'
import { ChangeTag, EmptyState, Highlight, Icon, Modal, ModeTag, useLookup } from './ui.jsx'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/* ---------------- Class session row (4.1 Display timetable with mode and venue) ---------------- */
export function SessionRow({ s, onOpen, showDate }) {
  const changed = s.status === 'changed'
  const venueChanged = changed && s.venue !== s.original.venue
  const timeChanged = changed && s.start !== s.original.start
  return (
    <div className={`session ${s.status}`}>
      <div className="time">
        {showDate ? <span className="mono muted" style={{ fontSize: 12, display: 'block' }}>{fmtDay(s.date)}</span> : null}
        {s.start}
        <span className="end">to {s.end}</span>
      </div>
      <div className="what">
        <span className="code">{s.occ.Course_Code} · {s.occ.OCC_Number}</span>
        <span className="title">{s.course?.Course_Name}</span>
        <span className="where">
          <ModeTag session={s} />
          {s.status !== 'cancelled' ? (
            <span>
              <Icon name={s.mode === 'Online' ? 'online' : 'pin'} size={14} /> {s.venue}
            </span>
          ) : null}
          {venueChanged ? <span className="was">{s.original.venue}</span> : null}
          {timeChanged ? <span className="was">{s.original.start}</span> : null}
          <span className="muted">· {s.lecturer?.Full_Name}</span>
        </span>
      </div>
      <div>
        {s.changes.length ? (
          <button className="btn secondary small" onClick={() => onOpen?.(s)}>
            {s.status === 'cancelled' ? 'Why cancelled?' : 'See change'}
          </button>
        ) : (
          <span className="tag plain">As usual</span>
        )}
      </div>
    </div>
  )
}

/** Popup that shows the announcement behind a timetable change. */
export function ChangeDetail({ session, onClose }) {
  const { state } = useStore()
  const { user } = useLookup()
  return (
    <Modal title={`${session.occ.Course_Code} · ${fmtDay(session.date)}`} onClose={onClose}>
      <div className="form">
        {session.changes.map((ch) => {
          const ann = state.announcements.find((a) => a.Announcement_ID === ch.Announcement_ID)
          return (
            <div key={ch.Change_ID} className="callout">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="row" style={{ gap: 8 }}>
                  <ChangeTag type={ch.Change_Type} />
                  <strong>{describeChange(ch, session.occ)}</strong>
                </div>
                {ann ? (
                  <>
                    <h3 style={{ fontSize: 16 }}>{ann.Title}</h3>
                    <p>{ann.Content}</p>
                    <p className="muted" style={{ fontSize: 13 }}>
                      Posted by {user(ann.Author_ID)?.Full_Name} · {fmtDateTime(ann.Created_At)}
                    </p>
                  </>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>
    </Modal>
  )
}

/* ---------------- Week view ---------------- */
export function WeekView({ user, title = 'Week' }) {
  const { state, today } = useStore()
  const [offset, setOffset] = useState(0)
  const [open, setOpen] = useState(null)
  const [layout, setLayout] = useState(window.innerWidth < 820 ? 'list' : 'grid')
  const weekStart = addDays(startOfWeek(today), offset * 7)
  const sessions = weekSessions(state, user, weekStart)
  const todayISO = toISODate(today)
  const changedCount = sessions.filter((s) => s.status !== 'normal').length

  return (
    <section>
      <div className="section-head" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="section-title">{title}</h2>
          <p className="muted">
            {fmtDay(toISODate(weekStart))} to {fmtDay(toISODate(addDays(weekStart, 4)))} · {sessions.length} classes
            {changedCount ? <span className="red"> · {changedCount} changed</span> : null}
          </p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <div className="segmented" role="group" aria-label="Layout">
            <button aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}>Week</button>
            <button aria-pressed={layout === 'list'} onClick={() => setLayout('list')}>List</button>
          </div>
          <button className="btn secondary small" onClick={() => setOffset((o) => o - 1)} aria-label="Previous week"><Icon name="arrowL" size={16} /></button>
          <button className="btn secondary small" onClick={() => setOffset(0)} disabled={offset === 0}>This week</button>
          <button className="btn secondary small" onClick={() => setOffset((o) => o + 1)} aria-label="Next week"><Icon name="arrowR" size={16} /></button>
        </div>
      </div>

      {layout === 'grid' ? (
        <div className="week">
          {WEEKDAYS.map((d, i) => {
            const iso = toISODate(addDays(weekStart, i))
            const daySessions = sessions.filter((s) => s.date === iso)
            return (
              <div className="week-col" key={d}>
                <h3 className={iso === todayISO ? 'today' : ''}>
                  <span>{d.slice(0, 3)}</span>
                  <span>{parseDate(iso).getDate()} {MONTHS[parseDate(iso).getMonth()]}</span>
                </h3>
                <div className="slots">
                  {daySessions.map((s) => (
                    <button key={s.key} className={`slot ${s.status}`} onClick={() => (s.changes.length ? setOpen(s) : null)} aria-label={`${s.occ.Course_Code} ${s.start} ${s.status === 'cancelled' ? 'cancelled' : s.venue}`}>
                      <span className="t">{s.start}–{s.end}</span>
                      <span className="c">{s.occ.Course_Code}</span>
                      <span className="v">{s.status === 'cancelled' ? 'Cancelled' : s.venue}</span>
                      <span><ModeTag session={s} /></span>
                    </button>
                  ))}
                  {!daySessions.length ? <span className="muted" style={{ fontSize: 13 }}>No class</span> : null}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="card">
          {sessions.length ? sessions.map((s) => <SessionRow key={s.key} s={s} onOpen={setOpen} showDate />) : <EmptyState>No classes this week.</EmptyState>}
        </div>
      )}
      <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>
        <span className="tag red" style={{ marginRight: 6 }}>Red edge</span> = changed by the lecturer. Click a changed class to see the announcement.
      </p>
      {open ? <ChangeDetail session={open} onClose={() => setOpen(null)} /> : null}
    </section>
  )
}

/* ---------------- Announcement item ---------------- */
export function AnnouncementItem({ a, query, actions }) {
  const { state } = useStore()
  const { user, occLabel, occName } = useLookup()
  const change = state.timetableChanges.find((c) => c.Announcement_ID === a.Announcement_ID)
  const deadline = state.deadlines.find((d) => d.Announcement_ID === a.Announcement_ID)
  const occ = state.occs.find((o) => o.OCC_ID === a.OCC_ID)
  return (
    <article className="ann">
      <div className="ann-meta">
        <span className={`tag ${a.Category === 'Faculty' ? 'dark' : ''}`}>{a.Category === 'Faculty' ? 'Faculty' : occLabel(a.OCC_ID)}</span>
        <span>{occName(a.OCC_ID)}</span>
        <span>·</span>
        <span>{user(a.Author_ID)?.Full_Name}</span>
        <span>·</span>
        <span title={fmtDateTime(a.Created_At)}>{timeAgo(a.Created_At)}</span>
        {a.Updated_At ? <span className="tag plain">Edited</span> : null}
      </div>
      <h3><Highlight text={a.Title} query={query} /></h3>
      <p className="body"><Highlight text={a.Content} query={query} /></p>
      {change || deadline ? (
        <div className="linked">
          {change ? (
            <span className="row" style={{ gap: 6 }}>
              <ChangeTag type={change.Change_Type} />
              <span style={{ fontSize: 14 }}>{describeChange(change, occ)} · {fmtDay(change.Affected_Date)}</span>
            </span>
          ) : null}
          {deadline ? (
            <span className="row" style={{ gap: 6 }}>
              <span className="tag amber">Deadline</span>
              <span style={{ fontSize: 14 }}>{deadline.Task_Title} · due {fmtDateTime(deadline.Extended_Due_Date || deadline.Original_Due_Date)}</span>
            </span>
          ) : null}
        </div>
      ) : null}
      {actions ? <div className="row" style={{ gap: 8 }}>{actions}</div> : null}
    </article>
  )
}

/* ---------------- Archive with search and filters (7.2) ---------------- */
export function Archive({ user }) {
  const { state } = useStore()
  const { user: findUser, occLabel } = useLookup()
  const [q, setQ] = useState('')
  const [occFilter, setOccFilter] = useState('all')
  const [lecturer, setLecturer] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [type, setType] = useState('all')

  // Students see their own OCCs plus faculty notices; staff see everything.
  const visibleOccIds = useMemo(() => {
    if (user.Role === 'Student') return state.enrolments.filter((e) => e.Student_ID === user.User_ID).map((e) => e.OCC_ID)
    if (user.Role === 'Lecturer') return state.occs.filter((o) => o.Lecturer_ID === user.User_ID).map((o) => o.OCC_ID)
    return state.occs.map((o) => o.OCC_ID)
  }, [state, user])

  const base = state.announcements.filter((a) => a.OCC_ID === null || visibleOccIds.includes(a.OCC_ID))
  const authors = [...new Set(base.map((a) => a.Author_ID))].map(findUser).filter(Boolean)

  const results = base
    .filter((a) => {
      if (occFilter === 'faculty' && a.OCC_ID !== null) return false
      if (occFilter !== 'all' && occFilter !== 'faculty' && a.OCC_ID !== Number(occFilter)) return false
      if (lecturer !== 'all' && a.Author_ID !== Number(lecturer)) return false
      const day = toISODate(new Date(a.Created_At))
      if (from && day < from) return false
      if (to && day > to) return false
      if (type === 'change' && !state.timetableChanges.some((c) => c.Announcement_ID === a.Announcement_ID)) return false
      if (type === 'deadline' && !state.deadlines.some((d) => d.Announcement_ID === a.Announcement_ID)) return false
      if (q) {
        const text = `${a.Title} ${a.Content} ${occLabel(a.OCC_ID)}`.toLowerCase()
        if (!q.toLowerCase().split(/\s+/).every((w) => text.includes(w))) return false
      }
      return true
    })
    .sort((a, b) => b.Created_At.localeCompare(a.Created_At))

  const clear = () => {
    setQ('')
    setOccFilter('all')
    setLecturer('all')
    setFrom('')
    setTo('')
    setType('all')
  }

  return (
    <>
      <div className="card card-pad">
        <div className="form" style={{ gap: 14 }}>
          <div className="field">
            <label htmlFor="q">Search announcements</label>
            <input id="q" className="input" placeholder="e.g. mid-term venue, quiz, haze" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="row">
            <div className="field">
              <label htmlFor="f-course">Course</label>
              <select id="f-course" className="input" value={occFilter} onChange={(e) => setOccFilter(e.target.value)}>
                <option value="all">All my courses</option>
                <option value="faculty">Faculty notices</option>
                {visibleOccIds.map((id) => (
                  <option key={id} value={id}>{occLabel(id)}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-lect">Posted by</label>
              <select id="f-lect" className="input" value={lecturer} onChange={(e) => setLecturer(e.target.value)}>
                <option value="all">Anyone</option>
                {authors.map((u) => (
                  <option key={u.User_ID} value={u.User_ID}>{u.Full_Name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-type">Type</label>
              <select id="f-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="all">All</option>
                <option value="change">Class changes</option>
                <option value="deadline">Deadlines</option>
              </select>
            </div>
            <div className="field" style={{ minWidth: 150 }}>
              <label htmlFor="f-from">From</label>
              <input id="f-from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="field" style={{ minWidth: 150 }}>
              <label htmlFor="f-to">To</label>
              <input id="f-to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>{results.length} announcement{results.length === 1 ? '' : 's'}</h2>
          <button className="btn link" onClick={clear}>Clear filters</button>
        </div>
        {results.length ? results.map((a) => <AnnouncementItem key={a.Announcement_ID} a={a} query={q.split(/\s+/)[0]} />) : <EmptyState>No announcement matches. Try fewer words or clear the filters.</EmptyState>}
      </section>
    </>
  )
}

/* ---------------- Deadline row ---------------- */
export function DeadlineRow({ d, actions }) {
  const { today } = useStore()
  const { occLabel, occName } = useLookup()
  const due = d.Extended_Due_Date || d.Original_Due_Date
  const left = daysUntil(due, today)
  const dt = parseDate(due)
  return (
    <div className="deadline">
      <div className={`datebox ${left <= 3 && left >= 0 ? 'soon' : ''}`}>
        <div className="m">{MONTHS[dt.getMonth()]}</div>
        <div className="d">{dt.getDate()}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span className="mono muted" style={{ fontSize: 12 }}>{occLabel(d.OCC_ID)} · {occName(d.OCC_ID)}</span>
        <strong>{d.Task_Title}</strong>
        <span style={{ fontSize: 14 }}>
          Due {fmtDateTime(due)}
          {d.Extended_Due_Date ? <span className="muted"> · was {fmtDateTime(d.Original_Due_Date)}</span> : null}
        </span>
        <span className="row" style={{ gap: 6, marginTop: 4 }}>
          <span className={`tag ${left < 0 ? 'plain' : left <= 3 ? 'red' : ''}`}>{left < 0 ? 'Past' : left === 0 ? 'Due today' : `${left} day${left === 1 ? '' : 's'} left`}</span>
          {d.Extended_Due_Date ? <span className="tag amber">Extended</span> : null}
        </span>
      </div>
      <div>{actions}</div>
    </div>
  )
}

/* ---------------- Month calendar (5.3) ---------------- */
export function MonthCalendar({ deadlines }) {
  const { today } = useStore()
  const [offset, setOffset] = useState(0)
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1)
  const gridStart = startOfWeek(first)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const todayISO = toISODate(today)
  const { occLabel } = useLookup()

  return (
    <section>
      <div className="section-head">
        <h2 className="section-title">{first.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn secondary small" onClick={() => setOffset((o) => o - 1)} aria-label="Previous month"><Icon name="arrowL" size={16} /></button>
          <button className="btn secondary small" onClick={() => setOffset(0)} disabled={offset === 0}>Today</button>
          <button className="btn secondary small" onClick={() => setOffset((o) => o + 1)} aria-label="Next month"><Icon name="arrowR" size={16} /></button>
        </div>
      </div>
      <div className="cal">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div className="dow" key={d}>{d}</div>
        ))}
        {cells.map((c) => {
          const iso = toISODate(c)
          const evs = deadlines.filter((d) => (d.Extended_Due_Date || d.Original_Due_Date).slice(0, 10) === iso)
          return (
            <div key={iso} className={`cell ${c.getMonth() !== first.getMonth() ? 'other' : ''} ${iso === todayISO ? 'today' : ''}`}>
              <span className="n">{c.getDate()}</span>
              {evs.map((d) => (
                <span key={d.Deadline_ID} className={`ev ${d.Extended_Due_Date ? 'ext' : ''}`} title={`${occLabel(d.OCC_ID)}: ${d.Task_Title}`}>
                  {d.OCC_ID ? occLabel(d.OCC_ID).split(' ')[0] : ''} {d.Task_Title}
                </span>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}
