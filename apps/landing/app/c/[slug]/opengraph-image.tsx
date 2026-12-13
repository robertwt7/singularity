import { ImageResponse } from 'next/og'
import { ogFonts } from '@/lib/og-fonts'
import { getChallenge } from '@/lib/api'
import { brag } from './copy'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'A Rep Coach challenge'

export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const c = await getChallenge(slug)
  const target = c?.target ?? 0
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#08061c', color: '#eeebfa', fontFamily: 'Bricolage', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 620, top: -160, width: 820, height: 820, display: 'flex', borderRadius: 9999, background: 'radial-gradient(circle, rgb(143,240,180) 0%, rgba(8,6,28,0) 66%)', opacity: 0.55 }} />
        <div
          style={{ position: 'absolute', right: 40, top: 10, fontSize: 470, fontWeight: 800, letterSpacing: -30, lineHeight: 1, color: '#eeebfa', display: 'flex' }}
        >
          {String(target)}
        </div>
        <div style={{ position: 'absolute', left: 64, bottom: 64, width: 760, display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 30, color: '#8ff0b4', display: 'flex' }}>Rep Coach challenge</div>
          <div style={{ marginTop: 12, fontSize: 60, fontWeight: 800, letterSpacing: -2, lineHeight: 1.02, display: 'flex' }}>{c ? brag(c) : 'Beat my reps.'}</div>
          <div style={{ marginTop: 16, fontSize: 34, color: '#c9c5e6', display: 'flex' }}>Beat it? Your camera counts.</div>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  )
}
