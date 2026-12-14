import { Hono, type Context } from 'hono'
import { z } from 'zod'
import { buildItems, droppedTotal, MAX_SOURCE_CHARS, sourceChars } from '@singularity/nodes/study'
import { takeClassroom, type RateLimiter } from '../ratelimit'
import { clientOf } from './coach'
import { StudyError, type StudyImage, type StudyLlm } from '../study/llm'

export interface StudyDeps {
  llm: StudyLlm
  limiter: RateLimiter
  ipOf: (c: Context) => string
  keyFor: (c: Context) => string | undefined
}

const pagesSchema = z
  .array(z.object({ page: z.number().int().min(1).max(5000), text: z.string().max(40_000) }))
  .min(1)
  .max(1000)
  .refine((pages) => sourceChars(pages) <= MAX_SOURCE_CHARS, `At most ${MAX_SOURCE_CHARS.toLocaleString('en')} characters of material at once`)
  .refine((pages) => sourceChars(pages) >= 40, 'Add a bit more material first')

const generateSchema = z.object({
  pages: pagesSchema,
  title: z.string().trim().max(80).optional(),
  count: z.number().int().min(4).max(30).default(15),
})

const IMAGE = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
const transcribeSchema = z.object({ images: z.array(z.string().max(3_000_000)).min(1).max(5) })

const gradeSchema = z.object({
  prompt: z.string().min(1).max(600),
  answer: z.string().min(1).max(800),
  rubric: z.array(z.string().min(1).max(200)).min(1).max(4),
  quote: z.string().max(600).default(''),
  response: z.string().trim().min(1).max(2000),
})

/** AI routes for Study Packs. Each runs on the caller's own Anthropic key (or the owner's). */
export function studyRoutes({ llm, limiter, ipOf, keyFor }: StudyDeps) {
  const app = new Hono()

  // Key first (402 tells the app to ask for one), then limits, then the body.
  app.use('*', async (c, next) => {
    if (!keyFor(c)) return c.json({ error: 'Making packs needs an Anthropic key. Add one in Settings.', code: 'needs-key' }, 402)
    if (!takeClassroom(limiter, ipOf(c), clientOf(c), 'study')) return c.json({ error: 'Slow down a little.' }, 429)
    await next()
  })

  const fail = (c: Context, err: unknown) => {
    if (err instanceof StudyError) return c.json({ error: err.message, ...(err.code ? { code: err.code } : {}) }, err.status)
    console.error('[study]', err)
    return c.json({ error: 'Something went wrong making the pack.' }, 500)
  }

  app.post('/generate', async (c) => {
    const body = generateSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: body.error.issues[0]?.message ?? 'Invalid request' }, 400)
    const { pages, title, count } = body.data
    try {
      const draft = await llm.generate(keyFor(c)!, { pages, count, title })
      const { items, dropped } = buildItems(draft.items ?? [], pages)
      if (items.length === 0) return c.json({ error: 'No questions survived the source check. Try clearer or longer material.', dropped }, 422)
      return c.json({ title: (draft.title || title || 'Study pack').trim().slice(0, 80), items, dropped, droppedTotal: droppedTotal(dropped), model: llm.model })
    } catch (err) {
      return fail(c, err)
    }
  })

  app.post('/transcribe', async (c) => {
    const body = transcribeSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Send one to five photos.' }, 400)
    const images: StudyImage[] = []
    for (const url of body.data.images) {
      const m = IMAGE.exec(url)
      if (!m) return c.json({ error: 'Photos must be JPEG, PNG or WebP.' }, 400)
      images.push({ mediaType: m[1] as StudyImage['mediaType'], data: m[2] })
    }
    try {
      const texts = await llm.transcribe(keyFor(c)!, images)
      return c.json({ pages: texts.map((text, i) => ({ page: i + 1, text })), model: llm.model })
    } catch (err) {
      return fail(c, err)
    }
  })

  app.post('/grade', async (c) => {
    const body = gradeSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid request' }, 400)
    try {
      return c.json({ ...(await llm.grade(keyFor(c)!, body.data)), model: llm.model })
    } catch (err) {
      return fail(c, err)
    }
  })

  return app
}
