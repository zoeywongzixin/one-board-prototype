import { useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { AnnouncementItem, ChangeDetail, DeadlineRow, SessionRow } from '../../components/shared.jsx'
import { EmptyState, Icon } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { addDays, daysUntil, fmtDateLong, timeAgo, toISODate } from '../../lib/dates.js'
import { daySessions, occIdsForUser } from '../../lib/schedule.js'

// "Today" page: the daily summary students asked for in the WP5 interview.
export default function Today() {
  const { state, currentUser, today, markRead } = useStore()
  const [open, setOpen] = useState(null)
  const todayISO = toISODate(today)
  const tomorrowISO = toISODate(addDays(today, 1))
  const todays = daySessions(state, currentUser, todayISO)
  const tomorrows = daySessions(state, currentUser, tomorrowISO)
  const changedToday = todays.filter((s) => s.status !== 'normal')
  const changedTomorrow = tomorrows.filter((s) => s.status !== 'normal')
  const online = todays.filter((s) => s.mode === 'Online' && s.status !== 'cancelled').length

  const myOccs = occIdsForUser(state, currentUser)
  const upcoming = state.deadlines
    .filter((d) => myOccs.includes(d.OCC_ID))
    .filter((d) => daysUntil(d.Extended_Due_Date || d.Original_Due_Date, today) >= 0)
    .sort((a, b) => (a.Extended_Due_Date || a.Original_Due_Date).localeCompare(b.Extended_Due_Date || b.Original_Due_Date))
  const thisWeek = upcoming.filter((d) => daysUntil(d.Extended_Due_Date || d.Original_Due_Date, today) <= 7)

  const alerts = state.notifications.filter((n) => n.User_ID === currentUser.User_ID && !n.Is_Read).sort((a, b) => b.Sent_At.localeCompare(a.Sent_At))
  const latest = state.announcements
    .filter((a) => a.OCC_ID === null || myOccs.includes(a.OCC_ID))
    .sort((a, b) => b.Created_At.localeCompare(a.Created_At))
    .slice(0, 3)

  const firstName = currentUser.Full_Name.split(' ')[0]
  const live = todays.filter((s) => s.status !== 'cancelled').length

  return (
    <Layout title={`Good day, ${firstName}`}>
      {/* Daily summary */}
      <section className="card">
        <div className="grid-3">
          <div className="stat">
            <span className="eyebrow">Classes today</span>
            <span className="num">{live}</span>
            <span className="muted">{online ? `${online} online, ${live - online} physical` : 'all physical'}</span>
          </div>
          <div className="stat">
            <span className="eyebrow">Changed today &amp; tomorrow</span>
            <span className={`num ${changedToday.length + changedTomorrow.length ? 'red' : ''}`}>{changedToday.length + changedTomorrow.length}</span>
            <span className="muted">{changedToday.length + changedTomorrow.length ? 'check the red classes below' : 'no changes'}</span>
          </div>
          <div className="stat">
            <span className="eyebrow">Due in 7 days</span>
            <span className="num">{thisWeek.length}</span>
            <span className="muted">{thisWeek[0] ? `next: ${thisWeek[0].Task_Title}` : 'nothing due soon'}</span>
          </div>
        </div>
      </section>

      {alerts.length ? (
        <section className="callout red" aria-live="polite">
          <Icon name="alert" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
            <strong>{alerts.length} new alert{alerts.length > 1 ? 's' : ''} for your classes</strong>
            {alerts.slice(0, 3).map((n) => (
              <span key={n.Notification_ID} style={{ fontSize: 14 }}>
                {n.Message} <span className="muted">· {timeAgo(n.Sent_At)}</span>{' '}
                <button className="btn link" onClick={() => markRead(n.Notification_ID)}>Mark read</button>
              </span>
            ))}
            <Link to="/student/notifications" style={{ fontWeight: 600, fontSize: 14 }}>See all alerts</Link>
          </div>
        </section>
      ) : null}

      <div className="split">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section className="card">
            <div className="card-head">
              <h2>Today · {fmtDateLong(todayISO)}</h2>
              <Link to="/student/timetable" className="btn secondary small">Full week</Link>
            </div>
            {todays.length ? todays.map((s) => <SessionRow key={s.key} s={s} onOpen={setOpen} />) : <EmptyState>No classes today.</EmptyState>}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Tomorrow · {fmtDateLong(tomorrowISO)}</h2>
            </div>
            {tomorrows.length ? tomorrows.map((s) => <SessionRow key={s.key} s={s} onOpen={setOpen} />) : <EmptyState>No classes tomorrow.</EmptyState>}
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section className="card">
            <div className="card-head">
              <h2>Upcoming deadlines</h2>
              <Link to="/student/deadlines" className="btn secondary small">Calendar</Link>
            </div>
            {upcoming.length ? upcoming.slice(0, 3).map((d) => <DeadlineRow key={d.Deadline_ID} d={d} />) : <EmptyState>No upcoming deadlines.</EmptyState>}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Latest announcements</h2>
              <Link to="/student/announcements" className="btn secondary small">All</Link>
            </div>
            {latest.map((a) => (
              <AnnouncementItem key={a.Announcement_ID} a={a} />
            ))}
          </section>
        </div>
      </div>

      {open ? <ChangeDetail session={open} onClose={() => setOpen(null)} /> : null}
    </Layout>
  )
}
