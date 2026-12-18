// Sample data for the prototype. Table and field names follow the ERD in
// Weekly Progress 8 (USER, COURSE, OCC, ENROLMENT, ANNOUNCEMENT,
// TIMETABLE_CHANGE, DEADLINE, NOTIFICATION) so the code can be traced back
// to the design. All people here are fictional.
//
// Dates are built relative to "today", so the demo always looks current.

import { addDays, startOfWeek, toISODate } from '../lib/dates.js'
import { affectedStudents, nextSessionDate, sessionDateInWeek } from '../lib/schedule.js'

export const DEMO_PASSWORD = 'demo123'

export function buildSeed(today) {
  const at = (dayOffset, hour = 9, minute = 0) => {
    const d = addDays(today, dayOffset)
    d.setHours(hour, minute, 0, 0)
    return d.toISOString()
  }
  const day = (offset) => toISODate(addDays(today, offset))

  const users = [
    { User_ID: 1, Full_Name: 'Norazlina binti Ahmad', UM_Email: 'admin@um.edu.my', Role: 'Admin', Matric_Or_Staff_No: 'A1001', Password_Hash: DEMO_PASSWORD, Is_Active: true },
    { User_ID: 2, Full_Name: 'Dr. Farah Hanim binti Yusof', UM_Email: 'farah@um.edu.my', Role: 'Lecturer', Matric_Or_Staff_No: 'S2041', Password_Hash: DEMO_PASSWORD, Is_Active: true },
    { User_ID: 3, Full_Name: 'Dr. Lim Chee Keong', UM_Email: 'cklim@um.edu.my', Role: 'Lecturer', Matric_Or_Staff_No: 'S2057', Password_Hash: DEMO_PASSWORD, Is_Active: true },
    { User_ID: 4, Full_Name: 'Assoc. Prof. Dr. Rahman Idris', UM_Email: 'rahman@um.edu.my', Role: 'Lecturer', Matric_Or_Staff_No: 'S1988', Password_Hash: DEMO_PASSWORD, Is_Active: true },
    { User_ID: 10, Full_Name: 'Aina Sofea binti Kamal', UM_Email: '24001001@siswa.um.edu.my', Role: 'Student', Matric_Or_Staff_No: '24001001', Password_Hash: DEMO_PASSWORD, Is_Active: true },
    { User_ID: 11, Full_Name: 'Tan Wei Ming', UM_Email: '24001002@siswa.um.edu.my', Role: 'Student', Matric_Or_Staff_No: '24001002', Password_Hash: DEMO_PASSWORD, Is_Active: true },
    { User_ID: 12, Full_Name: 'Priya a/p Raman', UM_Email: '24001003@siswa.um.edu.my', Role: 'Student', Matric_Or_Staff_No: '24001003', Password_Hash: DEMO_PASSWORD, Is_Active: true },
    { User_ID: 13, Full_Name: 'Muhammad Haziq bin Rosli', UM_Email: '24001004@siswa.um.edu.my', Role: 'Student', Matric_Or_Staff_No: '24001004', Password_Hash: DEMO_PASSWORD, Is_Active: true },
    { User_ID: 14, Full_Name: 'Chong Mei Ling', UM_Email: '24001005@siswa.um.edu.my', Role: 'Student', Matric_Or_Staff_No: '24001005', Password_Hash: DEMO_PASSWORD, Is_Active: true },
  ]

  const courses = [
    { Course_Code: 'WIA2001', Course_Name: 'Database', Credit_Hours: 3 },
    { Course_Code: 'WIA2003', Course_Name: 'Probability and Statistics', Credit_Hours: 3 },
    { Course_Code: 'WIA2004', Course_Name: 'Operating Systems', Credit_Hours: 3 },
    { Course_Code: 'WIA2005', Course_Name: 'Algorithm Design and Analysis', Credit_Hours: 3 },
    { Course_Code: 'WIA2006', Course_Name: 'Systems Analysis, Modelling and Design', Credit_Hours: 3 },
    { Course_Code: 'WIX2002', Course_Name: 'Project Management', Credit_Hours: 3 },
  ]

  const occs = [
    { OCC_ID: 1, Course_Code: 'WIA2006', Lecturer_ID: 2, OCC_Number: 'OCC 1', Default_Day: 'Monday', Default_Time: '10:00', Default_Venue: 'DK1' },
    { OCC_ID: 2, Course_Code: 'WIA2006', Lecturer_ID: 3, OCC_Number: 'OCC 2', Default_Day: 'Wednesday', Default_Time: '14:00', Default_Venue: 'DK2' },
    { OCC_ID: 3, Course_Code: 'WIA2001', Lecturer_ID: 2, OCC_Number: 'OCC 1', Default_Day: 'Tuesday', Default_Time: '08:00', Default_Venue: 'BK2' },
    { OCC_ID: 4, Course_Code: 'WIA2004', Lecturer_ID: 3, OCC_Number: 'OCC 1', Default_Day: 'Tuesday', Default_Time: '14:00', Default_Venue: 'MM4' },
    { OCC_ID: 5, Course_Code: 'WIA2005', Lecturer_ID: 3, OCC_Number: 'OCC 1', Default_Day: 'Wednesday', Default_Time: '10:00', Default_Venue: 'BK1' },
    { OCC_ID: 6, Course_Code: 'WIX2002', Lecturer_ID: 4, OCC_Number: 'OCC 1', Default_Day: 'Thursday', Default_Time: '10:00', Default_Venue: 'DK1' },
    { OCC_ID: 7, Course_Code: 'WIA2003', Lecturer_ID: 4, OCC_Number: 'OCC 1', Default_Day: 'Friday', Default_Time: '08:00', Default_Venue: 'BK2' },
  ]

  const SEM = 'Sem 1 2026/27'
  const enrolPairs = [
    [10, [1, 3, 4, 5, 6, 7]],
    [11, [1, 3, 4]],
    [12, [2, 5, 6]],
    [13, [2, 7]],
    [14, [1, 3, 4, 5, 7]],
  ]
  const enrolments = []
  for (const [sid, occIds] of enrolPairs) {
    for (const oid of occIds) {
      enrolments.push({ Enrolment_ID: enrolments.length + 1, Student_ID: sid, OCC_ID: oid, Semester: SEM })
    }
  }

  const occ = (id) => occs.find((o) => o.OCC_ID === id)
  const next = (id) => nextSessionDate(occ(id), today)
  // Changes in the current week, so the demo timetable always shows some.
  const thisWeek = (id) => sessionDateInWeek(occ(id), startOfWeek(today))

  const announcements = [
    { Announcement_ID: 1, Author_ID: 2, OCC_ID: 1, Title: 'Class moves online because of the haze', Content: 'Due to the haze (API above 150 this morning), our next class will be held online on Microsoft Teams. Same time. The link is in the Teams channel. Please join 5 minutes early.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-1, 21, 5), Updated_At: null },
    { Announcement_ID: 2, Author_ID: 2, OCC_ID: 3, Title: 'Room change for the next lecture', Content: 'BK2 is being used for an exam, so our next lecture will be in DK3 on the ground floor. Time stays the same.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-1, 16, 40), Updated_At: null },
    { Announcement_ID: 3, Author_ID: 3, OCC_ID: 4, Title: 'No class this week', Content: 'I will be at a conference, so this week’s class is cancelled. A replacement recording will be uploaded on Spectrum by Friday.', Category: 'Course', Source: 'One Board', Created_At: at(-2, 10, 15), Updated_At: null },
    { Announcement_ID: 4, Author_ID: 4, OCC_ID: 6, Title: 'Project report draft: submission date', Content: 'Please submit your project report draft as one PDF per group. Use the template on Spectrum and include the AI use declaration form.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-3, 11, 0), Updated_At: null },
    { Announcement_ID: 5, Author_ID: 3, OCC_ID: 5, Title: 'Tutorial 5 solutions uploaded', Content: 'The worked solutions for Tutorial 5 (dynamic programming) are now on Spectrum. Bring your questions to Wednesday’s class.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-2, 15, 30), Updated_At: null },
    { Announcement_ID: 6, Author_ID: 1, OCC_ID: null, Title: 'FCSIT library: longer opening hours in exam week', Content: 'The FCSIT library will open from 8:00 to 23:00 during the final exam weeks. Please bring your student card.', Category: 'Faculty', Source: 'One Board', Created_At: at(-4, 9, 0), Updated_At: null },
    { Announcement_ID: 7, Author_ID: 2, OCC_ID: 1, Title: 'Weekly Progress 9 deadline extended', Content: 'Many groups asked for more time for the testing plan. The deadline is now extended by two days. No further extension will be given.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-2, 12, 0), Updated_At: null },
    { Announcement_ID: 8, Author_ID: 4, OCC_ID: 7, Title: 'Quiz 2 covers chapters 4 to 6', Content: 'Quiz 2 covers chapters 4 to 6 (random variables, discrete and continuous distributions). Calculators are allowed. 30 minutes.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-8, 10, 0), Updated_At: null },
    { Announcement_ID: 9, Author_ID: 3, OCC_ID: 2, Title: 'Next class moved to 4 pm', Content: 'Our next WIA2006 OCC 2 class is moved to 16:00 because of a faculty meeting. Same room.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-1, 9, 30), Updated_At: null },
    { Announcement_ID: 10, Author_ID: 2, OCC_ID: 3, Title: 'Mid-term test venue: DTC', Content: 'The WIA2001 mid-term test will be held in Dewan Tunku Canselor (DTC). Arrive 20 minutes early with your matric card. Scope: ER modelling, normalisation and SQL.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-27, 14, 0), Updated_At: null },
    { Announcement_ID: 11, Author_ID: 4, OCC_ID: 6, Title: 'Group formation for the term project', Content: 'Form groups of 8 to 10 and register your group in the sheet on Spectrum by Friday.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-40, 9, 0), Updated_At: null },
    { Announcement_ID: 13, Author_ID: 4, OCC_ID: 7, Title: 'Friday class in DK2 this week', Content: 'BK2 is booked for a faculty event, so this week\u2019s Probability and Statistics class moves to DK2. Same time.', Category: 'Course', Source: 'SPeCTRUM', Created_At: at(-1, 18, 20), Updated_At: null },
    { Announcement_ID: 12, Author_ID: 1, OCC_ID: null, Title: 'Course add/drop period ends this Friday', Content: 'The add/drop period for Semester 1 ends this Friday at 17:00. Changes after that need approval from the academic office.', Category: 'Faculty', Source: 'One Board', Created_At: at(-55, 9, 0), Updated_At: null },
  ]

  const timetableChanges = [
    { Change_ID: 1, Announcement_ID: 1, OCC_ID: 1, Affected_Date: thisWeek(1), Change_Type: 'Online', New_Time: null, New_Venue: 'Online (Microsoft Teams)' },
    { Change_ID: 2, Announcement_ID: 2, OCC_ID: 3, Affected_Date: thisWeek(3), Change_Type: 'Room', New_Time: null, New_Venue: 'DK3' },
    { Change_ID: 3, Announcement_ID: 3, OCC_ID: 4, Affected_Date: thisWeek(4), Change_Type: 'Cancel', New_Time: null, New_Venue: null },
    { Change_ID: 5, Announcement_ID: 13, OCC_ID: 7, Affected_Date: next(7), Change_Type: 'Room', New_Time: null, New_Venue: 'DK2' },
    { Change_ID: 4, Announcement_ID: 9, OCC_ID: 2, Affected_Date: thisWeek(2), Change_Type: 'Reschedule', New_Time: '16:00', New_Venue: null },
  ]

  const deadlines = [
    { Deadline_ID: 1, Announcement_ID: 4, OCC_ID: 6, Task_Title: 'Project report draft', Original_Due_Date: day(10) + 'T23:59', Extended_Due_Date: null },
    { Deadline_ID: 2, Announcement_ID: 7, OCC_ID: 1, Task_Title: 'Weekly Progress 9: testing plan', Original_Due_Date: day(2) + 'T23:59', Extended_Due_Date: day(4) + 'T23:59' },
    { Deadline_ID: 3, Announcement_ID: 8, OCC_ID: 7, Task_Title: 'Quiz 2', Original_Due_Date: day(3) + 'T08:00', Extended_Due_Date: null },
    { Deadline_ID: 4, Announcement_ID: 5, OCC_ID: 5, Task_Title: 'Assignment 2: greedy algorithms', Original_Due_Date: day(13) + 'T23:59', Extended_Due_Date: null },
  ]

  // Targeted alerts: only students enrolled in the affected OCC get one.
  const notifications = []
  const notify = (annId, message, sentAt, readFor = []) => {
    const ann = announcements.find((a) => a.Announcement_ID === annId)
    for (const sid of affectedStudents({ enrolments }, ann.OCC_ID)) {
      notifications.push({ Notification_ID: notifications.length + 1, User_ID: sid, Announcement_ID: annId, Message: message, Is_Read: readFor.includes(sid), Sent_At: sentAt })
    }
  }
  notify(1, 'WIA2006 OCC 1: next class moved online (Microsoft Teams)', at(-1, 21, 5))
  notify(2, 'WIA2001 OCC 1: next lecture moved to DK3', at(-1, 16, 40))
  notify(3, 'WIA2004 OCC 1: this week’s class is cancelled', at(-2, 10, 15), [10])
  notify(9, 'WIA2006 OCC 2: next class moved to 16:00', at(-1, 9, 30))
  notify(13, 'WIA2003 OCC 1: Friday class moved to DK2', at(-1, 18, 20))
  notify(4, 'WIX2002: new deadline – Project report draft', at(-3, 11, 0), [10, 12])
  notify(7, 'WIA2006 OCC 1: Weekly Progress 9 deadline extended by 2 days', at(-2, 12, 0), [10])

  return {
    version: 1,
    seededOn: toISODate(today),
    users,
    courses,
    occs,
    enrolments,
    announcements,
    timetableChanges,
    deadlines,
    notifications,
  }
}
