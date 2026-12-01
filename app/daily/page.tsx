'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { josa } from '@/lib/siteBranding'
import LoginStep from '@/app/components/LoginStep'
import BirthFields from '@/app/components/flow/BirthFields'
import { useManse } from '@/app/components/flow/useManse'
import { birthProblem, readTime, timeValue, type BirthInput, type TimeInput } from '@/lib/birth-input'
import { guideLines } from '@/lib/guide-lines'
import { clearDraft, readDraft, saveDraft } from '@/lib/reading-draft'
import ReadingWait from '@/app/components/motion/ReadingWait'
import ReadingResult, { type ReadingSection } from '@/app/components/reading/ReadingResult'
import ReadingShareActions from '@/app/components/reading/ReadingShareActions'
import { useSession } from 'next-auth/react'

// ─── 타입 ─────────────────────────────────────────────
interface DailyResult {
  overall: string;     overall_score: number
  money: string;       money_score: number
  love: string;        love_score: number
  health: string;      health_score: number
  lucky: string;       warning: string;      today_word: string
}
interface MansePillar {
  stem: string; branch: string; stemKr?: string; branchKr?: string
  stemElement: string; branchElement: string
}
interface ManseData {
  yearPillar: MansePillar; monthPillar: MansePillar; dayPillar: MansePillar; hourPillar: MansePillar | null
  elementCount: Record<string, number>; animal: string; todayPillar: MansePillar
}

// ─── 상수 ─────────────────────────────────────────────

const CHARACTERS = [
  { id: 'baekhalma', name: '건물주 백할매', img: '/characters/portraits-v2/baekhalma.webp', color: '#C6A66D', desc: '직설 팩폭' },
  { id: 'doRyeong',  name: '근본도령',      img: '/characters/portraits-v2/doryeong.webp',  color: '#8DAABC', desc: '다정 분석' },
  { id: 'gumiho',    name: '구미호 선생',   img: '/characters/portraits-v2/gumiho-silk.webp',    color: '#C18C9D', desc: '감성 운세' },
  { id: 'sinRyeong', name: '무등산 신령님', img: '/characters/portraits-v2/sinryeong.webp', color: '#94B29C', desc: '묵직 판결' },
]

const SECTIONS = [
  { key: 'overall', scoreKey: 'overall_score', icon: '⭐', title: '오늘의 총운', color: '#C6A66D' },
  { key: 'money',   scoreKey: 'money_score',   icon: '💰', title: '재물운',     color: '#94B29C' },
  { key: 'love',    scoreKey: 'love_score',     icon: '💕', title: '연애운',     color: '#C18C9D' },
  { key: 'health',  scoreKey: 'health_score',   icon: '🌿', title: '건강운',     color: '#8DAABC' },
]

function getTodayKST() {
  return new Date().toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric',
  })
}

// ─── 메인 ─────────────────────────────────────────────
export default function DailyPage() {
  const { data: session, status } = useSession()
  if (status === 'loading') return <div className="min-h-screen bg-[#141a24] flex items-center justify-center text-gray-500 text-sm">불러오는 중...</div>
  const userId = (session?.user as { id?: string } | undefined)?.id
  return <DailyReading key={userId ?? status} authenticated={status === 'authenticated'} />
}

function DailyReading({ authenticated }: { authenticated: boolean }) {
  const [error, setError] = useState('')
  const [draft] = useState(() => readDraft<{ form: { name: string; year: string; month: string; day: string; hour: string; gender: string }; calType: 'solar' | 'lunar'; characterId: string; time?: TimeInput }>('daily'))
  const [askLogin, setAskLogin] = useState(false)
  const [showProblem, setShowProblem] = useState(false)
  const [time, setTime] = useState<TimeInput>(() => draft?.time ?? readTime(''))
  const submittingRef = useRef(false)
  const requestRef = useRef<{ input: string; body: string } | null>(null)
  const [trialUsed, setTrialUsed] = useState(false)
  const [stage, setStage]       = useState<'input'|'loading'|'result'>('input')
  const [result, setResult]     = useState<Partial<DailyResult>>({})
  const [manse, setManse]       = useState<ManseData | null>(null)
  const [selectedChar, setSelectedChar] = useState(() => CHARACTERS.find(character => character.id === draft?.characterId) ?? CHARACTERS[0])
  const [calType, setCalType] = useState<'solar'|'lunar'>(draft?.calType ?? 'solar')
  const [form, setForm] = useState(draft?.form ?? {
    name: '', year: '', month: '', day: '', hour: '', gender: '',
  })
  const [checkingCache, setCheckingCache] = useState(authenticated)
  const [shareId, setShareId] = useState('')
  const todayStr = getTodayKST()
  const birth: BirthInput = { name: form.name, year: form.year, month: form.month, day: form.day, gender: form.gender, calType, time }
  const preview = useManse({ year: form.year, month: form.month, day: form.day, hour: form.hour, calType })
  const birthReady = !birthProblem(birth) && !preview.error

  // ✅ 추가: 로그인된 사용자면 오늘자 캐시가 있는지 먼저 확인.
  // 있으면 폼 없이 바로 결과 화면으로, 없으면 마지막 입력 프로필로 폼을 채워줌.
  // 새 생성은 로그인과 서버의 최초 무료 이용권 확인을 통과해야 합니다.
  useEffect(() => {
    if (!authenticated) return
    const controller = new AbortController()
    fetch('/api/daily', { signal: controller.signal })
      .then(async res => { const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error('load'); return data })
      .then(data => {
        if (controller.signal.aborted) return
        setTrialUsed(data.trialUsed === true)
        if (data.cached) {
          const char = CHARACTERS.find(c => c.id === data.cached.characterId) ?? CHARACTERS[0]
          setSelectedChar(char)
          setManse(data.cached.manse)
          setResult(data.cached.result)
          setShareId(typeof data.cached.shareId === 'string' ? data.cached.shareId : '')
          setStage('result')
        }
        if (data.birthProfile && !draft) {
          const p = data.birthProfile
          setForm(f => ({
            ...f,
            name: p.name ?? f.name, year: String(p.year ?? f.year), month: String(p.month ?? f.month),
            day: String(p.day ?? f.day), hour: p.hour ?? f.hour, gender: p.gender ?? f.gender,
          }))
          setTime(readTime(p.hour, true))
          if (p.calType) setCalType(p.calType)
          if (p.characterId) {
            const char = CHARACTERS.find(c => c.id === p.characterId)
            if (char) setSelectedChar(char)
          }
        }
      })
      .catch(() => { if (!controller.signal.aborted) setError('이용 기록을 확인하지 못했어요. 새로고침해주세요. 무료 횟수는 줄어들지 않아요.') })
      .finally(() => { if (!controller.signal.aborted) setCheckingCache(false) })
    return () => controller.abort()
  }, [authenticated, draft])

  const handleSubmit = async () => {
    if (!form.name.trim() || !birthReady) return
    if (!authenticated) {
      saveDraft('daily', { form, calType, time, characterId: selectedChar.id })
      setAskLogin(true)
      return
    }
    if (submittingRef.current) return
    submittingRef.current = true
    clearDraft('daily')
    setError('')
    setStage('loading')
    setResult({})
    setManse(null)

    try {
      const input = JSON.stringify({ ...form, calType, characterId: selectedChar.id })
      if (requestRef.current?.input !== input) {
        requestRef.current = { input, body: JSON.stringify({ ...JSON.parse(input), requestId: crypto.randomUUID() }) }
      }
      const res = await fetch('/api/daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(310_000),
        body: requestRef.current.body,
      })
      if(!res.ok) {
        const d=await res.json().catch(() => ({}))
        const message=typeof d.error==='string'?d.error:'요청을 처리하지 못했어요.'
        throw new Error(res.status>=500&&!message.includes('사용되지 않')
          ?`${message} 무료 횟수는 완성된 결과가 저장될 때만 사용돼요.${d.errorId?` (확인 번호 ${d.errorId})`:''}`:message)
      }
      if (!res.body) throw new Error('응답이 없습니다.')

      // Server has already validated and saved the complete result. Buffering avoids split UTF-8/SSE frames.
      const wire=await res.text()
      let accumulated='', complete=false
      for(const line of wire.split('\n')) {
        if(!line.startsWith('data: ')) continue
        const value=line.slice(6).trim()
        if(value==='[DONE]'){complete=true;continue}
        const event=JSON.parse(value)
        if(event.type==='error') throw new Error('해석을 완성하지 못했어요. 무료 횟수는 그대로예요. 같은 입력으로 다시 눌러주세요.')
        if(event.type==='manse') setManse(event.data)
        if(typeof event.text==='string') accumulated+=event.text
      }
      if(!complete) throw new Error('연결이 끊겼어요. 같은 입력으로 다시 누르면 이어서 확인해요.')
      const clean=accumulated.replace(/```json|```/g,'').trim()
      setResult(JSON.parse(clean.slice(clean.indexOf('{'),clean.lastIndexOf('}')+1)))
      setTrialUsed(true)
      requestRef.current = null
      setStage('result')
      void fetch('/api/daily', { cache: 'no-store' }).then(r => r.json()).then(data => {
        if (typeof data?.cached?.shareId === 'string') setShareId(data.cached.shareId)
      }).catch(() => {})
    } catch (e) {
      setError(e instanceof DOMException && e.name === 'TimeoutError'
        ? '응답이 늦어지고 있어요. 보관함을 확인하거나 같은 입력으로 다시 확인해주세요.'
        : e instanceof SyntaxError ? '결과를 읽지 못했어요. 같은 입력으로 다시 확인해주세요.'
        : e instanceof Error ? e.message : '해석을 완료하지 못했습니다.')
      setStage('input')
    } finally {
      submittingRef.current = false
    }
  }

  if (askLogin && !authenticated) return <LoginStep name={form.name.trim()} what="오늘 운세" next="/daily" onBack={() => setAskLogin(false)} />
  if (stage === 'loading') return <ReadingWait name={form.name} character={selectedChar} title="오늘을 펴는 중" usual="조금만 기다려주세요."
    birth={{ year: form.year, month: form.month, day: form.day, hour: form.hour, calType }} />

  // ✅ 추가: 로그인 사용자의 오늘자 캐시 확인 중 잠깐 뜨는 화면 (깜빡임 방지)
  if (checkingCache && stage === 'input') {
    return (
      <div className="min-h-screen bg-[#141a24] flex items-center justify-center text-gray-500 text-sm">
        오늘의 운세 불러오는 중...
      </div>
    )
  }

  // ── 결과 화면 ──────────────────────────────────────
  if (stage === 'result') {
    const readingSections: ReadingSection[] = SECTIONS.flatMap(section => {
      const body = result[section.key as keyof DailyResult]
      return typeof body === 'string' && body ? [{ id: section.key, title: section.title, body }] : []
    })
    if (result.lucky) readingSections.push({ id: 'lucky', title: '행운 포인트', body: result.lucky.replace(/ \/ /g, '\n') })
    if (result.warning) readingSections.push({ id: 'warning', title: '오늘 조심할 것', body: result.warning })
    const scores = SECTIONS.map(section => {
      const value = result[section.scoreKey as keyof DailyResult]
      return { label: section.title.replace('오늘의 ', ''), value: typeof value === 'number' ? value : undefined }
    })
    return <ReadingResult
      title={form.name ? `${form.name}님의 오늘 운세` : '오늘의 운세'}
      subtitle={todayStr}
      character={selectedChar.id}
      characterName={selectedChar.name}
      statusLabel="일일운세 · 나의 해석"
      quote={result.today_word}
      compact
      sections={readingSections}
      scores={scores}
      manse={manse}
      onBack={() => setStage('input')}
      actionLabel="입력 화면으로"
      share={shareId ? <ReadingShareActions
        shareId={shareId}
        title={form.name ? `${form.name}님의 오늘 운세` : '오늘의 운세'}
        description={`${josa(selectedChar.name, '이', '가')} 본 일일운세입니다. 생년월일은 공유에 넣지 않습니다.`}
        imagePath={selectedChar.img}
      /> : undefined}
    >
      <Link href={`/chat?guide=${selectedChar.id.toLowerCase()}`}>이어서 1:1 대화하기 →</Link>
      <Link href="/storage">내 보관함 보기 →</Link>
    </ReadingResult>
  }

  // ── 입력 화면 ──────────────────────────────────────
  const problem = birthProblem(birth) || preview.error
  return (
    <main className="fl"><div className="fl-in">
      <div className="fl-top"><Link href="/" aria-label="홈으로">‹</Link><b>일일운세</b><span>{todayStr}</span></div>
      <div className="fl-guide"><img src={selectedChar.img} alt="" width={108} height={108} /><p>{guideLines(selectedChar.id).steps[1]}</p></div>
      <h1 className="fl-title">오늘 하루를 펴볼까요?</h1>
      {trialUsed ? <p className="fl-where" role="status"><b>첫 무료 운세를 이미 이용했어요</b><Link href="/storage" style={{ color: '#f0c987' }}>보관함에서 결과 다시 보기</Link></p>
        : <p className="fl-lead">계정당 처음 한 번 무료예요. 저장된 결과는 언제든 다시 볼 수 있어요.</p>}
      {error && <p className="fl-error" role="alert">{error}</p>}
      <div className="fl-label">누구에게 들을까요? <small>말투만 달라져요</small></div>
      <div className="fl-people">{CHARACTERS.map(character => <button key={character.id} type="button" aria-pressed={selectedChar.id === character.id} onClick={() => setSelectedChar(character)}><img src={character.img} alt="" width={160} height={160} />{character.name}</button>)}</div>
      <BirthFields value={birth} onChange={value => { setTime(value.time); setCalType(value.calType); setForm({ name: value.name, year: value.year, month: value.month, day: value.day, gender: value.gender, hour: timeValue(value.time) }) }}
        summary={preview.preview ? `${preview.preview.manse.animal}띠` : undefined} error={preview.error} />
      {showProblem && problem && <p className="fl-error" role="alert">{problem}</p>}
    </div>
    <div className="fl-foot"><div><button type="button" className="fl-btn" disabled={trialUsed} onClick={() => { if (problem) setShowProblem(true); else void handleSubmit() }}>
      {trialUsed ? '첫 무료 운세 이용 완료' : authenticated ? '오늘 운세 받기' : '로그인하고 오늘 운세 받기'}</button></div></div></main>
  )
}
