import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@xyflow/react/dist/style.css'
import './index.css'
import { App } from './App'
import { engine } from './engine/engine'

// Dev-only handle for debugging and browser tests: pin node outputs, replay synthetic poses.
if (import.meta.env.DEV) {
  void import('@singularity/nodes/testing').then((poses) => {
    ;(window as unknown as { __singularity: unknown }).__singularity = { engine, poses }
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
