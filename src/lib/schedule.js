// Builds the live timetable: each OCC's default weekly slot (from the OCC
// table) with any TIMETABLE_CHANGE for that date applied on top.
// This is process 4.0 "Update & view timetable" in the Diagram 0 DFD.

import { addDays, addHours, startOfWeek, toISODate, weekdayIndex } from './dates.js'

export const CLASS_HOURS = 2
export const ONLINE_VENUE = 'Online (Microsoft Teams)'
/** FCSIT teaching rooms used in the prototype. */
export const VENUES = ['DK1', 'DK2', 'BK1', 'BK2', 'MM1', 'MM2', 'MM3', 'MM4', 'MM5', 'MM6', 'MM7', 'MM8']

/** Date (ISO) of this OCC's class in the week that starts on weekStart. */
export function sessionDateInWeek(occ, weekStart) {
  return toISODate(addDays(weekStart, weekdayIndex(occ.Default_Day)))
}

/** Date of the OCC's next class on or after `from`. */
export function nextSessionDate(occ, from) {
  const inThisWeek = addDays(startOfWeek(from), weekdayIndex(occ.Default_Day))
  return toISODate(inThisWeek >= from ? inThisWeek : addDays(inThisWeek, 7))
}

/** One class session with changes applied. */
export function buildSession(state, occ, dateISO) {
  const course = state.courses.find((c) => c.Course_Code === occ.Course_Code)
  const lecturer = state.users.find((u) => u.User_ID === occ.Lecturer_ID)
  const changes = state.timetableChanges
    .filter((ch) => ch.OCC_ID === occ.OCC_ID && ch.Affected_Date === dateISO)
    .sort((a, b) => a.Change_ID - b.Change_ID)

  const session = {
    key: `${occ.OCC_ID}-${dateISO}`,
    occ,
    course,
    lecturer,
    date: dateISO,
    start: occ.Default_Time,
    end: addHours(occ.Default_Time, CLASS_HOURS),
    venue: occ.Default_Venue,
    mode: 'Physical',
    status: 'normal', // normal | changed | cancelled
    changes,
    original: { start: occ.Default_Time, venue: occ.Default_Venue },
  }

  // Apply changes in the order they were posted, so the latest one wins.
  for (const ch of changes) {
    if (ch.Change_Type === 'Cancel') {
      session.status = 'cancelled'
    } else if (ch.Change_Type === 'Reschedule') {
      session.status = 'changed'
      session.start = ch.New_Time
      session.end = addHours(ch.New_Time, CLASS_HOURS)
      if (ch.New_Venue) session.venue = ch.New_Venue
    } else if (ch.Change_Type === 'Room') {
      session.status = 'changed'
      session.venue = ch.New_Venue
      session.mode = 'Physical'
    } else if (ch.Change_Type === 'Online') {
      session.status = 'changed'
      session.venue = ONLINE_VENUE
      session.mode = 'Online'
    }
  }
  return session
}

export function occIdsForUser(state, user) {
  if (!user) return []
  if (user.Role === 'Student') {
    return state.enrolments.filter((e) => e.Student_ID === user.User_ID).map((e) => e.OCC_ID)
  }
  if (user.Role === 'Lecturer') {
    return state.occs.filter((o) => o.Lecturer_ID === user.User_ID).map((o) => o.OCC_ID)
  }
  return state.occs.map((o) => o.OCC_ID)
}

/** All sessions for a user in the week that starts on weekStart, sorted by day and time. */
export function weekSessions(state, user, weekStart) {
  const ids = occIdsForUser(state, user)
  return state.occs
    .filter((o) => ids.includes(o.OCC_ID))
    .map((o) => buildSession(state, o, sessionDateInWeek(o, weekStart)))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
}

export function daySessions(state, user, dateISO) {
  const weekStart = startOfWeek(new Date(dateISO + 'T00:00:00'))
  return weekSessions(state, user, weekStart).filter((s) => s.date === dateISO)
}

/** Student IDs enrolled in an OCC: process 6.1 "Identify affected students". */
export function affectedStudents(state, occId) {
  return state.enrolments.filter((e) => e.OCC_ID === occId).map((e) => e.Student_ID)
}

export function describeChange(ch, occ) {
  switch (ch.Change_Type) {
    case 'Cancel':
      return 'Class cancelled'
    case 'Reschedule':
      return `Moved from ${occ?.Default_Time ?? ''} to ${ch.New_Time}${ch.New_Venue ? ` at ${ch.New_Venue}` : ''}`
    case 'Room':
      return `Room changed to ${ch.New_Venue}`
    case 'Online':
      return 'Moved online (Microsoft Teams)'
    default:
      return ch.Change_Type
  }
}
