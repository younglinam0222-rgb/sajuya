'use client'
import type { Manse } from './ProductFlow'
import './product.css'

type Row = { ganzhi: string; startAge: number; endAge: number; startYear: number; endYear: number; current: boolean; elements: string }

/** 서버가 계산한 10년 대운 표. 지금 구간을 표시한다. */
export function DaeunTimeline({ manse }: { manse: Manse }) {
  const rows: Row[] = Array.isArray(manse?.daeun) ? manse.daeun : []
  if (!rows.length) return null
  return <section className="pf-card" aria-labelledby="daeun-table">
    <h2 id="daeun-table">10년 대운 표 <small>만세력 계산값 · 세는나이</small></h2>
    <ol className="pf-daeun">{rows.map(row => <li key={row.startYear} data-now={row.current}>
      <b>{row.ganzhi}</b><span>{row.startAge}~{row.endAge}세</span><small>{row.startYear}~{row.endYear}년 · {row.elements}</small>{row.current && <i>지금</i>}
    </li>)}</ol>
    {!manse?.hourPillar && <p>태어난 시각을 몰라 대운 시작 나이는 정오 기준으로 어림했어요.</p>}
  </section>
}

