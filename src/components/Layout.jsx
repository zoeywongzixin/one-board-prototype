import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useStore } from '../store/StoreContext.jsx'
import { fmtDateLong, toISODate } from '../lib/dates.js'
import { Avatar, BrandMark, Icon, Toast } from './ui.jsx'

// Labels name what is inside each page (specific beats generic).
export const NAV = {
  Student: [
    { to: '/student', label: 'Timetable', icon: 'timetable', end: true },
    { to: '/student/deadlines', label: 'Deadlines', icon: 'deadline' },
    { to: '/student/announcements', label: 'Announcements', icon: 'megaphone' },
    { to: '/student/notifications', label: 'Alerts', icon: 'bell', badge: 'unread' },
  ],
  Lecturer: [
    { to: '/lecturer', label: 'Timetable', icon: 'timetable', end: true },
    { to: '/lecturer/spectrum', label: 'Post in SPeCTRUM', short: 'SPeCTRUM', icon: 'megaphone' },
    { to: '/lecturer/post', label: 'Post in One Board', short: 'Post', icon: 'post' },
    { to: '/lecturer/posts', label: 'My posts', short: 'Posts', icon: 'list' },
    { to: '/lecturer/deadlines', label: 'Deadlines', icon: 'deadline' },
  ],
  Admin: [
    { to: '/admin', label: 'User accounts', short: 'Users', icon: 'users', end: true },
    { to: '/admin/courses', label: 'Courses & OCCs', short: 'Courses', icon: 'course' },
    { to: '/admin/enrolments', label: 'Enrolments', icon: 'enrol' },
    { to: '/admin/notice', label: 'Faculty notice', short: 'Notice', icon: 'megaphone' },
  ],
}

export default function Layout({ title, subtitle, actions, children }) {
  const { currentUser, state, logout, resetDemo, today, backend } = useStore()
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
          <BrandMark />
          <span>
            <span className="brand-name">One Board</span>
            <br />
            <span className="brand-sub">FCSIT · Universiti Malaya</span>
          </span>
        </Link>

        <nav className="nav" aria-label="Main">
          {items.map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end}>
              <Icon name={it.icon} />
              {it.label}
              {it.badge === 'unread' && unread > 0 ? <span className="count" aria-label={`${unread} unread`}>{unread}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="user-box">
          <Avatar user={currentUser} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="name">{currentUser.Full_Name}</div>
            <div className="meta">{currentUser.Role} · {currentUser.Matric_Or_Staff_No}</div>
          </div>
          <button className="icon-btn" onClick={doLogout} aria-label="Log out" title="Log out" style={{ width: 32, height: 32 }}>
            <Icon name="logout" size={16} />
          </button>
        </div>
      </aside>

      <div className="main">
        <div className="demo-note">
          <span className={`dot ${backend === 'supabase' ? '' : 'local'}`} aria-hidden="true" />
          <span>{backend === 'supabase' ? 'Live' : 'Demo mode'}<span className="hide-mobile">{backend === 'supabase' ? ' · changes sync to every device' : ' · data is saved in this browser'}</span></span>
          <span aria-hidden="true">·</span>
          <button onClick={doLogout}>Switch user</button>
          <span aria-hidden="true">·</span>
          <button onClick={() => window.confirm('Reset all demo data to the starting state?') && resetDemo()}>Reset demo data</button>
        </div>
        <header className="topbar">
          <div className="topbar-title">
            <span className="footnote subtle">{subtitle || fmtDateLong(toISODate(today))}</span>
            <h1 className="large-title">{title}</h1>
          </div>
          <div className="topbar-actions">
            {actions}
            {currentUser.Role === 'Student' ? (
              <Link to="/student/notifications" className="icon-btn" aria-label={`Alerts, ${unread} unread`}>
                <Icon name="bell" size={19} />
                {unread > 0 ? <span className="dot">{unread}</span> : null}
              </Link>
            ) : null}
          </div>
        </header>
        <main className="content">{children}</main>
      </div>

      <nav className="tabbar" aria-label="Main (mobile)">
        {items
          .filter((it) => !it.desktopOnly)
          .map((it) => (
            <NavLink key={it.to} to={it.to} end={it.end}>
              <Icon name={it.icon} size={22} />
              {it.short || it.label}
              {it.badge === 'unread' && unread > 0 ? <span className="count">{unread}</span> : null}
            </NavLink>
          ))}
      </nav>
      <Toast />
    </div>
  )
}
