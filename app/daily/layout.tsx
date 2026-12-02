import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/site'

export const metadata: Metadata = {
  title: '일일운세',
  description: '오늘의 일진과 내 사주를 함께 살펴보는 일일운세. 계정당 첫 1회 무료.',
  alternates: { canonical: '/daily' },
  openGraph: { title: '일일운세 | 사주보살', description: '오늘의 일진과 내 사주를 함께 살펴보는 일일운세. 계정당 첫 1회 무료.', url: '/daily', siteName: '사주보살', locale: 'ko_KR', type: 'website', images: [OG_IMAGE] },
}

export default function DailyLayout({ children }: { children: React.ReactNode }) {
  return children
}
