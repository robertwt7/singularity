import { describe, expect, it } from 'vitest'
import {
  BLANK,
  PackSchema,
  buildItems,
  type DraftItem,
  SAMPLE_PACKS,
  capPages,
  checkCloze,
  checkMcq,
  checkNickname,
  checkTitle,
  dueCards,
  finalizeMcq,
  funName,
  giveaways,
  locate,
  newCard,
  normalize,
  notesToPages,
  pagesToPrompt,
  publicView,
  retrievability,
  review,
  scoreAttempt,
  shuffle,
  toGrade,
  verifyItems,
  verifyQuote,
  cleanStudyExport,
  laterCard,
  LocalPackSchema,
  reconcileCards,
  StudyExportSchema,
  type LocalPack,
  type Pack,
  type PackItem,
} from '../src/study'
import { pickSyncedPrefs, SYNCED_PREFS } from '@singularity/core'

const DAY = 86_400_000
const item = (over: Partial<PackItem>): PackItem => ({
  id: 'i1',
  type: 'card',
  page: 1,
  quote: 'q',
  prompt: 'p',
  answer: 'a',
  accept: [],
  explanation: '',
  hints: [],
  bloom: 'remember',
  ...over,
})

describe('sample packs', () => {
  it('are valid packs with unique slugs', () => {
    expect(new Set(SAMPLE_PACKS.map((s) => s.slug)).size).toBe(SAMPLE_PACKS.length)
    for (const s of SAMPLE_PACKS) expect(PackSchema.safeParse(s.pack).success, s.slug).toBe(true)
  })

  it('cite every item verbatim from its own source page', () => {
    for (const s of SAMPLE_PACKS) {
      const { dropped } = verifyItems(s.pack.items, s.pages)
      expect(dropped.map((d) => `${d.item.id}:${d.reason}`), s.slug).toEqual([])
      expect(s.pack.source.pages).toBe(s.pages.length)
    }
  })

  it('have multiple-choice items with no giveaways, and confused-with links that exist', () => {
    for (const s of SAMPLE_PACKS) {
      const ids = new Set(s.pack.items.map((i) => i.id))
      for (const i of s.pack.items) {
        if (i.type === 'mcq') expect(giveaways(i.prompt, i.options!), i.id).toEqual([])
        if (i.confusedWith) expect(ids.has(i.confusedWith), i.id).toBe(true)
        expect(i.hints, i.id).toHaveLength(2)
      }
    }
  })
})

describe('pack schema', () => {
  const base = SAMPLE_PACKS[0].pack
  it('rejects an MCQ without exactly one correct option', () => {
    const bad = { ...base, items: [item({ type: 'mcq', options: [{ text: 'a', correct: true, why: '' }, { text: 'b', correct: true, why: '' }, { text: 'c', correct: false, why: '' }] })] }
    expect(PackSchema.safeParse(bad).success).toBe(false)
  })
  it('rejects a cloze without a blank, and duplicate ids', () => {
    expect(PackSchema.safeParse({ ...base, items: [item({ type: 'cloze', prompt: 'no blank here' })] }).success).toBe(false)
    expect(PackSchema.safeParse({ ...base, items: [item({}), item({})] }).success).toBe(false)
    expect(PackSchema.safeParse({ ...base, items: [item({ type: 'cloze', prompt: `fill ${BLANK}` })] }).success).toBe(true)
  })
  it('requires the AI-generated mark', () => {
    expect(PackSchema.safeParse({ ...base, aiGenerated: false }).success).toBe(false)
  })
})

describe('public view', () => {
  it('shows only auto-scorable prompts and options, never answers, quotes or hints', () => {
    const { pack } = SAMPLE_PACKS[0]
    const view = publicView(pack)
    expect(view.size).toBe(pack.items.length)
    expect(view.items.every((i) => i.type === 'mcq' || i.type === 'cloze')).toBe(true)
    const json = JSON.stringify(view)
    for (const i of pack.items) {
      expect(json).not.toContain(i.quote)
      if (i.explanation) expect(json).not.toContain(i.explanation)
    }
    expect(json).not.toContain('"correct"')
    expect(json).not.toContain('"answer"')
  })
  it('drops hidden items', () => {
    const { pack } = SAMPLE_PACKS[0]
    expect(publicView(pack, new Set(['c1'])).items.some((i) => i.id === 'c1')).toBe(false)
  })
})

describe('citations', () => {
  const page = 'Photosynthesis happens in chloro-\nplasts. The “green” pigment ﬁxes light —\n  mostly red  and blue.'
  it('normalizes quotes, dashes, ligatures, hyphenation and spacing', () => {
    expect(normalize(page)).toBe('photosynthesis happens in chloroplasts. the "green" pigment fixes light - mostly red and blue.')
  })
  it('finds a quote exactly and maps it back to the original text', () => {
    const at = locate('the "green" pigment fixes light', page)
    expect(at).not.toBeNull()
    expect(page.slice(at![0], at![1])).toBe('The “green” pigment ﬁxes light')
    expect(verifyQuote('happens in chloroplasts', page)).toBe(true)
  })
  it('tolerates one missing word in a long quote but rejects invented ones', () => {
    const text = 'the light dependent reactions split water molecules release oxygen and make atp and nadph which carry energy'
    expect(verifyQuote('the light dependent reactions split water molecules release oxygen and make ATP and NADPH which carry', text)).toBe(true)
    expect(verifyQuote('the light dependent reactions split water molecules and release oxygen and make ATP and NADPH which carry', text)).toBe(true)
    expect(verifyQuote('the dark reactions burn sugar to make carbon dioxide in the mitochondria', text)).toBe(false)
    expect(verifyQuote('split carbon', text)).toBe(false)
  })
  it('drops items citing a missing page or a quote not on it', () => {
    const pages = [{ page: 1, text: 'Water boils at one hundred degrees Celsius at sea level.' }]
    const items = [item({ id: 'a', quote: 'boils at one hundred degrees' }), item({ id: 'b', page: 2, quote: 'boils' }), item({ id: 'c', quote: 'freezes at zero' })]
    const { kept, dropped } = verifyItems(items, pages)
    expect(kept.map((i) => i.id)).toEqual(['a'])
    expect(dropped.map((d) => [d.item.id, d.reason])).toEqual([
      ['b', 'page'],
      ['c', 'quote'],
    ])
  })
})

describe('multiple-choice quality', () => {
  const opt = (text: string, correct = false) => ({ text, correct, why: '' })
  it('flags common giveaways', () => {
    expect(giveaways('Which is a mammal?', [opt('A whale, a large ocean-living mammal that breathes air', true), opt('Shark'), opt('Trout')])).toContain('length')
    expect(giveaways('Pick one', [opt('Paris', true), opt('All of the above'), opt('Rome')])).toContain('above')
    expect(giveaways('Pick one', [opt('Paris', true), opt('paris'), opt('Rome')])).toContain('duplicate')
    expect(giveaways('The mitochondria makes energy. What makes energy?', [opt('mitochondria', true), opt('nucleus'), opt('ribosome')])).toContain('echo')
    expect(giveaways('The fruit that keeps the doctor away is an', [opt('apple', true), opt('banana'), opt('pear')])).toContain('article')
    expect(giveaways('Capital of France?', [opt('Paris', true), opt('Rome'), opt('Madrid')])).toEqual([])
  })
  it('keeps the most plausible clean distractors and shuffles stably', () => {
    const drafts = [
      { text: 'Paris', correct: true, why: '' },
      { text: 'Lyon', correct: false, why: 'big city', plausibility: 5 },
      { text: 'None of the above', correct: false, why: '', plausibility: 5 },
      { text: 'Marseille', correct: false, why: 'port', plausibility: 4 },
      { text: 'Nice', correct: false, why: 'coast', plausibility: 3 },
      { text: 'Banana', correct: false, why: 'silly', plausibility: 1 },
    ]
    const a = finalizeMcq('item-7', 'Capital of France?', drafts)
    expect(a.options).not.toBeNull()
    expect(a.options!.map((o) => o.text).sort()).toEqual(['Lyon', 'Marseille', 'Nice', 'Paris'])
    expect(finalizeMcq('item-7', 'Capital of France?', drafts).options).toEqual(a.options)
    expect(a.options!.filter((o) => o.correct)).toHaveLength(1)
  })
  it('gives up when no clean set exists', () => {
    expect(finalizeMcq('x', 'Q?', [{ text: 'A', correct: true, why: '' }, { text: 'All of the above', correct: false, why: '' }]).options).toBeNull()
    expect(finalizeMcq('x', 'Q?', [{ text: 'A', correct: true, why: '' }, { text: 'B', correct: true, why: '' }, { text: 'C', correct: false, why: '' }]).options).toBeNull()
  })
  it('shuffles deterministically by seed', () => {
    expect(shuffle([1, 2, 3, 4, 5], 'seed')).toEqual(shuffle([1, 2, 3, 4, 5], 'seed'))
    expect(shuffle([1, 2, 3, 4, 5], 'seed').sort()).toEqual([1, 2, 3, 4, 5])
  })
})

describe('chunking', () => {
  it('splits notes into numbered sections on paragraph boundaries', () => {
    const para = (n: number) => `Paragraph ${n}. ` + 'word '.repeat(150).trim() + '.'
    const pages = notesToPages([1, 2, 3, 4].map(para).join('\n\n'), 1500)
    expect(pages.length).toBeGreaterThan(1)
    expect(pages.map((p) => p.page)).toEqual(pages.map((_, i) => i + 1))
    expect(pages[0].text.startsWith('Paragraph 1.')).toBe(true)
    expect(pages.every((p) => p.text.length <= 1500 * 1.5)).toBe(true)
  })
  it('splits one huge paragraph on sentences', () => {
    const text = Array.from({ length: 100 }, (_, i) => `Sentence number ${i} is here.`).join(' ')
    const pages = notesToPages(text, 500)
    expect(pages.length).toBeGreaterThan(4)
    expect(pages.map((p) => p.text).join(' ').replace(/\s+/g, ' ')).toBe(text)
  })
  it('caps the source at a budget and reports what was left out', () => {
    const pages = [1, 2, 3].map((page) => ({ page, text: 'x'.repeat(100) }))
    expect(capPages(pages, 250)).toEqual({ pages: pages.slice(0, 2), droppedPages: 1, droppedChars: 100 })
    expect(capPages(pages, 1000).droppedPages).toBe(0)
  })
  it('tags pages for the prompt', () => {
    expect(pagesToPrompt([{ page: 3, text: 'hi' }])).toBe('<page n="3">\nhi\n</page>')
  })
})

describe('scoring', () => {
  it('accepts close cloze answers and alternatives', () => {
    const cloze = { answer: 'Photosynthesis', accept: ['photo synthesis'] }
    expect(checkCloze(cloze, 'photosynthesis')).toBe(true)
    expect(checkCloze(cloze, 'Photosynthesys')).toBe(true)
    expect(checkCloze(cloze, 'photo synthesis')).toBe(true)
    expect(checkCloze(cloze, 'respiration')).toBe(false)
    expect(checkCloze({ answer: 'two', accept: ['2'] }, '2')).toBe(true)
    expect(checkCloze({ answer: 'two', accept: [] }, 'tow')).toBe(false)
    expect(checkCloze({ answer: 'the stroma', accept: [] }, 'Stroma')).toBe(true)
    expect(checkCloze({ answer: 'x', accept: [] }, '')).toBe(false)
  })
  it('scores MCQ by option text', () => {
    const mcq = { options: [{ text: 'Yes', correct: true, why: '' }, { text: 'No', correct: false, why: '' }] }
    expect(checkMcq(mcq, 'yes')).toBe(true)
    expect(checkMcq(mcq, 'No')).toBe(false)
  })
  it('scores a shared attempt over quiz items only, with why for wrong choices', () => {
    const { pack } = SAMPLE_PACKS[1] as { pack: Pack }
    const result = scoreAttempt(pack, { p1: 'Chlorophyll reflects green light', p2: 'stomata', p4: 'The fluid of the stroma' })
    const quizIds = pack.items.filter((i) => i.type === 'mcq' || i.type === 'cloze').map((i) => i.id)
    expect(result.total).toBe(quizIds.length)
    expect(result.correct).toBe(2)
    expect(result.score).toBe(Math.round((2 / quizIds.length) * 100))
    expect(result.perItem.find((r) => r.id === 'p4')).toMatchObject({ correct: false, why: 'The stroma is where the Calvin cycle runs.' })
    expect(scoreAttempt(pack, {}, new Set(['p1'])).total).toBe(quizIds.length - 1)
  })
  it('maps practice answers to honest grades', () => {
    const g = (over: Partial<Parameters<typeof toGrade>[0]>) => toGrade({ outcome: 'right', confidence: 'sure', hintsUsed: 0, revealed: false, ...over })
    expect(g({})).toBe(4)
    expect(g({ confidence: 'unsure' })).toBe(3)
    expect(g({ confidence: 'guess' })).toBe(2)
    expect(g({ hintsUsed: 1 })).toBe(2)
    expect(g({ outcome: 'partial' })).toBe(2)
    expect(g({ outcome: 'wrong' })).toBe(1)
    expect(g({ revealed: true })).toBe(1)
  })
})

describe('spaced repetition', () => {
  const t0 = Date.UTC(2026, 11, 14, 9)
  it('a new card is due now and has no recall estimate', () => {
    const c = newCard('pack', 'i1', t0)
    expect(c.key).toBe('pack:i1')
    expect(c.due).toBe(t0)
    expect(dueCards([c], t0)).toHaveLength(1)
    expect(retrievability(c, t0)).toBe(0)
  })
  it('schedules easier answers further out, deterministically', () => {
    const c = newCard('pack', 'i1', t0)
    const again = review(c, 1, t0).card
    const good = review(c, 3, t0).card
    const easy = review(c, 4, t0).card
    expect(again.due).toBeLessThan(good.due)
    expect(good.due).toBeLessThanOrEqual(easy.due)
    expect(easy.due - t0).toBeGreaterThanOrEqual(DAY)
    expect(review(c, 4, t0).card).toEqual(easy)
  })
  it('grows intervals with successful reviews and logs each one', () => {
    let card = newCard('pack', 'i1', t0)
    let now = t0
    const gaps: number[] = []
    for (let i = 0; i < 4; i++) {
      const r = review(card, 3, now)
      expect(r.entry).toMatchObject({ key: 'pack:i1', grade: 3, at: now })
      card = r.card
      gaps.push(card.due - now)
      now = card.due
    }
    expect(gaps[3]).toBeGreaterThan(gaps[1])
    expect(retrievability(card, card.due)).toBeGreaterThan(0.8)
  })
  it('orders due cards by how overdue they are', () => {
    const a = { ...newCard('p', 'a', t0), due: t0 - DAY }
    const b = { ...newCard('p', 'b', t0), due: t0 - 3 * DAY }
    const later = { ...newCard('p', 'c', t0), due: t0 + DAY }
    expect(dueCards([a, later, b], t0).map((c) => c.itemId)).toEqual(['b', 'a'])
  })
})

describe('safety', () => {
  it('blocks contact details and slurs in nicknames, warns on full names', () => {
    expect(checkNickname('Blue Otter 42')).toEqual({ ok: true })
    expect(checkNickname('me@school.org').ok).toBe(false)
    expect(checkNickname('@handle').ok).toBe(false)
    expect(checkNickname('mysite.com').ok).toBe(false)
    expect(checkNickname('call 555 123 4567').ok).toBe(false)
    expect(checkNickname('sh1t head').ok).toBe(false)
    expect(checkNickname('').ok).toBe(false)
    expect(checkNickname('x'.repeat(25)).ok).toBe(false)
    expect(checkNickname('Jane Smith')).toMatchObject({ ok: true, warn: expect.any(String) })
    expect(checkNickname('Peacock').ok).toBe(true)
    expect(checkNickname('Essex Eagle').ok).toBe(true)
  })
  it('checks titles', () => {
    expect(checkTitle('Biology chapter 3').ok).toBe(true)
    expect(checkTitle('').ok).toBe(false)
    expect(checkTitle('porn quiz').ok).toBe(false)
  })
  it('makes safe fun names', () => {
    let i = 0
    const seq = [0, 0.99, 0.5]
    const name = funName(() => seq[i++ % seq.length])
    expect(name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+ \d{2}$/)
    expect(checkNickname(name).ok).toBe(true)
  })
})

describe('building items from a draft', () => {
  const pages = [
    { page: 1, text: 'Mitochondria release energy from glucose during cellular respiration. Ribosomes build proteins.' },
    { page: 2, text: 'The nucleus stores the cell\'s DNA and controls its activities.' },
  ]
  const draft = (over: Partial<DraftItem>): DraftItem => ({
    type: 'card',
    page: 1,
    quote: 'Ribosomes build proteins',
    prompt: 'What builds proteins?',
    answer: 'Ribosomes',
    accept: [],
    explanation: 'Ribosomes translate mRNA into proteins.',
    hints: ['Tiny', 'Starts with R', 'extra hint is dropped'],
    bloom: 'remember',
    options: [],
    rubric: [],
    confusedWithIndex: -1,
    ...over,
  })
  const mcq = (over: Partial<DraftItem> = {}) =>
    draft({
      type: 'mcq',
      quote: 'Mitochondria release energy from glucose',
      prompt: 'Which organelle releases energy from glucose?',
      answer: '',
      options: [
        { text: 'Mitochondria', correct: true, why: '' },
        { text: 'Ribosomes', correct: false, why: 'They build proteins.', plausibility: 4 },
        { text: 'Nucleus', correct: false, why: 'It stores DNA.', plausibility: 4 },
        { text: 'Golgi body', correct: false, why: 'It packages proteins.', plausibility: 3 },
        { text: 'Cell wall', correct: false, why: 'It gives support.', plausibility: 2 },
      ],
      ...over,
    })

  it('keeps grounded items, assigns ids, trims hints and links confused pairs', () => {
    const { items, dropped } = buildItems([draft({ confusedWithIndex: 1 }), mcq({ confusedWithIndex: 0 })], pages)
    expect(dropped).toEqual({ page: 0, quote: 0, giveaway: 0, invalid: 0 })
    expect(items.map((i) => i.id)).toEqual(['i1', 'i2'])
    expect(items[0].hints).toEqual(['Tiny', 'Starts with R'])
    expect(items[0].confusedWith).toBe('i2')
    expect(items[1].options).toHaveLength(4)
    expect(items[1].answer).toBe('Mitochondria')
  })

  it('drops ungrounded, giveaway and malformed items, and unlinks pairs to dropped items', () => {
    const { items, dropped } = buildItems(
      [
        draft({ page: 3 }),
        draft({ quote: 'Lysosomes digest waste' }),
        mcq({ options: [{ text: 'Mitochondria', correct: true, why: '' }, { text: 'All of the above', correct: false, why: '' }] }),
        draft({ type: 'cloze', prompt: 'No blank in this one' }),
        draft({ type: 'cloze', page: 2, quote: 'stores the cell\'s DNA', prompt: 'The ___ stores DNA.', answer: 'nucleus', confusedWithIndex: 1 }),
      ],
      pages,
    )
    expect(dropped).toEqual({ page: 1, quote: 1, giveaway: 1, invalid: 1 })
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ id: 'i5', type: 'cloze', prompt: `The ${BLANK} stores DNA.` })
    expect(items[0].confusedWith).toBeUndefined()
  })
})

describe('study sync', () => {
  const t0 = Date.UTC(2026, 11, 14, 9)
  const sample = SAMPLE_PACKS[0]
  const local = (over: Partial<LocalPack> = {}): LocalPack => ({
    id: 'p1',
    pack: sample.pack,
    pages: sample.pages,
    origin: 'sample',
    slug: sample.slug,
    createdAt: t0,
    updatedAt: t0,
    ...over,
  })

  it('reconciles cards: new items get a card due now, deleted items lose theirs, the rest keep their schedule', () => {
    const kept = { ...newCard('p1', 'a', t0 - DAY), due: t0 + 5 * DAY, reps: 3 }
    const dropped = newCard('p1', 'gone', t0 - DAY)
    const { add, remove } = reconcileCards('p1', ['a', 'b'], [kept, dropped], t0)
    expect(add).toEqual([newCard('p1', 'b', t0)])
    expect(remove).toEqual(['p1:gone'])
    expect(reconcileCards('p1', ['a'], [kept], t0)).toEqual({ add: [], remove: [] })
    expect(reconcileCards('p1', [], [], t0)).toEqual({ add: [], remove: [] })
  })

  it('keeps the card reviewed last', () => {
    const old = { ...newCard('p', 'i', t0), last_review: t0 }
    const fresh = { ...newCard('p', 'i', t0), last_review: t0 + DAY }
    const never = newCard('p', 'i', t0)
    expect(laterCard(old, fresh)).toBe(fresh)
    expect(laterCard(fresh, old)).toBe(fresh)
    expect(laterCard(never, old)).toBe(old)
    expect(laterCard(old, never)).toBe(old)
  })

  it('validates a saved pack, including the source size cap', () => {
    expect(LocalPackSchema.safeParse(local()).success).toBe(true)
    expect(LocalPackSchema.safeParse(local({ pages: null, origin: 'shared' })).success).toBe(true)
    expect(LocalPackSchema.safeParse(local({ origin: 'stolen' as never })).success).toBe(false)
    expect(LocalPackSchema.safeParse(local({ pages: [{ page: 1, text: 'x'.repeat(120_001) }] })).success).toBe(false)
    expect(LocalPackSchema.safeParse({ ...local(), pack: { title: 'no items' } }).success).toBe(false)
  })

  it('rejects junk and keeps what is valid in an export', () => {
    expect(() => cleanStudyExport(null)).toThrow()
    expect(() => cleanStudyExport({ app: 'something-else', packs: [] })).toThrow()
    expect(() => cleanStudyExport({ app: 'singularity-study' })).toThrow()
    const good = local()
    const card = newCard('p1', sample.pack.items[0].id, t0)
    const orphan = newCard('nope', 'x', t0)
    const badKey = { ...newCard('p1', 'y', t0), key: 'other:y' }
    const entry = { key: card.key, packId: 'p1', itemId: card.itemId, grade: 3, at: t0, scheduledDays: 1, stability: 1, difficulty: 5, confidence: 'sure', hintsUsed: 0 }
    const out = cleanStudyExport({
      app: 'singularity-study',
      version: 1,
      exportedAt: t0,
      packs: [good, { id: 'bad', pack: { nope: true } }, 'string'],
      cards: [card, orphan, badKey, { junk: 1 }],
      log: [entry, { ...entry, grade: 9 }, { ...entry, packId: 'nope' }],
    })
    expect(out.packs.map((p) => p.id)).toEqual(['p1'])
    expect(out.cards).toEqual([card])
    expect(out.log).toHaveLength(1)
    expect(StudyExportSchema.safeParse(out).success).toBe(true)
    expect(StudyExportSchema.safeParse({ ...out, packs: [{ id: 'bad' }] }).success).toBe(false)
  })

  it('syncs only whitelisted preferences, and only strings', () => {
    expect(pickSyncedPrefs({ name: 'Ada', 'speak.mode': 'script', keys: '{"fal":"secret"}', ownerToken: 't', reps: 3 })).toEqual({ name: 'Ada', 'speak.mode': 'script' })
    expect(pickSyncedPrefs(null)).toEqual({})
    expect(pickSyncedPrefs(['name'])).toEqual({})
    expect(SYNCED_PREFS).not.toContain('keys')
  })
})
