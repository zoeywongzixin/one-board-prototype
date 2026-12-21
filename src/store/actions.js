// Business rules of One Board as pure functions.
// Each takes the current state and returns { state, ops, result }:
//   state  – the next state (applied at once, so the screen responds instantly)
//   ops    – the same change as database operations (sent to Supabase when it is on)
//   result – anything the caller needs (e.g. how many students were alerted)
// Names follow the FDD functions (WP6) and DFD processes (WP7).

import { affectedStudents, describeChange } from '../lib/schedule.js'

const nextId = (rows, key) => rows.reduce((m, r) => Math.max(m, r[key]), 0) + 1
const now = () => new Date().toISOString()
const occLabel = (s, occId) => {
  const o = s.occs.find((x) => x.OCC_ID === occId)
  return o ? `${o.Course_Code} ${o.OCC_Number}` : ''
}

/** 3.1 + 3.2 + 5.1 + 6.1/6.2: post to one or more OCCs, with an optional class change and deadline. */
export function postAnnouncement(s, authorId, { occIds, title, content, change, deadline, source = 'One Board' }) {
  const t = now()
  let annId = nextId(s.announcements, 'Announcement_ID')
  let chId = nextId(s.timetableChanges, 'Change_ID')
  let dlId = nextId(s.deadlines, 'Deadline_ID')
  let nId = nextId(s.notifications, 'Notification_ID')
  const ann = [], ch = [], dl = [], nt = []
  const alerted = new Set()

  for (const occId of occIds) {
    const occ = s.occs.find((o) => o.OCC_ID === occId)
    ann.push({ Announcement_ID: annId, Author_ID: authorId, OCC_ID: occId, Title: title, Content: content, Category: 'Course', Source: source, Created_At: t, Updated_At: null })
    const messages = []
    if (change) {
      const row = { Change_ID: chId++, Announcement_ID: annId, OCC_ID: occId, Affected_Date: change.Affected_Date, Change_Type: change.Change_Type, New_Time: change.New_Time || null, New_Venue: change.New_Venue || null }
      ch.push(row)
      messages.push(describeChange(row, occ))
    }
    if (deadline) {
      dl.push({ Deadline_ID: dlId++, Announcement_ID: annId, OCC_ID: occId, Task_Title: deadline.Task_Title, Original_Due_Date: deadline.Due_Date, Extended_Due_Date: null })
      messages.push(`new deadline – ${deadline.Task_Title}`)
    }
    // Targeted alert only when the timetable or the calendar changes.
    if (messages.length) {
      for (const sid of affectedStudents(s, occId)) {
        nt.push({ Notification_ID: nId++, User_ID: sid, Announcement_ID: annId, Message: `${occLabel(s, occId)}: ${messages.join('; ')}`, Is_Read: false, Sent_At: t })
        alerted.add(sid)
      }
    }
    annId++
  }

  return {
    state: { ...s, announcements: [...s.announcements, ...ann], timetableChanges: [...s.timetableChanges, ...ch], deadlines: [...s.deadlines, ...dl], notifications: [...s.notifications, ...nt] },
    ops: [
      { type: 'insert', table: 'announcements', rows: ann },
      { type: 'insert', table: 'timetableChanges', rows: ch },
      { type: 'insert', table: 'deadlines', rows: dl },
      { type: 'insert', table: 'notifications', rows: nt },
    ],
    result: { alerted: alerted.size },
  }
}

/** 3.3 Faculty-wide notice (Admin). */
export function postFacultyNotice(s, authorId, { title, content }) {
  const row = { Announcement_ID: nextId(s.announcements, 'Announcement_ID'), Author_ID: authorId, OCC_ID: null, Title: title, Content: content, Category: 'Faculty', Source: 'One Board', Created_At: now(), Updated_At: null }
  return { state: { ...s, announcements: [...s.announcements, row] }, ops: [{ type: 'insert', table: 'announcements', rows: [row] }] }
}

/** 3.4 Edit own announcement; the linked change and deadline are corrected and students are told. */
export function editAnnouncement(s, annId, { title, content, change, deadline }) {
  const t = now()
  const ann = s.announcements.find((a) => a.Announcement_ID === annId)
  const ops = [{ type: 'update', table: 'announcements', match: { Announcement_ID: annId }, values: { Title: title, Content: content, Updated_At: t } }]
  let linked = false
  const timetableChanges = s.timetableChanges.map((c) => {
    if (c.Announcement_ID !== annId || !change) return c
    linked = true
    ops.push({ type: 'update', table: 'timetableChanges', match: { Change_ID: c.Change_ID }, values: change })
    return { ...c, ...change }
  })
  const deadlines = s.deadlines.map((d) => {
    if (d.Announcement_ID !== annId || !deadline) return d
    linked = true
    const values = { Task_Title: deadline.Task_Title, Original_Due_Date: deadline.Due_Date }
    ops.push({ type: 'update', table: 'deadlines', match: { Deadline_ID: d.Deadline_ID }, values })
    return { ...d, ...values }
  })
  const nt = []
  if (linked && ann?.OCC_ID) {
    let nId = nextId(s.notifications, 'Notification_ID')
    for (const sid of affectedStudents(s, ann.OCC_ID)) {
      nt.push({ Notification_ID: nId++, User_ID: sid, Announcement_ID: annId, Message: `${occLabel(s, ann.OCC_ID)}: update to “${title}”`, Is_Read: false, Sent_At: t })
    }
    ops.push({ type: 'insert', table: 'notifications', rows: nt })
  }
  return {
    state: { ...s, announcements: s.announcements.map((a) => (a.Announcement_ID === annId ? { ...a, Title: title, Content: content, Updated_At: t } : a)), timetableChanges, deadlines, notifications: [...s.notifications, ...nt] },
    ops,
  }
}

/** 3.4 Delete own announcement with its linked change, deadline and alerts. */
export function deleteAnnouncement(s, annId) {
  const match = { Announcement_ID: annId }
  return {
    state: {
      ...s,
      announcements: s.announcements.filter((a) => a.Announcement_ID !== annId),
      timetableChanges: s.timetableChanges.filter((c) => c.Announcement_ID !== annId),
      deadlines: s.deadlines.filter((d) => d.Announcement_ID !== annId),
      notifications: s.notifications.filter((n) => n.Announcement_ID !== annId),
    },
    // Children first, so the foreign keys are never left pointing at nothing.
    ops: ['notifications', 'deadlines', 'timetableChanges', 'announcements'].map((table) => ({ type: 'delete', table, match })),
  }
}

/** 5.1 Extend a deadline: posts a short notice and alerts the OCC (5.2, 6.2). */
export function extendDeadline(s, authorId, deadlineId, newDue, note, opts = {}) {
  const dl = s.deadlines.find((d) => d.Deadline_ID === deadlineId)
  if (!dl) return { state: s, ops: [] }
  const t = now()
  const annId = nextId(s.announcements, 'Announcement_ID')
  const ann = { Announcement_ID: annId, Author_ID: authorId, OCC_ID: dl.OCC_ID, Title: opts.title || `Deadline extended: ${dl.Task_Title}`, Content: note || `The deadline for “${dl.Task_Title}” has been extended.`, Category: 'Course', Source: opts.source || 'One Board', Created_At: t, Updated_At: null }
  let nId = nextId(s.notifications, 'Notification_ID')
  const nt = affectedStudents(s, dl.OCC_ID).map((sid) => ({ Notification_ID: nId++, User_ID: sid, Announcement_ID: annId, Message: `${occLabel(s, dl.OCC_ID)}: “${dl.Task_Title}” deadline extended`, Is_Read: false, Sent_At: t }))
  return {
    state: { ...s, deadlines: s.deadlines.map((d) => (d.Deadline_ID === deadlineId ? { ...d, Extended_Due_Date: newDue } : d)), announcements: [...s.announcements, ann], notifications: [...s.notifications, ...nt] },
    ops: [
      { type: 'update', table: 'deadlines', match: { Deadline_ID: deadlineId }, values: { Extended_Due_Date: newDue } },
      { type: 'insert', table: 'announcements', rows: [ann] },
      { type: 'insert', table: 'notifications', rows: nt },
    ],
    result: { alerted: nt.length },
  }
}

export function markRead(s, notificationId) {
  return {
    state: { ...s, notifications: s.notifications.map((n) => (n.Notification_ID === notificationId ? { ...n, Is_Read: true } : n)) },
    ops: [{ type: 'update', table: 'notifications', match: { Notification_ID: notificationId }, values: { Is_Read: true } }],
  }
}

export function markAllRead(s, userId) {
  return {
    state: { ...s, notifications: s.notifications.map((n) => (n.User_ID === userId ? { ...n, Is_Read: true } : n)) },
    ops: [{ type: 'update', table: 'notifications', match: { User_ID: userId }, values: { Is_Read: true } }],
  }
}

/** 1.2 / 1.3 Create or edit a user account. */
export function saveUser(s, user, defaultPassword) {
  const clash = s.users.find((u) => u.UM_Email.toLowerCase() === user.UM_Email.toLowerCase() && u.User_ID !== user.User_ID)
  if (clash) return { state: s, ops: [], result: { error: 'Another account already uses this email.' } }
  if (user.User_ID) {
    const values = { Full_Name: user.Full_Name, UM_Email: user.UM_Email, Matric_Or_Staff_No: user.Matric_Or_Staff_No, Role: user.Role }
    return { state: { ...s, users: s.users.map((u) => (u.User_ID === user.User_ID ? { ...u, ...values } : u)) }, ops: [{ type: 'update', table: 'users', match: { User_ID: user.User_ID }, values }] }
  }
  const row = { User_ID: nextId(s.users, 'User_ID'), Full_Name: user.Full_Name, UM_Email: user.UM_Email, Matric_Or_Staff_No: user.Matric_Or_Staff_No, Role: user.Role, Password_Hash: defaultPassword, Is_Active: true }
  return { state: { ...s, users: [...s.users, row] }, ops: [{ type: 'insert', table: 'users', rows: [row] }] }
}

export function setUserActive(s, userId, active) {
  return {
    state: { ...s, users: s.users.map((u) => (u.User_ID === userId ? { ...u, Is_Active: active } : u)) },
    ops: [{ type: 'update', table: 'users', match: { User_ID: userId }, values: { Is_Active: active } }],
  }
}

/** 2.1 Courses and OCCs */
export function saveCourse(s, course) {
  const exists = s.courses.some((c) => c.Course_Code === course.Course_Code)
  return {
    state: { ...s, courses: exists ? s.courses.map((c) => (c.Course_Code === course.Course_Code ? course : c)) : [...s.courses, course] },
    ops: [exists ? { type: 'update', table: 'courses', match: { Course_Code: course.Course_Code }, values: { Course_Name: course.Course_Name, Credit_Hours: course.Credit_Hours } } : { type: 'insert', table: 'courses', rows: [course] }],
  }
}

export function saveOcc(s, occ) {
  if (occ.OCC_ID) {
    const { OCC_ID, ...values } = occ
    return { state: { ...s, occs: s.occs.map((o) => (o.OCC_ID === OCC_ID ? occ : o)) }, ops: [{ type: 'update', table: 'occs', match: { OCC_ID }, values }] }
  }
  const row = { ...occ, OCC_ID: nextId(s.occs, 'OCC_ID') }
  return { state: { ...s, occs: [...s.occs, row] }, ops: [{ type: 'insert', table: 'occs', rows: [row] }] }
}

/** 2.2 Enrolment */
export function enrol(s, studentId, occId, semester) {
  if (s.enrolments.some((e) => e.Student_ID === studentId && e.OCC_ID === occId)) return { state: s, ops: [] }
  const row = { Enrolment_ID: nextId(s.enrolments, 'Enrolment_ID'), Student_ID: studentId, OCC_ID: occId, Semester: semester }
  return { state: { ...s, enrolments: [...s.enrolments, row] }, ops: [{ type: 'insert', table: 'enrolments', rows: [row] }] }
}

export function unenrol(s, enrolmentId) {
  return { state: { ...s, enrolments: s.enrolments.filter((e) => e.Enrolment_ID !== enrolmentId) }, ops: [{ type: 'delete', table: 'enrolments', match: { Enrolment_ID: enrolmentId } }] }
}
