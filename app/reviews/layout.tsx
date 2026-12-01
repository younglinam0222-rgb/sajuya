import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/site'

export const metadata: Metadata = {
  title: '이용 후기',
  description: '실제 풀이를 이용한 회원이 남긴 사주보살 후기.',
  alternates: { canonical: '/reviews' },
  openGraph: { title: '이용 후기 | 사주보살', description: '실제 풀이를 이용한 회원이 남긴 사주보살 후기.', url: '/reviews', siteName: '사주보살', locale: 'ko_KR', type: 'website', images: [OG_IMAGE] },
}

export default function ReviewsLayout({ children }: { children: React.ReactNode }) {
  return children
}
