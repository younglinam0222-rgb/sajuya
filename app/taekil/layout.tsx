import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '택일 준비 안내',
  description: '택일은 계산 검증 중이며 아직 이용할 수 없어요.',
  robots: { index: false, follow: true },
}

export default function TaekilLayout({ children }: { children: React.ReactNode }) {
  return children
}
