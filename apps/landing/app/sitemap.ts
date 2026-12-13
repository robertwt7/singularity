import type { MetadataRoute } from 'next'
import { listRituals, SITE_URL } from '@/lib/api'
import { COACHES } from '@singularity/nodes/coaches'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rituals = await listRituals({ limit: 100 })
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/gallery`, changeFrequency: 'daily', priority: 0.8 },
    ...COACHES.map((c) => ({ url: `${SITE_URL}/app/coach/${c.id}`, priority: 0.9 })),
    ...rituals.map((r) => ({ url: `${SITE_URL}/r/${r.slug}`, lastModified: new Date(r.createdAt), priority: r.featured ? 0.7 : 0.5 })),
  ]
}
