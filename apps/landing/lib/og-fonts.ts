import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Read from disk at request time (not bundled). `next start` and `next build` run in apps/landing.
const file = (weight: number) => join(process.cwd(), 'node_modules/@fontsource/bricolage-grotesque/files', `bricolage-grotesque-latin-${weight}-normal.woff`)

let cache: Promise<{ name: string; data: ArrayBuffer; weight: 500 | 800; style: 'normal' }[]> | null = null

/** Bricolage Grotesque for OG images (the renderer reads woff, not woff2). */
export function ogFonts() {
  cache ??= Promise.all(
    ([500, 800] as const).map(async (weight) => {
      const buf = await readFile(file(weight))
      return { name: 'Bricolage', data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, weight, style: 'normal' as const }
    }),
  )
  return cache
}
