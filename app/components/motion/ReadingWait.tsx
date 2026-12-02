'use client'
import { useEffect, useState } from 'react'
import type { BirthPreview } from '@/lib/reading-preview'
import { waitLines } from '@/lib/wait-lines'
import Dust from './Dust'
import { useReducedMotion } from './useReducedMotion'
import './motion.css'

type Manse = Awaited<ReturnType<typeof import('@/lib/reading-preview')['previewManse']>>
const TONE: Record<string, string> = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' }
const LINE_MS = 4600

export default function ReadingWait({ name, character, birth, title, saving = false, usual = '보통 1~3분 걸려요.' }: {
  name: string; character: { id: string; name: string; img: string }; birth: BirthPreview; title: string; saving?: boolean; usual?: string
}) {
  const reduced = useReducedMotion()
  const [manse, setManse] = useState<Manse | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const { year, month, day, hour, calType, longitude } = birth
  useEffect(() => {
    let live = true
    import('@/lib/reading-preview')
      .then(module => { if (live) setManse(module.previewManse({ year, month, day, hour, calType, longitude })) })
      .catch(() => {}) // 미리 보기가 안 되어도 풀이는 계속 진행된다.
    return () => { live = false }
  }, [year, month, day, hour, calType, longitude])
  useEffect(() => {
    const started = performance.now()
    const timer = setInterval(() => setElapsed(performance.now() - started), reduced ? 1000 : 70)
    return () => clearInterval(timer)
  }, [reduced])

  const lines = waitLines(character.id, manse && { elementCount: manse.elementCount, dayElement: manse.dayPillar.stemElement, hourKnown: !!manse.hourPillar })
  const step = Math.floor(elapsed / LINE_MS)
  const intro = lines.length - 4
  // 계산 이야기를 한 번 들려준 뒤에는 기다림 대사만 되풀이한다.
  const line = lines[step < lines.length ? step : intro + (step - lines.length) % 4]
  const typed = reduced ? line : line.slice(0, Math.floor((elapsed % LINE_MS) / 62))
  const pillars = [['연주', manse?.yearPillar], ['월주', manse?.monthPillar], ['일주', manse?.dayPillar], ['시주', manse?.hourPillar]] as const

  return <main className="mo-wait">
    <div className="mo-wait-glow" aria-hidden="true" />
    <div className="mo-fog" aria-hidden="true" />
    <Dust active={!reduced} />
    <div className="mo-wait-inner">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mo-wait-person" src={character.img} alt={character.name} width={768} height={768} />
      <p className="mo-say" aria-hidden="true">{typed || ' '}</p>
      <div className="mo-cards" aria-hidden="true">{pillars.map(([label, pillar], index) =>
        <div key={label} className={`mo-card${manse && (reduced || elapsed > 1300 + index * 750) ? ' is-open' : ''}`}>
          <div className="mo-card-back">{label}</div>
          <div className="mo-card-front">{pillar ? <>
            <b className={`mo-${TONE[pillar.stemElement]}`}>{pillar.stem}</b><b className={`mo-${TONE[pillar.branchElement]}`}>{pillar.branch}</b>
            <small>{pillar.stemKr}{pillar.branchKr}</small></> : <small>시간<br />모름</small>}</div>
        </div>)}</div>
      <h1>{saving ? '풀이를 저장하고 있어요' : `${name}님의 ${title}`}</h1>
      <p className="mo-sub" role="status">{saving ? '저장이 끝나면 바로 보여드릴게요' : elapsed > 240_000 ? '거의 끝날 시간이에요. 5분이 지나면 다시 시도할 수 있게 알려드려요.' : elapsed > 120_000 ? '평소보다 오래 걸리고 있어요. 계속 만들고 있으니 창을 닫지 말아주세요.' : `${usual} 완성되면 보관함에도 저장돼요.`}</p>
      {!saving && <p className="mo-clock" aria-hidden="true">{Math.floor(elapsed / 60000)}분 {String(Math.floor(elapsed / 1000) % 60).padStart(2, '0')}초 지났어요</p>}
      <div className="mo-line" aria-hidden="true"><i /></div>
    </div>
  </main>
}
