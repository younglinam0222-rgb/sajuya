'use client'
import ProductIntroduction from '@/components/palace/ProductIntroduction'

import { useState, useRef, useSyncExternalStore } from 'react'
import ProductClosed from '@/app/components/ProductClosed'
import { PRODUCT_OPEN } from '@/lib/product-status'
import Link from 'next/link'
import ResultEditorial from '@/app/components/reading/ResultEditorial'
import { gunghapExample } from '@/lib/productExamples'

type Stage = 'input' | 'loading' | 'result'

interface GunghapResult {
  score: number
  overall: string
  love: string
  personality: string
  money: string
  longterm: string
  warning: string
  advice: string
}

import { birthYearOptions } from '@/lib/birthYears'
const YEARS = birthYearOptions()
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)
const HOURS = [
  { value: '', label: '모름' },
  { value: '23', label: '자시(23~01)' },
  { value: '1', label: '축시(01~03)' },
  { value: '3', label: '인시(03~05)' },
  { value: '5', label: '묘시(05~07)' },
  { value: '7', label: '진시(07~09)' },
  { value: '9', label: '사시(09~11)' },
  { value: '11', label: '오시(11~13)' },
  { value: '13', label: '미시(13~15)' },
  { value: '15', label: '신시(15~17)' },
  { value: '17', label: '유시(17~19)' },
  { value: '19', label: '술시(19~21)' },
  { value: '21', label: '해시(21~23)' },
]
const RELATIONSHIPS = ['연인', '배우자', '친구', '부모', '자녀', '직장동료', '지인', '기타']

const SECTIONS = [
  { key: 'overall', icon: '💫', title: '종합 궁합', color: '#bf94a4' },
  { key: 'love', icon: '💕', title: '관계 궁합', color: '#c9a6b1' },
  { key: 'personality', icon: '🌟', title: '성격 궁합', color: '#b7a88e' },
  { key: 'money', icon: '💰', title: '재물 궁합', color: '#94b29c' },
  { key: 'longterm', icon: '🌙', title: '장기 궁합', color: '#8daabc' },
  { key: 'warning', icon: '⚠️', title: '조심할 것들', color: '#dc9292' },
  { key: 'advice', icon: '🦊', title: '구미호 선생의 최종 조언', color: '#b7a88e' },
]

function PersonForm({
  label, prefix, form, onChange, calType, onCalTypeChange,
}: {
  label: string
  prefix: string
  form: Record<string, string>
  onChange: (key: string, val: string) => void
  calType: 'solar' | 'lunar'
  onCalTypeChange: (t: 'solar' | 'lunar') => void
}) {
  const isPerson1 = label === '나'
  const activeColor = isPerson1 ? '#bf94a4' : '#b7a88e'
  const labelColor = isPerson1 ? '#bf94a4' : '#b7a88e'

  return (
    <div className="bg-[#1f2224] rounded-md p-3">
      <p className="text-xs font-bold mb-2.5" style={{ color: labelColor }}>
        {isPerson1 ? '💗' : '💙'} {label}
      </p>
      <div className="space-y-2">
        <input type="text" placeholder="이름"
          value={form[`name${prefix}`] || ''}
          onChange={e => onChange(`name${prefix}`, e.target.value)}
          className="w-full bg-[#111314] border border-[#505457] rounded-lg px-3 py-2 text-sm text-white placeholder-[#9eabbd] focus:outline-none" />

        {/* 양력/음력 토글 */}
        <div className="flex gap-2">
          {(['solar', 'lunar'] as const).map(t => (
            <button key={t} onClick={() => onCalTypeChange(t)}
              className="px-3 py-1 rounded-lg text-xs font-medium transition-all"
              style={calType === t
                ? { background: activeColor, color: '#1f2224' }
                : { background: '#2a2d2f', color: '#a7b3c3', border: '1px solid #505457' }}>
              {t === 'solar' ? '양력' : '음력(평달)'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <select value={form[`year${prefix}`] || '1990'} onChange={e => onChange(`year${prefix}`, e.target.value)}
            className="bg-[#111314] border border-[#505457] rounded-lg px-1 py-2 text-xs text-white focus:outline-none">
            {YEARS.map(y => <option key={y} value={y}>{y}년</option>)}
          </select>
          <select value={form[`month${prefix}`] || '1'} onChange={e => onChange(`month${prefix}`, e.target.value)}
            className="bg-[#111314] border border-[#505457] rounded-lg px-1 py-2 text-xs text-white focus:outline-none">
            {MONTHS.map(m => <option key={m} value={m}>{m}월</option>)}
          </select>
          <select value={form[`day${prefix}`] || '1'} onChange={e => onChange(`day${prefix}`, e.target.value)}
            className="bg-[#111314] border border-[#505457] rounded-lg px-1 py-2 text-xs text-white focus:outline-none">
            {DAYS.map(d => <option key={d} value={d}>{d}일</option>)}
          </select>
        </div>
        <select value={form[`hour${prefix}`] || ''} onChange={e => onChange(`hour${prefix}`, e.target.value)}
          className="w-full bg-[#111314] border border-[#505457] rounded-lg px-2 py-2 text-xs text-white focus:outline-none">
          {HOURS.map(h => <option key={h.value} value={h.value}>{h.label}</option>)}
        </select>
        <div className="grid grid-cols-2 gap-1.5">
          {['male', 'female'].map(g => (
            <button key={g} onClick={() => onChange(`gender${prefix}`, g)}
              className="py-2 rounded-lg text-xs font-medium transition-all"
              style={form[`gender${prefix}`] === g
                ? { background: activeColor, color: '#1f2224' }
                : { background: '#111314', color: '#a7b3c3', border: '1px solid #505457' }}>
              {g === 'male' ? '남성' : '여성'}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function GunghapPage() {
  const sample = useSyncExternalStore(() => () => {}, () => new URLSearchParams(window.location.search).get('sample') === '1', () => false)
  const [error, setError] = useState('')
  const submittingRef = useRef(false)
  const [stage, setStage] = useState<Stage>('input')
  const [result, setResult] = useState<Partial<GunghapResult>>({})
  const [calType1, setCalType1] = useState<'solar' | 'lunar'>('solar')
  const [calType2, setCalType2] = useState<'solar' | 'lunar'>('solar')
  const [form, setForm] = useState<Record<string, string>>({
    name1: '', year1: '1990', month1: '1', day1: '1', hour1: '', gender1: 'female',
    name2: '', year2: '1990', month2: '1', day2: '1', hour2: '', gender2: 'male',
    relationship: '연인',
  })


  const handleChange = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }))

  const handleSubmit = async () => {
    if (!form.name1 || !form.name2) return
    if (submittingRef.current) return
    submittingRef.current = true
    setError('')
    setStage('loading')
    setResult({})

    try {
      const res = await fetch('/api/gunghap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(310_000),
        body: JSON.stringify({ ...form, calType1, calType2 }),
      })
      if(!res.ok) { const d=await res.json().catch(() => ({})); throw new Error(d.error||'요청 실패') }
      if (!res.body) throw new Error('응답이 없습니다.')

      // Server has already validated and saved the complete result. Buffering avoids split UTF-8/SSE frames.
      const wire=await res.text()
      let accumulated='', complete=false
      for(const line of wire.split('\n')) {
        if(!line.startsWith('data: ')) continue
        const value=line.slice(6).trim()
        if(value==='[DONE]'){complete=true;continue}
        const event=JSON.parse(value)
        if(event.type==='error') throw new Error('해석을 완료하지 못했습니다.')
        if(typeof event.text==='string') accumulated+=event.text
      }
      if(!complete) throw new Error('연결이 끊겼습니다. 같은 입력으로 다시 확인해주세요.')
      const clean=accumulated.replace(/```json|```/g,'').trim()
      setResult(JSON.parse(clean.slice(clean.indexOf('{'),clean.lastIndexOf('}')+1)))
      setStage('result')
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

  if (stage === 'loading') {
    return (
      <div className="palace-page palace-gunghap min-h-screen bg-[#111314] flex flex-col items-center justify-center text-white px-4">
        <div className="w-20 h-20 rounded-full overflow-hidden mb-4 border-2 border-[#bf94a4]">
          <img src="/characters/portraits-v2/gumiho-silk.webp" alt="구미호" className="w-full h-full object-cover object-top" />
        </div>
        <p className="text-lg font-bold mb-2">{form.name1}님과 {form.name2}님의 궁합 분석 중...</p>
        <p className="text-[#a7b3c3] text-sm mb-8">구미호 선생이 두 사람의 인연을 살펴보고 있어요</p>
        <div className="w-64 h-1.5 bg-[#2a2d2f] rounded-full overflow-hidden">
          <div className="h-full bg-[#bf94a4] rounded-full animate-pulse" style={{ width: '70%' }} />
        </div>
      </div>
    )
  }

  if (stage === 'result' || (sample && stage === 'input')) {
    const viewForm = sample ? { ...form, name1: '가상 인물 A', name2: '가상 인물 B' } : form
    const viewResult: Partial<GunghapResult> = sample ? gunghapExample : result
    return (
      <div className="palace-page palace-gunghap editorial-result min-h-screen bg-[#111314] text-white pb-24">
        <div className="max-w-md mx-auto px-4 pt-6">
          {sample && <p className="editorial-sample" role="status">화면 예시 · 실제 궁합 계산 및 AI 결과가 아닙니다</p>}
          <div className="flex items-center gap-3 mb-6">
            <button onClick={() => sample ? window.location.assign('/gunghap') : setStage('input')} className="text-[#a7b3c3] text-xl">←</button>
            <div>
              <h1 className="[font-family:var(--palace-serif)] text-lg font-bold">{viewForm.name1} ♥ {viewForm.name2} 궁합</h1>
              <p className="text-[#a7b3c3] text-xs">관계: {viewForm.relationship} · 구미호 선생의 분석</p>
            </div>
          </div>

          <ResultEditorial character="gumiho" eyebrow="두 사람의 인연" title={`${viewForm.name1} × ${viewForm.name2}`} description="서로 다른 성향을 비교하고, 관계에서 참고할 흐름을 주제별로 살펴보세요." />
          <section className="editorial-people" aria-label="궁합 입력 정보 비교">
            <h2>두 사람의 입력 정보</h2>
            <div className="editorial-people-grid">
              <div><span>나</span><strong>{viewForm.name1}</strong><small>{calType1 === 'solar' ? '양력' : '음력(평달)'} · {viewForm.year1}.{viewForm.month1}.{viewForm.day1}</small><small>태어난 시간 {HOURS.find(item => item.value === viewForm.hour1)?.label ?? '모름'}</small></div>
              <div><span>상대</span><strong>{viewForm.name2}</strong><small>{calType2 === 'solar' ? '양력' : '음력(평달)'} · {viewForm.year2}.{viewForm.month2}.{viewForm.day2}</small><small>태어난 시간 {HOURS.find(item => item.value === viewForm.hour2)?.label ?? '모름'}</small></div>
            </div>
            <p>입력 정보 비교입니다. 원국·오행의 계산 결과나 상대의 실제 마음을 뜻하지 않습니다.</p>
          </section>
          <div className="editorial-summary"><span>관계 유형</span><strong>{viewForm.relationship}</strong><span>열람 안내</span><strong>아래 목차에서 주제를 선택하세요</strong></div>
          <nav aria-label="궁합 해석 목차" className="editorial-toc mb-4 flex flex-wrap gap-2">
            {SECTIONS.filter(section => viewResult[section.key as keyof GunghapResult]).map(section =>
              <a key={section.key} href={`#compat-${section.key}`} className="rounded-full border border-[#c4b293] px-3 py-2 text-sm text-[#e5d9c5]">{section.title}</a>)}
          </nav>
          <div className="space-y-3">
            {SECTIONS.map(s => {
              const content = viewResult[s.key as keyof GunghapResult]
              if (!content) return null
              return (
                <div key={s.key} id={`compat-${s.key}`} className="editorial-card rounded-lg p-4 bg-[#1f2224] border border-[#3e4144] scroll-mt-6">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{s.icon}</span>
                    <span className="font-bold text-sm" style={{ color: s.color }}>{s.title}</span>
                  </div>
                  <p className="text-[#c4cdd8] text-sm leading-relaxed">{String(content)}</p>
                </div>
              )
            })}
          </div>

          <button onClick={() => sample ? window.location.assign('/gunghap') : setStage('input')}
            className="w-full mt-6 py-3 rounded-lg text-sm text-[#a7b3c3] border border-[#3e4144]">
            다시 보기
          </button>
          <Link href="/" className="block mt-3 text-center text-[#a7b3c3] text-sm">홈으로</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="palace-page palace-gunghap min-h-screen bg-[#111314] text-white pb-24">
      <div className="max-w-md mx-auto px-4 pt-6">
        <p role="status" className="mb-4 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">계산 기준을 검증 중이라 지금은 이용할 수 없습니다. 이용이 가능해지면 안내해드릴게요. 엽전은 사용되지 않습니다.</p>
        {error && <p role="alert" className="mb-4 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" aria-label="홈으로 돌아가기" className="text-[#a7b3c3] text-xl">←</Link>
          <div>
            <h1 className="[font-family:var(--palace-serif)] text-xl font-bold">💞 궁합 해설</h1>
            <p className="text-[#a7b3c3] text-xs mt-0.5">구미호 선생의 궁합 분석 · 이용 준비 중</p>
          </div>
        </div>

        <ProductIntroduction product="gunghap" />

        {!PRODUCT_OPEN.gunghap ? <ProductClosed character="gumiho" text="사주 풀이에서 ‘연애/결혼’을 고르면 내 관계 방식과 질문에 대한 답을 읽을 수 있어요." /> : <>
        <div className="bg-[#1f2224] rounded-lg p-4 mb-4 border border-[#3e4144]">
          <p className="text-xs text-[#bf94a4] mb-3 font-medium">💕 두 사람의 정보를 입력하세요</p>

          <div className="mb-3">
            <label className="text-xs text-[#a7b3c3] mb-1.5 block">관계</label>
            <div className="flex flex-wrap gap-1.5">
              {RELATIONSHIPS.map(r => (
                <button key={r} onClick={() => handleChange('relationship', r)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                  style={form.relationship === r
                    ? { background: '#bf94a4', color: '#1f2224' }
                    : { background: '#1f2224', color: '#a7b3c3', border: '1px solid #505457' }}>
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <PersonForm label="나" prefix="1" form={form} onChange={handleChange}
              calType={calType1} onCalTypeChange={setCalType1} />
            <div className="flex items-center justify-center py-1">
              <span className="text-2xl">💗</span>
            </div>
            <PersonForm label="상대방" prefix="2" form={form} onChange={handleChange}
              calType={calType2} onCalTypeChange={setCalType2} />
          </div>
        </div>

        <button onClick={handleSubmit} disabled aria-disabled="true"
          className="w-full py-4 rounded-lg font-bold text-base disabled:opacity-40 disabled:cursor-not-allowed text-white"
          style={{ background: '#b7a88e', color: '#1f2224' }}>
          궁합 이용 준비 중
        </button>
        </>}
      </div>
    </div>
  )
}
