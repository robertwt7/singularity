import type { MetadataRoute } from 'next'
import { listRituals, SITE_URL } from '@/lib/api'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rituals = await listRituals({ limit: 100 })
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/gallery`, changeFrequency: 'daily', priority: 0.8 },
    ...rituals.map((r) => ({ url: `${SITE_URL}/r/${r.slug}`, lastModified: new Date(r.createdAt), priority: r.featured ? 0.7 : 0.5 })),
  ]
}
