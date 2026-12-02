import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '대운',
  description: '만세력으로 계산한 10년 대운 표를 바탕으로 지금 흐름을 풀이해요. 처음 1회 무료.',
  robots: { index: false, follow: true },
}

export default function DaeunLayout({ children }: { children: React.ReactNode }) {
  return children
}
