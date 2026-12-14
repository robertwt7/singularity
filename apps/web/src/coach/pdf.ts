/** PDF rendering for the Slides tool, loaded only when someone opens a PDF. Files never leave the browser. */
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'

export type { PDFDocumentProxy }

export async function openPdf(file: File): Promise<PDFDocumentProxy> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
}

const rendering = new WeakMap<HTMLCanvasElement, { gen: number; task: RenderTask | null }>()

/**
 * Draws page `n` (1-based) as large as fits in `width` × `height` CSS pixels. Only the newest
 * call for a canvas draws: older ones stop, and a render still running is cancelled first
 * (pdf.js refuses two renders on one canvas).
 */
export async function renderPage(doc: PDFDocumentProxy, n: number, canvas: HTMLCanvasElement, width: number, height: number) {
  const s = rendering.get(canvas) ?? { gen: 0, task: null }
  rendering.set(canvas, s)
  const gen = ++s.gen
  const page = await doc.getPage(n)
  if (gen !== s.gen) return
  if (s.task) {
    s.task.cancel()
    await s.task.promise.catch(() => {})
    if (gen !== s.gen) return
  }
  const base = page.getViewport({ scale: 1 })
  const scale = Math.min(width / base.width, height / base.height)
  const dpr = Math.min(devicePixelRatio || 1, 2)
  const viewport = page.getViewport({ scale: scale * dpr })
  canvas.width = Math.floor(viewport.width)
  canvas.height = Math.floor(viewport.height)
  canvas.style.width = `${Math.floor(viewport.width / dpr)}px`
  canvas.style.height = `${Math.floor(viewport.height / dpr)}px`
  const task = page.render({ canvas, viewport })
  s.task = task
  try {
    await task.promise
  } catch (err) {
    if ((err as { name?: string })?.name !== 'RenderingCancelledException') throw err
  } finally {
    if (s.task === task) s.task = null
  }
}

/**
 * The text of every page, with its page number, for citations. Text items that end a line get a
 * line break, so hyphenated words can be rejoined when quotes are checked.
 */
export async function extractPages(doc: PDFDocumentProxy, onProgress?: (done: number, total: number) => void): Promise<{ page: number; text: string }[]> {
  const pages: { page: number; text: string }[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n)
    const content = await page.getTextContent()
    let text = ''
    for (const item of content.items) {
      if (!('str' in item)) continue
      text += item.str
      if (item.hasEOL) text += '\n'
      else if (item.str && !item.str.endsWith(' ')) text += ' '
    }
    pages.push({ page: n, text })
    page.cleanup()
    onProgress?.(n, doc.numPages)
  }
  return pages
}
