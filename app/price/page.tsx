import type { Metadata } from 'next'
import Link from 'next/link'
import { OG_IMAGE } from '@/lib/site'
import PaidGuide from '@/app/components/flow/PaidGuide'
import '@/app/components/flow/flow.css'

const description = '무료로 볼 수 있는 것과 엽전을 쓰는 것, 제공 내용과 환불 기준을 결제 전에 확인하세요.'
export const metadata: Metadata = {
  title: '이용 안내와 가격', description, alternates: { canonical: '/price' },
  openGraph: { title: '이용 안내와 가격 | 사주보살', description, url: '/price', siteName: '사주보살', locale: 'ko_KR', type: 'website', images: [OG_IMAGE] },
}
export default function PricePage() {
  return <main className="fl"><div className="fl-in">
    <div className="fl-top"><Link href="/" aria-label="홈으로">‹</Link><b>이용 안내와 가격</b></div>
    <h1 className="fl-title">무엇이 무료이고 무엇이 유료인가요?</h1>
    <p className="fl-lead">결제하기 전에 받을 내용부터 확인하세요.</p>
    <section className="pg"><span className="pg-tag">지금 무료</span><h2>사주 풀이</h2>
      <p>핵심 3가지, 사주 원국, 주제별 풀이 12편, 인생 전략 6편, 질문 답변 1개까지 모두 볼 수 있어요. 잠긴 부분이 없어요.</p>
      <p><Link href="/examples/saju">결과 예시 보기</Link> · <Link href="/saju">내 사주 풀이 받기</Link></p></section>
    <section className="pg"><span className="pg-tag">처음 한 번 무료</span><h2>일일운세</h2><p>계정당 최초 1회예요. 저장된 결과는 언제든 다시 볼 수 있어요. 두 번째부터의 유료 상품은 아직 없어요.</p><p><Link href="/daily">일일운세 보기</Link></p></section>
    <PaidGuide />
    <section className="pg"><span className="pg-tag wait">준비 중 · 살 수 없음</span><h2>궁합 · 대운 · 택일 · 연도별 운세</h2><p>계산 검증이 끝나지 않아 팔지 않아요. 가격도 정하지 않았어요.</p></section>
    <section className="pg"><h2>결제와 문의</h2><p>결제는 토스페이먼츠로 처리하고, 내역과 환불 요청은 <Link href="/payments">결제·환불 내역</Link>에서 확인해요. 궁금한 점은 sajuya.help@gmail.com으로 보내주세요.</p></section>
  </div></main>
}
