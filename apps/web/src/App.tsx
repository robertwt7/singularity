import { useEffect } from 'react'
import { AnimatePresence } from 'motion/react'
import { Scene } from './scene/Scene'
import { engine } from './engine/engine'
import { IDLE_GRAPH, loadRitual } from './engine/rituals'
import { parseRoute } from './lib/router'
import { useStore } from './store'
import { Gate } from './ui/Gate'
import { Hud } from './ui/Hud'
import { Dock } from './ui/Dock'
import { Settings } from './ui/Settings'
import { VoiceConsent } from './ui/VoiceConsent'
import { Toasts } from './ui/Toasts'
import { Editor } from './editor/Editor'

export function App() {
  const started = useStore((s) => s.started)
  const editorOpen = useStore((s) => s.editorOpen)
  const graph = useStore((s) => s.graph)

  useEffect(() => {
    void engine.refreshCaps()
    const route = parseRoute()
    void loadRitual(route.kind === 'new' ? 'new' : route.slug)
    engine.apply(IDLE_GRAPH, true)
    const onPop = () => {
      const r = parseRoute()
      void loadRitual(r.kind === 'new' ? 'new' : r.slug)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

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
      {started && <Hud />}
      <AnimatePresence>{!started && <Gate key="gate" />}</AnimatePresence>
      {started && <Dock />}
      <AnimatePresence>{editorOpen && <Editor key="editor" />}</AnimatePresence>
      <Settings />
      <VoiceConsent />
      <Toasts />
    </>
  )
}
