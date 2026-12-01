import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/site'

export const metadata: Metadata = {
  title: '선택형 상담',
  description: '고민에 가까운 주제를 골라 사주를 바탕으로 상담해보세요.',
  alternates: { canonical: '/consultation' },
  openGraph: { title: '선택형 상담 | 사주보살', description: '고민에 가까운 주제를 골라 사주를 바탕으로 상담해보세요.', url: '/consultation', siteName: '사주보살', locale: 'ko_KR', type: 'website', images: [OG_IMAGE] },
}

export default function ConsultationLayout({ children }: { children: React.ReactNode }) {
  return children
}
