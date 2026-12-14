import { lazy, Suspense, useEffect, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Scene } from './scene/Scene'
import { engine } from './engine/engine'
import { IDLE_GRAPH, loadRitual } from './engine/rituals'
import { parseRoute, ROUTE_EVENT, type Route } from './lib/router'
import { useSession } from './lib/auth'
import { startAccountSync } from './lib/claim'
import { CoachShell } from './coach/CoachShell'
import { useStore } from './store'
import { Gate } from './ui/Gate'
import { Hud } from './ui/Hud'
import { Dock } from './ui/Dock'
import { Settings } from './ui/Settings'
import { VoiceConsent } from './ui/VoiceConsent'
import { Toasts } from './ui/Toasts'

// The node editor (React Flow) is only for people who open it; keep it out of the first load.
const Editor = lazy(() => import('./editor/Editor').then((m) => ({ default: m.Editor })))
// Sign-in and account screens: their own chunk, like the coaches.
const AccountShell = lazy(() => import('./account/AccountShell').then((m) => ({ default: m.AccountShell })))

/** Mirrors the Better Auth session into the store, where non-React code (Study storage, prefs) reads it. */
function useAccount() {
  const session = useSession()
  const u = session.data?.user
  useEffect(() => startAccountSync(), [])
  useEffect(() => {
    if (session.isPending) return
    // A failed check (offline) keeps whoever was signed in rather than quietly turning them into a guest.
    if (session.error && !u) return useStore.getState().set({ authReady: true })
    useStore.getState().set({ user: u ? { id: u.id, name: u.name, email: u.email, image: u.image ?? null } : null, authReady: true })
    // Keyed on the session object, not the user id: signing out and back in as the same person must still land.
  }, [session.isPending, session.error, session.data])
}

export function App() {
  const started = useStore((s) => s.started)
  const editorOpen = useStore((s) => s.editorOpen)
  const graph = useStore((s) => s.graph)
  const [route, setRoute] = useState<Route>(parseRoute)
  const coach = route.kind === 'coach' || route.kind === 'challenge' || route.kind === 'pack' ? route : null
  useAccount()

  useEffect(() => {
    void engine.refreshCaps()
    engine.apply(IDLE_GRAPH, true)
    const onRoute = () => setRoute(parseRoute())
    window.addEventListener('popstate', onRoute)
    window.addEventListener(ROUTE_EVENT, onRoute)
    return () => {
      window.removeEventListener('popstate', onRoute)
      window.removeEventListener(ROUTE_EVENT, onRoute)
    }
  }, [])

  // Rituals load their graph here; coach screens set their own.
  useEffect(() => {
    // (Sharing navigates to the slug it just saved; that graph is already loaded.)
    if (route.kind === 'ritual') useStore.getState().slug !== route.slug && void loadRitual(route.slug)
    else if (route.kind === 'new') void loadRitual('new')
    else useStore.getState().set({ editorOpen: false })
  }, [route.kind === 'ritual' ? route.slug : route.kind])

  // Live graph edits flow straight into the runtime.
  useEffect(() => {
    if (started) engine.apply(graph)
  }, [graph, started])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select, [contenteditable]')) return
      if (e.key === 'Tab' && useStore.getState().started) {
        e.preventDefault()
        useStore.getState().set({ editorOpen: !useStore.getState().editorOpen })
      }
      if (e.key === 'Escape') useStore.getState().set({ editorOpen: false, settingsOpen: false })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <Scene />
      {coach ? (
        <CoachShell route={coach} />
      ) : route.kind === 'account' ? (
        <Suspense fallback={null}>
          <AccountShell route={route} />
        </Suspense>
      ) : (
        <>
          {started && <Hud />}
          <AnimatePresence>{!started && <Gate key="gate" />}</AnimatePresence>
          {started && <Dock />}
        </>
      )}
      <Suspense fallback={null}>
        <AnimatePresence>{editorOpen && <Editor key="editor" />}</AnimatePresence>
      </Suspense>
      <Settings />
      <VoiceConsent />
      <Toasts />
    </>
  )
}
