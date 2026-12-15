# One Board: prototype

**Announcements that update your timetable.**
WIA2006 Systems Analysis, Modelling and Design · Group 3 (UniBoard) · OCC 1 · Sem 1 2026/27

One Board is a web app for FCSIT. A lecturer posts a class change once. The student's live timetable updates by itself, and only the students enrolled in that OCC get an alert.

**Live demo:** https://zoeywongzixin.github.io/one-board-prototype/

## Demo accounts

Password for every account: `demo123`. The login page also has one-click buttons.

| Role | Name | Email |
|---|---|---|
| Student | Aina Sofea binti Kamal | 24001001@siswa.um.edu.my |
| Student (WIA2006 OCC 2) | Muhammad Haziq bin Rosli | 24001004@siswa.um.edu.my |
| Lecturer | Dr. Farah Hanim binti Yusof | farah@um.edu.my |
| Lecturer | Dr. Lim Chee Keong | cklim@um.edu.my |
| Admin | Norazlina binti Ahmad | admin@um.edu.my |

All people and data are fictional. Data is saved in the browser (localStorage), so each person's demo is separate. **Reset demo data** in the top bar puts everything back to the start.

## Demo script (2 minutes)

1. Log in as **Aina (student)**. *Today* shows the daily summary, changed classes in red, and alerts.
2. Switch user → **Dr. Farah (lecturer)** → *Post announcement*. Pick WIA2006 OCC 1, choose *Yes, change a class* → *Change room*, type a room, and post. The right panel shows what will happen before you post.
3. Switch back to **Aina**. The bell has a new alert and *My timetable* shows the new room with the old one struck through.
4. Log in as **Haziq** (WIA2006 OCC 2). He did **not** get that alert: targeting works.
5. Log in as **Admin** to show user accounts, courses & OCCs, enrolments and faculty-wide notices.

## Traceability: design → prototype

| FDD function (WP6) | Use case (WP8) | DFD process (WP7) | Screen |
|---|---|---|---|
| 1.1 Log in and log out | Log In | 1.0 Manage user access | Login |
| 1.2 Manage user accounts, 1.3 Assign roles | Manage User Accounts | 1.0 | Admin → User accounts |
| 2.1 Manage courses and OCCs | Manage Courses & OCCs | 2.0 Manage courses & OCCs | Admin → Courses & OCCs |
| 2.2 Enrol students | Manage Courses & OCCs | 2.0 | Admin → Enrolments |
| 2.3 View registered courses | View Personal Timetable | 2.0 | Student → My timetable, Lecturer → My classes |
| 3.1 Post announcement to selected OCCs | Publish Course Announcement | 3.0 Manage announcements | Lecturer → Post announcement |
| 3.2 Publish class change | Update Class Schedule | 3.0 → 4.0 | Lecturer → Post announcement (step 3) |
| 3.3 Publish faculty-wide notice | Publish Faculty-Wide Announcement | 3.0 | Admin → Faculty notice |
| 3.4 Edit or delete own announcements | Edit Past Announcement | 3.0 | Lecturer → My announcements |
| 4.1 Timetable with mode and venue | View Personal Timetable | 4.0 Update & view timetable | Student → Today, My timetable |
| 4.2 Update timetable automatically | Sync Personal Timetable («include») | 4.0 | Automatic after a class change |
| 5.1 Create and extend deadlines | Manage Assessment Deadline | 5.0 Manage deadline calendar | Lecturer → Post announcement (step 4), Deadlines → Extend |
| 5.2 Sync deadlines to calendars | Sync Deadline Calendar («include») | 5.0 | Automatic |
| 5.3 View deadline calendar | View Deadline Calendar | 5.0 | Student → Deadlines |
| 6.1 Identify affected students, 6.2 Targeted alert | Receive Targeted Notification | 6.0 Send targeted alerts | Student → Alerts, bell icon |
| 7.1–7.3 Archive, search and filter | Search & Filter Announcements («extend») | 7.0 Search & archive notices | Announcements / Archive (all roles) |

The data in `src/data/seed.js` uses the ERD table and field names (USER, COURSE, OCC, ENROLMENT, ANNOUNCEMENT, TIMETABLE_CHANGE, DEADLINE, NOTIFICATION).

Two small additions to the ERD were needed:
- `USER.Is_Active` so admin can deactivate accounts (FDD 1.2).
- `TIMETABLE_CHANGE.Change_Type` also takes `Online`, for classes moved online (the haze case from the interviews).

## Run it on your computer

Needs [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev        # open the link it prints, e.g. http://localhost:5173
```

## Publish a new version

Every push to `main` rebuilds the live demo through GitHub Actions (`.github/workflows/deploy.yml`). To publish by hand instead:

```bash
npm run deploy     # builds and pushes dist/ to the gh-pages branch
```

## Project structure

```
src/
  data/seed.js            sample data, named after the ERD
  store/StoreContext.jsx  all actions (post, change, extend, alert, admin)
  lib/schedule.js         builds the live timetable from OCC + TIMETABLE_CHANGE
  lib/dates.js            date helpers
  components/             layout, shared widgets
  pages/student/          Today, timetable, deadlines, announcements, alerts
  pages/lecturer/         overview, post, my announcements, deadlines, classes
  pages/admin/            users, courses & OCCs, enrolments, faculty notice
```

Tech stack: React 18, Vite 5, React Router (hash routing for GitHub Pages), plain CSS, IBM Plex fonts. No backend: this is a front-end prototype, as the project brief does not require a database to be implemented.
