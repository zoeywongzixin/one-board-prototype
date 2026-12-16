// App state for One Board.
// Two backends share the same rules (store/actions.js):
//   'supabase' – PostgreSQL in Supabase, with realtime sync between devices
//   'local'    – demo mode, everything kept in this browser's localStorage
// Every action updates the screen at once, then writes to the database.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { buildSeed, DEMO_PASSWORD } from '../data/seed.js'
import { demoToday } from '../lib/dates.js'
import * as A from './actions.js'
import { applyOps, loadAll, resetAll, subscribe, useSupabase } from '../lib/db.js'

const DATA_KEY = 'oneboard.data.v1'
const SESSION_KEY = 'oneboard.session.v1'
const SEMESTER = 'Sem 1 2026/27'

const StoreContext = createContext(null)

function readLocal() {
  try {
    const raw = localStorage.getItem(DATA_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* storage unavailable or corrupted */
  }
  return buildSeed(demoToday())
}
function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? Number(raw) : null
  } catch {
    return null
  }
}

export function StoreProvider({ children }) {
  const [backend, setBackend] = useState(useSupabase ? 'supabase' : 'local')
  const [ready, setReady] = useState(!useSupabase)
  const [state, setStateRaw] = useState(readLocal)
  const stateRef = useRef(state)
  const setState = useCallback((next) => {
    stateRef.current = next
    setStateRaw(next)
  }, [])
  const [currentUserId, setCurrentUserId] = useState(readSession)
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message) => setToast({ message, id: Date.now() }), [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(t)
  }, [toast])

  // ---------- Supabase: first load, seed an empty database, realtime sync ----------
  const reload = useCallback(async () => {
    const data = await loadAll()
    setState({ ...data, version: 1 })
  }, [setState])

  useEffect(() => {
    if (backend !== 'supabase') return undefined
    let unsubscribe = () => {}
    let cancelled = false
    ;(async () => {
      try {
        let data = await loadAll()
        if (!data.users.length) {
          await resetAll(buildSeed(demoToday()))
          data = await loadAll()
        }
        if (cancelled) return
        setState({ ...data, version: 1 })
        unsubscribe = subscribe(() => reload().catch(() => {}))
      } catch (err) {
        // Database missing or unreachable: keep the demo usable in this browser.
        console.error(err)
        if (!cancelled) {
          setBackend('local')
          setToast({ message: 'Could not reach the database, so this is demo mode (this browser only).', id: Date.now() })
        }
      } finally {
        if (!cancelled) setReady(true)
      }
    })()
    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [backend, reload, setState])

  // Demo mode keeps its data in localStorage.
  useEffect(() => {
    if (backend !== 'local') return
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }, [state, backend])

  useEffect(() => {
    try {
      if (currentUserId) localStorage.setItem(SESSION_KEY, String(currentUserId))
      else localStorage.removeItem(SESSION_KEY)
    } catch {
      /* ignore */
    }
  }, [currentUserId])

  /** Apply a rule from actions.js: update the screen now, then save to the database. */
  const run = useCallback(
    async (fn, ...args) => {
      const res = fn(stateRef.current, ...args)
      setState(res.state)
      if (backend === 'supabase' && res.ops.length) {
        try {
          await applyOps(res.ops)
        } catch (err) {
          console.error(err)
          showToast('Could not save to the database. Showing the latest saved data.')
          reload().catch(() => {})
        }
      }
      return res.result
    },
    [backend, reload, setState, showToast],
  )

  const currentUser = state.users.find((u) => u.User_ID === currentUserId) || null
  const uid = currentUser?.User_ID

  // ---------- 1.0 User access ----------
  const login = useCallback(
    (email, password) => {
      const user = stateRef.current.users.find((u) => u.UM_Email.toLowerCase() === email.trim().toLowerCase())
      if (!user || user.Password_Hash !== password) return { ok: false, error: 'That email and password don’t match.' }
      if (!user.Is_Active) return { ok: false, error: 'This account is deactivated. Contact the FCSIT academic office.' }
      setCurrentUserId(user.User_ID)
      return { ok: true, user }
    },
    [],
  )
  const loginAs = useCallback((userId) => setCurrentUserId(userId), [])
  const logout = useCallback(() => setCurrentUserId(null), [])

  const resetDemo = useCallback(async () => {
    const seed = buildSeed(demoToday())
    setState(seed)
    if (backend === 'supabase') {
      try {
        await resetAll(seed)
        await reload()
      } catch (err) {
        console.error(err)
        showToast('Could not reset the database.')
        return
      }
    }
    showToast('Demo data reset')
  }, [backend, reload, setState, showToast])

  const value = useMemo(
    () => ({
      state,
      ready,
      backend,
      currentUser,
      today: demoToday(),
      toast,
      showToast,
      login,
      loginAs,
      logout,
      resetDemo,
      postAnnouncement: (data) => run(A.postAnnouncement, uid, data),
      postFacultyNotice: (data) => run(A.postFacultyNotice, uid, data),
      editAnnouncement: (id, data) => run(A.editAnnouncement, id, data),
      deleteAnnouncement: (id) => run(A.deleteAnnouncement, id),
      extendDeadline: (id, due, note) => run(A.extendDeadline, uid, id, due, note),
      markRead: (id) => run(A.markRead, id),
      markAllRead: () => run(A.markAllRead, uid),
      saveUser: async (user) => (await run(A.saveUser, user, DEMO_PASSWORD))?.error || null,
      setUserActive: (id, active) => run(A.setUserActive, id, active),
      saveCourse: (c) => run(A.saveCourse, c),
      saveOcc: (o) => run(A.saveOcc, o),
      enrol: (sid, occId) => run(A.enrol, sid, occId, SEMESTER),
      unenrol: (id) => run(A.unenrol, id),
    }),
    [state, ready, backend, currentUser, toast, showToast, login, loginAs, logout, resetDemo, run, uid],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
