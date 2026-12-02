import type { Metadata } from 'next'
import Link from 'next/link'
import './style.css'

export const metadata: Metadata = {
  title: '사업·재물 고민 | 사주보살',
  description: '사업과 돈에 관한 고민을 한 가지 고르고, 출생정보를 바탕으로 사주 풀이를 받아보세요.',
}

export default function BusinessStartPage() {
  return <main className="business-entry">
    <header className="business-entry-header"><Link href="/">사주보살</Link><span>사업·재물 이야기</span></header>
    <section className="business-entry-hero" aria-labelledby="business-entry-title">
      <div className="business-entry-copy">
        <p className="business-entry-eyebrow">건물주 백할매와 살펴보는 나의 흐름</p>
        <h1 id="business-entry-title">열심히 일하는데,<br /><em>왜 늘 돈이 빠듯할까?</em></h1>
        <p className="business-entry-lead">지금 하는 일과 돈에 대한 고민을 한 가지 적어보세요. 출생정보로 계산한 사주 원국과 함께 종합 풀이를 읽을 수 있어요.</p>
        <Link className="business-entry-primary" href="/saju?campaign=business&character=baekhalma">무료 사주 풀이 시작하기 <span aria-hidden="true">→</span></Link>
        <p className="business-entry-condition">현재 종합 사주 전체 풀이 무료 · 로그인 후 이용</p>
      </div>
      <figure className="business-entry-portrait">
        <img src="/characters/portraits-v2/baekhalma.webp" alt="사주보살의 기존 캐릭터 건물주 백할매" />
        <figcaption>“먼저 네가 궁금한 것부터 말해보렴.”</figcaption>
      </figure>
    </section>
    <section className="business-entry-detail" aria-labelledby="business-entry-detail-title">
      <p className="business-entry-eyebrow">받을 수 있는 풀이</p>
      <h2 id="business-entry-detail-title">입력한 고민은 이렇게 이어져요</h2>
      <ol>
        <li><strong>출생정보 입력</strong><span>양력·음력과 태어난 시간을 확인해요. 시간을 모르면 모름으로 선택할 수 있어요.</span></li>
        <li><strong>돈·재물 주제 선택</strong><span>미리 선택해 두지만 다른 주제로 바꿀 수 있어요. 자유 질문은 선택 사항이에요.</span></li>
        <li><strong>결과 읽기</strong><span>명식과 종합 해석을 살펴보고, 질문을 적었다면 별도 답변도 확인해요.</span></li>
      </ol>
      <p className="business-entry-note">사주 해석은 사업 손익이나 투자 수익을 계산하지 않으며, 실제 재무 판단은 매출·비용 자료를 함께 확인해야 해요.</p>
    </section>
    <footer className="business-entry-footer"><Link href="/">홈으로 돌아가기</Link><span>사주보살 · 사주명리학 기반 참고 콘텐츠</span></footer>
  </main>
}
