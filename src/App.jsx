import { Navigate, Route, Routes } from 'react-router-dom'
import { useStore } from './store/StoreContext.jsx'
import { BrandMark } from './components/ui.jsx'
import Login, { HOME } from './pages/Login.jsx'
import Today from './pages/student/Today.jsx'
import { StudentAnnouncements, StudentDeadlines, StudentNotifications, StudentTimetable } from './pages/student/StudentPages.jsx'
import PostAnnouncement from './pages/lecturer/PostAnnouncement.jsx'
import { LecturerArchive, LecturerDeadlines, LecturerOverview, LecturerTimetable, MyAnnouncements } from './pages/lecturer/LecturerPages.jsx'
import { AdminArchive, AdminCourses, AdminEnrolments, AdminNotice, AdminOverview, AdminUsers } from './pages/admin/AdminPages.jsx'

/** Role-based access (FDD 1.3): each role only reaches its own pages. */
function RequireRole({ role, children }) {
  const { currentUser } = useStore()
  if (!currentUser || !currentUser.Is_Active) return <Navigate to="/login" replace />
  if (currentUser.Role !== role) return <Navigate to={HOME[currentUser.Role]} replace />
  return children
}

function Loading() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }} role="status" aria-live="polite">
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <BrandMark size={44} />
        <span className="footnote subtle">Loading One Board…</span>
      </div>
    </div>
  )
}

export default function App() {
  const { currentUser, ready } = useStore()
  if (!ready) return <Loading />
  const home = currentUser ? HOME[currentUser.Role] : '/login'
  const S = (el) => <RequireRole role="Student">{el}</RequireRole>
  const L = (el) => <RequireRole role="Lecturer">{el}</RequireRole>
  const A = (el) => <RequireRole role="Admin">{el}</RequireRole>

  return (
    <Routes>
      <Route path="/login" element={currentUser ? <Navigate to={home} replace /> : <Login />} />

      <Route path="/student" element={S(<Today />)} />
      <Route path="/student/timetable" element={S(<StudentTimetable />)} />
      <Route path="/student/deadlines" element={S(<StudentDeadlines />)} />
      <Route path="/student/announcements" element={S(<StudentAnnouncements />)} />
      <Route path="/student/notifications" element={S(<StudentNotifications />)} />

      <Route path="/lecturer" element={L(<LecturerOverview />)} />
      <Route path="/lecturer/post" element={L(<PostAnnouncement />)} />
      <Route path="/lecturer/posts" element={L(<MyAnnouncements />)} />
      <Route path="/lecturer/deadlines" element={L(<LecturerDeadlines />)} />
      <Route path="/lecturer/timetable" element={L(<LecturerTimetable />)} />
      <Route path="/lecturer/announcements" element={L(<LecturerArchive />)} />

      <Route path="/admin" element={A(<AdminOverview />)} />
      <Route path="/admin/users" element={A(<AdminUsers />)} />
      <Route path="/admin/courses" element={A(<AdminCourses />)} />
      <Route path="/admin/enrolments" element={A(<AdminEnrolments />)} />
      <Route path="/admin/notice" element={A(<AdminNotice />)} />
      <Route path="/admin/announcements" element={A(<AdminArchive />)} />

      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  )
}
