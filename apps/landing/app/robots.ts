import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/api'

export default function robots(): MetadataRoute.Robots {
  // The coach screens are listed in the sitemap, so they must be crawlable; the rest of /app is not.
  return { rules: [{ userAgent: '*', allow: ['/', '/app/coach/'], disallow: ['/api/', '/app/'] }], sitemap: `${SITE_URL}/sitemap.xml` }
}
