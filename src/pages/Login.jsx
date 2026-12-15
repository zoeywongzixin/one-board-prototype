import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/StoreContext.jsx'
import { DEMO_PASSWORD } from '../data/seed.js'
import { Toast } from '../components/ui.jsx'

export const HOME = { Student: '/student', Lecturer: '/lecturer', Admin: '/admin' }

const DEMO = [
  { id: 10, note: 'Year 2 student, 6 courses' },
  { id: 2, note: 'Lecturer, WIA2006 OCC 1 and WIA2001' },
  { id: 1, note: 'FCSIT academic office' },
]

export default function Login() {
  const { state, login, loginAs } = useStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const submit = (e) => {
    e.preventDefault()
    const res = login(email, password)
    if (!res.ok) return setError(res.error)
    navigate(HOME[res.user.Role])
  }

  const quick = (id) => {
    const u = state.users.find((x) => x.User_ID === id)
    loginAs(id)
    navigate(HOME[u.Role])
  }

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="eyebrow">UniBoard · WIA2006 · FCSIT, Universiti Malaya</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <h1>One Board</h1>
          <p className="tagline">
            Announcements that update your{' '}
            <span className="circle">
              timetable
              <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
                <path d="M18 10 C 70 0, 170 2, 192 22 C 202 38, 182 56, 110 57 C 50 58, 6 52, 4 34 C 2 20, 26 8, 64 5" fill="none" stroke="#C8261B" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </span>
            .
          </p>
          <p className="muted" style={{ maxWidth: 520 }}>
            Lecturers post a change once. The live timetable updates by itself, and only the students in that class get an alert.
          </p>
        </div>
        <div className="mono muted" style={{ fontSize: 12 }}>GROUP 3 · OCC 1 · SEM 1 2026/27</div>
      </section>

      <section className="login-panel">
        <div>
          <h2 style={{ fontSize: 28 }}>Log in</h2>
          <p className="muted">Use your UM email.</p>
        </div>

        <form className="form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">UM email</label>
            <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="24001001@siswa.um.edu.my" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {error ? <p className="error" role="alert">{error}</p> : null}
          <button className="btn" type="submit">Log in</button>
        </form>

        <div className="form" style={{ gap: 10 }}>
          <div className="eyebrow">Demo accounts · password {DEMO_PASSWORD}</div>
          <div className="demo-accounts">
            {DEMO.map(({ id, note }) => {
              const u = state.users.find((x) => x.User_ID === id)
              if (!u) return null
              return (
                <button key={id} className="demo-account" onClick={() => quick(id)}>
                  <span>
                    <span className="who">{u.Full_Name}</span>
                    <br />
                    <span className="muted" style={{ fontSize: 13 }}>{note}</span>
                  </span>
                  <span className={`tag ${u.Role === 'Student' ? '' : u.Role === 'Lecturer' ? 'red' : 'dark'}`}>{u.Role}</span>
                </button>
              )
            })}
          </div>
        </div>
      </section>
      <Toast />
    </div>
  )
}
