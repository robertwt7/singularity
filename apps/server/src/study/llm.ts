import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
// The SDK's structured-output helper takes zod 4 schemas; zod 3.25 ships them at `zod/v4`.
// The shared pack schema stays on the zod 3 API and validates whatever comes back.
import * as z from 'zod/v4'
import { pagesToPrompt, type DraftItem, type SourcePage } from '@singularity/nodes/study'
import { GENERATE_SYSTEM, GRADE_SYSTEM, MODERATE_SYSTEM, TRANSCRIBE_SYSTEM } from './prompts'

/** A failure the route turns into an HTTP status. */
export class StudyError extends Error {
  constructor(
    message: string,
    public status: 400 | 401 | 422 | 429 | 502,
    public code?: string,
  ) {
    super(message)
  }
}

export interface StudyImage {
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp'
  data: string
}

export interface GradeInput {
  prompt: string
  answer: string
  rubric: string[]
  quote: string
  response: string
}

export interface GradeResult {
  verdict: 'correct' | 'partial' | 'wrong'
  met: boolean[]
  missing: string
  feedback: string
}

/** Everything Study Packs asks of a model. Tests inject a fake. */
export interface StudyLlm {
  model: string
  generate(key: string, input: { pages: SourcePage[]; count: number; title?: string }): Promise<{ title: string; items: DraftItem[] }>
  transcribe(key: string, images: StudyImage[]): Promise<string[]>
  grade(key: string, input: GradeInput): Promise<GradeResult>
  moderate(key: string, text: string): Promise<{ ok: boolean; reason: string }>
}

const DraftOption = z.object({ text: z.string(), correct: z.boolean(), why: z.string(), plausibility: z.number().describe('1 (weak) to 5 (very tempting); 5 for the key') })
const DraftItemSchema = z.object({
  type: z.enum(['card', 'mcq', 'cloze', 'short']),
  page: z.number().describe('n of the <page> that supports the answer'),
  quote: z.string(),
  prompt: z.string(),
  answer: z.string(),
  accept: z.array(z.string()),
  explanation: z.string(),
  hints: z.array(z.string()),
  bloom: z.enum(['remember', 'understand', 'apply', 'analyse']),
  options: z.array(DraftOption),
  rubric: z.array(z.string()),
  confusedWithIndex: z.number().describe('0-based index of an easily confused item, or -1'),
})
const DraftSchema = z.object({ title: z.string(), items: z.array(DraftItemSchema) })
const TranscriptSchema = z.object({ pages: z.array(z.object({ photo: z.number().describe('1-based photo number'), text: z.string() })) })
const GradeSchema = z.object({ verdict: z.enum(['correct', 'partial', 'wrong']), met: z.array(z.boolean()), missing: z.string(), feedback: z.string() })
const ModerationSchema = z.object({ ok: z.boolean(), reason: z.string() })

type Effort = 'low' | 'medium'

/**
 * Study Packs on Claude, with structured outputs. Thinking stays adaptive (the default on current
 * models) and effort is set per call. No server-side refusal fallback: Haiku 5.5, the default
 * study model, has none, so a refusal surfaces as a 422. The system prompts are shorter than the
 * minimum cacheable prefix, so no cache breakpoints are set.
 */
export function anthropicStudyLlm(model: string): StudyLlm {
  async function call<T>(key: string, opts: { system: string; content: Anthropic.ContentBlockParam[]; schema: z.ZodType<T>; maxTokens: number; effort: Effort }): Promise<T> {
    const client = new Anthropic({ apiKey: key })
    try {
      const res = await client.messages.parse({
        model,
        max_tokens: opts.maxTokens,
        output_config: { effort: opts.effort, format: zodOutputFormat(opts.schema) },
        system: opts.system,
        messages: [{ role: 'user', content: opts.content }],
      })
      if (res.stop_reason === 'refusal') throw new StudyError('Claude declined to work with this material.', 422, 'refused')
      if (res.stop_reason === 'max_tokens') throw new StudyError('The answer was cut off. Try less material or fewer questions.', 502, 'too-long')
      if (!res.parsed_output) throw new StudyError('Claude returned something unreadable. Try again.', 502)
      return res.parsed_output as T
    } catch (err) {
      if (err instanceof StudyError) throw err
      if (err instanceof Anthropic.AuthenticationError) throw new StudyError('Your Anthropic key was refused. Check it in Settings.', 401, 'bad-key')
      if (err instanceof Anthropic.RateLimitError) throw new StudyError('Anthropic is rate limiting this key. Try again shortly.', 429)
      if (err instanceof Anthropic.BadRequestError) throw new StudyError(`Anthropic rejected the request: ${err.message}`, 502)
      if (err instanceof Anthropic.APIError) throw new StudyError(`Anthropic error ${err.status ?? ''}`.trim(), 502)
      throw new StudyError('Could not reach Anthropic.', 502)
    }
  }

  return {
    model,

    async generate(key, { pages, count, title }) {
      const ask = `Write ${count} practice items from the material above.${title ? ` The student called it "${title.replace(/"/g, "'")}".` : ''}`
      return call(key, {
        system: GENERATE_SYSTEM,
        // Long material first, the request last.
        content: [{ type: 'text', text: `${pagesToPrompt(pages)}\n\n${ask}` }],
        schema: DraftSchema,
        maxTokens: 16_000,
        effort: 'medium',
      }) as Promise<{ title: string; items: DraftItem[] }>
    },

    async transcribe(key, images) {
      const content: Anthropic.ContentBlockParam[] = []
      images.forEach((img, i) => {
        content.push({ type: 'text', text: `Photo ${i + 1}:` })
        content.push({ type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } })
      })
      content.push({ type: 'text', text: `Transcribe all ${images.length} photo${images.length === 1 ? '' : 's'}, numbering them from 1.` })
      const out = await call(key, { system: TRANSCRIBE_SYSTEM, content, schema: TranscriptSchema, maxTokens: 8_000, effort: 'low' })
      return images.map((_, i) => out.pages.find((p) => p.photo === i + 1)?.text ?? '')
    },

    async grade(key, input) {
      const text = [
        `<question>${input.prompt}</question>`,
        `<model_answer>${input.answer}</model_answer>`,
        `<rubric>\n${input.rubric.map((r, i) => `${i + 1}. ${r}`).join('\n')}\n</rubric>`,
        `<source_quote>${input.quote}</source_quote>`,
        `<student_answer>${input.response}</student_answer>`,
      ].join('\n')
      const out = await call(key, { system: GRADE_SYSTEM, content: [{ type: 'text', text }], schema: GradeSchema, maxTokens: 2_000, effort: 'low' })
      return { ...out, met: input.rubric.map((_, i) => out.met[i] === true) }
    },

    async moderate(key, text) {
      return call(key, { system: MODERATE_SYSTEM, content: [{ type: 'text', text: `<quiz>\n${text}\n</quiz>` }], schema: ModerationSchema, maxTokens: 1_000, effort: 'low' })
    },
  }
}
