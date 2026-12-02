'use client'
// 대운·연도별·궁합·택일 공통 흐름: 한 화면 입력 → (로그인) → 대기 → 결과. 처음 1회 무료.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import LoginStep from '@/app/components/LoginStep'
import BirthFields from '@/app/components/flow/BirthFields'
import { useManse } from '@/app/components/flow/useManse'
import { birthProblem, readTime, timeValue, type BirthInput, type TimeInput } from '@/lib/birth-input'
import { guideLines } from '@/lib/guide-lines'
import { clearDraft, readDraft, saveDraft } from '@/lib/reading-draft'
import { KOREA_REGIONS } from '@/lib/solarTime'
import { josa } from '@/lib/siteBranding'
import ReadingWait from '@/app/components/motion/ReadingWait'
import ReadingResult, { type ReadingSection } from '@/app/components/reading/ReadingResult'
import ReadingShareActions from '@/app/components/reading/ReadingShareActions'

export const CHARACTERS = [
  { id: 'baekhalma', name: '건물주 백할매', img: '/characters/portraits-v2/baekhalma.webp' },
  { id: 'doRyeong', name: '근본도령', img: '/characters/portraits-v2/doryeong.webp' },
  { id: 'gumiho', name: '구미호 선생', img: '/characters/portraits-v2/gumiho-silk.webp' },
  { id: 'sinRyeong', name: '무등산 신령님', img: '/characters/portraits-v2/sinryeong.webp' },
]
type Form = { name: string; year: string; month: string; day: string; hour: string; gender: string; birthPlace: string }
type Extra = Record<string, string>
type Draft = { form: Form; calType: 'solar' | 'lunar'; time: TimeInput; characterId: string; extra: Extra }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Manse = any

export type ProductFlowProps = {
  product: 'daeun' | 'yearly' | 'gunghap' | 'taekil'
  name: string                     // 대운
  heading: string                  // 10년 큰 흐름을 펴볼까요?
  defaultChar: string
  sections: [string, string][]     // [결과 키, 제목]
  initialExtra?: Extra
  fields?: (extra: Extra, set: (patch: Extra) => void) => ReactNode
  extraProblem?: (extra: Extra) => string
  waitTitle: string
  resultSubtitle?: (extra: Extra) => string
  resultExtra?: (manse: Manse, extra: Extra) => ReactNode
}

export default function ProductFlow(props: ProductFlowProps) {
  const { data: session, status } = useSession()
  if (status === 'loading') return <div className="min-h-screen bg-[#141a24] flex items-center justify-center text-gray-400 text-base">불러오는 중...</div>
  const userId = (session?.user as { id?: string } | undefined)?.id
  return <Flow key={userId ?? status} authenticated={status === 'authenticated'} {...props} />
}

function Flow({ authenticated, product, name: productName, heading, defaultChar, sections, initialExtra = {}, fields, extraProblem, waitTitle, resultSubtitle, resultExtra }: ProductFlowProps & { authenticated: boolean }) {
  const [draft] = useState(() => readDraft<Draft>(product))
  const [form, setForm] = useState<Form>(draft?.form ?? { name: '', year: '', month: '', day: '', hour: '', gender: '', birthPlace: '' })
  const [calType, setCalType] = useState<'solar' | 'lunar'>(draft?.calType ?? 'solar')
  const [time, setTime] = useState<TimeInput>(draft?.time ?? readTime(''))
  const [extra, setExtra] = useState<Extra>(draft?.extra ?? initialExtra)
  const [selectedChar, setSelectedChar] = useState(() => CHARACTERS.find(c => c.id === (draft?.characterId ?? defaultChar)) ?? CHARACTERS[3])
  const [stage, setStage] = useState<'input' | 'loading' | 'result'>('input')
  const [result, setResult] = useState<Record<string, unknown>>({})
  const [manse, setManse] = useState<Manse>(null)
  const [error, setError] = useState('')
  const [showProblem, setShowProblem] = useState(false)
  const [askLogin, setAskLogin] = useState(false)
  const [status, setStatus] = useState<{ open: boolean; trialUsed: boolean; latest: string | null } | null>(null)
  const [shareId, setShareId] = useState('')
  const requestRef = useRef<{ input: string; body: string } | null>(null)
  const submittingRef = useRef(false)

  const birth: BirthInput = { name: form.name, year: form.year, month: form.month, day: form.day, gender: form.gender, calType, time }
  const longitude = KOREA_REGIONS.find(region => region.name === form.birthPlace)?.longitude
  const preview = useManse({ year: form.year, month: form.month, day: form.day, hour: form.hour, calType, longitude })
  const problem = birthProblem(birth) || preview.error || extraProblem?.(extra) || ''

  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/${product}`, { signal: controller.signal, cache: 'no-store' })
      .then(res => res.ok ? res.json() : Promise.reject(new Error()))
      .then(data => setStatus({ open: data.open === true, trialUsed: data.trialUsed === true, latest: typeof data.latest === 'string' ? data.latest : null }))
      .catch(() => { if (!controller.signal.aborted) setStatus({ open: true, trialUsed: false, latest: null }) })
    return () => controller.abort()
  }, [product])

  const submit = async () => {
    if (problem) { setShowProblem(true); return }
    if (!authenticated) { saveDraft(product, { form, calType, time, characterId: selectedChar.id, extra }); setAskLogin(true); return }
    if (submittingRef.current) return
    submittingRef.current = true
    clearDraft(product); setError(''); setStage('loading'); setResult({}); setManse(null)
    try {
      const input = JSON.stringify({ ...form, calType, characterId: selectedChar.id, ...extra })
      if (requestRef.current?.input !== input) requestRef.current = { input, body: JSON.stringify({ ...JSON.parse(input), requestId: crypto.randomUUID() }) }
      const res = await fetch(`/api/${product}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(310_000), body: requestRef.current.body })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        const message = typeof d.error === 'string' ? d.error : '요청을 처리하지 못했어요.'
        throw new Error(res.status >= 500 && !message.includes('사용되지 않') ? `${message} 무료 횟수는 완성된 결과가 저장될 때만 사용돼요.${d.errorId ? ` (확인 번호 ${d.errorId})` : ''}` : message)
      }
      const wire = await res.text()
      let text = '', complete = false
      for (const line of wire.split('\n')) {
        if (!line.startsWith('data: ')) continue
        const value = line.slice(6).trim()
        if (value === '[DONE]') { complete = true; continue }
        const event = JSON.parse(value)
        if (event.type === 'error') throw new Error('풀이를 완성하지 못했어요. 무료 횟수는 그대로예요. 같은 입력으로 다시 눌러주세요.')
        if (event.type === 'manse') setManse(event.data)
        if (typeof event.text === 'string') text += event.text
      }
      if (!complete) throw new Error('연결이 끊겼어요. 같은 입력으로 다시 누르면 이어서 확인해요.')
      const clean = text.replace(/```json|```/g, '').trim()
      setResult(JSON.parse(clean.slice(clean.indexOf('{'), clean.lastIndexOf('}') + 1)))
      requestRef.current = null
      setStage('result')
      void fetch(`/api/${product}`, { cache: 'no-store' }).then(r => r.json()).then(data => {
        setStatus(s => s && { ...s, trialUsed: true })
        if (typeof data?.latest === 'string') setShareId(data.latest)
      }).catch(() => {})
    } catch (e) {
      setError(e instanceof DOMException && e.name === 'TimeoutError' ? '응답이 늦어지고 있어요. 보관함을 확인하거나 같은 입력으로 다시 확인해주세요.'
        : e instanceof SyntaxError ? '결과를 읽지 못했어요. 같은 입력으로 다시 확인해주세요.'
        : e instanceof Error ? e.message : '풀이를 완료하지 못했어요.')
      setStage('input')
    } finally { submittingRef.current = false }
  }

  if (askLogin && !authenticated) return <LoginStep name={form.name.trim()} what={productName} next={`/${product}`} onBack={() => setAskLogin(false)} />
  if (stage === 'loading') return <ReadingWait name={form.name} character={selectedChar} title={waitTitle} usual="조금만 기다려주세요."
    birth={{ year: form.year, month: form.month, day: form.day, hour: form.hour, calType }} />

  if (stage === 'result') {
    const shown: ReadingSection[] = sections.flatMap(([key, title]) => {
      const value = result[key]
      const body = typeof value === 'string' ? value : value && typeof value === 'object' ? Object.values(value as Record<string, string>).join('\n') : ''
      return body ? [{ id: key, title, body }] : []
    })
    const title = `${form.name}님의 ${productName}`
    return <ReadingResult title={title} subtitle={resultSubtitle?.(extra)} character={selectedChar.id} characterName={selectedChar.name}
      statusLabel={`${productName} · 나의 해석`} compact sections={shown} manse={manse} onBack={() => setStage('input')} actionLabel="입력 화면으로"
      share={shareId ? <ReadingShareActions shareId={shareId} title={title} description={`${josa(selectedChar.name, '이', '가')} 본 ${productName}입니다. 생년월일은 공유에 넣지 않습니다.`} imagePath={selectedChar.img} /> : undefined}>
      {resultExtra?.(manse, extra)}
      <Link href="/storage">내 보관함 보기 →</Link>
    </ReadingResult>
  }

  const used = status?.trialUsed
  const closed = status && !status.open
  return (
    <main className="fl"><div className="fl-in">
      <div className="fl-top"><Link href="/" aria-label="홈으로">‹</Link><b>{productName}</b><span>처음 1회 무료</span></div>
      <div className="fl-guide"><img src={selectedChar.img} alt="" width={108} height={108} /><p>{guideLines(selectedChar.id).steps[1]}</p></div>
      <h1 className="fl-title">{heading}</h1>
      {closed ? <p className="fl-where" role="status"><b>지금은 준비 중이에요</b>열리면 바로 이용할 수 있어요. 무료 횟수는 사용되지 않아요.</p>
        : used ? <p className="fl-where" role="status"><b>첫 무료 {josa(productName, "을", "를")} 이미 이용했어요</b>{status?.latest ? <Link href={`/result/${encodeURIComponent(status.latest)}`} style={{ color: '#f0c987' }}>저장된 결과 다시 보기</Link> : <Link href="/storage" style={{ color: '#f0c987' }}>보관함에서 다시 보기</Link>}</p>
        : <p className="fl-lead">계정당 처음 한 번 무료예요. 저장된 결과는 언제든 다시 볼 수 있어요.</p>}
      {error && <p className="fl-error" role="alert">{error}</p>}

      <section className="fl-sec">
        <h2 className="fl-h2">신령 선택</h2>
        <div className="fl-people">{CHARACTERS.map(c => <button key={c.id} type="button" aria-pressed={selectedChar.id === c.id} onClick={() => setSelectedChar(c)}><img src={c.img} alt="" width={160} height={160} />{c.name}</button>)}</div>
        <p className="fl-note">말투만 달라지고 계산은 같아요.</p>
      </section>

      <section className="fl-sec">
        <h2 className="fl-h2">👤 기본 정보</h2>
        <BirthFields value={birth} onChange={value => { setShowProblem(false); setTime(value.time); setCalType(value.calType); setForm(f => ({ ...f, name: value.name, year: value.year, month: value.month, day: value.day, gender: value.gender, hour: timeValue(value.time) })) }}
          summary={preview.preview ? `${preview.preview.manse.animal}띠${calType === 'lunar' ? ` · 양력 ${preview.preview.solar.year}년 ${preview.preview.solar.month}월 ${preview.preview.solar.day}일` : ''}` : undefined} error={preview.error} />
        <div className="fl-label">태어난 지역 <small>선택 · 시주 정확도 up</small></div>
        <select aria-label="태어난 지역" value={form.birthPlace} onChange={event => setForm(f => ({ ...f, birthPlace: event.target.value }))}>
          <option value="">선택 안 함 (표준시로 계산)</option>{KOREA_REGIONS.map(region => <option key={region.name} value={region.name}>{region.name}</option>)}</select>
      </section>

      {fields && <section className="fl-sec">{fields(extra, patch => { setShowProblem(false); setExtra(e => ({ ...e, ...patch })) })}</section>}

      {preview.preview && <section className="fl-sec">
        <div className="fl-label">이렇게 계산됐어요 <small>맞는지 확인해주세요</small></div>
        <div className="fl-pillars">{([['시주', preview.preview.manse.hourPillar], ['일주', preview.preview.manse.dayPillar], ['월주', preview.preview.manse.monthPillar], ['연주', preview.preview.manse.yearPillar]] as const).map(([label, pillar]) =>
          <div key={label}><small>{label}</small>{pillar ? <><b>{pillar.stem}</b><b>{pillar.branch}</b><small>{pillar.stemKr}{pillar.branchKr}</small></> : <small>시각<br />모름</small>}</div>)}</div>
      </section>}
      <p className="fl-note">적은 내용은 풀이를 만들고 보관함에 저장하는 데만 쓰고, 생년월일은 공유에 넣지 않아요.</p>
      {showProblem && problem && <p className="fl-error" role="alert">{problem}</p>}
    </div>
    <div className="fl-foot"><div><button type="button" className="fl-btn" disabled={!!used || !!closed} onClick={() => void submit()}>
      {closed ? `${productName} 준비 중` : used ? `첫 무료 ${productName} 이용 완료` : authenticated ? `${selectedChar.name}에게 ${productName} 물어보기` : `로그인하고 ${productName} 받기`}</button></div></div></main>
  )
}
