import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/site'

export const metadata: Metadata = {
  title: '네 안내자',
  description: '건물주 백할매, 근본도령, 구미호 선생, 무등산 신령님을 만나보세요.',
  alternates: { canonical: '/characters' },
  openGraph: { title: '네 안내자 | 사주보살', description: '건물주 백할매, 근본도령, 구미호 선생, 무등산 신령님을 만나보세요.', url: '/characters', siteName: '사주보살', locale: 'ko_KR', type: 'website', images: [OG_IMAGE] },
}

export default function CharactersLayout({ children }: { children: React.ReactNode }) {
  return children
}
