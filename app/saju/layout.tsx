import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/site'

export const metadata: Metadata = {
  title: '사주 풀이',
  description: '태어난 정보를 바탕으로 기질, 일과 돈, 관계를 12편의 이야기로 읽어보세요.',
  alternates: { canonical: '/saju' },
  openGraph: { title: '사주 풀이 | 사주보살', description: '태어난 정보를 바탕으로 기질, 일과 돈, 관계를 12편의 이야기로 읽어보세요.', url: '/saju', siteName: '사주보살', locale: 'ko_KR', type: 'website', images: [OG_IMAGE] },
}

export default function SajuLayout({ children }: { children: React.ReactNode }) {
  return children
}
