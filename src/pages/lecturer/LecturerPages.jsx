import { useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { AnnouncementItem, Archive, ChangeDetail, DeadlineRow, SessionRow, WeekView } from '../../components/shared.jsx'
import { AnimatePresence, Card, EmptyState, Icon, Sheet, courseColor, useLookup } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { addDays, daysUntil, toISODate } from '../../lib/dates.js'
import { affectedStudents, daySessions } from '../../lib/schedule.js'

/** Lecturer home: the next 7 days of teaching, and one-tap actions per class. */
export function LecturerOverview() {
  const { state, currentUser, today } = useStore()
  const { course } = useLookup()
  const [open, setOpen] = useState(null)
  const myOccs = state.occs.filter((o) => o.Lecturer_ID === currentUser.User_ID)
  const upcoming = [0, 1, 2, 3, 4, 5, 6].flatMap((n) => daySessions(state, currentUser, toISODate(addDays(today, n))))
  const posts = state.announcements.filter((a) => a.Author_ID === currentUser.User_ID)
  const activeDeadlines = state.deadlines.filter((d) => myOccs.some((o) => o.OCC_ID === d.OCC_ID) && daysUntil(d.Extended_Due_Date || d.Original_Due_Date, today) >= 0)
  const name = currentUser.Full_Name.replace(/^(Assoc\. Prof\. )?Dr\. /, '').split(' ')[0]

  return (
    <Layout title={`Hello, Dr. ${name}`} actions={<Link to="/lecturer/post" className="btn"><Icon name="plus" size={16} />Post an update</Link>}>
      <div className="stats">
        <div className="stat">
          <span className="label">My classes</span>
          <span className="num">{myOccs.length}</span>
          <span className="sub">{myOccs.reduce((n, o) => n + affectedStudents(state, o.OCC_ID).length, 0)} students</span>
        </div>
        <div className="stat">
          <span className="label">Posted</span>
          <span className="num">{posts.length}</span>
          <span className="sub">each posted once, not four times</span>
        </div>
        <div className="stat">
          <span className="label">Open deadlines</span>
          <span className="num">{activeDeadlines.length}</span>
          <span className="sub">on student calendars</span>
        </div>
      </div>

      <div className="split">
        <Card title="Teaching in the next 7 days" action={<Link to="/lecturer/timetable" className="btn secondary small">Week</Link>}>
          {upcoming.length ? upcoming.map((s) => <SessionRow key={s.key} s={s} onOpen={setOpen} showDate />) : <EmptyState>No classes in the next 7 days.</EmptyState>}
        </Card>
        <Card title="Change a class">
          {myOccs.map((o) => (
            <div key={o.OCC_ID} className="row-item" style={{ alignItems: 'center' }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: courseColor(o.Course_Code), flex: 'none' }} aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="headline">{o.Course_Code} {o.OCC_Number}</div>
                <div className="footnote muted">{course(o.Course_Code)?.Course_Name} · {o.Default_Day.slice(0, 3)} {o.Default_Time} · {o.Default_Venue}</div>
              </div>
              <Link className="btn secondary small" to={`/lecturer/post?occ=${o.OCC_ID}&change=1`}>Change</Link>
            </div>
          ))}
          <div className="row-item"><Link className="btn plain" to="/lecturer/post?deadline=1"><Icon name="plus" size={16} />Add a deadline</Link></div>
        </Card>
      </div>
      <AnimatePresence>{open ? <ChangeDetail key="d" session={open} onClose={() => setOpen(null)} /> : null}</AnimatePresence>
    </Layout>
  )
}

/** FDD 3.4 Edit or delete own announcements */
export function MyAnnouncements() {
  const { state, currentUser, editAnnouncement, deleteAnnouncement, showToast } = useStore()
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const mine = state.announcements.filter((a) => a.Author_ID === currentUser.User_ID).sort((a, b) => b.Created_At.localeCompare(a.Created_At))

  return (
    <Layout title="My announcements" actions={<Link to="/lecturer/post" className="btn"><Icon name="plus" size={16} />New</Link>}>
      <Card title={`${mine.length} posted`}>
        {mine.length ? (
          mine.map((a) => (
            <AnnouncementItem
              key={a.Announcement_ID}
              a={a}
              actions={
                <>
                  <button className="btn secondary small" onClick={() => setEditing(a)}>Edit</button>
                  <button className="btn danger small" onClick={() => setDeleting(a)}>Delete</button>
                </>
              }
            />
          ))
        ) : (
          <EmptyState>You haven’t posted anything yet.</EmptyState>
        )}
      </Card>
      <AnimatePresence>
        {editing ? (
          <EditAnnouncement
            key="edit"
            a={editing}
            onClose={() => setEditing(null)}
            onSave={async (data) => {
              await editAnnouncement(editing.Announcement_ID, data)
              setEditing(null)
              showToast('Saved · students were told about the update')
            }}
          />
        ) : null}
        {deleting ? (
          <Sheet
            key="del"
            title="Delete this announcement?"
            onClose={() => setDeleting(null)}
            footer={
              <>
                <button className="btn secondary" onClick={() => setDeleting(null)}>Keep it</button>
                <button
                  className="btn"
                  style={{ background: 'var(--red)' }}
                  onClick={async () => {
                    await deleteAnnouncement(deleting.Announcement_ID)
                    setDeleting(null)
                    showToast('Deleted · linked timetable and calendar entries removed')
                  }}
                >
                  Delete
                </button>
              </>
            }
          >
            <p><strong>{deleting.Title}</strong></p>
            <p className="muted" style={{ marginTop: 8 }}>Any class change or deadline posted with it is also removed from students’ timetables and calendars. This can’t be undone.</p>
          </Sheet>
        ) : null}
      </AnimatePresence>
    </Layout>
  )
}

function EditAnnouncement({ a, onClose, onSave }) {
  const { state } = useStore()
  const change = state.timetableChanges.find((c) => c.Announcement_ID === a.Announcement_ID)
  const deadline = state.deadlines.find((d) => d.Announcement_ID === a.Announcement_ID)
  const [title, setTitle] = useState(a.Title)
  const [content, setContent] = useState(a.Content)
  const [venue, setVenue] = useState(change?.New_Venue || '')
  const [time, setTime] = useState(change?.New_Time || '')
  const [task, setTask] = useState(deadline?.Task_Title || '')
  const [due, setDue] = useState(deadline?.Original_Due_Date?.slice(0, 10) || '')
  const [dueTime, setDueTime] = useState(deadline?.Original_Due_Date?.slice(11, 16) || '23:59')

  const save = () =>
    onSave({
      title,
      content,
      change: change ? { New_Venue: change.Change_Type === 'Room' ? venue : change.New_Venue, New_Time: change.Change_Type === 'Reschedule' ? time : change.New_Time } : null,
      deadline: deadline ? { Task_Title: task, Due_Date: `${due}T${dueTime}` } : null,
    })

  return (
    <Sheet title="Edit announcement" onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" onClick={save}>Save</button></>}>
      <div className="form">
        <div className="field"><label htmlFor="e-title">Title</label><input id="e-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="field"><label htmlFor="e-content">Message</label><textarea id="e-content" className="input" value={content} onChange={(e) => setContent(e.target.value)} /></div>
        {change?.Change_Type === 'Room' ? (
          <div className="field">
            <label htmlFor="e-venue">New room</label>
            <input id="e-venue" className="input" value={venue} onChange={(e) => setVenue(e.target.value)} />
            <span className="hint">Students’ timetables are corrected when you save.</span>
          </div>
        ) : null}
        {change?.Change_Type === 'Reschedule' ? (
          <div className="field"><label htmlFor="e-time">New start time</label><input id="e-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} /></div>
        ) : null}
        {deadline ? (
          <>
            <div className="field"><label htmlFor="e-task">Deadline task</label><input id="e-task" className="input" value={task} onChange={(e) => setTask(e.target.value)} /></div>
            <div className="row">
              <div className="field"><label htmlFor="e-due">Due date</label><input id="e-due" type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} /></div>
              <div className="field"><label htmlFor="e-dt">Time</label><input id="e-dt" type="time" className="input" value={dueTime} onChange={(e) => setDueTime(e.target.value)} /></div>
            </div>
          </>
        ) : null}
      </div>
    </Sheet>
  )
}

/** FDD 5.1 Create and extend deadlines */
export function LecturerDeadlines() {
  const { state, currentUser, extendDeadline, showToast } = useStore()
  const [extending, setExtending] = useState(null)
  const myOccIds = state.occs.filter((o) => o.Lecturer_ID === currentUser.User_ID).map((o) => o.OCC_ID)
  const due = (d) => d.Extended_Due_Date || d.Original_Due_Date
  const mine = state.deadlines.filter((d) => myOccIds.includes(d.OCC_ID)).sort((a, b) => due(a).localeCompare(due(b)))

  return (
    <Layout title="Deadlines" actions={<Link to="/lecturer/post?deadline=1" className="btn"><Icon name="plus" size={16} />Add deadline</Link>}>
      <Card title="Deadlines in my classes">
        {mine.length ? mine.map((d) => <DeadlineRow key={d.Deadline_ID} d={d} actions={<button className="btn secondary small" onClick={() => setExtending(d)}>Extend</button>} />) : <EmptyState>No deadlines yet.</EmptyState>}
      </Card>
      <AnimatePresence>
        {extending ? (
          <ExtendSheet
            key="x"
            d={extending}
            onClose={() => setExtending(null)}
            onSave={async (newDue, note) => {
              await extendDeadline(extending.Deadline_ID, newDue, note)
              const n = affectedStudents(state, extending.OCC_ID).length
              setExtending(null)
              showToast(`Extended · ${n} students alerted, calendars updated`)
            }}
          />
        ) : null}
      </AnimatePresence>
    </Layout>
  )
}

function ExtendSheet({ d, onClose, onSave }) {
  const current = d.Extended_Due_Date || d.Original_Due_Date
  const [date, setDate] = useState(toISODate(addDays(new Date(current.slice(0, 10) + 'T00:00:00'), 2)))
  const [time, setTime] = useState(current.slice(11, 16) || '23:59')
  const [note, setNote] = useState('')
  const invalid = `${date}T${time}` <= current
  return (
    <Sheet title={`Extend “${d.Task_Title}”`} onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" disabled={invalid} onClick={() => onSave(`${date}T${time}`, note)}>Extend</button></>}>
      <div className="form">
        <div className="row">
          <div className="field"><label htmlFor="x-date">New due date</label><input id="x-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="field"><label htmlFor="x-time">Time</label><input id="x-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} /></div>
        </div>
        {invalid ? <p className="error">Pick a time after the current due date.</p> : null}
        <div className="field"><label htmlFor="x-note">Note to students (optional)</label><textarea id="x-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why it was extended" /></div>
      </div>
    </Sheet>
  )
}

export function LecturerTimetable() {
  const { currentUser } = useStore()
  return (
    <Layout title="Teaching timetable">
      <WeekView user={currentUser} />
    </Layout>
  )
}

export function LecturerArchive() {
  const { currentUser } = useStore()
  return (
    <Layout title="Archive">
      <Archive user={currentUser} />
    </Layout>
  )
}
