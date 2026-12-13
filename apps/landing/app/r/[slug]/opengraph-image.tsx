import { ImageResponse } from 'next/og'
import { ogFonts } from '@/lib/og-fonts'
import { getRitual, hueOf, powersOf, thumbnailDataUri } from '@/lib/api'

/** HSL → rgb() string; the OG renderer only understands rgb/hex in gradients. */
function rgb(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
  return `rgb(${f(0)},${f(8)},${f(4)})`
}

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'A Singularity ritual'

export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const r = await getRitual(slug)
  const thumb = r?.thumbnail ? await thumbnailDataUri(slug) : null
  const h = hueOf(slug)
  const title = r?.title ?? 'Singularity'
  const powers = r ? powersOf(r.graph.nodes.map((n) => n.type)).slice(0, 4).join(', ') : ''

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#08061c', color: '#eeebfa', fontFamily: 'Bricolage' }}>
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} width={1200} height={630} style={{ position: 'absolute', inset: 0, objectFit: 'cover' }} alt="" />
        ) : (
          <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
            <div style={{ position: 'absolute', left: 560, top: -120, width: 720, height: 720, display: 'flex', borderRadius: 9999, background: `radial-gradient(circle, ${rgb(h, 0.9, 0.7)} 0%, rgba(8,6,28,0) 68%)` }} />
            <div style={{ position: 'absolute', left: 820, top: 260, width: 520, height: 520, display: 'flex', borderRadius: 9999, background: `radial-gradient(circle, ${rgb((h + 70) % 360, 0.85, 0.6)} 0%, rgba(8,6,28,0) 68%)` }} />
          </div>
        )}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', background: 'linear-gradient(0deg, rgba(8,6,28,.92) 10%, rgba(8,6,28,0) 65%)' }} />
        <div style={{ position: 'absolute', left: 64, right: 64, bottom: 56, display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>{title}</div>
          <div style={{ marginTop: 18, fontSize: 30, color: '#c9c5e6', display: 'flex' }}>{powers ? `A Singularity ritual with ${powers}` : 'Live AI rituals for your camera and voice'}</div>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  )
}
