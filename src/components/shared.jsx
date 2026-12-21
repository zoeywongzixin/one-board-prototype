import { Fragment, useMemo, useState } from 'react'
import { useStore } from '../store/StoreContext.jsx'
import { addDays, daysUntil, fmtDateTime, fmtDay, parseDate, startOfWeek, teachingWeekStart, timeAgo, toISODate, WEEKDAYS } from '../lib/dates.js'
import { CLASS_HOURS, describeChange, weekSessions } from '../lib/schedule.js'
import { AnimatePresence, ChangeBadge, courseColor, EmptyState, Highlight, Icon, ModeBadge, Segmented, Sheet, useLookup } from './ui.jsx'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const SHORT = { Monday: 'MON', Tuesday: 'TUE', Wednesday: 'WED', Thursday: 'THU', Friday: 'FRI' }
const hourOf = (t) => Number(t.split(':')[0])
const dayShort = (iso) => ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][parseDate(iso).getDay()]

/* ---------------- Day list row (Today page, phones) ---------------- */
export function SessionRow({ s, onOpen, showDate }) {
  const venueChanged = s.status === 'changed' && s.venue !== s.original.venue
  const timeChanged = s.status === 'changed' && s.start !== s.original.start
  return (
    <div className={`session ${s.status}`} style={{ '--c': courseColor(s.occ.Course_Code) }}>
      <div className="time">
        {showDate ? <span className="caption subtle" style={{ display: 'block', fontWeight: 500 }}>{fmtDay(s.date)}</span> : null}
        {timeChanged ? <span className="strike" style={{ fontWeight: 400, fontSize: 12, display: 'table', marginBottom: 2 }}>{s.original.start}</span> : null}
        <span className={timeChanged ? 'red' : ''}>{s.start}</span>
        <span className="end">{s.end}</span>
      </div>
      <div className="what">
        <span className="title">
          {s.status === 'cancelled' ? <span className="strike">{s.course?.Course_Name}</span> : s.course?.Course_Name}
        </span>
        <span className="meta">
          <span className="tnum">{s.occ.Course_Code} · {s.occ.OCC_Number}</span>
          <span aria-hidden="true">·</span>
          {s.status === 'cancelled' ? (
            <span className="badge red">Cancelled</span>
          ) : (
            <>
              {venueChanged ? <span className="strike">{s.original.venue}</span> : null}
              <span className={venueChanged ? 'red' : ''} style={{ fontWeight: venueChanged ? 600 : 400 }}>{s.venue}</span>
              <ModeBadge session={s} />
            </>
          )}
        </span>
      </div>
      <div>
        {s.changes.length ? (
          <button className="btn secondary small" onClick={() => onOpen?.(s)}>
            {s.status === 'cancelled' ? 'Why?' : 'Details'}
          </button>
        ) : null}
      </div>
    </div>
  )
}

/** Sheet showing the announcement behind a timetable change. */
export function ChangeDetail({ session, onClose }) {
  const { state } = useStore()
  const { user } = useLookup()
  return (
    <Sheet title={`${session.occ.Course_Code} · ${fmtDay(session.date)}`} onClose={onClose}>
      <div className="form">
        {session.changes.map((ch) => {
          const ann = state.announcements.find((a) => a.Announcement_ID === ch.Announcement_ID)
          return (
            <div key={ch.Change_ID} className="form" style={{ gap: 8 }}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <ChangeBadge type={ch.Change_Type} />
                <strong>{describeChange(ch, session.occ)}</strong>
              </div>
              {ann ? (
                <div className="callout">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <h3 className="headline">{ann.Title}</h3>
                    <p className="muted">{ann.Content}</p>
                    <p className="footnote subtle">{user(ann.Author_ID)?.Full_Name} · {fmtDateTime(ann.Created_At)}{ann.Source === 'SPeCTRUM' ? ' · posted in SPeCTRUM' : ''}</p>
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}

/* ---------------- Week timetable, laid out like the WP1 slide ---------------- */
function ClassBlock({ s, ghost, onOpen }) {
  const label = `${s.occ.Course_Code} · `
  const clickable = s.changes.length > 0
  const style = { '--c': courseColor(s.occ.Course_Code) }
  const Tag = clickable ? 'button' : 'div'
  const props = clickable ? { type: 'button', onClick: () => onOpen(s), 'aria-label': `${s.occ.Course_Code}: ${s.changes.map((c) => describeChange(c, s.occ)).join(', ')}. Show details.` } : {}

  if (ghost) {
    // The original slot of a class that moved to another time.
    return (
      <Tag className="tt-class cancelled clickable" style={style} {...props}>
        <span className="code"><span className="strike">{label}{s.original.venue}</span></span>
        <span className="t red">Moved to {s.start}</span>
      </Tag>
    )
  }
  const venueChanged = s.status === 'changed' && s.venue !== s.original.venue
  return (
    <Tag className={`tt-class ${s.status} ${clickable ? 'clickable' : ''}`} style={style} {...props}>
      {s.status === 'cancelled' ? (
        <>
          <span className="code"><span className="strike">{label}{s.venue}</span></span>
          <span className="stamp">Cancelled</span>
        </>
      ) : venueChanged ? (
        <>
          <span className="code"><span className="strike">{label}{s.original.venue}</span></span>
          <span className="new">{s.occ.Course_Code} · {s.mode === 'Online' ? 'Online' : s.venue}</span>
        </>
      ) : (
        <>
          <span className="code">{label}<span style={{ fontWeight: 400 }} className="muted">{s.venue}</span></span>
          {s.status === 'changed' ? <span className="new">New time</span> : null}
        </>
      )}
      <span className="t">{s.start}–{s.end}</span>
    </Tag>
  )
}

export function WeekView({ user, title = 'This week' }) {
  const { state, today } = useStore()
  const [offset, setOffset] = useState(0)
  const [open, setOpen] = useState(null)
  const [layout, setLayout] = useState(() => (window.innerWidth < 820 ? 'list' : 'grid'))
  const weekStart = addDays(teachingWeekStart(today), offset * 7)
  const sessions = weekSessions(state, user, weekStart)
  const todayISO = toISODate(today)
  const changed = sessions.filter((s) => s.status !== 'normal')

  // Hour rows: from the earliest to the latest class this week (08:00–18:00 by default).
  const starts = sessions.flatMap((s) => [hourOf(s.start), hourOf(s.original.start)])
  const firstHour = Math.min(8, ...starts)
  const lastHour = Math.max(17, ...starts.map((h) => h + CLASS_HOURS - 1))
  const hours = Array.from({ length: lastHour - firstHour + 1 }, (_, i) => firstHour + i)
  const row = (h) => h - firstHour + 2 // row 1 is the day header

  return (
    <section>
      <div className="section-head">
        <div>
          <h2 className="section-title">{offset === 0 ? (today.getDay() % 6 === 0 ? 'Coming week' : title) : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : 'Week of'}</h2>
          <p className="footnote muted">
            {fmtDay(toISODate(weekStart))} – {fmtDay(toISODate(addDays(weekStart, 4)))} · {sessions.length} classes
            {changed.length ? <span className="red"> · {changed.length} changed</span> : null}
          </p>
        </div>
        <div className="tt-toolbar">
          <Segmented label="Layout" value={layout} onChange={setLayout} options={[{ value: 'grid', label: 'Week' }, { value: 'list', label: 'List' }]} />
          <button className="icon-btn" onClick={() => setOffset((o) => o - 1)} aria-label="Previous week"><Icon name="chevL" /></button>
          <button className="btn secondary small" onClick={() => setOffset(0)} disabled={offset === 0}>Today</button>
          <button className="icon-btn" onClick={() => setOffset((o) => o + 1)} aria-label="Next week"><Icon name="chevR" /></button>
        </div>
      </div>

      {layout === 'grid' ? (
        <div className="tt" style={{ gridTemplateRows: `auto repeat(${hours.length}, minmax(58px, auto))` }} role="table" aria-label="Weekly timetable">
          <div className="tt-corner" style={{ gridRow: 1, gridColumn: 1 }} />
          {WEEKDAYS.map((d, i) => {
            const iso = toISODate(addDays(weekStart, i))
            return (
              <div key={d} className={`tt-head ${iso === todayISO ? 'today' : ''}`} style={{ gridRow: 1, gridColumn: i + 2 }} role="columnheader">
                {SHORT[d]} <span className="d">{parseDate(iso).getDate()}</span>
              </div>
            )
          })}
          {hours.map((h, r) => (
            <div key={`t${h}`} className={`tt-time ${r === 0 ? 'first' : ''}`} style={{ gridRow: row(h), gridColumn: 1 }}>
              {String(h).padStart(2, '0')}:00
            </div>
          ))}
          {hours.map((h, r) =>
            WEEKDAYS.map((d, i) => (
              <div key={`c${h}${d}`} className={`tt-cell ${r === 0 ? 'first' : ''} ${toISODate(addDays(weekStart, i)) === todayISO ? 'today' : ''}`} style={{ gridRow: row(h), gridColumn: i + 2 }} />
            )),
          )}
          {sessions.map((s) => {
            const col = WEEKDAYS.findIndex((_, i) => toISODate(addDays(weekStart, i)) === s.date) + 2
            const moved = s.status === 'changed' && s.start !== s.original.start
            return [
              moved ? (
                <div key={`${s.key}-ghost`} style={{ gridColumn: col, gridRow: `${row(hourOf(s.original.start))} / span ${CLASS_HOURS}`, display: 'flex', flexDirection: 'column', zIndex: 1 }}>
                  <ClassBlock s={s} ghost onOpen={setOpen} />
                </div>
              ) : null,
              <div key={s.key} style={{ gridColumn: col, gridRow: `${row(hourOf(s.start))} / span ${CLASS_HOURS}`, display: 'flex', flexDirection: 'column', zIndex: 2 }}>
                <ClassBlock s={s} onOpen={setOpen} />
              </div>,
            ]
          })}
        </div>
      ) : (
        <div className="card">
          {sessions.length ? sessions.map((s, i) => (
            <Fragment key={s.key}>
              {i === 0 || sessions[i - 1].date !== s.date ? <div className={`day-head ${s.date === todayISO ? 'today' : ''}`}>{s.date === todayISO ? 'Today · ' : ''}{fmtDay(s.date)}</div> : null}
              <SessionRow s={s} onOpen={setOpen} />
            </Fragment>
          )) : <EmptyState>No classes this week.</EmptyState>}
        </div>
      )}

      {/* What changed this week, written as a before/after log like the WP1 slide */}
      {changed.length ? (
        <div className="diff" style={{ marginTop: 14 }} aria-label="Changes this week">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="headline">Changes this week</span>
            <span className="footnote subtle">Select a change for the lecturer’s note</span>
          </div>
          {changed.map((s) => (
            <div key={s.key} className="diff-pair">
              <div className="diff-line minus">
                <span>−</span>
                <span className="txt">{dayShort(s.date)} {s.original.start}  {s.occ.Course_Code}  {s.original.venue}</span>
              </div>
              <div className="diff-line plus">
                <span>+</span>
                <span>
                  {dayShort(s.date)} {s.start}  {s.occ.Course_Code}  {s.status === 'cancelled' ? 'CANCELLED' : s.mode === 'Online' ? 'ONLINE' : s.venue}
                </span>
                <button className="btn plain small" onClick={() => setOpen(s)}>Why?</button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <AnimatePresence>{open ? <ChangeDetail key="detail" session={open} onClose={() => setOpen(null)} /> : null}</AnimatePresence>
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
        {a.Category === 'Faculty' ? <span className="badge dark">Faculty</span> : <span className="badge" style={{ background: `color-mix(in srgb, ${courseColor(occ?.Course_Code)} 13%, white)`, color: 'var(--label)' }}>{occLabel(a.OCC_ID)}</span>}
        <span className="occ-name">{occName(a.OCC_ID)}</span>
        <span aria-hidden="true" className="occ-name">·</span>
        <span title={fmtDateTime(a.Created_At)}>{timeAgo(a.Created_At)}</span>
        {a.Source === 'SPeCTRUM' ? <span className="badge indigo">via SPeCTRUM</span> : null}
        {a.Updated_At ? <span className="badge">Edited</span> : null}
      </div>
      <h3><Highlight text={a.Title} query={query} /></h3>
      <p className="body"><Highlight text={a.Content} query={query} /></p>
      {change || deadline ? (
        <div className="linked">
          {change ? (
            <>
              <ChangeBadge type={change.Change_Type} />
              <span>{describeChange(change, occ)} · {fmtDay(change.Affected_Date)}</span>
            </>
          ) : null}
          {deadline ? (
            <>
              <span className="badge orange">Deadline</span>
              <span>{deadline.Task_Title} · {fmtDateTime(deadline.Extended_Due_Date || deadline.Original_Due_Date)}</span>
            </>
          ) : null}
        </div>
      ) : null}
      <span className="footnote subtle">{user(a.Author_ID)?.Full_Name}</span>
      {actions ? <div className="row" style={{ gap: 8, marginTop: 4 }}>{actions}</div> : null}
    </article>
  )
}

/* ---------------- Archive with search and filters (FDD 7.2) ---------------- */
export function Archive({ user }) {
  const { state } = useStore()
  const { user: findUser, occLabel } = useLookup()
  const [q, setQ] = useState('')
  const [occFilter, setOccFilter] = useState('all')
  const [lecturer, setLecturer] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [type, setType] = useState('all')
  const [moreOpen, setMoreOpen] = useState(false)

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

  const filtered = occFilter !== 'all' || lecturer !== 'all' || from || to || type !== 'all' || q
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
      <div className="card card-pad form" style={{ gap: 14 }}>
        <div className="field">
          <label htmlFor="q" className="sr-only">Search announcements</label>
          <input id="q" className="input" type="search" placeholder="Search announcements, e.g. mid-term venue" value={q} onChange={(e) => setQ(e.target.value)} style={{ minHeight: 44, fontSize: 16 }} />
        </div>
        <div className="filter-line">
          <Segmented label="Type" value={type} onChange={setType} options={[{ value: 'all', label: 'All' }, { value: 'change', label: 'Class changes' }, { value: 'deadline', label: 'Deadlines' }]} />
          <button type="button" className="btn plain small filters-toggle" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}>{moreOpen ? 'Fewer filters' : 'More filters'}</button>
        </div>
        <div className={`row more-filters ${moreOpen ? 'open' : ''}`}>
          <div className="field">
            <label htmlFor="f-course">Course</label>
            <select id="f-course" className="input" value={occFilter} onChange={(e) => setOccFilter(e.target.value)}>
              <option value="all">All my courses</option>
              <option value="faculty">Faculty notices</option>
              {visibleOccIds.map((id) => <option key={id} value={id}>{occLabel(id)}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="f-lect">Posted by</label>
            <select id="f-lect" className="input" value={lecturer} onChange={(e) => setLecturer(e.target.value)}>
              <option value="all">Anyone</option>
              {authors.map((u) => <option key={u.User_ID} value={u.User_ID}>{u.Full_Name}</option>)}
            </select>
          </div>
          <div className="field" style={{ minWidth: 140 }}>
            <label htmlFor="f-from">From</label>
            <input id="f-from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field" style={{ minWidth: 140 }}>
            <label htmlFor="f-to">To</label>
            <input id="f-to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>{results.length} announcement{results.length === 1 ? '' : 's'}</h2>
          {filtered ? <button className="btn plain small" onClick={clear}>Clear filters</button> : null}
        </div>
        {results.length ? results.map((a) => <AnnouncementItem key={a.Announcement_ID} a={a} query={q.split(/\s+/)[0]} />) : <EmptyState>No announcement matches. Try fewer words or clear the filters.</EmptyState>}
      </section>
    </>
  )
}

/* ---------------- Deadline row ---------------- */
export function DeadlineRow({ d, actions }) {
  const { today } = useStore()
  const { occLabel, occName, occ } = useLookup()
  const due = d.Extended_Due_Date || d.Original_Due_Date
  const left = daysUntil(due, today)
  const dt = parseDate(due)
  return (
    <div className="deadline">
      <div className={`datebox ${left <= 3 && left >= 0 ? 'soon' : ''}`} aria-hidden="true">
        <div className="m">{MONTHS[dt.getMonth()]}</div>
        <div className="d">{dt.getDate()}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <strong>{d.Task_Title}</strong>
        <span className="footnote muted">
          <span style={{ color: courseColor(occ(d.OCC_ID)?.Course_Code) }}>●</span> {occLabel(d.OCC_ID)} · {occName(d.OCC_ID)}
        </span>
        <span className="footnote">
          Due {fmtDateTime(due)}
          {d.Extended_Due_Date ? <span className="subtle"> · was {fmtDateTime(d.Original_Due_Date)}</span> : null}
        </span>
        <span className="row" style={{ gap: 6, marginTop: 4 }}>
          <span className={`badge ${left < 0 ? '' : left <= 3 ? 'red' : ''}`}>{left < 0 ? 'Past' : left === 0 ? 'Due today' : `${left} day${left === 1 ? '' : 's'} left`}</span>
          {d.Extended_Due_Date ? <span className="badge orange">Extended</span> : null}
        </span>
      </div>
      <div>{actions}</div>
    </div>
  )
}

/* ---------------- Month calendar (FDD 5.3) ---------------- */
export function MonthCalendar({ deadlines }) {
  const { today } = useStore()
  const { occ, occLabel } = useLookup()
  const [offset, setOffset] = useState(0)
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1)
  const gridStart = startOfWeek(first)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const todayISO = toISODate(today)

  return (
    <section>
      <div className="section-head">
        <h2 className="section-title">{first.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</h2>
        <div className="tt-toolbar">
          <button className="icon-btn" onClick={() => setOffset((o) => o - 1)} aria-label="Previous month"><Icon name="chevL" /></button>
          <button className="btn secondary small" onClick={() => setOffset(0)} disabled={offset === 0}>Today</button>
          <button className="icon-btn" onClick={() => setOffset((o) => o + 1)} aria-label="Next month"><Icon name="chevR" /></button>
        </div>
      </div>
      <div className="cal">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div className="dow" key={d}>{d}</div>)}
        {cells.map((c) => {
          const iso = toISODate(c)
          const evs = deadlines.filter((d) => (d.Extended_Due_Date || d.Original_Due_Date).slice(0, 10) === iso)
          return (
            <div key={iso} className={`cell ${c.getMonth() !== first.getMonth() ? 'other' : ''} ${iso === todayISO ? 'today' : ''}`}>
              <span className="n">{c.getDate()}</span>
              {evs.map((d) => (
                <span key={d.Deadline_ID} className="ev" style={{ '--c': courseColor(occ(d.OCC_ID)?.Course_Code) }} title={`${occLabel(d.OCC_ID)}: ${d.Task_Title}`}>
                  {d.Task_Title}
                </span>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}
