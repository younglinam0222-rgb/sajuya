'use client'
import ProductFlow from '@/app/components/flow/ProductFlow'
import { DaeunTimeline } from '@/app/components/flow/ProductTables'

export default function DaeunPage() {
  return <ProductFlow product="daeun" name="대운" heading="10년 큰 흐름을 펴볼까요?" defaultChar="sinRyeong" waitTitle="큰 흐름을 펴는 중"
    sections={[['current', '지금 대운'], ['next10', '다음 대운으로 넘어가며'], ['career', '일·재물'], ['love', '인연·관계'], ['health', '몸과 생활'], ['warning', '조심할 것'], ['advice', '핵심 조언']]}
    resultExtra={manse => <DaeunTimeline manse={manse} />} />
}
