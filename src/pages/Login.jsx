import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { useStore } from '../store/StoreContext.jsx'
import { DEMO_PASSWORD } from '../data/seed.js'
import { Avatar, BrandMark, Icon, SPRING, Toast } from '../components/ui.jsx'

export const HOME = { Student: '/student', Lecturer: '/lecturer', Admin: '/admin' }

const DEMO = [
  { id: 10, note: 'Student · Year 2, six courses' },
  { id: 2, note: 'Lecturer · WIA2006 OCC 1, WIA2001' },
  { id: 1, note: 'Admin · FCSIT academic office' },
]

/** The WP1 idea in one picture: a class is struck out and stamped, then an alert arrives. */
function HeroPreview() {
  const reduce = useReducedMotion()
  const delay = (s) => (reduce ? { duration: 0 } : { ...SPRING, delay: s })
  return (
    <div className="preview-card" aria-label="Example: WIA2006 on Wednesday at 10:00 is cancelled and students are alerted">
      <div className="tt" style={{ gridTemplateColumns: '54px repeat(3, minmax(0, 1fr))', boxShadow: 'none', borderRadius: 12, border: '1px solid var(--separator)' }}>
        <div className="tt-corner" />
        {['MON', 'TUE', 'WED'].map((d) => <div key={d} className="tt-head">{d}</div>)}
        {[
          ['08:00', ['WIX1003', 'BK2'], null, null],
          ['09:00', null, ['WIA2001', 'DK3'], ['WIX1002', 'MM4']],
          ['10:00', ['WIA2004', 'BK1'], null, 'cancel'],
        ].map(([t, ...cells], r) => [
          <div key={t} className={`tt-time ${r === 0 ? 'first' : ''}`}>{t}</div>,
          ...cells.map((c, i) => (
            <div key={t + i} className={`tt-cell ${r === 0 ? 'first' : ''}`} style={{ minHeight: 50, padding: 4 }}>
              {c === 'cancel' ? (
                <div className="tt-class cancelled" style={{ '--c': '#5856d6', margin: 0 }}>
                  <span className="code" style={{ position: 'relative', display: 'inline-block', alignSelf: 'flex-start' }}>
                    WIA2006 · DK1
                    <motion.span aria-hidden="true" style={{ position: 'absolute', left: -3, right: -3, top: '54%', height: 2, background: '#ff3b30', borderRadius: 2, transformOrigin: 'left', rotate: -2.5 }} initial={{ scaleX: reduce ? 1 : 0 }} animate={{ scaleX: 1 }} transition={delay(0.6)} />
                  </span>
                  <motion.span className="stamp" initial={reduce ? false : { opacity: 0, scale: 1.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', bounce: 0.3, duration: 0.4, delay: reduce ? 0 : 1 }}>Cancelled</motion.span>
                </div>
              ) : c ? (
                <div className="tt-class" style={{ '--c': ['#007aff', '#ff9500', '#34c759', '#af52de'][(r + i) % 4], margin: 0 }}>
                  <span className="code">{c[0]} · <span className="muted" style={{ fontWeight: 400 }}>{c[1]}</span></span>
                </div>
              ) : null}
            </div>
          )),
        ])}
      </div>
      <motion.div className="callout blue" initial={reduce ? false : { opacity: 0, y: -8, scale: 0.97, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }} transition={delay(1.5)} style={{ alignItems: 'center' }}>
        <Icon name="bell" />
        <span className="footnote"><strong>WIA2006 OCC 1</strong> · Wednesday 10:00 is cancelled. Only students in this OCC were told.</span>
      </motion.div>
    </div>
  )
}

export default function Login() {
  const { state, login, loginAs } = useStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const res = await login(email, password)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    navigate(HOME[res.user.Role])
  }

  const quick = (id) => {
    const u = state.users.find((x) => x.User_ID === id)
    loginAs(id)
    navigate(HOME[u.Role])
  }

  return (
    <div className="login">
      <section className="login-hero">
        <div className="brand" style={{ padding: 0 }}>
          <BrandMark size={34} />
          <span className="footnote muted" style={{ fontWeight: 600 }}>UniBoard · FCSIT, Universiti Malaya</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <h1>One Board.</h1>
          <p className="tag">
            Announcements that <em>update your timetable.</em>
          </p>
          <p className="muted" style={{ maxWidth: 500, fontSize: 17 }}>
            A lecturer posts a change once. Your timetable updates by itself, and only the students in that class get an alert.
          </p>
        </div>
        <HeroPreview />
      </section>

      <section className="login-panel">
        <div>
          <h2 className="large-title">Log in</h2>
          <p className="muted">Use your UM email.</p>
        </div>

        <form className="form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">UM email</label>
            <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="24001001@siswa.um.edu.my" required style={{ minHeight: 44 }} />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} required style={{ minHeight: 44 }} />
          </div>
          {error ? <p className="error" role="alert">{error}</p> : null}
          <button className="btn large" type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
        </form>

        <div className="form" style={{ gap: 8 }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="headline">Try a demo account</span>
            <span className="footnote subtle">Password: {DEMO_PASSWORD}</span>
          </div>
          <div className="demo-list">
            {DEMO.map(({ id, note }) => {
              const u = state.users.find((x) => x.User_ID === id)
              if (!u) return null
              return (
                <button key={id} className="demo-account" onClick={() => quick(id)}>
                  <Avatar user={u} size={36} />
                  <span>
                    <span className="who">{u.Full_Name}</span>
                    <br />
                    <span className="footnote muted">{note}</span>
                  </span>
                  <span className="chev"><Icon name="chevR" size={16} /></span>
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
