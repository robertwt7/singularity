import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { APP_URL, SITE_URL } from '@/lib/api'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Singularity: live AI rituals for your camera and voice', template: '%s · Singularity' },
  description:
    'Wire your webcam, your voice and open AI models (hand tracking, real-time image generation, voice cloning, Claude) into live visual rituals that run in the browser. Open one, remix it, share the link.',
  openGraph: { type: 'website', siteName: 'Singularity' },
  twitter: { card: 'summary_large_image' },
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><circle cx='16' cy='16' r='7' fill='%23a49bff'/><circle cx='16' cy='16' r='13' fill='none' stroke='%23a49bff' stroke-opacity='.45' stroke-width='2'/></svg>",
  },
}

export const viewport: Viewport = { themeColor: '#08061c' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 sm:px-10">
          <Link href="/" className="condensed flex items-center gap-2.5 font-semibold">
            <span className="inline-block size-3.5 rounded-full bg-aura shadow-[0_0_18px_var(--color-aura)]" />
            Singularity
          </Link>
          <nav className="flex items-center gap-0.5 whitespace-nowrap text-sm sm:gap-1">
            <Link href="/gallery" className="rounded-full px-2 py-2 hover:bg-white/5 sm:px-3">
              Gallery
            </Link>
            <a href={`${APP_URL}/`} className="rounded-full px-2 py-2 hover:bg-white/5 sm:px-3">
              <span className="sm:hidden">Open the app</span>
              <span className="hidden sm:inline">Open the playground</span>
            </a>
            <a href={`${APP_URL}/signin`} className="rounded-full px-2 py-2 hover:bg-white/5 sm:px-3">
              Sign in
            </a>
          </nav>
        </header>
        {children}
        <footer className="mx-auto max-w-6xl px-5 pb-12 pt-24 text-sm text-muted sm:px-10">
          Singularity runs vision models in your browser and generative models on your own GPU or with your own keys. Nothing is recorded unless a ritual says so.
        </footer>
      </body>
    </html>
  )
}
