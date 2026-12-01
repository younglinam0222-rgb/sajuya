import Link from 'next/link'
import { TOPICS } from '@/lib/topics'

/** 고민을 고르면 그 고민이 골라진 사주 입력으로 간다. */
export default function TopicPicker() {
  return <section className="tp" aria-labelledby="tp-title">
    <h2 id="tp-title">지금 어떤 고민이 있나요?</h2>
    <p>하나를 고르면 그 고민부터 답해드려요. 사주 풀이는 지금 무료예요.</p>
    <div className="tp-grid">{TOPICS.map(topic => <Link key={topic.id} href={`/saju?topic=${encodeURIComponent(topic.id)}`}><strong>{topic.label}</strong><span>{topic.hint}</span></Link>)}</div>
  </section>
}
