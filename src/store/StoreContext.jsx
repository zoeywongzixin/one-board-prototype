// App state for the prototype. There is no server: all tables live in the
// browser's localStorage, so the demo works from a static GitHub Pages link.
// Each action below is named after the FDD function / DFD process it implements.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { buildSeed, DEMO_PASSWORD } from '../data/seed.js'
import { demoToday } from '../lib/dates.js'
import { affectedStudents, describeChange } from '../lib/schedule.js'

const DATA_KEY = 'oneboard.data.v1'
const SESSION_KEY = 'oneboard.session.v1'

const StoreContext = createContext(null)

function loadData() {
  try {
    const raw = localStorage.getItem(DATA_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* storage unavailable or corrupted: fall back to fresh demo data */
  }
  return buildSeed(demoToday())
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? Number(raw) : null
  } catch {
    return null
  }
}

const nextId = (rows, key) => rows.reduce((m, r) => Math.max(m, r[key]), 0) + 1
const courseLabel = (state, occId) => {
  const o = state.occs.find((x) => x.OCC_ID === occId)
  return o ? `${o.Course_Code} ${o.OCC_Number}` : ''
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(loadData)
  const [currentUserId, setCurrentUserId] = useState(loadSession)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(state))
    } catch {
      /* ignore: the demo still works for this visit */
    }
  }, [state])

  useEffect(() => {
    try {
      if (currentUserId) localStorage.setItem(SESSION_KEY, String(currentUserId))
      else localStorage.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
  }, [currentUserId])

  const showToast = useCallback((message) => {
    setToast({ message, id: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3800)
    return () => clearTimeout(t)
  }, [toast])

  const currentUser = state.users.find((u) => u.User_ID === currentUserId) || null

  // ---------- 1.0 User access ----------
  const login = useCallback(
    (email, password) => {
      const user = state.users.find((u) => u.UM_Email.toLowerCase() === email.trim().toLowerCase())
      if (!user || user.Password_Hash !== password) return { ok: false, error: 'Wrong email or password.' }
      if (!user.Is_Active) return { ok: false, error: 'This account has been deactivated. Please contact the FCSIT academic office.' }
      setCurrentUserId(user.User_ID)
      return { ok: true, user }
    },
    [state.users],
  )

  const loginAs = useCallback((userId) => setCurrentUserId(userId), [])
  const logout = useCallback(() => setCurrentUserId(null), [])

  // ---------- 3.0 Announcements (+ 4.2 timetable, 5.1 deadline, 6.0 alerts) ----------
  /**
   * Post one announcement to one or more OCCs. Optionally carries a class change
   * and/or a deadline. Mirrors the WP8 activity diagram: save the announcement,
   * then (if there is a change) update the timetable and alert enrolled students.
   */
  const postAnnouncement = useCallback(
    ({ occIds, title, content, change, deadline }) => {
      let summary = { posts: 0, alerted: 0 }
      setState((s) => {
        const now = new Date().toISOString()
        let annId = nextId(s.announcements, 'Announcement_ID')
        let chId = nextId(s.timetableChanges, 'Change_ID')
        let dlId = nextId(s.deadlines, 'Deadline_ID')
        let nId = nextId(s.notifications, 'Notification_ID')
        const announcements = [...s.announcements]
        const timetableChanges = [...s.timetableChanges]
        const deadlines = [...s.deadlines]
        const notifications = [...s.notifications]
        const alertedStudents = new Set()

        for (const occId of occIds) {
          const occ = s.occs.find((o) => o.OCC_ID === occId)
          announcements.push({ Announcement_ID: annId, Author_ID: currentUserId, OCC_ID: occId, Title: title, Content: content, Category: 'Course', Created_At: now, Updated_At: null })

          const messages = []
          if (change) {
            const row = { Change_ID: chId++, Announcement_ID: annId, OCC_ID: occId, Affected_Date: change.Affected_Date, Change_Type: change.Change_Type, New_Time: change.New_Time || null, New_Venue: change.New_Venue || null }
            timetableChanges.push(row)
            messages.push(describeChange(row, occ))
          }
          if (deadline) {
            deadlines.push({ Deadline_ID: dlId++, Announcement_ID: annId, OCC_ID: occId, Task_Title: deadline.Task_Title, Original_Due_Date: deadline.Due_Date, Extended_Due_Date: null })
            messages.push(`new deadline – ${deadline.Task_Title}`)
          }
          // Targeted alert only when the timetable or calendar changes (6.1, 6.2).
          if (messages.length) {
            for (const sid of affectedStudents(s, occId)) {
              notifications.push({ Notification_ID: nId++, User_ID: sid, Announcement_ID: annId, Message: `${courseLabel(s, occId)}: ${messages.join('; ')}`, Is_Read: false, Sent_At: now })
              alertedStudents.add(sid)
            }
          }
          annId++
        }
        summary = { posts: occIds.length, alerted: alertedStudents.size }
        return { ...s, announcements, timetableChanges, deadlines, notifications }
      })
      return summary
    },
    [currentUserId],
  )

  /** 3.3 Publish faculty-wide notice (Admin). Goes to every user's feed. */
  const postFacultyNotice = useCallback(
    ({ title, content }) => {
      setState((s) => ({
        ...s,
        announcements: [
          ...s.announcements,
          { Announcement_ID: nextId(s.announcements, 'Announcement_ID'), Author_ID: currentUserId, OCC_ID: null, Title: title, Content: content, Category: 'Faculty', Created_At: new Date().toISOString(), Updated_At: null },
        ],
      }))
    },
    [currentUserId],
  )

  /** 3.4 Edit own announcement; linked change and deadline are corrected too. */
  const editAnnouncement = useCallback((annId, { title, content, change, deadline }) => {
    setState((s) => {
      const now = new Date().toISOString()
      const ann = s.announcements.find((a) => a.Announcement_ID === annId)
      let nId = nextId(s.notifications, 'Notification_ID')
      const notifications = [...s.notifications]
      let linkedChanged = false

      const timetableChanges = s.timetableChanges.map((ch) => {
        if (ch.Announcement_ID !== annId || !change) return ch
        linkedChanged = true
        return { ...ch, ...change }
      })
      const deadlines = s.deadlines.map((d) => {
        if (d.Announcement_ID !== annId || !deadline) return d
        linkedChanged = true
        return { ...d, Task_Title: deadline.Task_Title, Original_Due_Date: deadline.Due_Date }
      })
      if (linkedChanged && ann?.OCC_ID) {
        for (const sid of affectedStudents(s, ann.OCC_ID)) {
          notifications.push({ Notification_ID: nId++, User_ID: sid, Announcement_ID: annId, Message: `${courseLabel(s, ann.OCC_ID)}: update to “${title}”`, Is_Read: false, Sent_At: now })
        }
      }
      return {
        ...s,
        announcements: s.announcements.map((a) => (a.Announcement_ID === annId ? { ...a, Title: title, Content: content, Updated_At: now } : a)),
        timetableChanges,
        deadlines,
        notifications,
      }
    })
  }, [])

  /** 3.4 Delete own announcement with its linked change, deadline and alerts. */
  const deleteAnnouncement = useCallback((annId) => {
    setState((s) => ({
      ...s,
      announcements: s.announcements.filter((a) => a.Announcement_ID !== annId),
      timetableChanges: s.timetableChanges.filter((c) => c.Announcement_ID !== annId),
      deadlines: s.deadlines.filter((d) => d.Announcement_ID !== annId),
      notifications: s.notifications.filter((n) => n.Announcement_ID !== annId),
    }))
  }, [])

  // ---------- 5.0 Deadlines ----------
  /** 5.1 Extend a deadline. Posts a short announcement and alerts the OCC (5.2, 6.2). */
  const extendDeadline = useCallback(
    (deadlineId, newDue, note) => {
      setState((s) => {
        const dl = s.deadlines.find((d) => d.Deadline_ID === deadlineId)
        if (!dl) return s
        const now = new Date().toISOString()
        const annId = nextId(s.announcements, 'Announcement_ID')
        let nId = nextId(s.notifications, 'Notification_ID')
        const notifications = [...s.notifications]
        for (const sid of affectedStudents(s, dl.OCC_ID)) {
          notifications.push({ Notification_ID: nId++, User_ID: sid, Announcement_ID: annId, Message: `${courseLabel(s, dl.OCC_ID)}: “${dl.Task_Title}” deadline extended`, Is_Read: false, Sent_At: now })
        }
        return {
          ...s,
          deadlines: s.deadlines.map((d) => (d.Deadline_ID === deadlineId ? { ...d, Extended_Due_Date: newDue } : d)),
          announcements: [
            ...s.announcements,
            { Announcement_ID: annId, Author_ID: currentUserId, OCC_ID: dl.OCC_ID, Title: `Deadline extended: ${dl.Task_Title}`, Content: note || `The deadline for “${dl.Task_Title}” has been extended.`, Category: 'Course', Created_At: now, Updated_At: null },
          ],
          notifications,
        }
      })
    },
    [currentUserId],
  )

  // ---------- 6.0 Notifications ----------
  const markRead = useCallback((notificationId) => {
    setState((s) => ({ ...s, notifications: s.notifications.map((n) => (n.Notification_ID === notificationId ? { ...n, Is_Read: true } : n)) }))
  }, [])

  const markAllRead = useCallback(() => {
    setState((s) => ({ ...s, notifications: s.notifications.map((n) => (n.User_ID === currentUserId ? { ...n, Is_Read: true } : n)) }))
  }, [currentUserId])

  // ---------- 1.2 / 1.3 Admin: users ----------
  const saveUser = useCallback((user) => {
    let error = null
    setState((s) => {
      const clash = s.users.find((u) => u.UM_Email.toLowerCase() === user.UM_Email.toLowerCase() && u.User_ID !== user.User_ID)
      if (clash) {
        error = 'Another account already uses this email.'
        return s
      }
      if (user.User_ID) {
        return { ...s, users: s.users.map((u) => (u.User_ID === user.User_ID ? { ...u, ...user } : u)) }
      }
      return { ...s, users: [...s.users, { ...user, User_ID: nextId(s.users, 'User_ID'), Password_Hash: DEMO_PASSWORD, Is_Active: true }] }
    })
    return error
  }, [])

  const setUserActive = useCallback((userId, active) => {
    setState((s) => ({ ...s, users: s.users.map((u) => (u.User_ID === userId ? { ...u, Is_Active: active } : u)) }))
  }, [])

  // ---------- 2.0 Admin: courses, OCCs, enrolments ----------
  const saveCourse = useCallback((course) => {
    setState((s) => {
      const exists = s.courses.some((c) => c.Course_Code === course.Course_Code)
      return { ...s, courses: exists ? s.courses.map((c) => (c.Course_Code === course.Course_Code ? course : c)) : [...s.courses, course] }
    })
  }, [])

  const saveOcc = useCallback((occ) => {
    setState((s) => {
      if (occ.OCC_ID) return { ...s, occs: s.occs.map((o) => (o.OCC_ID === occ.OCC_ID ? occ : o)) }
      return { ...s, occs: [...s.occs, { ...occ, OCC_ID: nextId(s.occs, 'OCC_ID') }] }
    })
  }, [])

  const enrol = useCallback((studentId, occId) => {
    setState((s) => {
      if (s.enrolments.some((e) => e.Student_ID === studentId && e.OCC_ID === occId)) return s
      return { ...s, enrolments: [...s.enrolments, { Enrolment_ID: nextId(s.enrolments, 'Enrolment_ID'), Student_ID: studentId, OCC_ID: occId, Semester: 'Sem 1 2026/27' }] }
    })
  }, [])

  const unenrol = useCallback((enrolmentId) => {
    setState((s) => ({ ...s, enrolments: s.enrolments.filter((e) => e.Enrolment_ID !== enrolmentId) }))
  }, [])

  const resetDemo = useCallback(() => {
    setState(buildSeed(demoToday()))
    showToast('Demo data has been reset.')
  }, [showToast])

  const value = useMemo(
    () => ({
      state,
      currentUser,
      today: demoToday(),
      toast,
      showToast,
      login,
      loginAs,
      logout,
      postAnnouncement,
      postFacultyNotice,
      editAnnouncement,
      deleteAnnouncement,
      extendDeadline,
      markRead,
      markAllRead,
      saveUser,
      setUserActive,
      saveCourse,
      saveOcc,
      enrol,
      unenrol,
      resetDemo,
    }),
    [state, currentUser, toast, showToast, login, loginAs, logout, postAnnouncement, postFacultyNotice, editAnnouncement, deleteAnnouncement, extendDeadline, markRead, markAllRead, saveUser, setUserActive, saveCourse, saveOcc, enrol, unenrol, resetDemo],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
