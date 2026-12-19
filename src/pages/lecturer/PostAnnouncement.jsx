import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import Layout from '../../components/Layout.jsx'
import { ChangeBadge, Icon, Segmented, SPRING, courseColor, useLookup } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { addDays, fmtDay, parseDate, toISODate } from '../../lib/dates.js'
import { affectedStudents, buildSession, describeChange, nextSessionDate, ONLINE_VENUE, VENUES } from '../../lib/schedule.js'

const CHANGE_TYPES = [
  { value: 'Online', label: 'Move online', hint: 'haze, lecturer away' },
  { value: 'Room', label: 'Change room', hint: 'same time' },
  { value: 'Reschedule', label: 'Change time', hint: 'same day' },
  { value: 'Cancel', label: 'Cancel class', hint: 'no class' },
]

/** Reveals a section with a short spring when it is switched on (progressive disclosure). */
function Reveal({ show, children }) {
  return (
    <AnimatePresence initial={false}>
      {show ? (
        <motion.div key="r" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} style={{ overflow: 'hidden' }}>
          <div style={{ paddingTop: 2 }}>{children}</div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

// FDD 3.1 post announcement + 3.2 class change + 5.1 deadline, following the WP8 activity diagram.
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
  const [busy, setBusy] = useState(false)

  const singleOcc = occIds.length === 1 ? state.occs.find((o) => o.OCC_ID === occIds[0]) : null
  const sessionDates = useMemo(() => {
    if (!singleOcc) return []
    const first = nextSessionDate(singleOcc, today)
    return [0, 7, 14, 21].map((n) => toISODate(addDays(parseDate(first), n)))
  }, [singleOcc, today])
  const chosenDate = affectedDate && sessionDates.includes(affectedDate) ? affectedDate : sessionDates[0]

  const reach = new Set(occIds.flatMap((id) => affectedStudents(state, id)))
  const alerting = withChange || withDeadline
  const toggleOcc = (id) => setOccIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const before = singleOcc && chosenDate ? buildSession(state, singleOcc, chosenDate) : null
  const previewChange = withChange && singleOcc ? { Change_Type: changeType, New_Time: changeType === 'Reschedule' ? newTime : null, New_Venue: changeType === 'Room' ? newVenue || '…' : null } : null
  const afterLine = previewChange
    ? changeType === 'Cancel' ? 'CANCELLED' : changeType === 'Online' ? 'ONLINE' : changeType === 'Room' ? newVenue || '…' : `${before?.venue}`
    : ''

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!occIds.length) return setError('Choose at least one class.')
    if (!title.trim()) return setError('Add a title.')
    if (withChange && !singleOcc) return setError('Post a class change to one OCC at a time.')
    if (withChange && changeType === 'Room' && !newVenue.trim()) return setError('Enter the new room.')
    if (withDeadline && !taskTitle.trim()) return setError('Name the task for the deadline.')

    const change = withChange
      ? { Change_Type: changeType, Affected_Date: chosenDate, New_Time: changeType === 'Reschedule' ? newTime : null, New_Venue: changeType === 'Room' ? newVenue.trim() : changeType === 'Online' ? ONLINE_VENUE : null }
      : null
    const deadline = withDeadline ? { Task_Title: taskTitle.trim(), Due_Date: `${dueDate}T${dueTime}` } : null
    setBusy(true)
    await postAnnouncement({ occIds, title: title.trim(), content: content.trim() || (change ? describeChange(change, singleOcc) : ''), change, deadline })
    setBusy(false)
    const n = reach.size
    showToast(alerting ? `Posted · ${n} student${n === 1 ? '' : 's'} alerted${change ? ', timetables updated' : ''}` : `Posted to ${occIds.length} class feed${occIds.length > 1 ? 's' : ''}`)
    navigate('/lecturer/posts')
  }

  return (
    <Layout title="Post in One Board" subtitle="Backup to SPeCTRUM · use it when a change was not posted there">
      <form className="split" onSubmit={submit} noValidate>
        <div className="card card-pad form" style={{ gap: 24 }}>
          <div className="form" style={{ gap: 10 }}>
            <span className="step"><span className="n">1</span>Which class?</span>
            <div className="pills" role="group" aria-label="Classes">
              {myOccs.map((o) => (
                <button type="button" key={o.OCC_ID} className="pill" aria-pressed={occIds.includes(o.OCC_ID)} onClick={() => toggleOcc(o.OCC_ID)}>
                  <span style={{ color: occIds.includes(o.OCC_ID) ? '#fff' : courseColor(o.Course_Code) }}>●</span>
                  {o.Course_Code} {o.OCC_Number}
                  <span className="sub">{affectedStudents(state, o.OCC_ID).length} students</span>
                </button>
              ))}
            </div>
            <span className="hint">Choose more than one to post the same notice to all of them.</span>
          </div>

          <div className="form" style={{ gap: 10 }}>
            <span className="step"><span className="n">2</span>What do students need to know?</span>
            <div className="field">
              <label htmlFor="title">Title</label>
              <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Class moves online because of the haze" />
            </div>
            <div className="field">
              <label htmlFor="content">Message</label>
              <textarea id="content" className="input" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Details for students (optional)" />
            </div>
          </div>

          <div className="form" style={{ gap: 10 }}>
            <span className="step"><span className="n">3</span>Does it change a class?</span>
            <Segmented label="Class change" value={withChange ? 'yes' : 'no'} onChange={(v) => setWithChange(v === 'yes')} options={[{ value: 'no', label: 'No, notice only' }, { value: 'yes', label: 'Yes, change a class' }]} />
            <Reveal show={withChange}>
              <div className="inset">
                {!singleOcc ? (
                  <p className="error">Choose exactly one class to post a change.</p>
                ) : (
                  <>
                    <div className="field">
                      <label htmlFor="date">Which session?</label>
                      <select id="date" className="input" value={chosenDate} onChange={(e) => setAffectedDate(e.target.value)}>
                        {sessionDates.map((d) => <option key={d} value={d}>{fmtDay(d)} · {singleOcc.Default_Time} · {singleOcc.Default_Venue}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <span className="label">Change</span>
                      <div className="pills" role="group" aria-label="Type of change">
                        {CHANGE_TYPES.map((t) => (
                          <button type="button" key={t.value} className="pill" aria-pressed={changeType === t.value} onClick={() => setChangeType(t.value)}>
                            {t.label} <span className="sub">{t.hint}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    {changeType === 'Room' ? (
                      <div className="field">
                        <label htmlFor="venue">New room</label>
                        <select id="venue" className="input" value={newVenue} onChange={(e) => setNewVenue(e.target.value)}><option value="">Choose a room</option>{VENUES.map((v) => <option key={v}>{v}</option>)}</select>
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
            </Reveal>
          </div>

          <div className="form" style={{ gap: 10 }}>
            <span className="step"><span className="n">4</span>Add a deadline?</span>
            <Segmented label="Deadline" value={withDeadline ? 'yes' : 'no'} onChange={(v) => setWithDeadline(v === 'yes')} options={[{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes, add a deadline' }]} />
            <Reveal show={withDeadline}>
              <div className="inset">
                <div className="field">
                  <label htmlFor="task">Task</label>
                  <input id="task" className="input" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Assignment 3" />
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
            </Reveal>
          </div>

          {error ? <p className="error" role="alert">{error}</p> : null}
          <div className="row">
            <button className="btn large" type="submit" disabled={busy}>{busy ? 'Posting…' : 'Post'}</button>
            <button className="btn secondary large" type="button" onClick={() => navigate(-1)}>Cancel</button>
          </div>
        </div>

        {/* Preview before committing: what the post will do (mirrors the fork in the activity diagram) */}
        <aside className="card card-pad form" style={{ gap: 14, position: 'sticky', top: 110 }}>
          <h2 className="title-3">Before you post</h2>
          <div className="row" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
            <Icon name="check" />
            <span className="footnote">Appears in the feed of <strong>{occIds.map(occLabel).join(', ') || '…'}</strong> and in the searchable archive.</span>
          </div>
          {previewChange && before ? (
            <div className="diff" style={{ boxShadow: 'none', border: '1px solid var(--separator)' }}>
              <span className="footnote subtle">Timetable update · {course(singleOcc.Course_Code)?.Course_Name}</span>
              <div className="diff-line minus"><span>−</span><span className="txt">{fmtDay(chosenDate).slice(0, 3).toUpperCase()} {before.start}  {singleOcc.Course_Code}  {before.venue === ONLINE_VENUE ? 'ONLINE' : before.venue}</span></div>
              <div className="diff-line plus"><span>+</span><span>{fmtDay(chosenDate).slice(0, 3).toUpperCase()} {changeType === 'Reschedule' ? newTime : before.start}  {singleOcc.Course_Code}  {afterLine}</span></div>
              <ChangeBadge type={changeType} />
            </div>
          ) : null}
          {withDeadline && taskTitle ? (
            <div className="callout">
              <Icon name="deadline" />
              <span className="footnote"><strong>{taskTitle}</strong> appears on calendars, due {fmtDay(dueDate)} at {dueTime}.</span>
            </div>
          ) : null}
          <div className={`callout ${alerting ? 'red' : ''}`}>
            <Icon name="bell" />
            <span className="footnote">
              {alerting ? (
                <><strong>{reach.size} student{reach.size === 1 ? '' : 's'}</strong> in {occIds.length > 1 ? 'these classes' : 'this class'} will get an alert. Students in other OCCs won’t.</>
              ) : (
                <>A notice-only post sends no alert. It appears in the feed of {reach.size} student{reach.size === 1 ? '' : 's'}.</>
              )}
            </span>
          </div>
        </aside>
      </form>
    </Layout>
  )
}
