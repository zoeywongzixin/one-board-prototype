import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { WeekView } from '../../components/shared.jsx'
import { Icon } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { addDays, daysUntil, fmtDay, toISODate } from '../../lib/dates.js'
import { daySessions, occIdsForUser } from '../../lib/schedule.js'

/**
 * Student home: the timetable itself, with one short line on top that answers
 * "what do I need to know right now?" (next class, any change, next deadline).
 */
export default function StudentHome() {
  const { state, currentUser, today } = useStore()
  const todayISO = toISODate(today)
  const soon = [...daySessions(state, currentUser, todayISO), ...daySessions(state, currentUser, toISODate(addDays(today, 1)))]
  const change = soon.find((s) => s.status !== 'normal')
  // Next class: the first one still to come in the next 7 days (skips weekends and cancelled classes).
  const nowHM = new Date().toTimeString().slice(0, 5)
  let next = null
  for (let i = 0; i < 8 && !next; i++) {
    const iso = toISODate(addDays(today, i))
    next = daySessions(state, currentUser, iso).find((s) => s.status !== 'cancelled' && (i > 0 || s.start >= nowHM)) || null
  }
  const dayWord = (iso) => (iso === todayISO ? 'today' : iso === toISODate(addDays(today, 1)) ? 'tomorrow' : fmtDay(iso).split(' ')[0])

  const myOccs = occIdsForUser(state, currentUser)
  const due = (d) => d.Extended_Due_Date || d.Original_Due_Date
  const nextDeadline = state.deadlines.filter((d) => myOccs.includes(d.OCC_ID) && daysUntil(due(d), today) >= 0).sort((a, b) => due(a).localeCompare(due(b)))[0]
  const unread = state.notifications.filter((n) => n.User_ID === currentUser.User_ID && !n.Is_Read).length
  const left = nextDeadline ? daysUntil(due(nextDeadline), today) : null

  const when = (s) => (s.date === todayISO ? 'Today' : 'Tomorrow')
  const what = (s) => (s.status === 'cancelled' ? 'is cancelled' : s.mode === 'Online' ? 'is online' : s.start !== s.original.start ? `moved to ${s.start}` : `moved to ${s.venue}`)

  return (
    <Layout title={`Hi, ${currentUser.Full_Name.split(' ')[0]}`}>
      <div className="glance">
        {change ? (
          <Link to="/student/notifications" className="glance-item red">
            <Icon name="alert" />
            <span><strong>{when(change)}: {change.occ.Course_Code} {what(change)}</strong></span>
          </Link>
        ) : null}
        <div className="glance-item">
          <Icon name="today" />
          <span>{next ? <>Next class <strong>{next.occ.Course_Code}</strong> {dayWord(next.date)} at {next.start}, {next.venue}</> : 'No classes in the next 7 days'}</span>
        </div>
        {nextDeadline ? (
          <Link to="/student/deadlines" className={`glance-item ${left <= 1 ? 'red' : ''}`}>
            <Icon name="deadline" />
            <span><strong>{nextDeadline.Task_Title}</strong> due {left === 0 ? 'today' : left === 1 ? 'tomorrow' : `in ${left} days`}</span>
          </Link>
        ) : null}
        {unread ? (
          <Link to="/student/notifications" className="glance-item">
            <Icon name="bell" />
            <span><strong>{unread}</strong> new alert{unread > 1 ? 's' : ''}</span>
          </Link>
        ) : null}
      </div>
      <WeekView user={currentUser} />
    </Layout>
  )
}
