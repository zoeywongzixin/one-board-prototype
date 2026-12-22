// Supabase (PostgreSQL) access for One Board.
// Database columns use snake_case (user_id, um_email); the app uses the ERD
// names (User_ID, UM_Email). This file converts between the two.

import { createClient } from '@supabase/supabase-js'

// The publishable key is meant to be public: it only allows what the
// row-level security policies in supabase/schema.sql allow.
const URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://ohjgalexqnxhgcbcfupj.supabase.co'
const KEY = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_iV-8jZdH9VZOn8thmVpQhw_nx4GbdEO'

/**
 * The prototype runs in demo mode by default: all data is kept in this browser (localStorage).
 * The project brief does not require a database. The optional Supabase backend is used only
 * when built with VITE_BACKEND=supabase or opened with ?live.
 */
export const useSupabase = Boolean(URL && KEY) && (import.meta.env.VITE_BACKEND === 'supabase' || new URLSearchParams(window.location.search).has('live'))

export const supabase = useSupabase ? createClient(URL, KEY, { auth: { persistSession: false } }) : null

// App collection -> database table, with its primary key (app name).
export const TABLES = {
  users: ['users', 'User_ID'],
  courses: ['courses', 'Course_Code'],
  occs: ['occs', 'OCC_ID'],
  enrolments: ['enrolments', 'Enrolment_ID'],
  announcements: ['announcements', 'Announcement_ID'],
  timetableChanges: ['timetable_changes', 'Change_ID'],
  deadlines: ['deadlines', 'Deadline_ID'],
  notifications: ['notifications', 'Notification_ID'],
}
// Parents before children (insert order); reversed for deletes.
const ORDER = ['users', 'courses', 'occs', 'enrolments', 'announcements', 'timetableChanges', 'deadlines', 'notifications']

const SPECIAL = { Id: 'ID', Occ: 'OCC', Um: 'UM' }
const toAppKey = (k) => k.split('_').map((w) => { const c = w[0].toUpperCase() + w.slice(1); return SPECIAL[c] || c }).join('_')
const toDbKey = (k) => k.toLowerCase()

function toApp(row) {
  const out = {}
  for (const [k, v] of Object.entries(row)) {
    const key = toAppKey(k)
    let val = v
    if (typeof v === 'string' && /_Time$/.test(key) && /^\d\d:\d\d:\d\d$/.test(v)) val = v.slice(0, 5) // 10:00:00 -> 10:00
    if (typeof v === 'string' && /Due_Date$/.test(key)) val = v.slice(0, 16) // 2026-12-25T23:59:00 -> 2026-12-25T23:59
    out[key] = val
  }
  return out
}
function toDb(obj) {
  const out = {}
  for (const [k, v] of Object.entries(obj)) out[toDbKey(k)] = v
  return out
}

function check(res, what) {
  if (res.error) throw new Error(`${what}: ${res.error.message}`)
  return res.data
}

/** Read every table. Returns the app state shape, or throws if the tables are missing. */
export async function loadAll() {
  const entries = await Promise.all(
    ORDER.map(async (name) => {
      const [table, pk] = TABLES[name]
      const data = check(await supabase.from(table).select('*').order(toDbKey(pk)), `read ${table}`)
      return [name, data.map(toApp)]
    }),
  )
  return Object.fromEntries(entries)
}

/** Apply the ops produced by store/actions.js, in order. */
export async function applyOps(ops) {
  for (const op of ops) {
    const [table] = TABLES[op.table]
    if (op.type === 'insert') {
      if (!op.rows.length) continue
      check(await supabase.from(table).insert(op.rows.map(toDb)), `insert ${table}`)
    } else if (op.type === 'update') {
      let q = supabase.from(table).update(toDb(op.values))
      for (const [k, v] of Object.entries(op.match)) q = q.eq(toDbKey(k), v)
      check(await q, `update ${table}`)
    } else if (op.type === 'delete') {
      let q = supabase.from(table).delete()
      for (const [k, v] of Object.entries(op.match)) q = q.eq(toDbKey(k), v)
      check(await q, `delete ${table}`)
    }
  }
}

/** Replace every row with fresh demo data (children deleted first, parents inserted first). */
export async function resetAll(seed) {
  for (const name of [...ORDER].reverse()) {
    const [table, pk] = TABLES[name]
    const col = toDbKey(pk)
    const q = name === 'courses' ? supabase.from(table).delete().neq(col, '') : supabase.from(table).delete().gte(col, 0)
    check(await q, `clear ${table}`)
  }
  for (const name of ORDER) {
    const rows = seed[name]
    if (rows?.length) check(await supabase.from(TABLES[name][0]).insert(rows.map(toDb)), `seed ${TABLES[name][0]}`)
  }
}

/** Call onChange (debounced) whenever any One Board table changes, from any device. */
export function subscribe(onChange) {
  let timer = null
  const fire = () => {
    clearTimeout(timer)
    timer = setTimeout(onChange, 250)
  }
  const channel = supabase.channel('oneboard-db')
  for (const name of ORDER) channel.on('postgres_changes', { event: '*', schema: 'public', table: TABLES[name][0] }, fire)
  channel.subscribe()
  return () => {
    clearTimeout(timer)
    supabase.removeChannel(channel)
  }
}
