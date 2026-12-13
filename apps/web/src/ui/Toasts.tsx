import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store'

export function Toasts() {
  const toasts = useStore((s) => s.toasts)
  return (
    <div className="pointer-events-none fixed left-1/2 top-20 z-50 flex w-[min(92vw,30rem)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className={`glass pointer-events-auto break-words rounded-2xl px-4 py-3 text-sm ${t.tone === 'warn' ? 'text-cat-ai' : ''}`}
          >
            {t.message}
            {t.action && (
              <button className="ml-3 font-semibold underline underline-offset-4" onClick={t.action.run}>
                {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
