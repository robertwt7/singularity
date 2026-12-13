import type { NextConfig } from 'next'

const API = process.env.API_URL ?? 'http://127.0.0.1:8787'

const config: NextConfig = {
  transpilePackages: ['@singularity/core', '@singularity/nodes'],
  // In dev the landing runs on its own port; forward API calls (thumbnails etc.) to Hono.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API}/api/:path*` }]
  },
}

export default config
