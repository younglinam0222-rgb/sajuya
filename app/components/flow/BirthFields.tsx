'use client'
import { useId } from 'react'
import { birthYearOptions } from '@/lib/birthYears'
import type { BirthInput } from '@/lib/birth-input'
import './flow.css'

const YEARS = birthYearOptions()
const range = (length: number, from = 0) => Array.from({ length }, (_, i) => i + from)
const two = (n: number) => String(n).padStart(2, '0')
const ROUGH = [['새벽', 3, '0~6시'], ['아침', 9, '6~12시'], ['낮', 15, '12~18시'], ['저녁·밤', 21, '18~24시']] as const
const SIJIN = ['자시', '축시', '인시', '묘시', '진시', '사시', '오시', '미시', '신시', '유시', '술시', '해시']

export default function BirthFields({ value, onChange, summary, error }: {
  value: BirthInput; onChange: (next: BirthInput) => void; summary?: string; error?: string
}) {
  const id = useId()
  const set = (patch: Partial<BirthInput>) => onChange({ ...value, ...patch })
  const days = value.calType === 'lunar' ? 30 : value.year && value.month ? new Date(Number(value.year), Number(value.month), 0).getDate() : 31
  const { time } = value
  return <>
    <label className="fl-label" htmlFor={id + 'n'}>이름 <small>별명도 괜찮아요</small></label>
    <input id={id + 'n'} type="text" value={value.name} maxLength={20} autoComplete="off" placeholder="이름을 입력하세요" onChange={event => set({ name: event.target.value })} />

    <div className="fl-label" id={id + 'd'}>생년월일</div>
    <div className="fl-2" role="group" aria-label="달력 종류">{(['solar', 'lunar'] as const).map(type =>
      <button key={type} type="button" className="fl-chip" aria-pressed={value.calType === type} onClick={() => set({ calType: type })}>{type === 'solar' ? '양력' : '음력(평달)'}</button>)}</div>
    <div className="fl-3" style={{ marginTop: 8 }} role="group" aria-labelledby={id + 'd'}>
      <select aria-label="태어난 해" value={value.year} onChange={event => set({ year: event.target.value })}><option value="">년</option>{YEARS.map(y => <option key={y} value={y}>{y}년</option>)}</select>
      <select aria-label="태어난 달" value={value.month} onChange={event => set({ month: event.target.value })}><option value="">월</option>{range(12, 1).map(m => <option key={m} value={m}>{m}월</option>)}</select>
      <select aria-label="태어난 날" value={value.day} onChange={event => set({ day: event.target.value })}><option value="">일</option>
        {range(Math.max(days, Number(value.day) || 0), 1).map(d => <option key={d} value={d} disabled={d > days}>{d}일</option>)}</select>
    </div>
    {error ? <p className="fl-error" role="alert">{error}</p> : summary ? <p className="fl-note" role="status">{summary}</p> : null}
    {value.calType === 'lunar' && <p className="fl-note">윤달 생일은 아직 받지 못해요. 윤달이면 양력으로 바꿔 입력해주세요.</p>}

    <div className="fl-label" id={id + 't'}>태어난 시각</div>
    {!time.unknown && <div className="fl-2" role="group" aria-labelledby={id + 't'}>
      <select aria-label="태어난 시" value={time.h} onChange={event => set({ time: { ...time, h: event.target.value } })}><option value="">시</option>{range(24).map(h => <option key={h} value={two(h)}>{two(h)}시</option>)}</select>
      <select aria-label="태어난 분" value={time.m} onChange={event => set({ time: { ...time, m: event.target.value } })}><option value="">분</option>{range(60).map(m => <option key={m} value={two(m)}>{two(m)}분</option>)}</select>
    </div>}
    <label className="fl-check"><input type="checkbox" checked={time.unknown} onChange={event => set({ time: { h: '', m: '', unknown: event.target.checked } })} />태어난 시각을 몰라요</label>
    {time.unknown ? <p className="fl-note">시주(두 글자)를 빼고 여섯 글자로 풀이해요. 모르는 시각을 어림해 넣으면 시주가 틀릴 수 있어요.</p>
      : <div className="fl-rough">
        <p className="fl-note" style={{ marginTop: 0, marginBottom: 10 }}>시간을 정확히 모르면 대략 이때쯤이었다 싶은 것만 골라도 돼요.</p>
        <div className="fl-chips fl-rough-4">{ROUGH.map(([label, h, hint]) => <button key={label} type="button" className="fl-chip" aria-pressed={time.h === two(h) && time.m === '00'} onClick={() => set({ time: { h: two(h), m: '00', unknown: false } })}>{label}<small>{hint}</small></button>)}</div>
        <p className="fl-note" style={{ marginBottom: 10 }}>시진(12지 시간)을 안다면</p>
        <div className="fl-chips fl-sijin">{SIJIN.map((label, i) => <button key={label} type="button" className="fl-chip" aria-pressed={time.h === two(i * 2) && time.m === '00'} onClick={() => set({ time: { h: two(i * 2), m: '00', unknown: false } })}>{label}</button>)}</div>
      </div>}

    <div className="fl-label" id={id + 'g'}>성별 <small>10년 흐름의 방향 계산에 써요</small></div>
    <div className="fl-2" role="group" aria-labelledby={id + 'g'}>{[['male', '남성'], ['female', '여성']].map(([key, label]) =>
      <button key={key} type="button" className="fl-chip" aria-pressed={value.gender === key} onClick={() => set({ gender: key })}>{label}</button>)}</div>
  </>
}
