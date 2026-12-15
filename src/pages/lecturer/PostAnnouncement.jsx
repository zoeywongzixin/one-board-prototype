import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { ChangeTag, Icon, useLookup } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { addDays, fmtDay, parseDate, toISODate } from '../../lib/dates.js'
import { affectedStudents, buildSession, describeChange, nextSessionDate } from '../../lib/schedule.js'

const CHANGE_TYPES = [
  { value: 'Online', label: 'Move online', hint: 'e.g. haze, lecturer away' },
  { value: 'Room', label: 'Change room', hint: 'same time, new venue' },
  { value: 'Reschedule', label: 'Change time', hint: 'same day, new time' },
  { value: 'Cancel', label: 'Cancel class', hint: 'no class that day' },
]

// FDD 3.1 Post announcement + 3.2 Publish class change + 5.1 Create deadline.
// Follows the WP8 activity diagram: select course & OCC, draft, pick a change, submit.
export default function PostAnnouncement() {
  const { state, currentUser, today, postAnnouncement, showToast } = useStore()
  const { occLabel, course } = useLookup()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const myOccs = state.occs.filter((o) => o.Lecturer_ID === currentUser.User_ID)
  const [occIds, setOccIds] = useState(params.get('occ') ? [Number(params.get('occ'))] : myOccs.slice(0, 1).map((o) => o.OCC_ID))
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [withChange, setWithChange] = useState(params.get('change') === '1')
  const [changeType, setChangeType] = useState('Online')
  const [affectedDate, setAffectedDate] = useState('')
  const [newTime, setNewTime] = useState('16:00')
  const [newVenue, setNewVenue] = useState('')
  const [withDeadline, setWithDeadline] = useState(params.get('deadline') === '1')
  const [taskTitle, setTaskTitle] = useState('')
  const [dueDate, setDueDate] = useState(toISODate(addDays(today, 7)))
  const [dueTime, setDueTime] = useState('23:59')
  const [error, setError] = useState('')

  const singleOcc = occIds.length === 1 ? state.occs.find((o) => o.OCC_ID === occIds[0]) : null

  // The next four class dates for the selected OCC.
  const sessionDates = useMemo(() => {
    if (!singleOcc) return []
    const first = nextSessionDate(singleOcc, today)
    return [0, 7, 14, 21].map((n) => toISODate(addDays(parseDate(first), n)))
  }, [singleOcc, today])
  const chosenDate = affectedDate && sessionDates.includes(affectedDate) ? affectedDate : sessionDates[0]

  const reach = new Set(occIds.flatMap((id) => affectedStudents(state, id)))
  const alerting = withChange || withDeadline

  const toggleOcc = (id) => setOccIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const previewChange = withChange && singleOcc ? { Change_Type: changeType, New_Time: changeType === 'Reschedule' ? newTime : null, New_Venue: changeType === 'Room' ? newVenue : null } : null
  const before = singleOcc && chosenDate ? buildSession(state, singleOcc, chosenDate) : null

  const submit = (e) => {
    e.preventDefault()
    setError('')
    if (!occIds.length) return setError('Select at least one course OCC.')
    if (!title.trim()) return setError('Add a title.')
    if (withChange && !singleOcc) return setError('A class change can only be posted to one OCC at a time.')
    if (withChange && changeType === 'Room' && !newVenue.trim()) return setError('Enter the new room.')
    if (withDeadline && !taskTitle.trim()) return setError('Enter the task name for the deadline.')

    const change = withChange
      ? { Change_Type: changeType, Affected_Date: chosenDate, New_Time: changeType === 'Reschedule' ? newTime : null, New_Venue: changeType === 'Room' ? newVenue.trim() : changeType === 'Online' ? 'Online (Microsoft Teams)' : null }
      : null
    const deadline = withDeadline ? { Task_Title: taskTitle.trim(), Due_Date: `${dueDate}T${dueTime}` } : null
    const fallback = change ? describeChange(change, singleOcc) : ''
    const res = postAnnouncement({ occIds, title: title.trim(), content: content.trim() || fallback, change, deadline })
    const n = reach.size
    showToast(alerting ? `Posted. ${n} student${n === 1 ? '' : 's'} alerted${change ? ' and their timetables updated' : ''}.` : `Posted to ${res.posts || occIds.length} course feed${occIds.length > 1 ? 's' : ''}.`)
    navigate('/lecturer/posts')
  }

  return (
    <Layout title="Post announcement" subtitle="Post once · reaches every enrolled student">
      <form className="split" onSubmit={submit} noValidate>
        <div className="card card-pad">
          <div className="form">
            <div className="field">
              <span className="label">1. Course and OCC</span>
              <div className="chips" role="group" aria-label="Course OCCs">
                {myOccs.map((o) => (
                  <button type="button" key={o.OCC_ID} className="chip" aria-pressed={occIds.includes(o.OCC_ID)} onClick={() => toggleOcc(o.OCC_ID)}>
                    {o.Course_Code} {o.OCC_Number}
                    <span className="sub">{affectedStudents(state, o.OCC_ID).length} students</span>
                  </button>
                ))}
              </div>
              <span className="hint">Select more than one OCC to post the same notice to all of them.</span>
            </div>

            <div className="field">
              <label htmlFor="title">2. Title</label>
              <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Class moves online because of the haze" />
            </div>
            <div className="field">
              <label htmlFor="content">Message</label>
              <textarea id="content" className="input" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Details for students" />
            </div>

            <div className="field">
              <span className="label">3. Does this change a class?</span>
              <div className="segmented" role="group" aria-label="Class change">
                <button type="button" aria-pressed={!withChange} onClick={() => setWithChange(false)}>No, notice only</button>
                <button type="button" aria-pressed={withChange} onClick={() => setWithChange(true)}>Yes, change a class</button>
              </div>
            </div>

            {withChange ? (
              <div className="preview">
                {!singleOcc ? (
                  <p className="error">Select exactly one OCC to post a class change.</p>
                ) : (
                  <>
                    <div className="field">
                      <label htmlFor="date">Which class?</label>
                      <select id="date" className="input" value={chosenDate} onChange={(e) => setAffectedDate(e.target.value)}>
                        {sessionDates.map((d) => (
                          <option key={d} value={d}>{fmtDay(d)} · {singleOcc.Default_Time} · {singleOcc.Default_Venue}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <span className="label">Type of change</span>
                      <div className="chips" role="group" aria-label="Type of change">
                        {CHANGE_TYPES.map((t) => (
                          <button type="button" key={t.value} className="chip" aria-pressed={changeType === t.value} onClick={() => setChangeType(t.value)}>
                            {t.label} <span className="sub">{t.hint}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    {changeType === 'Room' ? (
                      <div className="field">
                        <label htmlFor="venue">New room</label>
                        <input id="venue" className="input" value={newVenue} onChange={(e) => setNewVenue(e.target.value)} placeholder="e.g. DK3" />
                      </div>
                    ) : null}
                    {changeType === 'Reschedule' ? (
                      <div className="field">
                        <label htmlFor="time">New start time</label>
                        <input id="time" type="time" className="input" value={newTime} onChange={(e) => setNewTime(e.target.value)} step="1800" />
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            <div className="field">
              <span className="label">4. Add a deadline?</span>
              <div className="segmented" role="group" aria-label="Deadline">
                <button type="button" aria-pressed={!withDeadline} onClick={() => setWithDeadline(false)}>No</button>
                <button type="button" aria-pressed={withDeadline} onClick={() => setWithDeadline(true)}>Yes, add a deadline</button>
              </div>
            </div>
            {withDeadline ? (
              <div className="preview">
                <div className="field">
                  <label htmlFor="task">Task</label>
                  <input id="task" className="input" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="e.g. Assignment 3" />
                </div>
                <div className="row">
                  <div className="field">
                    <label htmlFor="due">Due date</label>
                    <input id="due" type="date" className="input" value={dueDate} min={toISODate(today)} onChange={(e) => setDueDate(e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="dueTime">Time</label>
                    <input id="dueTime" type="time" className="input" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
                  </div>
                </div>
              </div>
            ) : null}

            {error ? <p className="error" role="alert">{error}</p> : null}
            <div className="row">
              <button className="btn" type="submit">Post announcement</button>
              <button className="btn secondary" type="button" onClick={() => navigate(-1)}>Cancel</button>
            </div>
          </div>
        </div>

        {/* What will happen: mirrors the fork in the activity diagram */}
        <aside className="card">
          <div className="card-head"><h2>What happens when you post</h2></div>
          <div className="card-pad form" style={{ gap: 16 }}>
            <div className="row" style={{ gap: 10, alignItems: 'center' }}>
              <Icon name="check" />
              <span>Saved to the feed of <strong>{occIds.map(occLabel).join(', ') || '…'}</strong> and to the searchable archive.</span>
            </div>
            {previewChange && before ? (
              <div className="callout">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span className="eyebrow">Timetable update · {fmtDay(chosenDate)}</span>
                  <span className="mono" style={{ textDecoration: 'line-through', color: '#8C877E' }}>
                    {before.start} · {before.venue}
                  </span>
                  <span className="row" style={{ gap: 8 }}>
                    <ChangeTag type={changeType} />
                    <strong>{describeChange(previewChange, singleOcc)}</strong>
                  </span>
                  <span className="muted" style={{ fontSize: 13 }}>{course(singleOcc.Course_Code)?.Course_Name}</span>
                </div>
              </div>
            ) : null}
            {withDeadline && taskTitle ? (
              <div className="callout">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="eyebrow">Calendar update</span>
                  <strong>{taskTitle}</strong>
                  <span className="mono">due {fmtDay(dueDate)}, {dueTime}</span>
                </div>
              </div>
            ) : null}
            <div className={`callout ${alerting ? 'red' : ''}`}>
              <Icon name="bell" />
              <span>
                {alerting ? (
                  <>
                    <strong>{reach.size} student{reach.size === 1 ? '' : 's'}</strong> enrolled in {occIds.length > 1 ? 'these OCCs' : 'this OCC'} will get an alert. Students in other OCCs will not.
                  </>
                ) : (
                  <>No alert is sent for a notice-only post. It appears in the feed of {reach.size} student{reach.size === 1 ? '' : 's'}.</>
                )}
              </span>
            </div>
          </div>
        </aside>
      </form>
    </Layout>
  )
}
