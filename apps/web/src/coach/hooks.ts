import { useEffect, useRef, useState } from 'react'
import { engine } from '../engine/engine'
import { getPref, setPref } from '../lib/prefs'

/** Reads a node output at `hz` and re-renders only when it changes. */
export function useNodeValue<T>(nodeId: string, port: string, hz = 20): T | undefined {
  const [value, setValue] = useState<T | undefined>(undefined)
  useEffect(() => {
    let raf = 0
    let last = 0
    let prev: unknown
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      if (t - last < 1000 / hz) return
      last = t
      const v = engine.value<T>(nodeId, port)
      if (v !== prev) {
        prev = v
        setValue(v)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [nodeId, port, hz])
  return value
}

const VOICE_KEY = 'coachVoice'

/** Spoken feedback through the browser's own voice: instant and offline, unlike a cloned voice. */
export function useSpeech() {
  const [on, setOn] = useState(() => getPref(VOICE_KEY) !== 'off')
  const lastAt = useRef(new Map<string, number>())
  const toggle = () => {
    setPref(VOICE_KEY, on ? 'off' : 'on')
    if (on) speechSynthesis?.cancel()
    setOn(!on)
  }
  /** Interrupts whatever is being said. `cooldownMs` suppresses repeats of the same line. */
  const say = (text: string, cooldownMs = 0) => {
    if (!on || typeof speechSynthesis === 'undefined') return
    const now = performance.now()
    if (cooldownMs && now - (lastAt.current.get(text) ?? -Infinity) < cooldownMs) return
    lastAt.current.set(text, now)
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.rate = 1.08
    u.pitch = 1.02
    speechSynthesis.speak(u)
  }
  return { on, toggle, say }
}

/** Keeps the screen awake while `active` (phones dim mid-set otherwise). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => (cancelled ? void l.release() : (lock = l)))
        .catch(() => {})
    void acquire()
    const onVisible = () => document.visibilityState === 'visible' && void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [active])
}

type Recognition = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start(): void
  stop(): void
}

export function speechRecognition(): (new () => Recognition) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Calls `onHit` when the person says one of `words`. A no-op where the browser can't listen. */
export function useVoiceCommand(words: string[], onHit: (word: string) => void, enabled: boolean) {
  const hit = useRef(onHit)
  hit.current = onHit
  useEffect(() => {
    const Rec = speechRecognition()
    if (!enabled || !Rec) return
    const rec = new Rec()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = navigator.language || 'en-US'
    let alive = true
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const said = e.results[i][0].transcript.toLowerCase()
        const word = words.find((w) => new RegExp(`\\b${w}\\b`).test(said))
        if (word) return hit.current(word)
      }
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') alive = false
    }
    rec.onend = () => alive && setTimeout(() => alive && rec.start(), 300)
    try {
      rec.start()
    } catch {
      /* already started */
    }
    return () => {
      alive = false
      rec.stop()
    }
  }, [enabled, words.join('|')])
}
