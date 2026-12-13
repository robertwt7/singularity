import { describe, expect, it } from 'vitest'
import { QUESTIONS, SCRIPTS, SCRIPT_GROUPS, scriptOfTheDay, scriptWords } from '../src'

describe('speaking content', () => {
  it('has unique script ids', () => {
    const ids = SCRIPTS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('every script is long enough to practise and tokenizes cleanly', () => {
    for (const s of SCRIPTS) {
      const words = scriptWords(s.text)
      expect(words.length, s.id).toBeGreaterThanOrEqual(20)
      expect(words.every((w) => /^[\p{L}\p{N}]+$/u.test(w)), s.id).toBe(true)
    }
  })

  it('every group has scripts, and famous speeches name their source', () => {
    for (const g of SCRIPT_GROUPS) expect(SCRIPTS.some((s) => s.group === g.id), g.id).toBe(true)
    for (const s of SCRIPTS.filter((s) => s.group === 'famous')) expect(s.source, s.id).toBeTruthy()
  })

  it('has ten questions per group', () => {
    for (const list of Object.values(QUESTIONS)) expect(list).toHaveLength(10)
  })

  it('script of the day is stable within a day and varies across days', () => {
    const morning = new Date(2026, 11, 13, 7, 0)
    const night = new Date(2026, 11, 13, 23, 30)
    expect(scriptOfTheDay(morning).id).toBe(scriptOfTheDay(night).id)
    const picks = new Set<string>()
    for (let d = 0; d < 14; d++) picks.add(scriptOfTheDay(new Date(2026, 11, 1 + d, 12)).id)
    expect(picks.size).toBe(14)
    for (let d = 0; d < 60; d++) expect(scriptOfTheDay(new Date(2026, 0, 1 + d)).group).not.toBe('warmup')
  })
})

import { findTimer, RECIPES, splitSteps } from '../src'

describe('recipes', () => {
  it('built-in recipes have unique ids and several steps', () => {
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length)
    for (const r of RECIPES) expect(r.steps.length, r.id).toBeGreaterThanOrEqual(5)
  })

  it('splits numbered, bulleted, plain-line and one-paragraph recipes', () => {
    expect(splitSteps('Ingredients:\n- 2 eggs\n\nMethod:\n1. Whisk the eggs.\n2) Fry for 2 minutes.\nStep 3: Eat.')).toEqual(['Whisk the eggs.', 'Fry for 2 minutes.', 'Eat.'])
    expect(splitSteps('Boil the water\nAdd pasta\nDrain')).toEqual(['Boil the water', 'Add pasta', 'Drain'])
    expect(splitSteps('Boil the water. Add the pasta! Drain it')).toEqual(['Boil the water.', 'Add the pasta!', 'Drain it'])
  })

  it('finds timers, taking the longer end of a range', () => {
    expect(findTimer('Cook for 10 minutes.')).toEqual({ seconds: 600, label: '10 minutes' })
    expect(findTimer('Simmer 2-3 mins')?.seconds).toBe(180)
    expect(findTimer('Roast for 1.5 hours')?.seconds).toBe(5400)
    expect(findTimer('Rest 30 seconds')?.seconds).toBe(30)
    expect(findTimer('Heat the oven to 200 degrees.')).toBeNull()
  })
})
