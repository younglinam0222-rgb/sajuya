import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '대운 준비 안내',
  description: '대운 단독 풀이는 계산 검증 중이며 아직 이용할 수 없어요.',
  robots: { index: false, follow: true },
}

export default function DaeunLayout({ children }: { children: React.ReactNode }) {
  return children
}
