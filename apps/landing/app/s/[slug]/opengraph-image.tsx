import { ImageResponse } from 'next/og'
import { ogFonts } from '@/lib/og-fonts'
import { getPack } from '@/lib/api'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'A Study Packs quiz'

export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = await getPack(slug)
  const count = p?.pack.items.length ?? 0
  const title = p?.pack.title ?? 'A study quiz'
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#08061c', color: '#eeebfa', fontFamily: 'Bricolage', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 640, top: -180, width: 820, height: 820, display: 'flex', borderRadius: 9999, background: 'radial-gradient(circle, rgb(255,211,106) 0%, rgba(8,6,28,0) 66%)', opacity: 0.45 }} />
        <div style={{ position: 'absolute', right: 48, top: 0, fontSize: 470, fontWeight: 800, letterSpacing: -30, lineHeight: 1, display: 'flex' }}>{String(count)}</div>
        <div style={{ position: 'absolute', left: 64, bottom: 64, width: 780, display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 30, color: '#ffd36a', display: 'flex' }}>Study Packs quiz · AI-generated practice</div>
          <div style={{ marginTop: 12, fontSize: title.length > 34 ? 52 : 66, fontWeight: 800, letterSpacing: -2, lineHeight: 1.02, display: 'flex' }}>{title}</div>
          <div style={{ marginTop: 16, fontSize: 34, color: '#c9c5e6', display: 'flex' }}>{`${count} questions. Every answer cites its source.`}</div>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  )
}
