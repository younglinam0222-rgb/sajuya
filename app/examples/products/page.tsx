import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: '상품별 결과 화면 예시 | 사주보살', robots: { index: false, follow: false } }

const products = [
  { href: '/examples/saju', title: '종합 사주', detail: '사주 원국 · 12편 해석 · 인생 전략 · 개인질문', icon: '◉' },
  { href: '/gunghap?sample=1', title: '궁합', detail: '두 사람 비교 → 관계별 해석', icon: '♡' },
  { href: '/taekil?sample=1', title: '택일', detail: '후보 날짜 → 각 후보 근거 펼침', icon: '✦' },
  { href: '/daeun?sample=1', title: '대운', detail: '현재 흐름 → 장기 계획과 주의', icon: '◈' },
  { href: '/yearly?sample=1', title: '연도별 운세', detail: '연간 요약 → 시기별 주제', icon: '☼' },
] as const

export default function ProductExamplesPage() {
  return <main className="product-examples">
    <div className="product-examples-inner">
      <Link href="/" className="product-examples-back">← 사주보살 홈</Link>
      <p className="product-examples-eyebrow">COLOR RESULT GALLERY</p>
      <h1>상품별 결과 화면 예시</h1>
      <p className="product-examples-notice">아래 화면은 가상 인물과 설명용 문장으로 만든 디자인 예시입니다. 실제 사주 계산·AI 해석·서비스 이용 가능 상태를 뜻하지 않습니다.</p>
      <div className="product-examples-grid">{products.map(product => <Link href={product.href} key={product.href}>
        <span>{product.icon}</span><h2>{product.title}</h2><p>{product.detail}</p><strong>예시 화면 보기 ↗</strong>
      </Link>)}</div>
      <small>실제 상품은 각 입력 페이지의 ‘준비 중’ 표시를 따릅니다. 이 갤러리에서 결제나 AI 요청은 발생하지 않습니다.</small>
    </div>
  </main>
}
