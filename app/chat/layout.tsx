import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/site'

export const metadata: Metadata = {
  title: '1:1 대화',
  description: '저장한 사주를 바탕으로 네 안내자와 나누는 대화.',
  alternates: { canonical: '/chat' },
  openGraph: { title: '1:1 대화 | 사주보살', description: '저장한 사주를 바탕으로 네 안내자와 나누는 대화.', url: '/chat', siteName: '사주보살', locale: 'ko_KR', type: 'website', images: [OG_IMAGE] },
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return children
}
