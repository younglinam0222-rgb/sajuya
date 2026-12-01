import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '보관함',
  description: '내가 받은 풀이를 다시 볼 수 있어요.',
  robots: { index: false, follow: true },
}

export default function StorageLayout({ children }: { children: React.ReactNode }) {
  return children
}
