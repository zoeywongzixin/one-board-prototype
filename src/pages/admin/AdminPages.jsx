import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { AnnouncementItem, Archive } from '../../components/shared.jsx'
import { AnimatePresence, Avatar, Card, EmptyState, Icon, Segmented, Sheet, courseColor, useLookup } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { WEEKDAYS } from '../../lib/dates.js'
import { affectedStudents } from '../../lib/schedule.js'

const ROLE_TONE = { Student: 'blue', Lecturer: 'orange', Admin: 'indigo' }

export function AdminOverview() {
  const { state } = useStore()
  const count = (role) => state.users.filter((u) => u.Role === role && u.Is_Active).length
  const recent = [...state.announcements].sort((a, b) => b.Created_At.localeCompare(a.Created_At)).slice(0, 4)
  const tasks = [
    ['/admin/users', 'users', 'User accounts', 'Add, edit or deactivate students and lecturers'],
    ['/admin/courses', 'course', 'Courses & OCCs', 'Weekly slot, venue and lecturer for each OCC'],
    ['/admin/enrolments', 'enrol', 'Enrolments', 'Who is in each OCC, which decides who gets alerts'],
    ['/admin/notice', 'megaphone', 'Faculty notice', 'Post to everyone in FCSIT'],
  ]
  return (
    <Layout title="Overview">
      <div className="stats">
        <div className="stat"><span className="label">Active users</span><span className="num">{state.users.filter((u) => u.Is_Active).length}</span><span className="sub">{count('Student')} students · {count('Lecturer')} lecturers</span></div>
        <div className="stat"><span className="label">OCCs</span><span className="num">{state.occs.length}</span><span className="sub">{state.courses.length} courses · {state.enrolments.length} enrolments</span></div>
        <div className="stat"><span className="label">Alerts sent</span><span className="num">{state.notifications.length}</span><span className="sub">from {state.announcements.length} announcements</span></div>
      </div>
      <div className="split">
        <Card title="Latest announcements" action={<Link className="btn secondary small" to="/admin/announcements">Archive</Link>}>
          {recent.map((a) => <AnnouncementItem key={a.Announcement_ID} a={a} />)}
        </Card>
        <Card title="Manage">
          {tasks.map(([to, icon, label, sub]) => (
            <Link key={to} to={to} className="row-item" style={{ color: 'inherit', alignItems: 'center', textDecoration: 'none' }}>
              <span style={{ width: 34, height: 34, borderRadius: 9, background: 'var(--blue-tint)', color: 'var(--blue)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name={icon} /></span>
              <span style={{ flex: 1 }}><span className="headline">{label}</span><br /><span className="footnote muted">{sub}</span></span>
              <span className="subtle"><Icon name="chevR" size={16} /></span>
            </Link>
          ))}
        </Card>
      </div>
    </Layout>
  )
}

/** FDD 1.2 Manage user accounts, 1.3 Assign roles */
export function AdminUsers() {
  const { state, setUserActive, showToast } = useStore()
  const [editing, setEditing] = useState(null)
  const [role, setRole] = useState('All')
  const [q, setQ] = useState('')
  const rows = state.users
    .filter((u) => role === 'All' || u.Role === role)
    .filter((u) => !q || `${u.Full_Name} ${u.UM_Email} ${u.Matric_Or_Staff_No}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <Layout title="User accounts" actions={<button className="btn" onClick={() => setEditing({})}><Icon name="plus" size={16} />Add user</button>}>
      <div className="row" style={{ alignItems: 'center' }}>
        <Segmented label="Filter by role" value={role} onChange={setRole} options={['All', 'Student', 'Lecturer', 'Admin'].map((r) => ({ value: r, label: r === 'All' ? 'All' : `${r}s` }))} />
        <div className="field" style={{ maxWidth: 320 }}>
          <label className="sr-only" htmlFor="u-q">Search users</label>
          <input id="u-q" className="input" type="search" placeholder="Search name, email or number" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <section className="card table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>UM email</th><th>Matric / staff no.</th><th>Role</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.User_ID} style={u.Is_Active ? undefined : { opacity: 0.55 }}>
                <td><span className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'nowrap' }}><Avatar user={u} size={28} /><strong>{u.Full_Name}</strong></span></td>
                <td className="muted">{u.UM_Email}</td>
                <td className="tnum muted">{u.Matric_Or_Staff_No}</td>
                <td><span className={`badge ${ROLE_TONE[u.Role]}`}>{u.Role}</span></td>
                <td>{u.Is_Active ? <span className="badge green">Active</span> : <span className="badge">Deactivated</span>}</td>
                <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                  <button className="btn plain small" onClick={() => setEditing(u)}>Edit</button>
                  {u.Role !== 'Admin' ? (
                    <button className={`btn plain small ${u.Is_Active ? 'red' : ''}`} style={u.Is_Active ? { color: 'var(--red-text)' } : undefined} onClick={async () => { await setUserActive(u.User_ID, !u.Is_Active); showToast(`${u.Full_Name} ${u.Is_Active ? 'deactivated' : 'reactivated'}`) }}>
                      {u.Is_Active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <EmptyState>No users match.</EmptyState> : null}
      </section>
      <AnimatePresence>{editing ? <UserSheet key="u" user={editing} onClose={() => setEditing(null)} /> : null}</AnimatePresence>
    </Layout>
  )
}

function UserSheet({ user, onClose }) {
  const { saveUser, showToast } = useStore()
  const [form, setForm] = useState({ Full_Name: '', UM_Email: '', Matric_Or_Staff_No: '', Role: 'Student', ...user })
  const [error, setError] = useState('')
  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setError('') }
  const save = async () => {
    if (!form.Full_Name.trim() || !form.UM_Email.trim() || !form.Matric_Or_Staff_No.trim()) return setError('Fill in every field.')
    if (!/^[^@\s]+@(siswa\.)?um\.edu\.my$/i.test(form.UM_Email.trim())) return setError('Use a UM email (@um.edu.my or @siswa.um.edu.my).')
    const err = await saveUser({ ...form, UM_Email: form.UM_Email.trim() })
    if (err) return setError(err)
    showToast(user.User_ID ? 'User updated' : 'User added · default password demo123')
    onClose()
  }
  return (
    <Sheet title={user.User_ID ? 'Edit user' : 'New user'} onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" onClick={save}>Save</button></>}>
      <div className="form">
        <div className="field"><label htmlFor="n">Full name</label><input id="n" className="input" value={form.Full_Name} onChange={set('Full_Name')} /></div>
        <div className="field"><label htmlFor="em">UM email</label><input id="em" className="input" value={form.UM_Email} onChange={set('UM_Email')} placeholder="name@siswa.um.edu.my" /></div>
        <div className="row">
          <div className="field"><label htmlFor="no">Matric / staff no.</label><input id="no" className="input" value={form.Matric_Or_Staff_No} onChange={set('Matric_Or_Staff_No')} /></div>
          <div className="field">
            <label htmlFor="r">Role</label>
            <select id="r" className="input" value={form.Role} onChange={set('Role')}><option>Student</option><option>Lecturer</option><option>Admin</option></select>
          </div>
        </div>
        <p className="hint">The role decides which pages this person sees.</p>
        {error ? <p className="error" role="alert">{error}</p> : null}
      </div>
    </Sheet>
  )
}

/** FDD 2.1 Manage courses and OCCs */
export function AdminCourses() {
  const { state } = useStore()
  const { user } = useLookup()
  const [occEdit, setOccEdit] = useState(null)
  const [courseEdit, setCourseEdit] = useState(null)
  return (
    <Layout title="Courses & OCCs" actions={<><button className="btn secondary" onClick={() => setCourseEdit({})}>Add course</button><button className="btn" onClick={() => setOccEdit({})}><Icon name="plus" size={16} />Add OCC</button></>}>
      {state.courses.map((c) => {
        const occs = state.occs.filter((o) => o.Course_Code === c.Course_Code)
        return (
          <section className="card" key={c.Course_Code}>
            <div className="card-head">
              <div className="row" style={{ alignItems: 'center', gap: 10 }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: courseColor(c.Course_Code) }} aria-hidden="true" />
                <div>
                  <h2>{c.Course_Name}</h2>
                  <span className="footnote subtle">{c.Course_Code} · {c.Credit_Hours} credit hours</span>
                </div>
              </div>
              <button className="btn plain small" onClick={() => setCourseEdit(c)}>Edit</button>
            </div>
            {occs.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>OCC</th><th>Lecturer</th><th>Weekly slot</th><th>Venue</th><th>Students</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {occs.map((o) => (
                      <tr key={o.OCC_ID}>
                        <td><strong>{o.OCC_Number}</strong></td>
                        <td>{user(o.Lecturer_ID)?.Full_Name}</td>
                        <td className="tnum">{o.Default_Day.slice(0, 3)} {o.Default_Time}</td>
                        <td>{o.Default_Venue}</td>
                        <td className="tnum">{affectedStudents(state, o.OCC_ID).length}</td>
                        <td style={{ textAlign: 'right' }}><button className="btn plain small" onClick={() => setOccEdit(o)}>Edit</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyState>No OCC yet.</EmptyState>}
          </section>
        )
      })}
      <AnimatePresence>
        {occEdit ? <OccSheet key="o" occ={occEdit} onClose={() => setOccEdit(null)} /> : null}
        {courseEdit ? <CourseSheet key="c" course={courseEdit} onClose={() => setCourseEdit(null)} /> : null}
      </AnimatePresence>
    </Layout>
  )
}

function CourseSheet({ course, onClose }) {
  const { saveCourse, showToast } = useStore()
  const [form, setForm] = useState({ Course_Code: '', Course_Name: '', Credit_Hours: 3, ...course })
  const [error, setError] = useState('')
  const save = async () => {
    if (!/^[A-Z]{3}\d{4}$/.test(form.Course_Code)) return setError('Course code looks like WIA2006.')
    if (!form.Course_Name.trim()) return setError('Enter the course name.')
    await saveCourse({ ...form, Credit_Hours: Number(form.Credit_Hours) })
    showToast('Course saved')
    onClose()
  }
  return (
    <Sheet title={course.Course_Code ? 'Edit course' : 'New course'} onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" onClick={save}>Save</button></>}>
      <div className="form">
        <div className="row">
          <div className="field"><label htmlFor="cc">Course code</label><input id="cc" className="input" value={form.Course_Code} disabled={!!course.Course_Code} onChange={(e) => setForm({ ...form, Course_Code: e.target.value.toUpperCase() })} placeholder="WIA2006" /></div>
          <div className="field"><label htmlFor="ch">Credit hours</label><input id="ch" type="number" min="1" max="6" className="input" value={form.Credit_Hours} onChange={(e) => setForm({ ...form, Credit_Hours: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="cn">Course name</label><input id="cn" className="input" value={form.Course_Name} onChange={(e) => setForm({ ...form, Course_Name: e.target.value })} /></div>
        {error ? <p className="error" role="alert">{error}</p> : null}
      </div>
    </Sheet>
  )
}

function OccSheet({ occ, onClose }) {
  const { state, saveOcc, showToast } = useStore()
  const lecturers = state.users.filter((u) => u.Role === 'Lecturer' && u.Is_Active)
  const [form, setForm] = useState({ Course_Code: state.courses[0]?.Course_Code, Lecturer_ID: lecturers[0]?.User_ID, OCC_Number: 'OCC 1', Default_Day: 'Monday', Default_Time: '08:00', Default_Venue: '', ...occ })
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: k === 'Lecturer_ID' ? Number(e.target.value) : e.target.value }))
  const save = async () => {
    if (!form.Default_Venue.trim()) return setError('Enter the default venue.')
    await saveOcc(form)
    showToast('OCC saved · timetables use the new slot')
    onClose()
  }
  return (
    <Sheet title={occ.OCC_ID ? `Edit ${occ.Course_Code} ${occ.OCC_Number}` : 'New OCC'} onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" onClick={save}>Save</button></>}>
      <div className="form">
        <div className="row">
          <div className="field">
            <label htmlFor="o-c">Course</label>
            <select id="o-c" className="input" value={form.Course_Code} onChange={set('Course_Code')} disabled={!!occ.OCC_ID}>
              {state.courses.map((c) => <option key={c.Course_Code} value={c.Course_Code}>{c.Course_Code} {c.Course_Name}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="o-n">OCC</label><input id="o-n" className="input" value={form.OCC_Number} onChange={set('OCC_Number')} /></div>
        </div>
        <div className="field">
          <label htmlFor="o-l">Lecturer</label>
          <select id="o-l" className="input" value={form.Lecturer_ID} onChange={set('Lecturer_ID')}>{lecturers.map((u) => <option key={u.User_ID} value={u.User_ID}>{u.Full_Name}</option>)}</select>
        </div>
        <div className="row">
          <div className="field"><label htmlFor="o-d">Day</label><select id="o-d" className="input" value={form.Default_Day} onChange={set('Default_Day')}>{WEEKDAYS.map((d) => <option key={d}>{d}</option>)}</select></div>
          <div className="field"><label htmlFor="o-t">Start</label><input id="o-t" type="time" step="1800" className="input" value={form.Default_Time} onChange={set('Default_Time')} /></div>
          <div className="field"><label htmlFor="o-v">Venue</label><input id="o-v" className="input" value={form.Default_Venue} onChange={set('Default_Venue')} placeholder="DK1" /></div>
        </div>
        {error ? <p className="error" role="alert">{error}</p> : null}
      </div>
    </Sheet>
  )
}

/** FDD 2.2 Enrol students in courses and OCCs */
export function AdminEnrolments() {
  const { state, enrol, unenrol, showToast } = useStore()
  const { occLabel, course, user } = useLookup()
  const [occId, setOccId] = useState(state.occs[0]?.OCC_ID)
  const [student, setStudent] = useState('')
  const occ = state.occs.find((o) => o.OCC_ID === occId)
  const rows = state.enrolments.filter((e) => e.OCC_ID === occId)
  const available = state.users.filter((u) => u.Role === 'Student' && u.Is_Active && !rows.some((r) => r.Student_ID === u.User_ID))

  return (
    <Layout title="Enrolments">
      <p className="muted" style={{ maxWidth: 680 }}>Course registration happens in MAYA, outside this project, so the academic office enters enrolment here. Enrolment decides who gets each alert.</p>
      <div className="card card-pad row">
        <div className="field" style={{ minWidth: 260 }}>
          <label htmlFor="en-occ">OCC</label>
          <select id="en-occ" className="input" value={occId} onChange={(e) => setOccId(Number(e.target.value))}>
            {state.occs.map((o) => <option key={o.OCC_ID} value={o.OCC_ID}>{occLabel(o.OCC_ID)} · {course(o.Course_Code)?.Course_Name}</option>)}
          </select>
        </div>
        <div className="field" style={{ minWidth: 240 }}>
          <label htmlFor="en-s">Add a student</label>
          <select id="en-s" className="input" value={student} onChange={(e) => setStudent(e.target.value)}>
            <option value="">Choose a student</option>
            {available.map((u) => <option key={u.User_ID} value={u.User_ID}>{u.Full_Name} ({u.Matric_Or_Staff_No})</option>)}
          </select>
        </div>
        <button className="btn" style={{ flex: 'none' }} disabled={!student} onClick={async () => { await enrol(Number(student), occId); showToast(`${user(Number(student))?.Full_Name} added to ${occLabel(occId)}`); setStudent('') }}>Enrol</button>
      </div>
      <Card title={occ ? `${occLabel(occId)} · ${occ.Default_Day} ${occ.Default_Time} · ${occ.Default_Venue}` : ''} action={<span className="badge">{rows.length} students</span>}>
        {rows.length ? rows.map((r) => {
          const u = user(r.Student_ID)
          return (
            <div key={r.Enrolment_ID} className="row-item" style={{ alignItems: 'center' }}>
              {u ? <Avatar user={u} size={30} /> : null}
              <span style={{ flex: 1 }}><span className="headline">{u?.Full_Name}</span><br /><span className="footnote subtle">{u?.Matric_Or_Staff_No} · {r.Semester}</span></span>
              <button className="btn plain small" style={{ color: 'var(--red-text)' }} onClick={async () => { await unenrol(r.Enrolment_ID); showToast('Removed from this OCC') }}>Remove</button>
            </div>
          )
        }) : <EmptyState>No students yet.</EmptyState>}
      </Card>
    </Layout>
  )
}

/** FDD 3.3 Publish faculty-wide notice */
export function AdminNotice() {
  const { postFacultyNotice, showToast } = useStore()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return setError('Add a title and a message.')
    await postFacultyNotice({ title: title.trim(), content: content.trim() })
    showToast('Published to everyone in FCSIT')
    navigate('/admin/announcements')
  }
  return (
    <Layout title="Faculty notice">
      <form className="card card-pad form" onSubmit={submit} style={{ maxWidth: 720 }}>
        <p className="muted">For notices that apply to everyone in FCSIT, such as exam schedules or facility closures. It appears in every user’s feed and the archive.</p>
        <div className="field"><label htmlFor="fn-t">Title</label><input id="fn-t" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Block B lifts closed for maintenance" /></div>
        <div className="field"><label htmlFor="fn-c">Message</label><textarea id="fn-c" className="input" value={content} onChange={(e) => setContent(e.target.value)} /></div>
        {error ? <p className="error" role="alert">{error}</p> : null}
        <div><button className="btn large" type="submit">Publish to FCSIT</button></div>
      </form>
    </Layout>
  )
}

export function AdminArchive() {
  const { currentUser } = useStore()
  return (
    <Layout title="Archive">
      <Archive user={currentUser} />
    </Layout>
  )
}
