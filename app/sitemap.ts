import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

// 누구나 볼 수 있고 실제로 이용할 수 있는 화면만 넣는다.
const PAGES = ['', '/saju', '/daily', '/chat', '/characters', '/price', '/reviews', '/examples/saju', '/terms', '/privacy', '/refund']
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(path => ({ url: SITE_URL + path, changeFrequency: path ? 'monthly' : 'weekly', priority: path ? 0.6 : 1 }))
}
