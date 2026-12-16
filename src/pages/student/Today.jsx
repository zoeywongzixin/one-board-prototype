import { useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { AnnouncementItem, ChangeDetail, DeadlineRow, SessionRow } from '../../components/shared.jsx'
import { AnimatePresence, Card, EmptyState, Icon } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { addDays, daysUntil, fmtDateLong, timeAgo, toISODate } from '../../lib/dates.js'
import { daySessions, occIdsForUser } from '../../lib/schedule.js'

// The daily summary students asked for in the WP5 interview.
export default function Today() {
  const { state, currentUser, today, markRead } = useStore()
  const [open, setOpen] = useState(null)
  const todayISO = toISODate(today)
  const tomorrowISO = toISODate(addDays(today, 1))
  const todays = daySessions(state, currentUser, todayISO)
  const tomorrows = daySessions(state, currentUser, tomorrowISO)
  const changes = [...todays, ...tomorrows].filter((s) => s.status !== 'normal').length
  const live = todays.filter((s) => s.status !== 'cancelled')
  const online = live.filter((s) => s.mode === 'Online').length

  const myOccs = occIdsForUser(state, currentUser)
  const due = (d) => d.Extended_Due_Date || d.Original_Due_Date
  const upcoming = state.deadlines.filter((d) => myOccs.includes(d.OCC_ID) && daysUntil(due(d), today) >= 0).sort((a, b) => due(a).localeCompare(due(b)))
  const thisWeek = upcoming.filter((d) => daysUntil(due(d), today) <= 7)

  const alerts = state.notifications.filter((n) => n.User_ID === currentUser.User_ID && !n.Is_Read).sort((a, b) => b.Sent_At.localeCompare(a.Sent_At))
  const latest = state.announcements.filter((a) => a.OCC_ID === null || myOccs.includes(a.OCC_ID)).sort((a, b) => b.Created_At.localeCompare(a.Created_At)).slice(0, 3)

  const firstName = currentUser.Full_Name.split(' ')[0]

  return (
    <Layout title={`Good day, ${firstName}`}>
      <div className="stats">
        <div className="stat">
          <span className="label">Classes today</span>
          <span className="num">{live.length}</span>
          <span className="sub">{live.length ? (online ? `${online} online · ${live.length - online} in person` : 'all in person') : 'free day'}</span>
        </div>
        <div className="stat">
          <span className="label">Changes</span>
          <span className={`num ${changes ? 'red' : ''}`}>{changes}</span>
          <span className="sub">today and tomorrow</span>
        </div>
        <div className="stat">
          <span className="label">Due this week</span>
          <span className="num">{thisWeek.length}</span>
          <span className="sub">{thisWeek[0] ? `next: ${thisWeek[0].Task_Title}` : 'nothing due'}</span>
        </div>
      </div>

      {alerts.length ? (
        <section className="callout red" aria-live="polite">
          <Icon name="bell" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
            <strong>{alerts.length} new alert{alerts.length > 1 ? 's' : ''} for your classes</strong>
            {alerts.slice(0, 3).map((n) => (
              <span key={n.Notification_ID} className="footnote" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}>
                <span>{n.Message}</span>
                <span className="subtle">{timeAgo(n.Sent_At)}</span>
                <button className="btn plain small" onClick={() => markRead(n.Notification_ID)}>Mark as read</button>
              </span>
            ))}
            <Link to="/student/notifications" className="footnote" style={{ fontWeight: 600 }}>All alerts</Link>
          </div>
        </section>
      ) : null}

      <div className="split">
        <div className="stack">
          <Card title={`Today · ${fmtDateLong(todayISO)}`} action={<Link to="/student/timetable" className="btn secondary small">Week</Link>}>
            {todays.length ? todays.map((s) => <SessionRow key={s.key} s={s} onOpen={setOpen} />) : <EmptyState>No classes today.</EmptyState>}
          </Card>
          <Card title={`Tomorrow · ${fmtDateLong(tomorrowISO)}`}>
            {tomorrows.length ? tomorrows.map((s) => <SessionRow key={s.key} s={s} onOpen={setOpen} />) : <EmptyState>No classes tomorrow.</EmptyState>}
          </Card>
        </div>
        <div className="stack">
          <Card title="Coming up" action={<Link to="/student/deadlines" className="btn secondary small">Calendar</Link>}>
            {upcoming.length ? upcoming.slice(0, 3).map((d) => <DeadlineRow key={d.Deadline_ID} d={d} />) : <EmptyState>No upcoming deadlines.</EmptyState>}
          </Card>
          <Card title="Latest announcements" action={<Link to="/student/announcements" className="btn secondary small">All</Link>}>
            {latest.map((a) => <AnnouncementItem key={a.Announcement_ID} a={a} />)}
          </Card>
        </div>
      </div>

      <AnimatePresence>{open ? <ChangeDetail key="d" session={open} onClose={() => setOpen(null)} /> : null}</AnimatePresence>
    </Layout>
  )
}
