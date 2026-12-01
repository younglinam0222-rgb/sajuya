'use client'
import ReadingResult, { sajuReadingSections } from '@/app/components/reading/ReadingResult'

import { Suspense, useState, useEffect, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import LoginStep from '@/app/components/LoginStep'
import { clearDraft, readDraft, saveDraft } from '@/lib/reading-draft'
import ReadingWait from '@/app/components/motion/ReadingWait'
import { useSession } from 'next-auth/react'
import BirthFields from '@/app/components/flow/BirthFields'
import ReadingTrouble from '@/app/components/flow/ReadingTrouble'
import { useManse } from '@/app/components/flow/useManse'
import { birthProblem, readTime, timeValue, type BirthInput, type TimeInput } from '@/lib/birth-input'
import { guideLines } from '@/lib/guide-lines'
import { TOPICS, findTopic, topicCategory } from '@/lib/topics'
import { KOREA_REGIONS } from '@/lib/solarTime'
import { appendSseChunk, parseSseFrame } from '@/lib/sajuSse'
import { assessCompletion, GROUP_IDS, LAST_GROUP_INDEX, normalizePersonalAnswer, sortTitlesById } from '@/lib/sajuContract'

interface SajuTitle {
  id: string; category?: string; title: string; teaser: string; is_free: boolean; content: string
}
interface LifecycleItem {
  age: string; score: number; season: string; desc: string
}
interface Strategy {
  overview: string; golden_period: string; lifecycle: LifecycleItem[]; peak_guide: string; warning: string; final_word?: string
}
interface SajuResult {
  titles: SajuTitle[]; strategy: Strategy; disclaimer?: string; personalAnswer?: { question: string; answer: string }
}
interface MansePillar {
  stem: string; branch: string; stemKr?: string; branchKr?: string
  stemElement: string; branchElement: string; sipsinStem?: string; sipsinBranch?: string
}
interface ManseData {
  yearPillar: MansePillar; monthPillar: MansePillar; dayPillar: MansePillar; hourPillar: MansePillar | null
  elementCount: Record<string, number>; animal: string; hourStr: string
}

import { birthYearOptions } from '@/lib/birthYears'
const YEARS = birthYearOptions()
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)
const OCCUPATIONS = ['직장인', '사업가', '학생', '주부', '프리랜서', '기타']
const MARITAL_STATUSES = ['미혼(솔로)', '연애중', '기혼', '이혼/사별']

const CHARACTERS = [
  { id: 'baekhalma', name: '건물주 백할매', img: '/characters/portraits-v2/baekhalma.webp', desc: '팩폭 재물 전문', color: '#C6A66D' },
  { id: 'doRyeong',  name: '근본도령',       img: '/characters/portraits-v2/doryeong.webp',  desc: '다정한 종합 분석', color: '#8DAABC' },
  { id: 'gumiho',    name: '구미호 선생',    img: '/characters/portraits-v2/gumiho-moon.webp',    desc: '연애 궁합 전문',  color: '#C18C9D' },
  { id: 'sinRyeong', name: '무등산 신령님',  img: '/characters/portraits-v2/sinryeong.webp', desc: '대운 인생 전문',  color: '#94B29C' },
]

// ✅ 신규: 전략 결과 맨 아래에 캐릭터별로 다르게 붙는 마무리 한마디 라벨
const FINAL_WORD_LABEL: Record<string, { icon: string; label: string }> = {
  baekhalma: { icon: '🧓', label: '할매의 진심 한마디' },
  doRyeong:  { icon: '🙏', label: '도령이 마지막으로 하고 싶은 말' },
  gumiho:    { icon: '🦊', label: '선생님의 진심 어린 한마디' },
  sinRyeong: { icon: '🙏', label: '신령님의 마지막 당부' },
}

type SajuDraft = {
  form: { name: string; year: string; month: string; day: string; hour: string; gender: string; occupation: string; maritalStatus: string; questionIntent: string; personalQuestion: string; birthPlace: string }
  partnerForm: { name: string; year: string; month: string; day: string; hour: string; gender: string }
  partnerOpen: boolean; calType: 'solar' | 'lunar'; characterId: string; showCustomOcc: boolean; time?: TimeInput; step?: number
}
type Stage = 'input' | 'loading' | 'result' | 'trouble'
type GenStatus = 'idle' | 'generating' | 'partial' | 'complete' | 'failed'
type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed'
type FailedPart = {
  part: 'group' | 'strategy' | 'personal' | 'fatal'
  groupIndex?: number
  message: string
  retryable: boolean
}

export default function SajuPage() {
  return <Suspense fallback={<div className="min-h-screen bg-[#141a24] flex items-center justify-center text-gray-500 text-sm">불러오는 중...</div>}><SajuRoute /></Suspense>
}

function SajuRoute() {
  const searchParams = useSearchParams()
  const query = searchParams.toString()
  return <SajuForm key={query} initialQuery={query} />
}

function SajuForm({ initialQuery }: { initialQuery: string }) {
  const initialParams = new URLSearchParams(initialQuery)
  const [draft] = useState(() => readDraft<SajuDraft>('saju'))
  const [askLogin, setAskLogin] = useState(false)
  const topicParam = findTopic(initialParams.get('topic'))
  const changedTopic = topicParam && draft?.form.questionIntent !== topicParam.id
  const [step, setStep] = useState(() => changedTopic ? 1 : draft?.step ?? 1)
  const [showProblem, setShowProblem] = useState(false)
  const [charChosen, setCharChosen] = useState(() => Boolean(initialParams.get('character') || draft))
  const [time, setTime] = useState<TimeInput>(() => draft?.time ?? readTime(initialParams.get('hour') ?? ''))
  const [errorStatus, setErrorStatus] = useState(0)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const router = useRouter()
  const { status } = useSession()
  const [stage, setStage] = useState<Stage>('input')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [result, setResult] = useState<Partial<SajuResult>>({})
  const [manse, setManse] = useState<ManseData | null>(null)
  const [genStatus, setGenStatus] = useState<GenStatus>('idle')
  const [questionAskedAt, setQuestionAskedAt] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [failedParts, setFailedParts] = useState<FailedPart[]>([])
  const [missingHint, setMissingHint] = useState<string[]>([])
  const [savedShareId, setSavedShareId] = useState<string | null>(null)
  const [incompleteSaved, setIncompleteSaved] = useState(false)
  const [selectedChar, setSelectedChar] = useState(() => CHARACTERS.find(character => character.id === (initialParams.get('character') ?? draft?.characterId ?? topicParam?.character)) ?? CHARACTERS[0])
  const [calType, setCalType] = useState<'solar'|'lunar'>(() => draft?.calType ?? (initialParams.get('calType') === 'lunar' ? 'lunar' : 'solar'))
  const [form, setForm] = useState(() => draft ? { ...draft.form, questionIntent: topicParam?.id ?? draft.form.questionIntent } : ({
    name: initialParams.get('name') ?? '', year: initialParams.get('year') ?? '',
    month: initialParams.get('month') ?? '', day: initialParams.get('day') ?? '',
    hour: initialParams.get('hour') ?? '', gender: ['male', 'female'].includes(initialParams.get('gender') ?? '') ? initialParams.get('gender')! : '',
    occupation: '', maritalStatus: '', questionIntent: topicParam?.id ?? '', personalQuestion: '', birthPlace: '',
  }))
  const [partnerForm, setPartnerForm] = useState(() => draft?.partnerForm ?? {
    name: '', year: '', month: '', day: '', hour: '', gender: '',
  })
  const [partnerOpen, setPartnerOpen] = useState(() => draft?.partnerOpen ?? false)
  // ✅ 신규: 직업 '기타(직접입력)' — 목록에 없는 직업은 자유롭게 타이핑
  const [showCustomOcc, setShowCustomOcc] = useState(() => draft?.showCustomOcc ?? false)

  const finalResultRef = useRef<Partial<SajuResult>>({})
  const finalManseRef  = useRef<ManseData | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const saveAbortRef = useRef<AbortController | null>(null)
  const requestIdRef = useRef<string | null>(null)
  const requestBodyRef = useRef<string | null>(null)
  const submittingRef = useRef(false)
  const receivedGroupsRef = useRef<Set<number>>(new Set())
  const titlesByIdRef = useRef<Map<string, SajuTitle>>(new Map())
  const gotDoneRef = useRef(false)
  const requestedPersonalRef = useRef(false)
  const savedShareIdRef = useRef<string | null>(null)
  const saveFingerprintRef = useRef<string | null>(null)
  const timingRef = useRef<{ submitAt: number; firstManse?: number; firstJudgment?: number; allRequired?: number; saveDone?: number }>({ submitAt: 0 })

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      saveAbortRef.current?.abort()
    }
  }, [])

  const isRomance = form.questionIntent === '연애/결혼'
  const topic = findTopic(form.questionIntent)
  const birth: BirthInput = { name: form.name, year: form.year, month: form.month, day: form.day, gender: form.gender, calType, time }
  const setBirthInput = (value: BirthInput) => {
    setShowProblem(false)
    setTime(value.time); setCalType(value.calType)
    setForm(current => ({ ...current, name: value.name, year: value.year, month: value.month, day: value.day, gender: value.gender, hour: timeValue(value.time) }))
  }
  const preview = useManse({ year: form.year, month: form.month, day: form.day, hour: form.hour, calType, longitude: KOREA_REGIONS.find(region => region.name === form.birthPlace)?.longitude })
  const birthReady = Boolean(topic) && !birthProblem(birth) && !preview.error
  // 뒤로 가기를 누르면 앞 단계로 돌아간다.
  useEffect(() => {
    const back = (event: PopStateEvent) => { setShowProblem(false); setStep(Number((event.state as { sajuStep?: number } | null)?.sajuStep) || 1) }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  const goStep = (value: number) => {
    setShowProblem(false); setStep(value)
    window.history.pushState({ sajuStep: value }, '')
    window.scrollTo(0, 0)
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }))
  }
  const partnerDate = [partnerForm.year, partnerForm.month, partnerForm.day, partnerForm.gender]
  const partnerEntered = isRomance && partnerOpen && partnerDate.every(Boolean)
  const partnerPartial = isRomance && partnerOpen && partnerDate.some(Boolean) && !partnerEntered

  const publishResult = (next: Partial<SajuResult>) => {
    finalResultRef.current = next
    setResult(next)
  }

  const mergeTitleList = (): SajuTitle[] => sortTitlesById([...titlesByIdRef.current.values()])

  const currentAssessment = () => assessCompletion({
    titles: mergeTitleList(),
    strategy: finalResultRef.current.strategy,
    personal: finalResultRef.current.personalAnswer,
    requestedPersonal: requestedPersonalRef.current,
    receivedGroupIndexes: receivedGroupsRef.current,
    gotDone: gotDoneRef.current,
  })

  const hintFromReport = (report: ReturnType<typeof assessCompletion>) => {
    const hints: string[] = []
    if (!report.gotDone) hints.push('서버 완료 신호([DONE]) 없음')
    if (report.missingGroups.length) hints.push(`그룹 ${report.missingGroups.map(g => g + 1).join(', ')}`)
    if (report.missingIds.length) hints.push(`판결문 ${report.missingIds.join(', ')}번`)
    if (!report.strategyOk) hints.push('인생 전략')
    if (!report.personalOk) hints.push('족집게 질문')
    return hints
  }

  const clientLog = (event: string, extra: Record<string, unknown> = {}) => {
    console.log(JSON.stringify({
      tag: '사주보살:client',
      requestId: requestIdRef.current,
      event,
      ...extra,
    }))
  }

  const leaveToInput = () => {
    abortRef.current?.abort()
    saveAbortRef.current?.abort()
    requestIdRef.current = null
    setStage('input')
    setGenStatus('idle')
    setSaveStatus('idle')
  }

  const saveReading = async (requestId: string, complete: boolean) => {
    if (requestIdRef.current !== requestId) return
    const askedQuestion = form.personalQuestion.trim()
    const personalAnswer = normalizePersonalAnswer(
      finalResultRef.current.personalAnswer,
      askedQuestion,
    ) ?? (askedQuestion ? { question: askedQuestion, answer: '' } : undefined)
    const payload = {
      titles: mergeTitleList(),
      strategy: finalResultRef.current.strategy,
      ...(personalAnswer ? { personalAnswer } : {}),
      disclaimer: finalResultRef.current.disclaimer ?? '본 풀이는 엔터테인먼트 및 참고 목적이며, 중요한 결정은 전문가와 상담하세요.',
    }
    const fingerprint = `${requestId}:${complete}:${payload.titles.map(t => t.id).join(',')}:${payload.strategy ? 1 : 0}:${personalAnswer?.answer ? 1 : 0}`
    if (saveFingerprintRef.current === fingerprint && savedShareIdRef.current) {
      clientLog('save_skipped_duplicate', { complete })
      if (complete) {
        setSaveStatus('saved')
        router.push(`/result/${savedShareIdRef.current}`)
      }
      return
    }

    saveAbortRef.current?.abort()
    const saveAbort = new AbortController()
    saveAbortRef.current = saveAbort
    setSaveStatus('saving')

    try {
      const saveRes = await fetch('/api/readings/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: saveAbort.signal,
        body: JSON.stringify({ requestId }),
      })
      if (requestIdRef.current !== requestId) return
      if (!saveRes.ok) throw new Error(`save_http_${saveRes.status}`)
      const data = await saveRes.json()
      if (requestIdRef.current !== requestId) return
      savedShareIdRef.current = data.shareId
      saveFingerprintRef.current = fingerprint
      setSavedShareId(data.shareId)
      setIncompleteSaved(!complete)
      setSaveStatus('saved')
      const saveDoneAt = performance.now()
      timingRef.current.saveDone = saveDoneAt
      clientLog('save_done', {
        complete,
        updated: !!data.updated,
        msFromSubmit: Math.round(saveDoneAt - timingRef.current.submitAt),
        msFromComplete: timingRef.current.allRequired
          ? Math.round(saveDoneAt - timingRef.current.allRequired)
          : null,
      })
      if (complete) router.push(`/result/${data.shareId}`)
    } catch (e) {
      if ((e as { name?: string }).name === 'AbortError') return
      if (requestIdRef.current !== requestId) return
      console.error(JSON.stringify({
        tag: '사주보살:client',
        requestId,
        event: 'save_failed',
        err: e instanceof Error ? e.message : String(e),
      }))
      setSaveStatus('failed')
      setIncompleteSaved(false)
    }
  }

  const handleSubmit = async (mode: 'full' | 'retry' = 'full') => {
    if (mode !== 'full' && mode !== 'retry') mode = 'full'
    if (!form.name.trim() || !birthReady || partnerPartial) return
    if (status !== 'authenticated') {
      saveDraft('saju', { form, partnerForm, partnerOpen, calType, characterId: selectedChar.id, showCustomOcc, time, step: 4 })
      setAskLogin(true)
      return
    }

    if (submittingRef.current) return
    submittingRef.current = true
    clearDraft('saju')
    abortRef.current?.abort()
    saveAbortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    const requestId = mode === 'retry' && requestIdRef.current ? requestIdRef.current : crypto.randomUUID()
    requestIdRef.current = requestId
    requestedPersonalRef.current = form.personalQuestion.trim().length > 0
    gotDoneRef.current = false
    timingRef.current = { submitAt: performance.now() }

    if (mode === 'full') {
      setErrorMsg(null)
      setResult({})
      setQuestionAskedAt(null)
      setManse(null)
      setFailedParts([])
      setMissingHint([])
      setSavedShareId(null)
      setIncompleteSaved(false)
      setSaveStatus('idle')
      finalResultRef.current = {}
      finalManseRef.current = null
      receivedGroupsRef.current = new Set()
      titlesByIdRef.current = new Map()
      savedShareIdRef.current = null
      saveFingerprintRef.current = null
    } else {
      setFailedParts([])
      setErrorMsg(null)
    }

    setGenStatus('generating')
    setStage(mode === 'retry' && (finalManseRef.current || titlesByIdRef.current.size > 0) ? 'result' : 'loading')
    clientLog('submit', {
      mode,
      hasPersonalQuestion: form.personalQuestion.trim().length > 0,
      personalQuestionChars: form.personalQuestion.trim().length,
    })

    let fatalMessage = ''
    try {
      const selectedRegion = KOREA_REGIONS.find(r => r.name === form.birthPlace)
      if(mode==='full'||!requestBodyRef.current)requestBodyRef.current=JSON.stringify({
        ...form,personalQuestion:form.personalQuestion,occupation:form.occupation||'',calType,
        characterId:selectedChar.id,partnerInfo:partnerEntered?{...partnerForm,entered:true}:undefined,longitude:selectedRegion?.longitude,requestId,
      })
      const res = await fetch('/api/saju', {
        method:'POST',headers:{'Content-Type':'application/json'},signal:ac.signal,body:requestBodyRef.current,
      })
      if (requestIdRef.current !== requestId) return
      if (!res.ok) {
        const info = await res.json().catch(() => ({}))
        setErrorMsg(`${info.error || '풀이를 만들지 못했어요.'}${info.errorId ? ` (확인 번호 ${info.errorId})` : ''}`)
        setErrorStatus(res.status)
        setGenStatus('failed')
        setStage('trouble')
        return
      }
      if (!res.body) {
        setErrorMsg('서버 응답을 받지 못했어요. 다시 시도해주세요.')
        setGenStatus('failed')
        setErrorStatus(0)
        setStage('trouble')
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let sseBuffer = ''
      let streamEnded = false

      const applyEvent = (parsed: Record<string, unknown>) => {
        if (parsed.requestId && parsed.requestId !== requestId) return
        if (parsed.type === 'meta' && typeof parsed.questionAskedAt === 'string') {
          setQuestionAskedAt(parsed.questionAskedAt)
          return
        }
        if (parsed.type === 'error') {
          const rawPart = parsed.part ?? parsed.scope
          const part = (rawPart === 'group' || rawPart === 'strategy' || rawPart === 'personal' || rawPart === 'fatal'
            ? rawPart
            : 'fatal') as FailedPart['part']
          const failed: FailedPart = {
            part,
            groupIndex: typeof parsed.groupIndex === 'number' ? parsed.groupIndex : undefined,
            message: typeof parsed.message === 'string' ? parsed.message : '분석 중 오류가 발생했습니다.',
            retryable: parsed.retryable !== false,
          }
          setFailedParts(prev => [...prev, failed])
          console.error('[사주보살] 부분 오류 이벤트', failed.message, {
            part,
            groupIndex: failed.groupIndex,
            code: parsed.code ?? null,
          })
          if (!fatalMessage && failed.message) fatalMessage = failed.message
          if (part === 'fatal') setErrorMsg(failed.message)
          clientLog('part_error', { part, groupIndex: failed.groupIndex, retryable: failed.retryable, code: parsed.code ?? null, message: failed.message })
          return
        }
        if (parsed.type === 'manse') {
          finalManseRef.current = parsed.data as ManseData
          setManse(parsed.data as ManseData)
          if (!timingRef.current.firstManse) {
            timingRef.current.firstManse = performance.now()
            clientLog('first_manse', { ms: Math.round(timingRef.current.firstManse - timingRef.current.submitAt) })
          }
          setStage('result')
          return
        }
        if (parsed.type === 'group') {
          if (typeof parsed.groupIndex !== 'number' || parsed.groupIndex < 0 || parsed.groupIndex > LAST_GROUP_INDEX) {
            clientLog('invalid_group_index', { groupIndex: parsed.groupIndex ?? null })
            return
          }
          receivedGroupsRef.current.add(parsed.groupIndex)
          const titles = Array.isArray(parsed.titles) ? parsed.titles as SajuTitle[] : []
          for (const title of titles) {
            if (title && title.id != null) titlesByIdRef.current.set(String(title.id), title)
          }
          publishResult({ ...finalResultRef.current, titles: mergeTitleList() })
          if (!timingRef.current.firstJudgment && titles.length) {
            timingRef.current.firstJudgment = performance.now()
            clientLog('first_judgment', { ms: Math.round(timingRef.current.firstJudgment - timingRef.current.submitAt), groupIndex: parsed.groupIndex })
          }
          setStage('result')
          return
        }
        if (parsed.type === 'strategy') {
          publishResult({ ...finalResultRef.current, strategy: parsed.data as Strategy, titles: mergeTitleList() })
          setStage('result')
          return
        }
        if (parsed.type === 'personal' || parsed.type === 'personalAnswer') {
          const personalAnswer = normalizePersonalAnswer(parsed, form.personalQuestion)
          if (!personalAnswer) {
            clientLog('personal_event_ignored', { hasData: parsed.data != null, keys: Object.keys(parsed) })
            return
          }
          publishResult({
            ...finalResultRef.current,
            personalAnswer,
            titles: mergeTitleList(),
          })
          clientLog('personal_received', { questionChars: personalAnswer.question.length, answerChars: personalAnswer.answer.length })
          setStage('result')
          return
        }
        if (typeof parsed.text === 'string') {
          const combined = `${(finalResultRef.current as { _textBuf?: string })._textBuf ?? ''}${parsed.text}`
          ;(finalResultRef.current as { _textBuf?: string })._textBuf = combined
          try {
            const s = combined.indexOf('{')
            const e = combined.lastIndexOf('}')
            if (s !== -1 && e !== -1) {
              const interim = JSON.parse(combined.slice(s, e + 1))
              const personalAnswer = normalizePersonalAnswer(interim, form.personalQuestion)
              if (personalAnswer) {
                publishResult({
                  ...finalResultRef.current,
                  personalAnswer,
                  titles: Array.isArray(interim.titles) ? interim.titles : mergeTitleList(),
                  strategy: interim.strategy ?? finalResultRef.current.strategy,
                })
                setStage('result')
              }
            }
          } catch { /* 누적 중 */ }
        }
      }

      while (!streamEnded) {
        const { done: streamDone, value } = await reader.read()
        if (streamDone) break
        if (requestIdRef.current !== requestId) return
        const chunk = decoder.decode(value, { stream: true })
        const split = appendSseChunk(sseBuffer, chunk)
        sseBuffer = split.buffer
        for (const frame of split.frames) {
          const parsedFrame = parseSseFrame(frame)
          if (parsedFrame.kind === 'done') {
            gotDoneRef.current = true
            streamEnded = true
            break
          }
          if (parsedFrame.kind === 'parse_error') {
            clientLog('sse_parse_error', {
              error: parsedFrame.error,
              payloadLength: parsedFrame.payloadLength,
              head: parsedFrame.head,
            })
            continue
          }
          if (parsedFrame.kind === 'event') applyEvent(parsedFrame.data)
        }
      }

      if (requestIdRef.current !== requestId) return
      if (sseBuffer.trim() && !gotDoneRef.current) {
        const trailing = parseSseFrame(sseBuffer)
        if (trailing.kind === 'parse_error') {
          clientLog('sse_trailing_parse_error', {
            error: trailing.error,
            payloadLength: trailing.payloadLength,
            head: trailing.head,
          })
        }
      }

      const report = currentAssessment()
      setMissingHint(hintFromReport(report))
      clientLog('stream_end', {
        gotDone: report.gotDone,
        complete: report.complete,
        missingIds: report.missingIds,
        missingGroups: report.missingGroups,
        strategyOk: report.strategyOk,
        personalOk: report.personalOk,
        titleCount: mergeTitleList().length,
      })

      if (report.complete) {
        if (!timingRef.current.allRequired) {
          timingRef.current.allRequired = performance.now()
          clientLog('all_required', { ms: Math.round(timingRef.current.allRequired - timingRef.current.submitAt) })
        }
        setGenStatus('complete')
        setStage('result')
        await saveReading(requestId, true)
        return
      }

      const hasAny = mergeTitleList().length > 0 || !!finalResultRef.current.strategy || !!finalResultRef.current.personalAnswer || !!finalManseRef.current
      setGenStatus(hasAny ? 'partial' : 'failed')
      setStage(hasAny ? 'result' : 'input')
      if (!hasAny) {
        setErrorMsg(fatalMessage || (report.gotDone ? '풀이 생성에 실패했어요. 다시 시도해주세요.' : '생성이 끝까지 끝나지 않았어요. 다시 시도해주세요.'))
        return
      }
      if (!report.gotDone) {
        setErrorMsg('연결이 완료 신호 없이 끊어졌어요. 성공한 결과만 남겨두었습니다.')
      }
      await saveReading(requestId, false)
    } catch (e) {
      if ((e as { name?: string }).name === 'AbortError') return
      if (requestIdRef.current !== requestId) return
      console.error(e)
      const hasAny = mergeTitleList().length > 0 || !!finalResultRef.current.strategy
      setGenStatus(hasAny ? 'partial' : 'failed')
      setErrorMsg('분석 중 오류가 발생했습니다. 다시 시도해주세요.')
      setErrorStatus(0)
      setStage(hasAny ? 'result' : 'trouble')
    } finally {
      submittingRef.current = false
    }
  }

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-[#141a24] flex items-center justify-center text-gray-500 text-sm">
        불러오는 중...
      </div>
    )
  }

  if (askLogin && status === 'unauthenticated') return <LoginStep name={form.name.trim()} what="사주 풀이" onBack={() => setAskLogin(false)}
    next={`/saju?character=${encodeURIComponent(selectedChar.id)}`} />

  if (stage === 'trouble') return <ReadingTrouble character={selectedChar} message={errorMsg ?? '풀이를 만들지 못했어요.'}
    safe="완성되지 않은 풀이는 저장하지 않았고, 엽전도 쓰이지 않았어요. 적은 내용은 그대로 남아 있어요."
    canRetry={![400, 401, 403].includes(errorStatus)} onRetry={() => void handleSubmit(errorStatus === 0 || errorStatus >= 500 || errorStatus === 409 ? 'retry' : 'full')}
    onEdit={() => { setErrorMsg(null); setStage('input'); setGenStatus('idle'); setStep(4) }} />

  // 결과는 저장까지 끝난 뒤 저장된 결과 화면에서 처음 열린다.
  const finishing = stage === 'result' && genStatus === 'complete' && saveStatus !== 'failed'
  if (stage === 'loading' || finishing || (stage === 'result' && genStatus === 'generating')) return <ReadingWait
    name={form.name} character={selectedChar} title="사주를 펴는 중" saving={finishing}
    birth={{ year: form.year, month: form.month, day: form.day, hour: form.hour, calType, longitude: KOREA_REGIONS.find(region => region.name === form.birthPlace)?.longitude }} />

  if (stage === 'result' && (result.titles?.length || manse || result.strategy || result.personalAnswer || genStatus === 'generating')) {
    const titleMap = new Map((result.titles ?? []).map(item => [String(item.id), item]))
    const generating = genStatus === 'generating'
    const readingSections = sajuReadingSections({
      titles: GROUP_IDS.flat().map(id => titleMap.get(String(id)) ?? { id: String(id), title: `${id}번째 해석`, content: '' }),
      strategy: result.strategy,
      personal: form.personalQuestion.trim() ? { question: form.personalQuestion, answer: result.personalAnswer?.answer || '' } : null,
      pendingPersonal: <div className="rr-prose"><p>{generating ? '질문에 대한 답변을 작성하는 중이에요.' : '질문의 답변을 아직 받지 못했어요.'}</p>
        {!generating && <button type="button" onClick={() => handleSubmit('retry')}>같은 요청 다시 확인</button>}</div>,
      finalWordLabel: FINAL_WORD_LABEL[selectedChar.id]?.label,
    })
    return <ReadingResult
      title={`${form.name}님의 사주 해석`}
      subtitle={`${form.year}.${form.month}.${form.day} · ${calType === 'lunar' ? '음력' : '양력'} · ${form.questionIntent}`}
      character={selectedChar.id}
      characterName={selectedChar.name}
      manse={manse}
      sections={readingSections}
      expectedCoreCount={12}
      pending={generating}
      statusLabel={generating ? '해석 작성 중' : genStatus === 'complete' ? '나의 해석' : '도착한 해석'}
      referenceAt={questionAskedAt}
      disclaimer={result.disclaimer}
      onBack={leaveToInput}
      actionLabel="입력 화면으로"
      notice={<>
        {generating && <aside className="rr-status" role="status">해석을 생성하는 중입니다. 먼저 도착한 결과부터 보여드려요.</aside>}
        {genStatus === 'partial' && <aside className="rr-status" role="status"><strong>일부 해석만 완성됐어요.</strong>{missingHint.length > 0 && <p>누락: {missingHint.join(' · ')}</p>}</aside>}
        {genStatus === 'complete' && saveStatus === 'failed' && <aside className="rr-status" role="status">해석은 완료됐지만 저장에 실패했어요.</aside>}
        {genStatus === 'complete' && saveStatus === 'saving' && <aside className="rr-status" role="status">해석 완료 · 저장 중...</aside>}
        {saveStatus === 'failed' && <div className="rr-status"><button type="button" onClick={() => requestIdRef.current && saveReading(requestIdRef.current, genStatus === 'complete')}>저장만 다시 시도</button></div>}
        {genStatus === 'partial' && !generating && <div className="rr-status"><button type="button" onClick={() => handleSubmit('retry')}>같은 요청 다시 확인</button></div>}
        {incompleteSaved && savedShareId && genStatus !== 'complete' && <aside className="rr-status">미완료 상태로 임시 저장했어요. 완성본으로 저장하지 않았습니다.</aside>}
        {failedParts.length > 0 && !generating && <aside className="rr-status">{failedParts.map((part, index) => <p key={`${part.part}-${part.groupIndex ?? 'x'}-${index}`}>
          {part.part === 'group' ? `${(part.groupIndex ?? 0) + 1}번 그룹` : part.part === 'strategy' ? '인생 전략' : part.part === 'personal' ? '족집게 질문' : '전체'} 실패{part.retryable ? '' : ' (재시도 불가)'}
        </p>)}</aside>}
      </>}
    >
      {savedShareId && <Link href={`/result/${encodeURIComponent(savedShareId)}`}>저장된 결과 보기 →</Link>}
    </ReadingResult>
  }

  const guide = guideLines(selectedChar.id)
  const title = ['가장 궁금한 것 하나만 골라주세요', '태어난 날을 알려주세요', '조금 더 알려주실래요?', '이렇게 풀이할게요'][step - 1]
  const problem = step === 1 ? (topic ? '' : '궁금한 것을 하나 골라주세요.')
    : step === 2 ? (birthProblem(birth) || preview.error)
    : step === 3 ? (partnerPartial ? '상대방 생년월일과 성별을 모두 고르거나 ‘넣지 않기’를 눌러주세요.' : '')
    : (!topic ? '궁금한 것을 골라주세요.' : birthProblem(birth) || preview.error)
  const next = () => {
    if (problem) { setShowProblem(true); return }
    if (step < 4) goStep(step + 1)
    else void handleSubmit('full')
  }
  const calendar = `${calType === 'lunar' ? '음력' : '양력'} ${form.year}년 ${form.month}월 ${form.day}일`
  const summary = preview.preview ? `${preview.preview.manse.animal}띠${calType === 'lunar' ? ` · 양력 ${preview.preview.solar.year}년 ${preview.preview.solar.month}월 ${preview.preview.solar.day}일` : ''}` : undefined

  return (
    <main className="fl"><div className="fl-in">
      <div className="fl-top">
        {step === 1 ? <Link href="/" aria-label="홈으로">‹</Link> : <button type="button" aria-label="이전 단계" onClick={() => window.history.back()}>‹</button>}
        <b>사주 풀이</b><span>{step}/4 {['고민', '출생정보', '더 알려주기', '확인'][step - 1]}</span>
      </div>
      <ol className="fl-steps" aria-label={`4단계 중 ${step}단계`}>{[1, 2, 3, 4].map(n => <li key={n} data-on={n <= step} />)}</ol>
      <div className="fl-guide"><img src={selectedChar.img} alt="" width={108} height={108} /><p>{guide.steps[step - 1]}</p></div>
      <h1 className="fl-title" ref={titleRef} tabIndex={-1}>{title}</h1>
      {errorMsg && <p className="fl-error" role="alert">{errorMsg}</p>}
      {draft && step === 4 && status === 'authenticated' && <p className="fl-note" role="status">로그인 전에 적은 내용을 다시 채웠어요.</p>}

      {step === 1 && <>
        <div className="fl-topics" role="radiogroup" aria-label="가장 궁금한 것">{TOPICS.map(item =>
          <button key={item.id} type="button" role="radio" aria-checked={form.questionIntent === item.id} className="fl-topic" onClick={() => {
            setForm(current => ({ ...current, questionIntent: item.id }))
            if (!charChosen) setSelectedChar(CHARACTERS.find(character => character.id === item.character) ?? CHARACTERS[0])
          }}><b>{item.label}</b><span>{item.hint}</span></button>)}</div>
        {topic && <div className="fl-where" role="status"><b>결과의 여기에 반영돼요</b>‘{topicCategory(topic.id, form.maritalStatus)}’ 편의 첫 문단과 실행 조언의 첫 번째에 답을 쓰고, 맨 위 ‘핵심 3가지’에서 바로 보여드려요.</div>}
        <div className="fl-label">누구에게 들을까요? <small>말투만 달라져요</small></div>
        <div className="fl-people">{CHARACTERS.map(character =>
          <button key={character.id} type="button" aria-pressed={selectedChar.id === character.id} onClick={() => { setSelectedChar(character); setCharChosen(true) }}>
            <img src={character.img} alt="" width={160} height={160} />{topic?.character === character.id && <i>추천</i>}{character.name}</button>)}</div>
      </>}

      {step === 2 && <>
        {status === 'authenticated' && <PastPeople onPick={person => { setBirthInput(person); }} />}
        <BirthFields value={birth} onChange={setBirthInput} summary={summary} error={preview.error} />
        <details className="fl-more"><summary>태어난 지역 (선택)</summary><div>
          <select aria-label="태어난 지역" value={form.birthPlace} onChange={event => setForm(current => ({ ...current, birthPlace: event.target.value }))}>
            <option value="">고르지 않음 (표준시로 계산)</option>{KOREA_REGIONS.map(region => <option key={region.name} value={region.name}>{region.name}</option>)}</select>
          <p className="fl-note">고르면 그 지역의 경도에 맞춰 태어난 시각을 몇 분 보정해요.</p>
        </div></details>
      </>}

      {step === 3 && <>
        <p className="fl-lead">모두 선택이에요. 건너뛰어도 12편을 다 볼 수 있어요.</p>
        <div className="fl-label">꼭 묻고 싶은 한 가지 <small>{form.personalQuestion.length}/200</small></div>
        <textarea aria-label="꼭 묻고 싶은 한 가지" value={form.personalQuestion} maxLength={200} onChange={event => setForm(current => ({ ...current, personalQuestion: event.target.value }))} placeholder={`예: ${topic?.examples[0] ?? '지금 무엇부터 정리하면 좋을까요?'}`} />
        <div className="fl-chips" style={{ marginTop: 8 }}>{topic?.examples.map(example => <button key={example} type="button" className="fl-chip" onClick={() => setForm(current => ({ ...current, personalQuestion: example }))}>{example}</button>)}</div>
        <div className="fl-where"><b>결과의 여기에 반영돼요</b>{form.personalQuestion.trim() ? '‘핵심 3가지’의 두 번째와 ‘나의 질문에 대한 답변’에 따로 답해요.' : '비워두면 고른 고민으로만 풀이해요.'} 금액이나 다른 사람의 이름은 적지 않아도 돼요.</div>
        <div className="fl-label">결혼 상태 <small>애정·결혼 편의 내용이 달라져요</small></div>
        <div className="fl-chips" role="group" aria-label="결혼 상태">{MARITAL_STATUSES.map(item => <button key={item} type="button" className="fl-chip" aria-pressed={form.maritalStatus === item} onClick={() => setForm(current => ({ ...current, maritalStatus: current.maritalStatus === item ? '' : item }))}>{item}</button>)}</div>
        <div className="fl-label">하는 일 <small>일·재물 편에 쓰여요</small></div>
        <div className="fl-chips" role="group" aria-label="하는 일">{OCCUPATIONS.map(item => {
          const on = item === '기타' ? showCustomOcc : !showCustomOcc && form.occupation === item
          return <button key={item} type="button" className="fl-chip" aria-pressed={on} onClick={() => {
            setShowCustomOcc(item === '기타' && !on); setForm(current => ({ ...current, occupation: on || item === '기타' ? '' : item }))
          }}>{item === '기타' ? '직접 적기' : item}</button>
        })}</div>
        {showCustomOcc && <input type="text" aria-label="하는 일 직접 적기" style={{ marginTop: 8 }} maxLength={30} placeholder="예: 요리사" value={form.occupation} onChange={event => setForm(current => ({ ...current, occupation: event.target.value }))} />}
        {isRomance && <>
          <div className="fl-label">상대방 정보 <small>넣지 않으면 상대방을 추측하지 않아요</small></div>
          <button type="button" className="fl-chip" aria-expanded={partnerOpen} onClick={() => setPartnerOpen(open => !open)}>{partnerOpen ? '넣지 않기' : '상대방 정보 넣기'}</button>
          {partnerOpen && <>
            <div className="fl-3" style={{ marginTop: 10 }} role="group" aria-label="상대방 양력 생년월일">
              <select aria-label="상대방 태어난 해" value={partnerForm.year} onChange={event => setPartnerForm(current => ({ ...current, year: event.target.value }))}><option value="">년(양력)</option>{YEARS.map(y => <option key={y} value={y}>{y}년</option>)}</select>
              <select aria-label="상대방 태어난 달" value={partnerForm.month} onChange={event => setPartnerForm(current => ({ ...current, month: event.target.value }))}><option value="">월</option>{MONTHS.map(m => <option key={m} value={m}>{m}월</option>)}</select>
              <select aria-label="상대방 태어난 날" value={partnerForm.day} onChange={event => setPartnerForm(current => ({ ...current, day: event.target.value }))}><option value="">일</option>{DAYS.map(d => <option key={d} value={d}>{d}일</option>)}</select>
            </div>
            <div className="fl-2" style={{ marginTop: 8 }} role="group" aria-label="상대방 성별">{[['male', '남성'], ['female', '여성']].map(([key, label]) => <button key={key} type="button" className="fl-chip" aria-pressed={partnerForm.gender === key} onClick={() => setPartnerForm(current => ({ ...current, gender: key }))}>{label}</button>)}</div>
          </>}
        </>}
      </>}

      {step === 4 && <>
        <dl className="fl-sum">
          <div><div><dt>궁금한 것</dt><dd>{topic?.label} · {selectedChar.name}</dd></div><button type="button" onClick={() => goStep(1)}>수정</button></div>
          <div><div><dt>태어난 날</dt><dd>{form.name} · {form.gender === 'male' ? '남성' : '여성'}<br />{calendar}<br />{form.hour ? form.hour.replace(':', '시 ') + '분' : '태어난 시각 모름'}{form.birthPlace ? ` · ${form.birthPlace}` : ''}</dd></div><button type="button" onClick={() => goStep(2)}>수정</button></div>
          <div><div><dt>더 알려준 것</dt><dd>{[form.maritalStatus, form.occupation, partnerEntered ? '상대방 정보 있음' : ''].filter(Boolean).join(' · ') || '없음'}{form.personalQuestion.trim() && <><br />“{form.personalQuestion.trim()}”</>}</dd></div><button type="button" onClick={() => goStep(3)}>수정</button></div>
        </dl>
        {preview.preview && <><div className="fl-label">이렇게 계산됐어요 <small>맞는지 확인해주세요</small></div>
          <div className="fl-pillars">{([['시주', preview.preview.manse.hourPillar], ['일주', preview.preview.manse.dayPillar], ['월주', preview.preview.manse.monthPillar], ['연주', preview.preview.manse.yearPillar]] as const).map(([label, pillar]) =>
            <div key={label}><small>{label}</small>{pillar ? <><b>{pillar.stem}</b><b>{pillar.branch}</b><small>{pillar.stemKr}{pillar.branchKr}</small></> : <small>시각<br />모름</small>}</div>)}</div></>}
        <p className="fl-note">지금은 전체 무료예요. 적은 내용은 풀이를 만들고 보관함에 저장하는 데 쓰고, 질문과 생년월일은 공유에 넣지 않아요.</p>
      </>}
      {showProblem && problem && <p className="fl-error" role="alert">{problem}</p>}
    </div>
    <div className="fl-foot"><div>
      {step > 1 && <button type="button" className="fl-btn sub" onClick={() => window.history.back()}>이전</button>}
      <button type="button" className="fl-btn" onClick={next}>{step < 4 ? '다음' : status === 'authenticated' ? '사주 풀이 받기' : '로그인하고 풀이 받기'}</button>
    </div></div></main>
  )
}

type PastForm = { name?: string; year?: string | number; month?: string | number; day?: string | number; hour?: string; gender?: string; calType?: string }
/** 내 보관함에 있는 사람의 출생정보를 다시 쓰기. 누를 때만 불러온다. */
function PastPeople({ onPick }: { onPick: (birth: BirthInput) => void }) {
  const [people, setPeople] = useState<PastForm[] | null>(null)
  const [message, setMessage] = useState('')
  const load = async () => {
    setMessage('불러오고 있어요.')
    try {
      const response = await fetch('/api/storage', { cache: 'no-store' })
      if (!response.ok) throw new Error()
      const rows = (await response.json()).readings as { product: string; saju_data: string | { form?: PastForm } }[]
      const forms = rows.filter(row => ['saju', 'daily'].includes(row.product)).flatMap(row => {
        try { const saved = typeof row.saju_data === 'string' ? JSON.parse(row.saju_data) : row.saju_data; return saved?.form?.name ? [saved.form as PastForm] : [] } catch { return [] }
      })
      const unique = [...new Map(forms.map(form => [[form.name, form.year, form.month, form.day, form.hour, form.gender].join('|'), form])).values()].slice(0, 6)
      setPeople(unique); setMessage(unique.length ? '' : '저장된 출생정보가 없어요.')
    } catch { setMessage('불러오지 못했어요. 직접 입력해주세요.') }
  }
  return <div style={{ marginBottom: 6 }}>
    {!people && <button type="button" className="fl-chip" onClick={() => void load()}>보관함에 있는 사람 불러오기</button>}
    {message && <p className="fl-note" role="status">{message}</p>}
    {!!people?.length && <div className="fl-chips">{people.map((person, index) => <button key={index} type="button" className="fl-chip" onClick={() => {
      onPick({ name: person.name ?? '', year: String(person.year ?? ''), month: String(person.month ?? ''), day: String(person.day ?? ''), gender: person.gender ?? '', calType: person.calType === 'lunar' ? 'lunar' : 'solar', time: readTime(person.hour, true) })
      setPeople([])
    }}>{person.name} · {person.year}.{person.month}.{person.day}</button>)}</div>}
  </div>
}
