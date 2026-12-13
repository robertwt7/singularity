import Anthropic from '@anthropic-ai/sdk'
import { Hono } from 'hono'
import { stream } from 'hono/streaming'
import { z } from 'zod'

const bodySchema = z.object({
  system: z.string().max(4000).optional(),
  prompt: z.string().min(1).max(8000),
  /** Optional camera snapshot, data:image/jpeg;base64,... */
  image: z.string().max(2_000_000).optional(),
})

/** Models that accept the server-side refusal fallback (`fallbacks: "default"`). */
const FALLBACK_MODELS = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'])

const DEFAULT_SYSTEM =
  'You are the voice inside Singularity, a live camera-and-sound art installation. Reply in one to three short, vivid sentences meant to be spoken aloud. No markdown, no lists, no emoji.'

export function llmRoutes(opts: { model: string; keyFor: (c: any) => string | undefined; allow: (c: any) => boolean }) {
  const app = new Hono()

  app.post('/', async (c) => {
    const key = opts.keyFor(c)
    if (!key) return c.json({ error: 'No Anthropic key available. Add one in Settings.', code: 'needs-key' }, 402)
    if (!opts.allow(c)) return c.json({ error: 'Rate limited' }, 429)
    const parsed = bodySchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) return c.json({ error: 'Invalid request' }, 400)
    const { prompt, image, system } = parsed.data

    const content: Anthropic.Beta.BetaContentBlockParam[] = []
    const img = image && /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(image)
    if (img) content.push({ type: 'image', source: { type: 'base64', media_type: img[1] as 'image/jpeg', data: img[2] } })
    content.push({ type: 'text', text: prompt })

    const client = new Anthropic({ apiKey: key })
    const useFallback = FALLBACK_MODELS.has(opts.model)

    return stream(c, async (s) => {
      c.header('Content-Type', 'text/plain; charset=utf-8')
      try {
        const llm = client.beta.messages.stream({
          model: opts.model,
          max_tokens: 2048,
          output_config: { effort: 'low' },
          system: system || DEFAULT_SYSTEM,
          messages: [{ role: 'user', content }],
          ...(useFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {}),
        } as Anthropic.Beta.Messages.MessageCreateParamsStreaming)
        s.onAbort(() => llm.abort())
        for await (const event of llm) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') await s.write(event.delta.text)
        }
        const final = await llm.finalMessage()
        if (final.stop_reason === 'refusal') await s.write('\n[the oracle declines]')
      } catch (err) {
        if (err instanceof Anthropic.AuthenticationError) await s.write('\n[invalid Anthropic key]')
        else if (err instanceof Anthropic.RateLimitError) await s.write('\n[rate limited by Anthropic, try again shortly]')
        else if (err instanceof Anthropic.APIError) await s.write(`\n[LLM error ${err.status}]`)
        else await s.write('\n[LLM unavailable]')
      }
    })
  })

  return app
}
