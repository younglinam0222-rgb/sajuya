import type { Metadata } from 'next'
import { OG_IMAGE } from '@/lib/site'

export const metadata: Metadata = {
  title: '사주 풀이 결과 예시',
  description: '가상 인물로 만든 결과 화면 예시를 미리 읽어보세요.',
  alternates: { canonical: '/examples/saju' },
  openGraph: { title: '사주 풀이 결과 예시 | 사주보살', description: '가상 인물로 만든 결과 화면 예시를 미리 읽어보세요.', url: '/examples/saju', siteName: '사주보살', locale: 'ko_KR', type: 'website', images: [OG_IMAGE] },
}

export default function ExamplesSajuLayout({ children }: { children: React.ReactNode }) {
  return children
}
