'use client'

import { useState, type ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { sanitizeText } from '@/lib/sajuSanitize'
import { PEAK_GUIDE_LABEL } from '@/lib/sajuContract'
import ResultIntro, { shouldPlayIntro } from '@/app/components/motion/ResultIntro'
import '@/app/components/flow/flow.css'
import type { CoreItem } from '@/lib/reading-core'
import { guideLines } from '@/lib/guide-lines'
import './results.css'
import './approved-b.css'
import './premium-results.css'

export interface ReadingPillar {
  stem?: string; branch?: string; stemKr?: string; branchKr?: string
  stemElement?: string; branchElement?: string; sipsinStem?: string; sipsinBranch?: string
}
export interface ReadingManse {
  yearPillar?: ReadingPillar | null; monthPillar?: ReadingPillar | null
  dayPillar?: ReadingPillar | null; hourPillar?: ReadingPillar | null
  elementCount?: Record<string, number>; animal?: string; hourStr?: string; todayPillar?: ReadingPillar | null
}
export interface ReadingSection {
  id: string; title: string; body?: string; note?: string; content?: ReactNode; core?: boolean; category?: string
}
export interface ReadingTitle { id: string; title: string; content: string; category?: string; teaser?: string }
export interface ReadingLifecycle { age: string; score: number; season: string; desc: string }
export interface ReadingStrategy {
  overview?: string; golden_period?: string; lifecycle?: ReadingLifecycle[]
  peak_guide?: string; warning?: string; final_word?: string
}
const elementTone: Record<string, string> = { '木': 'wood', '火': 'fire', '土': 'earth', '金': 'metal', '水': 'water' }
const characterNames: Record<string, string> = {
  baekhalma: '건물주 백할매', doryeong: '근본도령', gumiho: '구미호 선생', sinryeong: '무등산 신령님',
}
const columns = [
  ['시주', 'hourPillar'], ['일주', 'dayPillar'], ['월주', 'monthPillar'], ['연주', 'yearPillar'],
] as const

export function Pillars({ data }: { data: ReadingManse }) {
  return <section className="rr-pillar rr-origin" id="reading-origin" tabIndex={-1} aria-label="사주 원국">
    <header><h2>나의 사주 원국</h2><span>만세력</span></header>
    <div className="rr-origin-grid">
      {columns.map(([label, key]) => <div className="rr-origin-label" key={key}>{label}</div>)}
      {(['stem', 'branch'] as const).map(part => columns.map(([label, key]) => {
        const pillar = data[key]
        const element = pillar?.[part === 'stem' ? 'stemElement' : 'branchElement']
        return <div className={`rr-origin-cell rr-element-${elementTone[element ?? ''] ?? 'unknown'}`} key={key + part}>
          {pillar ? <><b>{pillar[part] || '—'}</b><span>{pillar[part === 'stem' ? 'stemKr' : 'branchKr']}</span>
            <small>{element}</small><small>{pillar[part === 'stem' ? 'sipsinStem' : 'sipsinBranch']}</small></>
            : <><b className="rr-unknown-mark">—</b><span>{label === '시주' ? '시간 미입력' : '정보 없음'}</span></>}
        </div>
      }))}
    </div>
    {data.elementCount && <div className="rr-elements">{Object.entries(data.elementCount).map(([key, value]) =>
      <span className={`rr-element-${elementTone[key] ?? 'unknown'}`} key={key}><b>{key}</b><small>{value}개</small></span>)}</div>}
    {data.todayPillar && <p className="rr-time-note">오늘 일진 · {data.todayPillar.stem}{data.todayPillar.branch} {data.todayPillar.stemKr}{data.todayPillar.branchKr}</p>}
    {(data.hourStr || data.animal) && <p className="rr-time-note">{[data.animal ? `${data.animal}띠` : '', data.hourStr ? `출생 시각 · ${data.hourStr}` : ''].filter(Boolean).join(' · ')}</p>}
    {!data.hourStr?.includes('가상') && <details className="rr-basis"><summary>이 사주는 어떻게 계산했나요?</summary>
      <ul>
        <li>음력으로 입력하면 양력으로 바꾼 뒤 계산해요. 윤달 입력은 아직 지원하지 않아요.</li>
        <li>한 해의 시작은 1월 1일이 아니라 입춘이에요. 달은 절기를 기준으로 나눠요.</li>
        <li>입춘과 절기는 하루 단위로 판단해요. 절기 당일에 태어났다면 실제 절기 시각에 따라 다른 계산과 차이가 날 수 있어요.</li>
        <li>태어난 시각은 두 시간 단위로 나눠요. 밤 11시 이후도 그날의 날짜로 계산해요.</li>
        <li>{data.hourPillar ? (data.hourStr?.includes('보정') ? '선택한 지역의 경도에 맞춰 태어난 시각을 보정했어요.' : '지역 보정 없이 입력한 시각 그대로 계산했어요.') : '태어난 시각이 없어 시주는 비워 두었고, 오행 개수도 여섯 글자로만 셌어요.'}</li>
        <li>간지와 오행은 계산 프로그램이 구하고, 풀이 문장은 인공지능이 썼어요.</li>
      </ul>
    </details>}
  </section>
}

export function Lifecycle({ items }: { items: ReadingLifecycle[] }) {
  return <div className="rr-lifecycle">
    <p className="rr-life-explain">나이대별 해석입니다. 시기별 점수는 객관적인 산식이 확인되지 않아 표시하지 않습니다.</p>
    {items.map((item, index) => <div className="rr-life-row" key={`${item.age}-${index}`}><b>{item.age}</b><span>{item.season}</span><p>{sanitizeText(item.desc)}</p></div>)}
  </div>
}

export function sajuReadingSections({ titles, strategy, personal, pendingPersonal, finalWordLabel = '마지막 한마디' }: {
  titles: ReadingTitle[]; strategy?: ReadingStrategy | null
  personal?: { question: string; answer: string } | null; pendingPersonal?: ReactNode; finalWordLabel?: string
}): ReadingSection[] {
  const sections: ReadingSection[] = titles.map(item => ({ id: `title-${item.id}`, title: item.title, body: item.content, note: item.teaser, category: item.category, core: true }))
  if (strategy?.overview) sections.push({ id: 'overview', title: '인생의 큰 그림', body: strategy.overview })
  if (strategy?.lifecycle?.length) sections.push({ id: 'lifecycle', title: '나이대별 운의 흐름', content: <Lifecycle items={strategy.lifecycle} /> })
  if (strategy?.golden_period) sections.push({ id: 'golden_period', title: '전성기는 언제?', body: strategy.golden_period })
  if (strategy?.peak_guide) sections.push({ id: 'peak_guide', title: PEAK_GUIDE_LABEL, body: strategy.peak_guide })
  if (strategy?.warning) sections.push({ id: 'warning', title: '조심할 시기', body: strategy.warning })
  if (strategy?.final_word) sections.push({ id: 'final_word', title: finalWordLabel, body: strategy.final_word })
  if (personal?.question.trim()) sections.push({ id: 'personal', title: '나의 질문에 대한 답변', note: personal.question, body: personal.answer, content: personal.answer.trim() ? undefined : pendingPersonal })
  return sections
}

function tone(section: ReadingSection) {
  if (/warning|avoid/.test(section.id) || /조심|주의|피해야/.test(section.title)) return 'warning'
  if (section.id === 'personal') return 'question'
  if (/advice|final_word|peak_guide/.test(section.id) || /조언|한마디/.test(section.title)) return 'advice'
  return 'plain'
}

function lead(text?: string) {
  const sentences = sanitizeText(text ?? '').replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+/g)
  return sentences?.slice(0, 2).join('').trim() ?? ''
}

export default function ReadingResult({ title, subtitle, character = 'baekhalma', characterName, quote, sections,
  scores = [], manse, notice, children, share, onBack, actionLabel = '입력 화면으로', expectedCoreCount,
  pending = false, onReload, statusLabel = '나의 해석', disclaimer, referenceAt, compact = false, introId, coreItems = [], topicCategory, used, after, midAction,
}: {
  title: string; subtitle?: string; character?: string; characterName?: string; quote?: string
  sections: ReadingSection[]; scores?: { label: string; value?: number }[]; manse?: ReadingManse | null
  notice?: ReactNode; children?: ReactNode; share?: ReactNode; onBack?: () => void; actionLabel?: string
  expectedCoreCount?: number; pending?: boolean; onReload?: () => void; statusLabel?: string; disclaimer?: string
  referenceAt?: string | null; compact?: boolean; introId?: string
  coreItems?: CoreItem[]; topicCategory?: string; used?: ReactNode; after?: ReactNode; midAction?: ReactNode
}) {
  const [large, setLarge] = useState(false)
  const [intro, setIntro] = useState(() => shouldPlayIntro(introId))
  const core = sections.filter(section => section.core)
  const other = sections.filter(section => !section.core)
  const targetCount = expectedCoreCount ?? core.length
  const emptyCount = Math.max(0, targetCount - core.length)
  const placeholders: ReadingSection[] = Array.from({ length: emptyCount }, (_, index) => ({
    id: `missing-${index}`, title: `${core.length + index + 1}번째 해석`, core: true,
  }))
  const visible = [...core, ...placeholders, ...other]
  const missing = visible.filter(section => section.core && !section.body && !section.content).length
  const coreCount = core.length + placeholders.length
  const count = coreCount || visible.length
  const personalSection = other.find(section => section.id === 'personal' && section.body)
  const conclusion = lead(personalSection?.body) || lead(other.find(section => section.id === 'overview')?.body) || lead(core[0]?.body)
  const has = (id: string) => other.some(section => section.id === id)
  const introLine = (coreItems[1]?.say || conclusion).match(/^[^.!?]+[.!?]+/)?.[0] ?? (coreItems[1]?.say || conclusion)
  const playIntro = intro && !!introId && !!introLine
  const endIntro = () => { setIntro(false); requestAnimationFrame(() => document.getElementById('reading-title')?.focus({ preventScroll: true })) }
  const label = (section: ReadingSection, index: number) => coreCount && !section.core
    ? section.id === 'personal' ? '선택 질문' : '인생 전략 · 조언'
    : String(index + 1).padStart(2, '0')
  const normalizedCharacter = character.toLowerCase()
  const char = characterNames[normalizedCharacter] ? normalizedCharacter : 'baekhalma'
  const name = characterName || characterNames[char]
  const lines = guideLines(char)
  const startsOpen = (section: ReadingSection, index: number) => section.id === 'personal' || (!section.body && !section.content)
    || (topicCategory ? section.category === topicCategory : index === 0)
  const talk = (text: string) => <div className="rr-talk"><Image src={`/characters/portraits-v2/${char}.webp`} alt="" width={96} height={96} /><p>{text}</p></div>
  const chapter = (section: ReadingSection, index: number) => <div key={section.id}>
    {!compact && section.category === '대운' && talk(lines.time)}
    {coreCount > 0 && index === coreCount && <header className="rr-group-heading"><h2>{section.id === 'personal' ? '내가 남긴 질문' : '인생 전략 분석'}</h2><span>흐름과 조언</span></header>}
    {section.id === 'peak_guide' && talk(lines.action)}
    <details className={`rr-chapter rr-tone-${tone(section)}`} id={`reading-${section.id}`} tabIndex={-1} open={startsOpen(section, index)}>
      <summary>
        <div className="rr-card-meta"><span className="rr-number">{label(section, index)}{(!coreCount || section.core) && ` / ${String(count).padStart(2, '0')}`}</span>
          {section.category && <span className="rr-category">{sanitizeText(section.category)}</span>}
          {topicCategory && section.category === topicCategory && <span className="rr-mine">내 고민 반영</span>}</div>
        <h2>{sanitizeText(section.title)}</h2>
        {(section.note || section.body) && <p className="rr-peek">{sanitizeText(section.note || section.body).replace(/\s+/g, ' ')}</p>}
        <span className="rr-open" aria-hidden="true">펼쳐 읽기 ↓</span>
      </summary>
      {section.note && (section.id === 'personal'
        ? <blockquote className="rr-question-original"><span>내가 남긴 질문</span><p>{sanitizeText(section.note)}</p></blockquote>
        : <p className="rr-note">{sanitizeText(section.note)}</p>)}
      {section.id === 'personal' && section.body && <p className="rr-answer-label">인공지능이 작성한 답변</p>}
      {section.body && <div className="rr-prose">{sanitizeText(section.body).split(/\n\n+/).map((paragraph, paragraphIndex) => <p key={paragraphIndex}>
        {paragraph.split('\n').map((line, lineIndex, all) => <span key={lineIndex} className={/^\s*(⚠️?|주의[:：]|조심(?:할\s*것)?[:：])/.test(line) ? 'rr-inline-warning' : undefined}>
          {line}{lineIndex < all.length - 1 && <br />}</span>)}</p>)}</div>}
      {section.content}
      {section.core && !section.body && !section.content && <div className="rr-missing"><strong>{pending ? '해석을 작성하고 있어요.' : '이 항목을 아직 받지 못했어요.'}</strong>
        <p>{pending ? '도착하는 내용부터 차례로 보여드릴게요.' : '받은 해석은 계속 읽을 수 있어요. 같은 요청을 다시 확인해주세요.'}</p></div>}
    </details>
    {index === 2 && midAction}
  </div>
  const reveal = (id: string) => {
    const target = document.getElementById(id)
    if (target instanceof HTMLDetailsElement) target.open = true
  }
  const firstOf = (categories: string[]) => visible.find(section => section.category && categories.includes(section.category) && section.body)?.id
  const jumps = ([
    ['핵심', coreItems.length ? 'reading-core' : ''], ['원국', manse ? 'reading-origin' : ''],
    ['나', firstOf(['성격', '인간관계', '위기관리'])], ['돈·일', firstOf(['재물운', '직업운'])], ['사랑', firstOf(['애정운', '결혼운'])],
    ['몸', firstOf(['건강운'])], ['시기', firstOf(['대운', '인생흐름', '올해 총운'])], ['실행', has('peak_guide') ? 'peak_guide' : ''], ['내 질문', personalSection ? 'personal' : ''],
  ] as const).filter(item => item[1]).map(([text, id]) => [text, String(id).startsWith('reading-') ? String(id) : `reading-${id}`] as const)
  const setAll = (open: boolean) => document.querySelectorAll<HTMLDetailsElement>('details.rr-chapter').forEach(item => { item.open = open })

  return <main className={`rr${large ? ' rr-large' : ''}${compact ? ' rr-daily' : ''}`}>
    {playIntro && <ResultIntro id={introId} char={char} name={name} title={title} line={introLine} onClose={endIntro} />}
    <div className="rr-inner" inert={playIntro}>
      <header className="rr-top"><Link href="/">← 사주보살</Link><span>{statusLabel}</span></header>
      <div className="rr-cover">
        <Image src={`/characters/portraits-v2/${char}.webp`} alt={name} fill sizes="(max-width: 540px) 50vw, 370px" priority />
        <div className="rr-cover-copy"><p>{name}의 해석</p><h1 id="reading-title" tabIndex={-1}>{title}</h1>{subtitle && <span>{subtitle}</span>}</div>
      </div>
      <div className="rr-content">
        {notice}
        {referenceAt && <p className="rr-reference">질문 기준 · <time>{referenceAt}</time><span>이 시각을 기준으로 남은 기간을 해석합니다.</span></p>}
        {quote && <aside className="rr-quote"><span>오늘의 한마디</span><p>{sanitizeText(quote)}</p></aside>}
        {!compact && coreItems.length > 0 && <section className="rr-core" id="reading-core" tabIndex={-1} aria-labelledby="core-title">
          <header><span>긴 풀이를 읽기 전에</span><h2 id="core-title">내 사주 핵심 {coreItems.length}가지</h2></header>
          <ol>{coreItems.map((item, index) => <li key={item.label}>
            <div className="rr-core-label"><i aria-hidden="true">{index + 1}</i>{item.label}</div>
            <p className="rr-core-say">{item.say}</p>
            <details><summary>왜 이렇게 봤나요?</summary>
              {item.evidence.length > 0 && <ul>{item.evidence.map(line => <li key={line}>{line}</li>)}</ul>}
              <a href={`#${item.target}`} onClick={() => reveal(item.target)}>{item.targetLabel}</a></details>
          </li>)}</ol>
        </section>}
        {used}
        {!compact && manse && coreItems.length > 0 && talk(lines.origin)}
        {manse && <Pillars data={manse} />}
        {missing > 0 && !pending && <aside className="rr-incomplete" role="status"><strong>{count}개 중 {missing}개 해석을 아직 받지 못했어요.</strong>
          <p>누락된 항목은 저장된 결과에서 다시 확인할 수 있어요.</p>{onReload && <button onClick={onReload}>저장된 결과 다시 확인</button>}</aside>}
        <div className="rr-reading-tools"><span>{coreCount ? '기본 해석' : '해석'} {count}편</span>
          <button type="button" aria-pressed={large} onClick={() => setLarge(value => !value)}>글자 {large ? '기본으로' : '크게'} <b>가</b></button></div>
        {share}
        {!compact && jumps.length > 2 && <nav className="rr-jump" aria-label="주제로 바로 가기">{jumps.map(([text, id]) => <a key={text} href={`#${id}`} onClick={() => reveal(id)}>{text}</a>)}
          <button type="button" onClick={() => setAll(true)}>모두 펼치기</button><button type="button" onClick={() => setAll(false)}>모두 접기</button></nav>}
        {!compact && visible.length > 0 && <details className="rr-toc"><summary>해석 목차 <span>원하는 이야기로 바로 이동 ↓</span></summary>
          <nav aria-label="해석 목차">{visible.map((section, index) => <a key={section.id} href={`#reading-${section.id}`} onClick={event => {
            event.preventDefault()
            const id = `reading-${section.id}`
            const details = event.currentTarget.closest('details')
            if (details) details.open = false
            reveal(id)
            requestAnimationFrame(() => {
              const target = document.getElementById(id)
              if (!target) return
              target.scrollIntoView({ behavior: 'auto', block: 'start' })
              target.focus({ preventScroll: true })
              history.replaceState(null, '', `#${id}`)
            })
          }}><small>{label(section, index)}</small>{sanitizeText(section.title)}<span>↗</span></a>)}</nav>
        </details>}
        {compact && <p className="rr-daily-intro">오늘의 한마디와 사주 원국을 먼저 확인하세요. 주제별 해석은 아래에서 선택해 읽을 수 있습니다.</p>}
        {compact ? <details className="rr-daily-details"><summary>오늘의 상세 해석 펼쳐 보기 <span>주제별 내용 ↓</span></summary><div className="rr-chapters">{visible.map((section, index) => <div key={section.id}>
          <section className={`rr-chapter rr-tone-${tone(section)}`} id={`reading-${section.id}`} tabIndex={-1}>
            <div className="rr-card-meta"><span className="rr-number">{String(index + 1).padStart(2, '0')}</span></div>
            <h2>{sanitizeText(section.title)}</h2>{section.body && <div className="rr-prose">{sanitizeText(section.body).split(/\n\n+/).map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}</div>}
          </section>
        </div>)}</div></details> : <div className="rr-chapters">{visible.map(chapter)}</div>}
        {after}
        <footer className="rr-footer">
          {children}{onBack && <button type="button" onClick={onBack}>{actionLabel} ↗</button>}
          <Link href="/">다른 이야기 둘러보기 →</Link>
          <small>{disclaimer || '사주명리학을 바탕으로 인공지능이 작성한 참고용 해석입니다. 실제 투자·의료·법률 등 중요한 결정은 관련 전문가와 확인하세요.'}</small>
        </footer>
      </div>
    </div>
  </main>
}
