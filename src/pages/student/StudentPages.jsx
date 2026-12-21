import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { Archive, DeadlineRow, MonthCalendar } from '../../components/shared.jsx'
import { Card, EmptyState, useLookup } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { daysUntil, fmtDateTime, timeAgo } from '../../lib/dates.js'
import { occIdsForUser } from '../../lib/schedule.js'

/** FDD 5.3 View deadline calendar */
export function StudentDeadlines() {
  const { state, currentUser, today } = useStore()
  const myOccs = occIdsForUser(state, currentUser)
  const mine = state.deadlines.filter((d) => myOccs.includes(d.OCC_ID))
  const due = (d) => d.Extended_Due_Date || d.Original_Due_Date
  const upcoming = mine.filter((d) => daysUntil(due(d), today) >= 0).sort((a, b) => due(a).localeCompare(due(b)))
  const past = mine.filter((d) => daysUntil(due(d), today) < 0).sort((a, b) => due(b).localeCompare(due(a)))

  return (
    <Layout title="Deadlines">
      <MonthCalendar deadlines={mine} />
      <Card title={`Upcoming · ${upcoming.length}`} action={<span className="footnote subtle">Extensions update here by themselves</span>}>
        {upcoming.length ? upcoming.map((d) => <DeadlineRow key={d.Deadline_ID} d={d} />) : <EmptyState>Nothing due.</EmptyState>}
      </Card>
      {past.length ? <Card title="Past">{past.map((d) => <DeadlineRow key={d.Deadline_ID} d={d} />)}</Card> : null}
    </Layout>
  )
}

/** FDD 7.2 Search and filter announcements */
export function StudentAnnouncements() {
  const { currentUser } = useStore()
  return (
    <Layout title="Announcements">
      <Archive user={currentUser} />
    </Layout>
  )
}

/** FDD 6.2 Targeted alerts received by this student */
export function StudentNotifications() {
  const { state, currentUser, markRead, markAllRead, today } = useStore()
  const { occLabel } = useLookup()
  const mine = state.notifications.filter((n) => n.User_ID === currentUser.User_ID).sort((a, b) => b.Sent_At.localeCompare(a.Sent_At))
  const unread = mine.filter((n) => !n.Is_Read).length
  // Reminder one day before: deadlines in my OCCs due today or tomorrow (from user testing feedback).
  const myOccs = occIdsForUser(state, currentUser)
  const dueOf = (d) => d.Extended_Due_Date || d.Original_Due_Date
  const reminders = state.deadlines
    .filter((d) => myOccs.includes(d.OCC_ID) && daysUntil(dueOf(d), today) >= 0 && daysUntil(dueOf(d), today) <= 1)
    .sort((a, b) => dueOf(a).localeCompare(dueOf(b)))

  return (
    <Layout title="Alerts" actions={unread ? <button className="btn secondary" onClick={markAllRead}>Mark all as read</button> : null}>
      <p className="muted" style={{ maxWidth: 640 }}>
        You get an alert only when a class or deadline in <strong>your own OCC</strong> changes. General notices stay in Announcements, so alerts stay short.
      </p>
      {reminders.length ? (
        <Card title="Due soon">
          {reminders.map((d) => (
            <div key={d.Deadline_ID} className="notif unread reminder">
              <span className="pip" aria-hidden="true" />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span className="msg">{d.Task_Title} is due {daysUntil(dueOf(d), today) === 0 ? 'today' : 'tomorrow'}</span>
                <span className="footnote subtle">{occLabel(d.OCC_ID)} · {fmtDateTime(dueOf(d))}</span>
              </div>
              <Link className="btn secondary small" to="/student/deadlines">Deadlines</Link>
            </div>
          ))}
        </Card>
      ) : null}
      <Card title={unread ? `${unread} unread` : 'All caught up'}>
        {mine.length ? (
          mine.map((n) => {
            const ann = state.announcements.find((a) => a.Announcement_ID === n.Announcement_ID)
            return (
              <div key={n.Notification_ID} className={`notif ${n.Is_Read ? 'read' : 'unread'}`}>
                <span className="pip" aria-label={n.Is_Read ? 'Read' : 'Unread'} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span className="msg">{n.Message}</span>
                  {ann ? <span className="footnote muted">{ann.Title}</span> : null}
                  <span className="footnote subtle" title={fmtDateTime(n.Sent_At)}>{ann ? `${occLabel(ann.OCC_ID)} · ` : ''}{timeAgo(n.Sent_At)}</span>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <Link className="btn secondary small" to="/student" onClick={() => markRead(n.Notification_ID)}>Timetable</Link>
                  {!n.Is_Read ? <button className="btn plain small" onClick={() => markRead(n.Notification_ID)}>Mark as read</button> : null}
                </div>
              </div>
            )
          })
        ) : (
          <EmptyState>No alerts yet.</EmptyState>
        )}
      </Card>
    </Layout>
  )
}
