import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { AnnouncementItem, Archive } from '../../components/shared.jsx'
import { EmptyState, Modal, useLookup } from '../../components/ui.jsx'
import { useStore } from '../../store/StoreContext.jsx'
import { WEEKDAYS } from '../../lib/dates.js'
import { affectedStudents } from '../../lib/schedule.js'

const ROLE_TONE = { Student: '', Lecturer: 'red', Admin: 'dark' }

export function AdminOverview() {
  const { state } = useStore()
  const count = (role) => state.users.filter((u) => u.Role === role && u.Is_Active).length
  const recent = [...state.announcements].sort((a, b) => b.Created_At.localeCompare(a.Created_At)).slice(0, 4)
  return (
    <Layout title="Admin overview">
      <section className="card">
        <div className="grid-3">
          <div className="stat">
            <span className="eyebrow">Active users</span>
            <span className="num">{state.users.filter((u) => u.Is_Active).length}</span>
            <span className="muted">{count('Student')} students · {count('Lecturer')} lecturers · {count('Admin')} admin</span>
          </div>
          <div className="stat">
            <span className="eyebrow">Courses / OCCs</span>
            <span className="num">{state.courses.length} / {state.occs.length}</span>
            <span className="muted">{state.enrolments.length} enrolments</span>
          </div>
          <div className="stat">
            <span className="eyebrow">Announcements</span>
            <span className="num">{state.announcements.length}</span>
            <span className="muted">{state.notifications.length} targeted alerts sent</span>
          </div>
        </div>
      </section>
      <div className="split">
        <section className="card">
          <div className="card-head">
            <h2>Latest announcements</h2>
            <Link className="btn secondary small" to="/admin/announcements">Archive</Link>
          </div>
          {recent.map((a) => <AnnouncementItem key={a.Announcement_ID} a={a} />)}
        </section>
        <section className="card">
          <div className="card-head"><h2>Admin tasks</h2></div>
          <div className="card-pad form" style={{ gap: 10 }}>
            <Link className="btn" to="/admin/users">Manage user accounts</Link>
            <Link className="btn secondary" to="/admin/courses">Set up courses and OCC schedules</Link>
            <Link className="btn secondary" to="/admin/enrolments">Enrol students in OCCs</Link>
            <Link className="btn secondary" to="/admin/notice">Publish a faculty-wide notice</Link>
          </div>
        </section>
      </div>
    </Layout>
  )
}

/** 1.2 Manage user accounts, 1.3 Assign roles */
export function AdminUsers() {
  const { state, setUserActive, showToast } = useStore()
  const [editing, setEditing] = useState(null)
  const [role, setRole] = useState('All')
  const [q, setQ] = useState('')
  const rows = state.users
    .filter((u) => role === 'All' || u.Role === role)
    .filter((u) => !q || `${u.Full_Name} ${u.UM_Email} ${u.Matric_Or_Staff_No}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <Layout title="User accounts" actions={<button className="btn" onClick={() => setEditing({})}>Add user</button>}>
      <div className="row">
        <div className="segmented" role="group" aria-label="Filter by role">
          {['All', 'Student', 'Lecturer', 'Admin'].map((r) => (
            <button key={r} aria-pressed={role === r} onClick={() => setRole(r)}>{r}</button>
          ))}
        </div>
        <div className="field" style={{ maxWidth: 320 }}>
          <label className="sr-only" htmlFor="u-q">Search users</label>
          <input id="u-q" className="input" placeholder="Search name, email or number" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <section className="card table-wrap">
        <table className="table">
          <thead>
            <tr><th>Name</th><th>UM email</th><th>Matric / staff no.</th><th>Role</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.User_ID} style={u.Is_Active ? undefined : { color: '#8C877E' }}>
                <td><strong>{u.Full_Name}</strong></td>
                <td className="mono" style={{ fontSize: 13 }}>{u.UM_Email}</td>
                <td className="mono" style={{ fontSize: 13 }}>{u.Matric_Or_Staff_No}</td>
                <td><span className={`tag ${ROLE_TONE[u.Role]}`}>{u.Role}</span></td>
                <td>{u.Is_Active ? <span className="tag green">Active</span> : <span className="tag plain">Deactivated</span>}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn secondary small" onClick={() => setEditing(u)}>Edit</button>{' '}
                  {u.Role !== 'Admin' ? (
                    <button
                      className="btn secondary small"
                      onClick={() => {
                        setUserActive(u.User_ID, !u.Is_Active)
                        showToast(`${u.Full_Name} ${u.Is_Active ? 'deactivated' : 'reactivated'}.`)
                      }}
                    >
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
      {editing ? <UserModal user={editing} onClose={() => setEditing(null)} /> : null}
    </Layout>
  )
}

function UserModal({ user, onClose }) {
  const { saveUser, showToast } = useStore()
  const [form, setForm] = useState({ Full_Name: '', UM_Email: '', Matric_Or_Staff_No: '', Role: 'Student', ...user })
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const save = () => {
    if (!form.Full_Name.trim() || !form.UM_Email.trim() || !form.Matric_Or_Staff_No.trim()) return setError('Fill in every field.')
    if (!/^[^@\s]+@(siswa\.)?um\.edu\.my$/i.test(form.UM_Email.trim())) return setError('Use a UM email (@um.edu.my or @siswa.um.edu.my).')
    const err = saveUser({ ...form, UM_Email: form.UM_Email.trim() })
    if (err) return setError(err)
    showToast(user.User_ID ? 'User updated.' : 'User added. Default password: demo123')
    onClose()
  }
  return (
    <Modal title={user.User_ID ? 'Edit user' : 'Add user'} onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" onClick={save}>Save</button></>}>
      <div className="form">
        <div className="field"><label htmlFor="n">Full name</label><input id="n" className="input" value={form.Full_Name} onChange={set('Full_Name')} /></div>
        <div className="field"><label htmlFor="em">UM email</label><input id="em" className="input" value={form.UM_Email} onChange={set('UM_Email')} placeholder="name@siswa.um.edu.my" /></div>
        <div className="row">
          <div className="field"><label htmlFor="no">Matric / staff no.</label><input id="no" className="input" value={form.Matric_Or_Staff_No} onChange={set('Matric_Or_Staff_No')} /></div>
          <div className="field">
            <label htmlFor="r">Role</label>
            <select id="r" className="input" value={form.Role} onChange={set('Role')}>
              <option>Student</option><option>Lecturer</option><option>Admin</option>
            </select>
          </div>
        </div>
        <p className="hint muted" style={{ fontSize: 13 }}>The role decides which pages the user sees: Student, Lecturer or Admin.</p>
        {error ? <p className="error" role="alert">{error}</p> : null}
      </div>
    </Modal>
  )
}

/** 2.1 Manage courses and OCCs */
export function AdminCourses() {
  const { state } = useStore()
  const { user } = useLookup()
  const [occEdit, setOccEdit] = useState(null)
  const [courseEdit, setCourseEdit] = useState(null)
  return (
    <Layout title="Courses & OCCs" actions={<><button className="btn secondary" onClick={() => setCourseEdit({})}>Add course</button><button className="btn" onClick={() => setOccEdit({})}>Add OCC</button></>}>
      {state.courses.map((c) => {
        const occs = state.occs.filter((o) => o.Course_Code === c.Course_Code)
        return (
          <section className="card" key={c.Course_Code}>
            <div className="card-head">
              <div>
                <span className="eyebrow">{c.Course_Code} · {c.Credit_Hours} credit hours</span>
                <h2>{c.Course_Name}</h2>
              </div>
              <button className="btn secondary small" onClick={() => setCourseEdit(c)}>Edit</button>
            </div>
            {occs.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>OCC</th><th>Lecturer</th><th>Weekly slot</th><th>Default venue</th><th>Students</th><th></th></tr></thead>
                  <tbody>
                    {occs.map((o) => (
                      <tr key={o.OCC_ID}>
                        <td><strong>{o.OCC_Number}</strong></td>
                        <td>{user(o.Lecturer_ID)?.Full_Name}</td>
                        <td className="mono">{o.Default_Day.slice(0, 3)} {o.Default_Time}</td>
                        <td className="mono">{o.Default_Venue}</td>
                        <td>{affectedStudents(state, o.OCC_ID).length}</td>
                        <td><button className="btn secondary small" onClick={() => setOccEdit(o)}>Edit</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState>No OCC yet.</EmptyState>
            )}
          </section>
        )
      })}
      {occEdit ? <OccModal occ={occEdit} onClose={() => setOccEdit(null)} /> : null}
      {courseEdit ? <CourseModal course={courseEdit} onClose={() => setCourseEdit(null)} /> : null}
    </Layout>
  )
}

function CourseModal({ course, onClose }) {
  const { saveCourse, showToast } = useStore()
  const [form, setForm] = useState({ Course_Code: '', Course_Name: '', Credit_Hours: 3, ...course })
  const [error, setError] = useState('')
  const save = () => {
    if (!/^[A-Z]{3}\d{4}$/.test(form.Course_Code)) return setError('Course code must look like WIA2006.')
    if (!form.Course_Name.trim()) return setError('Enter the course name.')
    saveCourse({ ...form, Credit_Hours: Number(form.Credit_Hours) })
    showToast('Course saved.')
    onClose()
  }
  return (
    <Modal title={course.Course_Code ? 'Edit course' : 'Add course'} onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" onClick={save}>Save</button></>}>
      <div className="form">
        <div className="row">
          <div className="field"><label htmlFor="cc">Course code</label><input id="cc" className="input" value={form.Course_Code} disabled={!!course.Course_Code} onChange={(e) => setForm({ ...form, Course_Code: e.target.value.toUpperCase() })} placeholder="WIA2006" /></div>
          <div className="field"><label htmlFor="ch">Credit hours</label><input id="ch" type="number" min="1" max="6" className="input" value={form.Credit_Hours} onChange={(e) => setForm({ ...form, Credit_Hours: e.target.value })} /></div>
        </div>
        <div className="field"><label htmlFor="cn">Course name</label><input id="cn" className="input" value={form.Course_Name} onChange={(e) => setForm({ ...form, Course_Name: e.target.value })} /></div>
        {error ? <p className="error" role="alert">{error}</p> : null}
      </div>
    </Modal>
  )
}

function OccModal({ occ, onClose }) {
  const { state, saveOcc, showToast } = useStore()
  const lecturers = state.users.filter((u) => u.Role === 'Lecturer' && u.Is_Active)
  const [form, setForm] = useState({ Course_Code: state.courses[0]?.Course_Code, Lecturer_ID: lecturers[0]?.User_ID, OCC_Number: 'OCC 1', Default_Day: 'Monday', Default_Time: '08:00', Default_Venue: '', ...occ })
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: k === 'Lecturer_ID' ? Number(e.target.value) : e.target.value }))
  const save = () => {
    if (!form.Default_Venue.trim()) return setError('Enter the default venue.')
    saveOcc(form)
    showToast('OCC saved. Student timetables use the new schedule from now on.')
    onClose()
  }
  return (
    <Modal title={occ.OCC_ID ? `Edit ${occ.Course_Code} ${occ.OCC_Number}` : 'Add OCC'} onClose={onClose} footer={<><button className="btn secondary" onClick={onClose}>Cancel</button><button className="btn" onClick={save}>Save</button></>}>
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
          <select id="o-l" className="input" value={form.Lecturer_ID} onChange={set('Lecturer_ID')}>
            {lecturers.map((u) => <option key={u.User_ID} value={u.User_ID}>{u.Full_Name}</option>)}
          </select>
        </div>
        <div className="row">
          <div className="field">
            <label htmlFor="o-d">Day</label>
            <select id="o-d" className="input" value={form.Default_Day} onChange={set('Default_Day')}>
              {WEEKDAYS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="o-t">Start time</label><input id="o-t" type="time" step="1800" className="input" value={form.Default_Time} onChange={set('Default_Time')} /></div>
          <div className="field"><label htmlFor="o-v">Default venue</label><input id="o-v" className="input" value={form.Default_Venue} onChange={set('Default_Venue')} placeholder="DK1" /></div>
        </div>
        {error ? <p className="error" role="alert">{error}</p> : null}
      </div>
    </Modal>
  )
}

/** 2.2 Enrol students in courses and OCCs */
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
      <p className="muted" style={{ maxWidth: 700 }}>
        Course registration happens in MAYA, which is outside the project scope, so the academic office enters enrolment here. Enrolment decides who receives each targeted alert.
      </p>
      <div className="row">
        <div className="field" style={{ maxWidth: 420 }}>
          <label htmlFor="en-occ">OCC</label>
          <select id="en-occ" className="input" value={occId} onChange={(e) => setOccId(Number(e.target.value))}>
            {state.occs.map((o) => <option key={o.OCC_ID} value={o.OCC_ID}>{occLabel(o.OCC_ID)} · {course(o.Course_Code)?.Course_Name}</option>)}
          </select>
        </div>
        <div className="field" style={{ maxWidth: 340 }}>
          <label htmlFor="en-s">Add student</label>
          <select id="en-s" className="input" value={student} onChange={(e) => setStudent(e.target.value)}>
            <option value="">Choose a student</option>
            {available.map((u) => <option key={u.User_ID} value={u.User_ID}>{u.Full_Name} ({u.Matric_Or_Staff_No})</option>)}
          </select>
        </div>
        <button
          className="btn"
          disabled={!student}
          onClick={() => {
            enrol(Number(student), occId)
            showToast(`${user(Number(student))?.Full_Name} enrolled in ${occLabel(occId)}.`)
            setStudent('')
          }}
        >
          Enrol
        </button>
      </div>
      <section className="card table-wrap">
        <div className="card-head">
          <h2>{occ ? `${occLabel(occId)} · ${occ.Default_Day} ${occ.Default_Time} · ${occ.Default_Venue}` : ''}</h2>
          <span className="tag">{rows.length} students</span>
        </div>
        {rows.length ? (
          <table className="table">
            <thead><tr><th>Student</th><th>Matric no.</th><th>Semester</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.Enrolment_ID}>
                  <td><strong>{user(r.Student_ID)?.Full_Name}</strong></td>
                  <td className="mono">{user(r.Student_ID)?.Matric_Or_Staff_No}</td>
                  <td>{r.Semester}</td>
                  <td><button className="btn secondary small" onClick={() => { unenrol(r.Enrolment_ID); showToast('Student removed from this OCC.') }}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState>No students enrolled yet.</EmptyState>
        )}
      </section>
    </Layout>
  )
}

/** 3.3 Publish faculty-wide notice */
export function AdminNotice() {
  const { postFacultyNotice, showToast } = useStore()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return setError('Add a title and a message.')
    postFacultyNotice({ title: title.trim(), content: content.trim() })
    showToast('Faculty-wide notice published to every user.')
    navigate('/admin/announcements')
  }
  return (
    <Layout title="Faculty-wide notice">
      <form className="card card-pad form" onSubmit={submit} style={{ maxWidth: 760 }}>
        <p className="muted">For notices that apply to everyone in FCSIT, such as exam schedules or facility closures. It appears in every user’s feed and archive.</p>
        <div className="field"><label htmlFor="fn-t">Title</label><input id="fn-t" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Block B lifts closed for maintenance" /></div>
        <div className="field"><label htmlFor="fn-c">Message</label><textarea id="fn-c" className="input" value={content} onChange={(e) => setContent(e.target.value)} /></div>
        {error ? <p className="error" role="alert">{error}</p> : null}
        <div><button className="btn" type="submit">Publish to all of FCSIT</button></div>
      </form>
    </Layout>
  )
}

export function AdminArchive() {
  const { currentUser } = useStore()
  return (
    <Layout title="Announcement archive">
      <Archive user={currentUser} />
    </Layout>
  )
}
