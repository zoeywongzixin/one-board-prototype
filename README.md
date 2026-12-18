# One Board

**Announcements that update your timetable.**
WIA2006 Systems Analysis, Modelling and Design · Group 3 (UniBoard) · OCC 1 · Sem 1 2026/27

One Board is a web app for FCSIT. Lecturers keep posting in SPeCTRUM as they do today; with a proposed **Send to One Board** option, a class change also reaches One Board. The student's live timetable updates by itself, and only the students enrolled in that OCC get an alert.

**Live demo:** https://zoeywongzixin.github.io/one-board-prototype/
**Demo mode (data kept in your browser only):** https://zoeywongzixin.github.io/one-board-prototype/?demo

## Demo accounts

Password for every account: `demo123`. The login page also has one-tap buttons.

| Role | Name | Email |
|---|---|---|
| Student | Aina Sofea binti Kamal | 24001001@siswa.um.edu.my |
| Student (WIA2006 OCC 2) | Muhammad Haziq bin Rosli | 24001004@siswa.um.edu.my |
| Lecturer | Dr. Farah Hanim binti Yusof | farah@um.edu.my |
| Lecturer | Dr. Lim Chee Keong | cklim@um.edu.my |
| Admin | Norazlina binti Ahmad | admin@um.edu.my |

All people and data are fictional. **Reset demo data** at the top of every page puts the data back to the start.

## Demo script (2 minutes, two devices)

1. On a phone, log in as **Aina (student)**. The home page is her week timetable, with today's changes, next class and next deadline on top.
2. On a laptop, log in as **Dr. Farah (lecturer)** → *Post in SPeCTRUM* (simulated). Write the announcement as usual, keep **Send to One Board** ticked, choose *Yes, change the room*, type a room, and press *Post to forum*.
3. Within a second, Aina's phone shows the new alert, and her timetable shows the old room struck through with the new one in red. The announcement is tagged *via SPeCTRUM*.
4. Log in as **Haziq** (WIA2006 OCC 2): he did **not** get that alert. Targeting works.
5. Log in as **Admin** to show user accounts, courses & OCCs, enrolments and faculty-wide notices.

## Why lecturers post in SPeCTRUM

During prototype review, a lecturer said they did not want to post the same information on a new platform. One Board therefore receives class changes from SPeCTRUM, where lecturers already post. A proposed SPeCTRUM (Moodle) plugin adds a **One Board** section to the announcement form: *Send to One Board*, *Does this change a class?* (online, room, time, cancel) and *Which class*. These few choices give One Board the change as structured data, which plain announcement text cannot. Posting directly in One Board is kept as a backup.

The plugin needs approval and installation by UM's IT department, so the prototype shows it with a **simulated SPeCTRUM page** (`/lecturer/spectrum`). It is clearly labelled as a simulation, uses no UM branding, and sends nothing to UM. MAYA and WhatsApp stay out of scope.

## Architecture

```
 Browser (phone or laptop)                         Supabase (cloud)
┌───────────────────────────────────────┐        ┌──────────────────────────────┐
│ React app (Vite)                      │        │ PostgreSQL                   │
│  pages/      Student · Lecturer ·     │  REST  │  users, courses, occs,       │
│              Admin screens            │ ─────▶ │  enrolments, announcements,  │
│  store/      actions.js: the rules    │        │  timetable_changes,          │
│              (post, change, extend,   │ ◀───── │  deadlines, notifications    │
│              alert, enrol…)           │realtime│  (row-level security on)     │
│  lib/db.js   Supabase read / write    │        │ Realtime: tells every open   │
│  lib/schedule.js live timetable       │        │ page when a row changes      │
└───────────────────────────────────────┘        └──────────────────────────────┘
        ▲ static files hosted on GitHub Pages (rebuilt by GitHub Actions on every push)
```

- **One set of rules.** `src/store/actions.js` holds every rule as a pure function: it returns the new state and the database operations for it. The screen updates at once; the operations are then saved to Supabase.
- **Live timetable.** `src/lib/schedule.js` takes each OCC's normal weekly slot and applies any `timetable_changes` for that date (DFD process 4.0).
- **Targeted alerts.** When a post changes a class or a deadline, `notifications` rows are created only for students in `enrolments` for that OCC (DFD processes 6.1 and 6.2).
- **Realtime.** Every open page subscribes to database changes and reloads, so a post on one device shows up on the others within about a second.
- **Demo mode.** Open the site with `?demo`, or if Supabase cannot be reached, the same app runs with data kept in the browser's localStorage.

## Traceability: design → prototype

| FDD function (WP6) | Use case (WP8) | DFD process (WP7) | Screen |
|---|---|---|---|
| 1.1 Log in and log out | Log In | 1.0 Manage user access | Login |
| 1.2 Manage user accounts, 1.3 Assign roles | Manage User Accounts | 1.0 | Admin → User accounts |
| 2.1 Manage courses and OCCs | Manage Courses & OCCs | 2.0 Manage courses & OCCs | Admin → Courses & OCCs |
| 2.2 Enrol students | Manage Courses & OCCs | 2.0 | Admin → Enrolments |
| 2.3 View registered courses | View Personal Timetable | 2.0 | Student → Timetable, Lecturer → Teaching timetable |
| 3.1 Post announcement to selected OCCs | Publish Course Announcement | 3.0 Manage announcements | Lecturer → Post in SPeCTRUM (simulated plugin), or Post in One Board |
| 3.2 Publish class change | Update Class Schedule | 3.0 → 4.0 (via SPeCTRUM) | SPeCTRUM form → *Does this change a class?*, or Post in One Board (step 3) |
| 3.3 Publish faculty-wide notice | Publish Faculty-Wide Announcement | 3.0 | Admin → Faculty notice |
| 3.4 Edit or delete own announcements | Edit Past Announcement | 3.0 | Lecturer → My announcements |
| 4.1 Timetable with mode and venue | View Personal Timetable | 4.0 Update & view timetable | Student → Today, Timetable |
| 4.2 Update timetable automatically | Sync Personal Timetable («include») | 4.0 | Automatic after a class change |
| 5.1 Create and extend deadlines | Manage Assessment Deadline | 5.0 Manage deadline calendar | Lecturer → Post an update (step 4), Deadlines → Extend |
| 5.2 Sync deadlines to calendars | Sync Deadline Calendar («include») | 5.0 | Automatic |
| 5.3 View deadline calendar | View Deadline Calendar | 5.0 | Student → Deadlines |
| 6.1 Identify affected students, 6.2 Targeted alert | Receive Targeted Notification | 6.0 Send targeted alerts | Student → Alerts, bell icon |
| 7.1–7.3 Archive, search and filter | Search & Filter Announcements («extend») | 7.0 Search & archive notices | Announcements / Archive |

The tables in `supabase/schema.sql` are the 8 ERD entities (D1–D7 data stores in the DFD, plus COURSE). Three small additions to the ERD were needed:
- `users.is_active`, so admin can deactivate accounts (FDD 1.2).
- `timetable_changes.change_type` also allows `Online`, for classes moved online (the haze case from the interviews).
- `announcements.source` (`One Board` or `SPeCTRUM`), to show where each announcement was posted.

If you ran `schema.sql` before 18 Dec 2026, also run `supabase/migrations/002_announcement_source.sql` once.

## Design

The interface follows Apple's published interface principles (WWDC *Designing Fluid Interfaces*, *The Details of UI Typography*): the system font with size-specific letter-spacing, translucent sidebar and tab bar, instant press feedback, spring animations without overshoot, sheets that leave the way they came, and support for reduced motion, reduced transparency and higher contrast. The timetable keeps the layout from our Weekly Progress 1 proposal: times down the side, `CODE · VENUE` in each slot, the old slot struck through in red, and a `− / +` change log underneath.

## Set up the database (once)

1. Create a free project at [supabase.com](https://supabase.com).
2. In the project, open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and press **Run**.
3. Put the project URL and the **publishable** key in `src/lib/db.js` (or in a `.env` file as `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`).
4. Open the app. The first visit fills the empty tables with the demo data.

This is a class prototype, so the public key may read and write every table and passwords are stored in plain text for the demo accounts. A real deployment would use Supabase Auth and per-role row-level security policies.

## Run it on your computer

Needs [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev           # open the link it prints, e.g. http://localhost:5173
```

Every push to `main` rebuilds the live site through GitHub Actions (`.github/workflows/deploy.yml`). `npm run deploy` publishes by hand.

## Project structure

```
src/
  store/actions.js        every rule (post, change, extend, alert, admin) as a pure function
  store/StoreContext.jsx  runs the rules, saves to Supabase, realtime refresh, demo fallback
  lib/db.js               Supabase client and ERD name mapping
  lib/schedule.js         builds the live timetable from OCC + TIMETABLE_CHANGE
  data/seed.js            demo data, named after the ERD
  components/             layout, sheets, segmented control, timetable grid
  pages/student/          Today, Timetable, Deadlines, Announcements, Alerts
  pages/lecturer/         Timetable, simulated SPeCTRUM form, Post in One Board, My posts, Deadlines
  pages/admin/            Users, Courses & OCCs, Enrolments, Faculty notice
supabase/schema.sql       the 8 tables, security policies and realtime setup
```

Tech stack: React 18, Vite 5, React Router, Motion (springs), Supabase (PostgreSQL + Realtime), plain CSS.
