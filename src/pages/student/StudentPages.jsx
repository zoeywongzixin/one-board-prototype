import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { Archive, DeadlineRow, MonthCalendar, WeekView } from '../../components/shared.jsx'
import { EmptyState, useLookup } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { daysUntil, fmtDateTime, timeAgo } from '../../lib/dates.js'
import { occIdsForUser } from '../../lib/schedule.js'

/** 4.1 Display timetable with class mode and venue */
export function StudentTimetable() {
  const { currentUser } = useStore()
  return (
    <Layout title="My timetable">
      <WeekView user={currentUser} title="This week" />
    </Layout>
  )
}

/** 5.3 View deadline calendar */
export function StudentDeadlines() {
  const { state, currentUser, today } = useStore()
  const myOccs = occIdsForUser(state, currentUser)
  const mine = state.deadlines.filter((d) => myOccs.includes(d.OCC_ID))
  const due = (d) => d.Extended_Due_Date || d.Original_Due_Date
  const upcoming = mine.filter((d) => daysUntil(due(d), today) >= 0).sort((a, b) => due(a).localeCompare(due(b)))
  const past = mine.filter((d) => daysUntil(due(d), today) < 0).sort((a, b) => due(b).localeCompare(due(a)))

  return (
    <Layout title="Deadline calendar">
      <MonthCalendar deadlines={mine} />
      <section className="card">
        <div className="card-head">
          <h2>Upcoming ({upcoming.length})</h2>
          <span className="muted" style={{ fontSize: 13 }}>Extended deadlines update here automatically</span>
        </div>
        {upcoming.length ? upcoming.map((d) => <DeadlineRow key={d.Deadline_ID} d={d} />) : <EmptyState>Nothing due.</EmptyState>}
      </section>
      {past.length ? (
        <section className="card">
          <div className="card-head"><h2>Past</h2></div>
          {past.map((d) => <DeadlineRow key={d.Deadline_ID} d={d} />)}
        </section>
      ) : null}
    </Layout>
  )
}

/** 7.2 Search and filter announcements */
export function StudentAnnouncements() {
  const { currentUser } = useStore()
  return (
    <Layout title="Announcements">
      <Archive user={currentUser} />
    </Layout>
  )
}

/** 6.2 Targeted alerts received by this student */
export function StudentNotifications() {
  const { state, currentUser, markRead, markAllRead } = useStore()
  const { occLabel } = useLookup()
  const mine = state.notifications.filter((n) => n.User_ID === currentUser.User_ID).sort((a, b) => b.Sent_At.localeCompare(a.Sent_At))
  const unread = mine.filter((n) => !n.Is_Read).length

  return (
    <Layout title="Alerts" actions={unread ? <button className="btn secondary" onClick={markAllRead}>Mark all as read</button> : null}>
      <p className="muted" style={{ maxWidth: 680 }}>
        You only get an alert when a class or deadline <strong>in your own OCC</strong> changes. General notices stay in the announcement feed so your alerts are not cluttered.
      </p>
      <section className="card">
        <div className="card-head">
          <h2>{unread} unread</h2>
        </div>
        {mine.length ? (
          mine.map((n) => {
            const ann = state.announcements.find((a) => a.Announcement_ID === n.Announcement_ID)
            return (
              <div key={n.Notification_ID} className={`notif ${n.Is_Read ? 'read' : 'unread'}`}>
                <span className="pip" aria-hidden="true" />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span className="msg">{n.Message}</span>
                  {ann ? <span className="muted" style={{ fontSize: 14 }}>{ann.Title}</span> : null}
                  <span className="mono muted" style={{ fontSize: 12 }} title={fmtDateTime(n.Sent_At)}>
                    {ann ? occLabel(ann.OCC_ID) + ' · ' : ''}{timeAgo(n.Sent_At)}
                  </span>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <Link className="btn secondary small" to="/student/timetable" onClick={() => markRead(n.Notification_ID)}>View timetable</Link>
                  {!n.Is_Read ? <button className="btn small" onClick={() => markRead(n.Notification_ID)}>Mark read</button> : <span className="tag plain">Read</span>}
                </div>
              </div>
            )
          })
        ) : (
          <EmptyState>No alerts yet.</EmptyState>
        )}
      </section>
    </Layout>
  )
}
