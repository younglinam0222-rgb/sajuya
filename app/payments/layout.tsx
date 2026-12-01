import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '결제·환불 내역',
  description: '내 결제와 환불 내역.',
  robots: { index: false, follow: true },
}

export default function PaymentsLayout({ children }: { children: React.ReactNode }) {
  return children
}
