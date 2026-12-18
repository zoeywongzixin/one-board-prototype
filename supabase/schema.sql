-- One Board · database schema for Supabase (PostgreSQL)
-- WIA2006 Group 3 (UniBoard). Tables follow the ERD in Weekly Progress 8.
-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- The app fills the tables with demo data the first time it opens.

-- Start clean (safe to run again).
drop table if exists notifications, deadlines, timetable_changes, announcements, enrolments, occs, courses, users cascade;

-- USER: students, lecturers and admin staff (FDD 1.0)
create table users (
  user_id             bigint primary key,
  full_name           text not null,
  um_email            text not null unique,
  role                text not null check (role in ('Student', 'Lecturer', 'Admin')),
  matric_or_staff_no  text not null,
  password_hash       text not null,          -- prototype only: plain demo password
  is_active           boolean not null default true
);

-- COURSE (FDD 2.1)
create table courses (
  course_code   text primary key,
  course_name   text not null,
  credit_hours  int not null check (credit_hours between 1 and 6)
);

-- OCC: one class group of a course, with its normal weekly slot (FDD 2.1)
create table occs (
  occ_id         bigint primary key,
  course_code    text not null references courses (course_code) on update cascade,
  lecturer_id    bigint not null references users (user_id),
  occ_number     text not null,
  default_day    text not null check (default_day in ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')),
  default_time   time not null,
  default_venue  text not null,
  unique (course_code, occ_number)
);

-- ENROLMENT: which student is in which OCC (FDD 2.2). Decides who gets alerts.
create table enrolments (
  enrolment_id  bigint primary key,
  student_id    bigint not null references users (user_id) on delete cascade,
  occ_id        bigint not null references occs (occ_id) on delete cascade,
  semester      text not null,
  unique (student_id, occ_id)
);

-- ANNOUNCEMENT: occ_id is null for a faculty-wide notice (FDD 3.0)
create table announcements (
  announcement_id  bigint primary key,
  author_id        bigint not null references users (user_id),
  occ_id           bigint references occs (occ_id) on delete cascade,
  title            text not null,
  content          text not null default '',
  category         text not null check (category in ('Course', 'Faculty')),
  source           text not null default 'One Board' check (source in ('One Board', 'SPeCTRUM')),  -- where it was posted
  created_at       timestamptz not null default now(),
  updated_at       timestamptz
);

-- TIMETABLE_CHANGE: a change to one class session, posted with an announcement (FDD 3.2, 4.2)
create table timetable_changes (
  change_id        bigint primary key,
  announcement_id  bigint not null references announcements (announcement_id) on delete cascade,
  occ_id           bigint not null references occs (occ_id) on delete cascade,
  affected_date    date not null,
  change_type      text not null check (change_type in ('Cancel', 'Reschedule', 'Room', 'Online')),
  new_time         time,
  new_venue        text
);

-- DEADLINE: assignment or test date, synced to student calendars (FDD 5.0)
create table deadlines (
  deadline_id        bigint primary key,
  announcement_id    bigint not null references announcements (announcement_id) on delete cascade,
  occ_id             bigint not null references occs (occ_id) on delete cascade,
  task_title         text not null,
  original_due_date  timestamp not null,
  extended_due_date  timestamp
);

-- NOTIFICATION: targeted alert to one student (FDD 6.0)
create table notifications (
  notification_id  bigint primary key,
  user_id          bigint not null references users (user_id) on delete cascade,
  announcement_id  bigint not null references announcements (announcement_id) on delete cascade,
  message          text not null,
  is_read          boolean not null default false,
  sent_at          timestamptz not null default now()
);

create index on enrolments (occ_id);
create index on announcements (occ_id, created_at desc);
create index on timetable_changes (occ_id, affected_date);
create index on notifications (user_id, is_read);

-- Access. This is a class prototype with demo accounts, so the public
-- (publishable) key may read and write every table. A real deployment would
-- use Supabase Auth and per-role policies instead.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on users, courses, occs, enrolments, announcements, timetable_changes, deadlines, notifications to anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['users', 'courses', 'occs', 'enrolments', 'announcements', 'timetable_changes', 'deadlines', 'notifications'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "prototype access" on %I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Realtime: tell every open One Board page when a row changes.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;
alter publication supabase_realtime add table users, courses, occs, enrolments, announcements, timetable_changes, deadlines, notifications;
