'use client'

import { useState } from 'react'

interface TimeNumberInputProps {
  value: string           // "HH:MM" 형식 또는 빈 문자열('모름')
  onChange: (value: string) => void
  exactOnly?: boolean
}

// ✅ 신규: 12지지 시진(자시~해시)은 전통 용어라 낯설어하는 사람이 많아서,
// "새벽/아침/점심·오후/저녁·밤" 4개로 더 쉽게 고를 수 있는 큰 카테고리를 추가.
// 시간을 아예 모르는 사람이 "그래도 대략 이때쯤이었다" 정도는 고를 수 있게 하는 게 목적.
const BROAD_PRESETS: { label: string; h: number; range: string }[] = [
  { label: '🌙 새벽', h: 3,  range: '00~06시' },
  { label: '☀️ 아침', h: 9,  range: '06~12시' },
  { label: '🌤️ 점심·오후', h: 15, range: '12~18시' },
  { label: '🌆 저녁·밤', h: 21, range: '18~24시' },
]

// ✅ 신규: 12지지 시진 빠른 선택칩 — 정확한 시간을 모르는 사람은 탭 한 번으로,
// 정확히 아는 사람은 아래 드롭다운으로. 둘 다 같은 h/m 상태를 쓰므로 서로 안 겹침.
const SIJIN_PRESETS: { label: string; h: number }[] = [
  { label: '자시', h: 0 }, { label: '축시', h: 2 }, { label: '인시', h: 4 }, { label: '묘시', h: 6 },
  { label: '진시', h: 8 }, { label: '사시', h: 10 }, { label: '오시', h: 12 }, { label: '미시', h: 14 },
  { label: '신시', h: 16 }, { label: '유시', h: 18 }, { label: '술시', h: 20 }, { label: '해시', h: 22 },
]

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

const selectClass = "flex-1 bg-gray-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white text-center focus:outline-none appearance-none"

// ✅ 수정: 숫자 직접 타이핑 방식이 "지웠다 다시 쳐야 해서 불편하다"는 피드백을 받아
// 드롭다운(select) 클릭 방식으로 전면 교체. 오차 없이 정확한 값을 그대로 고를 수 있고,
// 손가락으로 스크롤 휠을 여러 번 돌리던 예전 네이티브 <input type="time">과 달리
// 목록에서 한 번 탭하면 바로 선택되는 방식이라 빠름.
export default function TimeNumberInput({ value, onChange, exactOnly = false }: TimeNumberInputProps) {
  const readValue = (nextValue: string) => {
    const [h = '', m = ''] = nextValue.split(':')
    return { source: nextValue, h, m }
  }
  const [draft, setDraft] = useState(() => readValue(value))
  // External profile changes replace the draft; partially entered times survive our own onChange('') updates.
  if (draft.source !== value) setDraft(readValue(value))
  const { h, m } = draft

  const update = (nextH: string, nextM: string) => {
    const nextValue = nextH === '' || nextM === '' ? '' : `${nextH}:${nextM}`
    setDraft({ source: nextValue, h: nextH, m: nextM })
    onChange(nextValue)
  }
  const handleH = (v: string) => update(v, m)
  const handleM = (v: string) => update(h, v)
  const handlePreset = (presetH: number) => update(String(presetH).padStart(2, '0'), '00')
  const handleClear = () => update('', '')

  return (
    <div>
      <div className="flex items-center gap-2">
        <select aria-label="태어난 시" value={h} onChange={e => handleH(e.target.value)} className={selectClass}>
          <option value="">시</option>
          {HOURS.map(hh => <option key={hh} value={hh}>{hh}시</option>)}
        </select>
        <select aria-label="태어난 분" value={m} onChange={e => handleM(e.target.value)} className={selectClass}>
          <option value="">분</option>
          {MINUTES.map(mm => <option key={mm} value={mm}>{mm}분</option>)}
        </select>
        {(h !== '' || m !== '') && (
          <button type="button" onClick={handleClear}
            className="text-xs text-gray-600 underline flex-shrink-0">지우기</button>
        )}
      </div>
      {!exactOnly && (
        <details className="mt-2 rounded-xl border border-gray-700 px-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm text-gray-300">정확한 시각을 몰라요</summary>
          <p className="mb-2 text-sm leading-6 text-gray-400">전혀 모르면 비워두세요. 아래를 고르면 가운데 시각으로 어림해서 계산해요.</p>
          <div className="mb-2 flex flex-wrap gap-2">
            {BROAD_PRESETS.map(p => (
              <button key={p.label} type="button" onClick={() => handlePreset(p.h)}
                className="min-h-11 rounded-lg border border-gray-700 bg-gray-900 px-3 text-sm text-gray-300">{p.label} {p.range}</button>
            ))}
          </div>
          <p className="mb-2 text-sm text-gray-400">시진을 알고 있다면</p>
          <div className="mb-3 grid grid-cols-4 gap-2">
            {SIJIN_PRESETS.map(p => (
              <button key={p.label} type="button" onClick={() => handlePreset(p.h)}
                className="min-h-11 rounded-lg border border-gray-700 bg-gray-900 text-sm text-gray-300">{p.label}</button>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
