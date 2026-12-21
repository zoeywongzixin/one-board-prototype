import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../../store/StoreContext.jsx'
import { addDays, fmtDay, parseDate, toISODate } from '../../lib/dates.js'
import { affectedStudents, describeChange, nextSessionDate, ONLINE_VENUE, VENUES } from '../../lib/schedule.js'
import { Toast } from '../../components/ui.jsx'
import './spectrum.css'

/**
 * SIMULATION of SPeCTRUM (UM's Moodle) with the proposed "Send to One Board" plugin.
 * Not the real SPeCTRUM: no UM branding, no real login, and nothing is sent to UM.
 * It shows how a lecturer would keep posting where they already post, while
 * One Board receives the class change as structured data (date + type of change).
 */
export default function SpectrumSim() {
  const { state, currentUser, today, postAnnouncement, extendDeadline } = useStore()
  const myOccs = state.occs.filter((o) => o.Lecturer_ID === currentUser.User_ID)
  const courses = [...new Set(myOccs.map((o) => o.Course_Code))]
  const [courseCode, setCourseCode] = useState(courses[0])
  const course = state.courses.find((c) => c.Course_Code === courseCode)
  const occs = myOccs.filter((o) => o.Course_Code === courseCode)

  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [send, setSend] = useState(true)
  const [occId, setOccId] = useState(occs[0]?.OCC_ID)
  const [changeType, setChangeType] = useState('')
  const [date, setDate] = useState('')
  const [venue, setVenue] = useState('')
  const [time, setTime] = useState('16:00')
  const [withDeadline, setWithDeadline] = useState(false)
  const [dlMode, setDlMode] = useState('new') // 'new' or 'extend' (from user testing: lecturers extended by posting a new deadline)
  const [extendId, setExtendId] = useState('')
  const [task, setTask] = useState('')
  const [due, setDue] = useState(toISODate(addDays(today, 7)))
  const [dueTime, setDueTime] = useState('23:59')
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(false)

  const occ = occs.find((o) => o.OCC_ID === occId) || occs[0]
  const dates = useMemo(() => {
    if (!occ) return []
    const first = nextSessionDate(occ, today)
    return [0, 7, 14, 21].map((n) => toISODate(addDays(parseDate(first), n)))
  }, [occ, today])
  const chosenDate = date && dates.includes(date) ? date : dates[0]
  const students = occ ? affectedStudents(state, occ.OCC_ID).length : 0
  const dueOf = (d) => d.Extended_Due_Date || d.Original_Due_Date
  const openDeadlines = occ ? state.deadlines.filter((d) => d.OCC_ID === occ.OCC_ID && dueOf(d).slice(0, 10) >= toISODate(today)).sort((a, b) => dueOf(a).localeCompare(dueOf(b))) : []
  const extending = withDeadline && dlMode === 'extend' && openDeadlines.length > 0
  const extendTarget = openDeadlines.find((d) => d.Deadline_ID === Number(extendId)) || openDeadlines[0]

  const switchCourse = (code) => {
    setCourseCode(code)
    setOccId(myOccs.find((o) => o.Course_Code === code)?.OCC_ID)
    setDate('')
    setDone(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    const err = {}
    if (!subject.trim()) err.subject = 'Required'
    if (!message.trim()) err.message = 'Required'
    if (send && changeType === 'Room' && !venue.trim()) err.venue = 'Required'
    if (send && withDeadline && !extending && !task.trim()) err.task = 'Required'
    setErrors(err)
    if (Object.keys(err).length) return

    let sent = null
    if (send && occ) {
      const change = changeType
        ? { Change_Type: changeType, Affected_Date: chosenDate, New_Time: changeType === 'Reschedule' ? time : null, New_Venue: changeType === 'Room' ? venue.trim() : changeType === 'Online' ? ONLINE_VENUE : null }
        : null
      const deadline = withDeadline && !extending ? { Task_Title: task.trim(), Due_Date: `${due}T${dueTime}` } : null
      setBusy(true)
      if (extending) {
        // One post: the existing deadline moves, students see one deadline, not two
        if (change) await postAnnouncement({ occIds: [occ.OCC_ID], title: subject.trim(), content: message.trim(), change, deadline: null, source: 'SPeCTRUM' })
        else await extendDeadline(extendTarget.Deadline_ID, `${due}T${dueTime}`, message.trim(), { title: subject.trim(), source: 'SPeCTRUM' })
        if (change) await extendDeadline(extendTarget.Deadline_ID, `${due}T${dueTime}`, message.trim(), { source: 'SPeCTRUM' })
      } else {
        await postAnnouncement({ occIds: [occ.OCC_ID], title: subject.trim(), content: message.trim(), change, deadline, source: 'SPeCTRUM' })
      }
      setBusy(false)
      sent = { occ: `${occ.Course_Code} ${occ.OCC_Number}`, change: change ? `${describeChange(change, occ)} on ${fmtDay(chosenDate)}` : null, deadline: deadline ? task.trim() : null, extended: extending ? `${extendTarget.Task_Title}, now due ${fmtDay(due)} ${dueTime}` : null, alerted: change || deadline || extending ? students : 0, feed: students }
    }
    setDone({ subject: subject.trim(), sent })
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setSubject('')
    setMessage('')
    setChangeType('')
    setVenue('')
    setWithDeadline(false)
    setDlMode('new')
    setExtendId('')
    setTask('')
  }

  const lecturerName = currentUser.Full_Name

  return (
    <div className="sp">
      <div className="sp-sim" role="note">
        <strong>Simulation</strong> for the One Board prototype · this is not the real SPeCTRUM and nothing is sent to UM. The “One Board” section below is the proposed plugin.
        <Link to="/lecturer">Back to One Board</Link>
      </div>

      <header className="sp-nav">
        <span className="sp-logo" aria-label="SPeCTRUM (simulated)">
          <span className="sp-mark" aria-hidden="true">S</span>SPeCTRUM <em>simulated</em>
        </span>
        <nav className="sp-links" aria-label="Simulated SPeCTRUM menu">
          <span>Home</span>
          <span>Dashboard</span>
          <span className="on">My courses</span>
        </nav>
        <span className="sp-user">{lecturerName}</span>
      </header>

      <main className="sp-page">
        <div className="sp-course-head">
          <label className="sp-course-pick">
            <span className="sr-only">Course</span>
            <select value={courseCode} onChange={(e) => switchCourse(e.target.value)}>
              {courses.map((c) => <option key={c} value={c}>{c} {state.courses.find((x) => x.Course_Code === c)?.Course_Name}</option>)}
            </select>
          </label>
          <h1>{courseCode} {course?.Course_Name}</h1>
          <div className="sp-tabs"><span className="on">Course</span><span>Participants</span><span>Grades</span><span>Reports</span></div>
        </div>

        <div className="sp-crumbs">My courses / {courseCode} / Announcements / Add a new discussion topic</div>

        {done ? (
          <div className="sp-alert ok" role="status">
            <p>Your post “{done.subject}” was successfully added to Announcements.</p>
            {done.sent ? (
              <div className="sp-ob-result">
                <strong>Sent to One Board · {done.sent.occ}</strong>
                <ul>
                  <li>Appears in the class feed of {done.sent.feed} students</li>
                  {done.sent.change ? <li>Timetable updated: {done.sent.change}</li> : null}
                  {done.sent.deadline ? <li>Deadline added to calendars: {done.sent.deadline}</li> : null}
                  {done.sent.extended ? <li>Deadline moved in calendars: {done.sent.extended}</li> : null}
                  <li>{done.sent.alerted ? `${done.sent.alerted} students alerted (only this OCC)` : 'No alert sent (notice only)'}</li>
                </ul>
                <Link to="/lecturer" className="sp-btn secondary">See it in One Board</Link>
              </div>
            ) : (
              <p>Not sent to One Board.</p>
            )}
          </div>
        ) : null}

        <form className="sp-form" onSubmit={submit} noValidate>
          <h2>Add a new discussion topic</h2>

          <div className="sp-row">
            <label htmlFor="sp-subject">Subject <span className="req" title="Required">*</span></label>
            <div>
              <input id="sp-subject" value={subject} onChange={(e) => { setSubject(e.target.value); setErrors((x) => ({ ...x, subject: undefined })) }} aria-invalid={!!errors.subject} />
              {errors.subject ? <div className="sp-err">- {errors.subject}</div> : null}
            </div>
          </div>

          <div className="sp-row">
            <label htmlFor="sp-msg">Message <span className="req" title="Required">*</span></label>
            <div>
              <div className="sp-editor">
                <div className="sp-toolbar" aria-hidden="true"><b>B</b><i>I</i><span>≡</span><span>⛓</span><span>▣</span></div>
                <textarea id="sp-msg" rows={6} value={message} onChange={(e) => { setMessage(e.target.value); setErrors((x) => ({ ...x, message: undefined })) }} aria-invalid={!!errors.message} />
              </div>
              {errors.message ? <div className="sp-err">- {errors.message}</div> : null}
            </div>
          </div>

          {/* Proposed plugin */}
          <fieldset className="sp-plugin">
            <legend>One Board</legend>
            <div className="sp-row">
              <span />
              <label className="sp-check">
                <input type="checkbox" checked={send} onChange={(e) => setSend(e.target.checked)} />
                Send to One Board
                <span className="sp-help">Students in this class see it in One Board. If it changes a class, their timetable updates and only they get an alert.</span>
              </label>
            </div>

            {send ? (
              <>
                {occs.length > 1 ? (
                  <div className="sp-row">
                    <label htmlFor="sp-occ">Group</label>
                    <select id="sp-occ" value={occ?.OCC_ID} onChange={(e) => { setOccId(Number(e.target.value)); setDate('') }}>
                      {occs.map((o) => <option key={o.OCC_ID} value={o.OCC_ID}>{o.OCC_Number}</option>)}
                    </select>
                  </div>
                ) : null}
                <div className="sp-row">
                  <label htmlFor="sp-change">Does this change a class?</label>
                  <select id="sp-change" value={changeType} onChange={(e) => setChangeType(e.target.value)}>
                    <option value="">No, notice only</option>
                    <option value="Online">Yes, move it online</option>
                    <option value="Room">Yes, change the room</option>
                    <option value="Reschedule">Yes, change the time</option>
                    <option value="Cancel">Yes, cancel the class</option>
                  </select>
                </div>
                {changeType ? (
                  <div className="sp-row">
                    <label htmlFor="sp-date">Which class</label>
                    <select id="sp-date" value={chosenDate} onChange={(e) => setDate(e.target.value)}>
                      {dates.map((d) => <option key={d} value={d}>{fmtDay(d)}, {occ.Default_Time}, {occ.Default_Venue}</option>)}
                    </select>
                  </div>
                ) : null}
                {changeType === 'Room' ? (
                  <div className="sp-row">
                    <label htmlFor="sp-venue">New room <span className="req">*</span></label>
                    <div>
                      <select id="sp-venue" value={venue} onChange={(e) => { setVenue(e.target.value); setErrors((x) => ({ ...x, venue: undefined })) }} aria-invalid={!!errors.venue}><option value="">Choose a room</option>{VENUES.map((v) => <option key={v}>{v}</option>)}</select>
                      {errors.venue ? <div className="sp-err">- {errors.venue}</div> : null}
                    </div>
                  </div>
                ) : null}
                {changeType === 'Reschedule' ? (
                  <div className="sp-row">
                    <label htmlFor="sp-time">New start time</label>
                    <input id="sp-time" type="time" step="1800" value={time} onChange={(e) => setTime(e.target.value)} />
                  </div>
                ) : null}
                <div className="sp-row">
                  <span />
                  <label className="sp-check">
                    <input type="checkbox" checked={withDeadline} onChange={(e) => setWithDeadline(e.target.checked)} />
                    This post sets a deadline
                  </label>
                </div>
                {withDeadline && openDeadlines.length ? (
                  <div className="sp-row">
                    <span>Deadline</span>
                    <div className="sp-radios">
                      <label><input type="radio" name="sp-dl" checked={dlMode === 'new'} onChange={() => setDlMode('new')} /> New deadline</label>
                      <label><input type="radio" name="sp-dl" checked={dlMode === 'extend'} onChange={() => { setDlMode('extend'); const d = openDeadlines[0]; setDue(dueOf(d).slice(0, 10)) }} /> Extend an existing deadline</label>
                    </div>
                  </div>
                ) : null}
                {extending ? (
                  <>
                    <div className="sp-row">
                      <label htmlFor="sp-ext">Which one</label>
                      <select id="sp-ext" value={extendTarget.Deadline_ID} onChange={(e) => { setExtendId(e.target.value); const d = openDeadlines.find((x) => x.Deadline_ID === Number(e.target.value)); if (d) setDue(dueOf(d).slice(0, 10)) }}>
                        {openDeadlines.map((d) => <option key={d.Deadline_ID} value={d.Deadline_ID}>{d.Task_Title} (now {fmtDay(dueOf(d).slice(0, 10))})</option>)}
                      </select>
                    </div>
                    <div className="sp-row">
                      <label htmlFor="sp-due">New due date</label>
                      <div className="sp-inline">
                        <input id="sp-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
                        <input aria-label="Due time" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
                      </div>
                    </div>
                  </>
                ) : withDeadline ? (
                  <>
                    <div className="sp-row">
                      <label htmlFor="sp-task">Task <span className="req">*</span></label>
                      <div>
                        <input id="sp-task" value={task} onChange={(e) => { setTask(e.target.value); setErrors((x) => ({ ...x, task: undefined })) }} placeholder="e.g. Assignment 3" aria-invalid={!!errors.task} />
                        {errors.task ? <div className="sp-err">- {errors.task}</div> : null}
                      </div>
                    </div>
                    <div className="sp-row">
                      <label htmlFor="sp-due">Due</label>
                      <div className="sp-inline">
                        <input id="sp-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
                        <input aria-label="Due time" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
                      </div>
                    </div>
                  </>
                ) : null}
              </>
            ) : null}
          </fieldset>

          <div className="sp-row">
            <span />
            <div className="sp-inline">
              <button type="submit" className="sp-btn" disabled={busy}>{busy ? 'Posting…' : 'Post to forum'}</button>
              <Link to="/lecturer" className="sp-btn secondary">Cancel</Link>
            </div>
          </div>
          <p className="sp-req-note">There are required fields in this form marked <span className="req">*</span>.</p>
        </form>
      </main>
      <Toast />
    </div>
  )
}
