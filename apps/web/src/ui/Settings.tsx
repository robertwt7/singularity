import { useEffect, useState } from 'react'
import { engine } from '../engine/engine'
import { loadKeys, saveKeys, type Keys } from '../lib/keys'
import { useStore } from '../store'
import { Modal } from './Modal'

const label = (v: string | null | undefined, local: string) => (v === 'local' ? local : v === 'fal' ? 'fal.ai' : v === 'anthropic' ? 'Claude' : 'Not available')

export function Settings() {
  const open = useStore((s) => s.settingsOpen)
  const caps = useStore((s) => s.caps)
  const set = useStore((s) => s.set)
  const [keys, setKeys] = useState<Keys>({})
  useEffect(() => {
    if (open) setKeys(loadKeys())
  }, [open])

  const save = async () => {
    saveKeys(keys)
    await engine.refreshCaps()
    if (useStore.getState().started) await engine.reload(useStore.getState().graph)
    set({ settingsOpen: false })
    useStore.getState().toast('Keys saved on this device.')
  }

  const row = (name: string, value: string) => (
    <div className="flex justify-between border-b border-line py-2 text-sm last:border-0">
      <span className="text-muted">{name}</span>
      <span>{value}</span>
    </div>
  )

  return (
    <Modal open={open} onClose={() => set({ settingsOpen: false })} title="Models and keys">
      <div className="mb-6 rounded-xl bg-black/20 px-4 py-1">
        {row('Image generation', label(caps?.image, 'Local GPU'))}
        {row('Voice cloning', label(caps?.voice, 'Local GPU'))}
        {row('Speech to text', caps?.stt ? label(caps.stt, 'Local GPU') : 'Browser (free)')}
        {row('Language model', caps?.llm ? `Claude (${caps.llmModel})` : 'Not available')}
        {row('Vision tracking', 'In your browser')}
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm">
          fal.ai key <span className="text-muted">Image generation, voice cloning and Whisper in the cloud. You pay fal directly.</span>
          <input className="field" type="password" autoComplete="off" value={keys.falKey ?? ''} onChange={(e) => setKeys({ ...keys, falKey: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Anthropic API key <span className="text-muted">Lets the Claude node think and narrate.</span>
          <input className="field" type="password" autoComplete="off" value={keys.anthropicKey ?? ''} onChange={(e) => setKeys({ ...keys, anthropicKey: e.target.value })} />
        </label>
        {caps?.gated && (
          <label className="flex flex-col gap-1.5 text-sm">
            Owner token <span className="text-muted">Unlocks this server’s own GPU and keys.</span>
            <input className="field" type="password" autoComplete="off" value={keys.ownerToken ?? ''} onChange={(e) => setKeys({ ...keys, ownerToken: e.target.value })} />
          </label>
        )}
        <p className="text-xs leading-relaxed text-muted">Keys stay in this browser and are sent only to this Singularity server, which forwards them to the provider for each request. They are never saved on the server.</p>
        <button className="btn btn-aura mt-1 self-start" type="submit">
          Save keys
        </button>
      </form>
    </Modal>
  )
}
