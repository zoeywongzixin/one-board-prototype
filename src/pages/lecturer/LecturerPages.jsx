import { useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { AnnouncementItem, Archive, DeadlineRow, SessionRow, ChangeDetail, WeekView } from '../../components/shared.jsx'
import { EmptyState, Modal, useLookup } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { addDays, daysUntil, toISODate } from '../../lib/dates.js'
import { affectedStudents, daySessions } from '../../lib/schedule.js'

/** Lecturer home: today's classes and their OCCs. */
export function LecturerOverview() {
  const { state, currentUser, today } = useStore()
  const { course } = useLookup()
  const [open, setOpen] = useState(null)
  const myOccs = state.occs.filter((o) => o.Lecturer_ID === currentUser.User_ID)
  const upcoming = [0, 1, 2, 3, 4, 5, 6].flatMap((n) => daySessions(state, currentUser, toISODate(addDays(today, n))))
  const posts = state.announcements.filter((a) => a.Author_ID === currentUser.User_ID)
  const myDeadlines = state.deadlines.filter((d) => myOccs.some((o) => o.OCC_ID === d.OCC_ID))

  return (
    <Layout title={`Welcome, ${currentUser.Full_Name.replace(/^(Assoc\. Prof\. )?Dr\. /, 'Dr. ')}`}>
      <section className="card">
        <div className="grid-3">
          <div className="stat">
            <span className="eyebrow">My OCCs</span>
            <span className="num">{myOccs.length}</span>
            <span className="muted">{myOccs.reduce((n, o) => n + affectedStudents(state, o.OCC_ID).length, 0)} students in total</span>
          </div>
          <div className="stat">
            <span className="eyebrow">My announcements</span>
            <span className="num">{posts.length}</span>
            <span className="muted">each one posted once</span>
          </div>
          <div className="stat">
            <span className="eyebrow">Active deadlines</span>
            <span className="num">{myDeadlines.filter((d) => daysUntil(d.Extended_Due_Date || d.Original_Due_Date, today) >= 0).length}</span>
            <span className="muted">synced to student calendars</span>
          </div>
        </div>
      </section>

      <div className="split">
        <section className="card">
          <div className="card-head">
            <h2>My classes in the next 7 days</h2>
            <Link to="/lecturer/timetable" className="btn secondary small">Week view</Link>
          </div>
          {upcoming.length ? upcoming.map((s) => <SessionRow key={s.key} s={s} onOpen={setOpen} showDate />) : <EmptyState>No classes in the next 7 days.</EmptyState>}
        </section>

        <section className="card">
          <div className="card-head"><h2>Quick actions</h2></div>
          <div className="card-pad form" style={{ gap: 10 }}>
            {myOccs.map((o) => (
              <div key={o.OCC_ID} className="callout" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong>{o.Course_Code} {o.OCC_Number}</strong>
                  <div className="muted" style={{ fontSize: 13 }}>{course(o.Course_Code)?.Course_Name} · {o.Default_Day.slice(0, 3)} {o.Default_Time} · {o.Default_Venue}</div>
                </div>
                <Link className="btn small" to={`/lecturer/post?occ=${o.OCC_ID}&change=1`}>Change a class</Link>
              </div>
            ))}
            <Link className="btn secondary" to="/lecturer/post?deadline=1">Add a deadline</Link>
          </div>
        </section>
      </div>
      {open ? <ChangeDetail session={open} onClose={() => setOpen(null)} /> : null}
    </Layout>
  )
}

/** 3.4 Edit or delete own announcements */
export function MyAnnouncements() {
  const { state, currentUser, editAnnouncement, deleteAnnouncement, showToast } = useStore()
  const [editing, setEditing] = useState(null)
  const mine = state.announcements.filter((a) => a.Author_ID === currentUser.User_ID).sort((a, b) => b.Created_At.localeCompare(a.Created_At))

  const remove = (a) => {
    if (window.confirm(`Delete “${a.Title}”? Any class change or deadline linked to it will also be removed from student timetables and calendars.`)) {
      deleteAnnouncement(a.Announcement_ID)
      showToast('Announcement deleted. Linked timetable and calendar entries were removed.')
    }
  }

  return (
    <Layout title="My announcements" actions={<Link to="/lecturer/post" className="btn">New announcement</Link>}>
      <section className="card">
        <div className="card-head"><h2>{mine.length} posted</h2></div>
        {mine.length ? (
          mine.map((a) => (
            <AnnouncementItem
              key={a.Announcement_ID}
              a={a}
              actions={
                <>
                  <button className="btn secondary small" onClick={() => setEditing(a)}>Edit</button>
                  <button className="btn secondary small" onClick={() => remove(a)}>Delete</button>
                </>
              }
            />
          ))
        ) : (
          <EmptyState>You have not posted anything yet.</EmptyState>
        )}
      </section>
      {editing ? (
        <EditAnnouncement
          a={editing}
          onClose={() => setEditing(null)}
          onSave={(data) => {
            editAnnouncement(editing.Announcement_ID, data)
            setEditing(null)
            showToast('Saved. Students were told about the update.')
          }}
        />
      ) : null}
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
    <Modal title="Edit announcement" onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" onClick={save}>Save changes</button></>}>
      <div className="form">
        <div className="field">
          <label htmlFor="e-title">Title</label>
          <input id="e-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="e-content">Message</label>
          <textarea id="e-content" className="input" value={content} onChange={(e) => setContent(e.target.value)} />
        </div>
        {change?.Change_Type === 'Room' ? (
          <div className="field">
            <label htmlFor="e-venue">New room</label>
            <input id="e-venue" className="input" value={venue} onChange={(e) => setVenue(e.target.value)} />
            <span className="hint">Student timetables are corrected as soon as you save.</span>
          </div>
        ) : null}
        {change?.Change_Type === 'Reschedule' ? (
          <div className="field">
            <label htmlFor="e-time">New start time</label>
            <input id="e-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        ) : null}
        {deadline ? (
          <>
            <div className="field">
              <label htmlFor="e-task">Deadline task</label>
              <input id="e-task" className="input" value={task} onChange={(e) => setTask(e.target.value)} />
            </div>
            <div className="row">
              <div className="field">
                <label htmlFor="e-due">Due date</label>
                <input id="e-due" type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="e-dt">Time</label>
                <input id="e-dt" type="time" className="input" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
              </div>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  )
}

/** 5.1 Create and extend deadlines */
export function LecturerDeadlines() {
  const { state, currentUser, extendDeadline, showToast } = useStore()
  const [extending, setExtending] = useState(null)
  const myOccIds = state.occs.filter((o) => o.Lecturer_ID === currentUser.User_ID).map((o) => o.OCC_ID)
  const mine = state.deadlines.filter((d) => myOccIds.includes(d.OCC_ID)).sort((a, b) => (a.Extended_Due_Date || a.Original_Due_Date).localeCompare(b.Extended_Due_Date || b.Original_Due_Date))

  return (
    <Layout title="Deadlines" actions={<Link to="/lecturer/post?deadline=1" className="btn">Add deadline</Link>}>
      <section className="card">
        <div className="card-head"><h2>Deadlines in my OCCs</h2></div>
        {mine.length ? mine.map((d) => <DeadlineRow key={d.Deadline_ID} d={d} actions={<button className="btn secondary small" onClick={() => setExtending(d)}>Extend</button>} />) : <EmptyState>No deadlines yet.</EmptyState>}
      </section>
      {extending ? (
        <ExtendModal
          d={extending}
          onClose={() => setExtending(null)}
          onSave={(newDue, note) => {
            extendDeadline(extending.Deadline_ID, newDue, note)
            setExtending(null)
            showToast(`Deadline extended. ${affectedStudents(state, extending.OCC_ID).length} students alerted and calendars updated.`)
          }}
        />
      ) : null}
    </Layout>
  )
}

function ExtendModal({ d, onClose, onSave }) {
  const current = d.Extended_Due_Date || d.Original_Due_Date
  const [date, setDate] = useState(toISODate(addDays(new Date(current.slice(0, 10) + 'T00:00:00'), 2)))
  const [time, setTime] = useState(current.slice(11, 16) || '23:59')
  const [note, setNote] = useState('')
  const invalid = `${date}T${time}` <= current
  return (
    <Modal title={`Extend: ${d.Task_Title}`} onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" disabled={invalid} onClick={() => onSave(`${date}T${time}`, note)}>Extend deadline</button></>}>
      <div className="form">
        <div className="row">
          <div className="field">
            <label htmlFor="x-date">New due date</label>
            <input id="x-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="x-time">Time</label>
            <input id="x-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>
        {invalid ? <p className="error">The new date must be later than the current due date.</p> : null}
        <div className="field">
          <label htmlFor="x-note">Note to students (optional)</label>
          <textarea id="x-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why it was extended" />
        </div>
      </div>
    </Modal>
  )
}

export function LecturerTimetable() {
  const { currentUser } = useStore()
  return (
    <Layout title="My classes">
      <WeekView user={currentUser} title="Teaching this week" />
    </Layout>
  )
}

export function LecturerArchive() {
  const { currentUser } = useStore()
  return (
    <Layout title="Announcement archive">
      <Archive user={currentUser} />
    </Layout>
  )
}
