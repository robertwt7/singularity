import { useEffect, useRef } from 'react'
import { studyCoachGraph } from '@singularity/nodes'
import { engine } from '../engine/engine'
import { CoachTopBar } from '../coach/CoachLayout'
import { canGoBack, navigate, navigatePath, type Route } from '../lib/router'
import { useStore } from '../store'
import { Account } from './Account'
import { ResetPassword } from './ResetPassword'
import { SignIn } from './SignIn'
import { SignUp } from './SignUp'

/** Sign in, sign up, password reset and the account page: full-screen panels like the coaches. */
export function AccountShell({ route }: { route: Extract<Route, { kind: 'account' }> }) {
  const user = useStore((s) => s.user)
  const ready = useStore((s) => s.authReady)

  useEffect(() => {
    // The same quiet particle scene as Study: no camera or microphone on these screens.
    const graph = studyCoachGraph()
    useStore.getState().set({ graph: structuredClone(graph), title: 'Account', tagline: '', slug: null, selected: null })
    engine.apply(graph, true)
  }, [])

  /** After signing in: back where they came from (usually `next`), else to `next`, else the account page. */
  const done = () => {
    if (canGoBack()) history.back()
    else if (route.next) navigatePath(route.next, true)
    else navigate({ kind: 'account', view: 'profile' }, true)
  }

  // Arriving here already signed in: the sign-in and sign-up pages have nothing to do.
  const checked = useRef(false)
  useEffect(() => {
    if (!ready || checked.current) return
    checked.current = true
    if (user && (route.view === 'signin' || route.view === 'signup')) navigate({ kind: 'account', view: 'profile' }, true)
  }, [ready, user, route.view])

  return (
    <>
      <CoachTopBar account={false} />
      {!ready ? null : route.view === 'reset' ? (
        <ResetPassword />
      ) : route.view === 'signup' ? (
        <SignUp next={route.next} onDone={done} />
      ) : route.view === 'profile' && user ? (
        <Account user={user} />
      ) : (
        // On /account while signed out, signing in simply turns this page into the account page.
        <SignIn next={route.next} onDone={route.view === 'profile' ? () => {} : done} />
      )}
    </>
  )
}
