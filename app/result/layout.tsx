import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '내 풀이',
  description: '로그인한 본인만 볼 수 있는 풀이입니다.',
  robots: { index: false, follow: true },
}

export default function ResultLayout({ children }: { children: React.ReactNode }) {
  return children
}
