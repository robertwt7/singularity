import { z } from 'zod'
import { defineNode, latestWins } from '@singularity/core'
import type { AppServices, TranslateVia } from '../services'

/** Live partial translations are re-run at most this often. */
const PARTIAL_MS = 300

/**
 * Translates finished sentences and, on the device engine, what you're saying right now.
 * The on-device translator (Chrome's built-in Translator API) is free and private; Claude is the
 * fallback and only gets finished sentences, so it isn't called for every partial word.
 */
export const Translate = defineNode<{ from: string; to: string; live: boolean }, AppServices>({
  type: 'ai.translate',
  title: 'Translate',
  category: 'ai',
  description: 'Translates text between languages, on your device where the browser can (Chrome), otherwise with Claude.',
  inputs: { text: { type: 'text' }, partial: { type: 'text' } },
  outputs: {
    text: { type: 'text', label: 'text (finished sentence)' },
    partial: { type: 'text', label: 'partial (while speaking)' },
    source: { type: 'text', label: 'source (what was translated)' },
    via: { type: 'text', label: 'via (device, claude or none)' },
    progress: { type: 'number', label: 'model download progress' },
  },
  params: z.object({
    from: z.string().default('en').describe('From (language code)'),
    to: z.string().default('es').describe('To (language code)'),
    live: z.boolean().default(true).describe('Translate while speaking'),
  }),
  async setup(ctx) {
    const { from, to } = ctx.params
    const svc = ctx.services.translate
    const via: TranslateVia = from === to ? 'device' : await svc.prepare(from, to, (p) => ctx.emit('progress', p))
    ctx.state.via = via
    ctx.emit('via', via)
    if (via === 'none') ctx.setStatus('error', 'Translation needs Chrome 138+ on a computer, or a Claude key.')
    else ctx.setStatus('ready', via === 'device' ? 'on device' : 'with Claude')
    const translate = (text: string) => (from === to ? Promise.resolve(text) : svc.translate(text, from, to))
    // Results carry a sequence number so a slow partial never overwrites a newer final.
    ctx.state.seq = 0
    ctx.state.finalSeq = -1
    ctx.state.final = latestWins(
      async ({ text, seq }: { text: string; seq: number }) => ({ out: await translate(text), text, seq }),
      ({ out, text, seq }) => {
        ctx.state.finalSeq = seq
        ctx.emit('source', text)
        ctx.emit('text', out)
        ctx.emit('partial', '')
      },
      (e) => ctx.setStatus('error', e instanceof Error ? e.message : 'Translation failed'),
    )
    ctx.state.partial = latestWins(
      async ({ text, seq }: { text: string; seq: number }) => ({ out: await translate(text), seq }),
      ({ out, seq }) => {
        if (seq > (ctx.state.finalSeq as number)) ctx.emit('partial', out)
      },
    )
    ctx.state.lastText = undefined
    ctx.state.lastPartial = undefined
    ctx.state.partialAt = 0
  },
  tick(ctx, inputs, time) {
    if (ctx.state.via === 'none' || !ctx.state.final) return
    const text = typeof inputs.text === 'string' ? inputs.text : undefined
    if (text && text !== ctx.state.lastText) {
      ctx.state.lastText = text
      ctx.state.lastPartial = undefined
      ctx.state.final({ text, seq: ++ctx.state.seq })
    }
    const partial = typeof inputs.partial === 'string' ? inputs.partial : undefined
    const livePartials = ctx.params.live && ctx.state.via === 'device'
    if (livePartials && partial && partial !== ctx.state.lastPartial && time - (ctx.state.partialAt as number) >= PARTIAL_MS) {
      ctx.state.lastPartial = partial
      ctx.state.partialAt = time
      ctx.state.partial({ text: partial, seq: ++ctx.state.seq })
    }
  },
  dispose(ctx) {
    ctx.state.final?.cancel?.()
    ctx.state.partial?.cancel?.()
  },
})
