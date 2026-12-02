import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '연도별 운세 준비 안내',
  description: '연도별 운세는 계산 검증 중이며 아직 이용할 수 없어요.',
  robots: { index: false, follow: true },
}

export default function YearlyLayout({ children }: { children: React.ReactNode }) {
  return children
}
