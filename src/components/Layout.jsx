import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useStore } from '../store/StoreContext.jsx'
import { fmtDateLong, toISODate } from '../lib/dates.js'
import { Icon, Toast } from './ui.jsx'

export const NAV = {
  Student: [
    { to: '/student', label: 'Today', icon: 'today', end: true },
    { to: '/student/timetable', label: 'My timetable', icon: 'timetable' },
    { to: '/student/deadlines', label: 'Deadlines', icon: 'deadline' },
    { to: '/student/announcements', label: 'Announcements', icon: 'archive' },
    { to: '/student/notifications', label: 'Alerts', icon: 'bell', badge: 'unread' },
  ],
  Lecturer: [
    { to: '/lecturer', label: 'Overview', icon: 'home', end: true },
    { to: '/lecturer/post', label: 'Post announcement', icon: 'post' },
    { to: '/lecturer/posts', label: 'My announcements', icon: 'list' },
    { to: '/lecturer/deadlines', label: 'Deadlines', icon: 'deadline' },
    { to: '/lecturer/timetable', label: 'My classes', icon: 'timetable' },
    { to: '/lecturer/announcements', label: 'Archive', icon: 'archive' },
  ],
  Admin: [
    { to: '/admin', label: 'Overview', icon: 'home', end: true },
    { to: '/admin/users', label: 'User accounts', icon: 'users' },
    { to: '/admin/courses', label: 'Courses & OCCs', icon: 'course' },
    { to: '/admin/enrolments', label: 'Enrolments', icon: 'enrol' },
    { to: '/admin/notice', label: 'Faculty notice', icon: 'megaphone' },
    { to: '/admin/announcements', label: 'Archive', icon: 'archive' },
  ],
}

export default function Layout({ title, subtitle, actions, children }) {
  const { currentUser, state, logout, resetDemo, today } = useStore()
  const navigate = useNavigate()
  const items = NAV[currentUser.Role]
  const unread = state.notifications.filter((n) => n.User_ID === currentUser.User_ID && !n.Is_Read).length

  const doLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="One Board home">
          <div className="brand-mark" aria-hidden="true">
            <div style={{ width: 18 }}>
              <span />
              <span style={{ background: '#C8261B', width: 12 }} />
              <span />
            </div>
          </div>
          <div>
            <div className="brand-name">One Board</div>
            <div className="brand-sub">FCSIT · UM</div>
          </div>
        </Link>

        <nav className="nav" aria-label="Main">
          <div className="eyebrow nav-label">{currentUser.Role}</div>
          {items.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end}>
              <Icon name={it.icon} />
              {it.label}
              {it.badge === 'unread' && unread > 0 ? <span className="count">{unread}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="user-box">
          <div className="eyebrow">Signed in as</div>
          <div className="name">{currentUser.Full_Name}</div>
          <div className="mono muted" style={{ fontSize: 12 }}>{currentUser.Matric_Or_Staff_No} · {currentUser.Role}</div>
          <button className="btn secondary small" onClick={doLogout} style={{ alignSelf: 'flex-start', marginTop: 6 }}>
            <Icon name="logout" size={16} /> Log out
          </button>
        </div>
      </aside>

      <div className="main">
        <div className="demo-banner">
          <span>PROTOTYPE · WIA2006 GROUP 3 · DATA IS SAVED IN THIS BROWSER ONLY</span>
          <button onClick={doLogout}>Switch user</button>
          <button onClick={() => window.confirm('Reset all demo data to the starting state?') && resetDemo()}>Reset demo data</button>
        </div>
        <nav className="mobile-nav" aria-label="Main (mobile)">
          {items.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end}>
              {it.label}
              {it.badge === 'unread' && unread > 0 ? ` (${unread})` : ''}
            </NavLink>
          ))}
          <a href="#/login" onClick={(e) => { e.preventDefault(); doLogout() }}>Log out</a>
        </nav>
        <header className="topbar">
          <div className="topbar-title">
            <span className="eyebrow">{subtitle || fmtDateLong(toISODate(today))}</span>
            <h1>{title}</h1>
          </div>
          <div className="topbar-actions">
            {actions}
            {currentUser.Role === 'Student' ? (
              <Link to="/student/notifications" className="icon-btn" aria-label={`Alerts, ${unread} unread`}>
                <Icon name="bell" size={20} />
                {unread > 0 ? <span className="dot">{unread}</span> : null}
              </Link>
            ) : null}
            {currentUser.Role === 'Lecturer' ? (
              <Link to="/lecturer/post" className="btn">
                <Icon name="plus" size={16} /> New announcement
              </Link>
            ) : null}
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
      <Toast />
    </div>
  )
}
