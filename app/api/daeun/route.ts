import { generationDate, guardedGeneration } from '@/lib/generation-guard'
import { productStatus } from '@/lib/product-trial'
import { NextRequest, NextResponse } from 'next/server'
import { askJson, wireResponse } from '@/lib/product-ai'
import { chartPrompt, daeunChart, daeunTable } from '@/lib/product-facts'
import { characterVoice } from '@/lib/product-voice'

export function GET(req: NextRequest) { return productStatus(req, 'daeun') }

/** 대운: 서버가 원국과 10년 대운 표를 계산하고, AI는 그 표 안에서만 풀이한다. */
async function generate(req: NextRequest) {
  try {
    const input = await req.json()
    const today = generationDate()
    const chart = daeunChart(input, today.year)
    const current = chart.rows[chart.now]
    const age = today.year - chart.solar.year + 1
    const hourNote = chart.hour ? '' : '\n태어난 시각을 몰라 시주를 빼고, 대운 시작 나이는 정오 기준 어림값이다. 이 점을 결과에 한 번 짧게 밝혀라.'

    const prompt = `대운(10년 단위 큰 흐름) 풀이를 해줘.

상담자: ${input.name} · ${input.gender === 'female' ? '여성' : '남성'} · ${today.year}년 기준 세는나이 ${age}세
${chartPrompt(chart.manse)}

[10년 대운 표 — 서버 계산값(세는나이). 반드시 이 표만 근거로 쓰고, 표에 없는 대운이나 나이·연도를 만들지 마라]
${daeunTable(chart.rows)}
지금 대운: ${current ? `${current.startAge}~${current.endAge}세(${current.startYear}~${current.endYear}년) ${current.ganzhi}, ${current.elements} 기운` : '표 범위 밖'}${hourNote}

규칙
- 지금 대운이 원국의 일간(나)과 어떤 관계인지(돕는지·누르는지·기운을 빼는지)를 오행으로 풀어 설명해라.
- 다음 대운으로 넘어가는 연도는 표의 연도 그대로 써라.
- 사건을 단정하지 말고 "~할 가능성이 높아", "~일 수 있어"처럼 말해라. 질병 진단, 투자 수익, 합격·이별 확정 표현 금지.
- 숫자 점수, "상위 몇 %", 재산 금액을 만들지 마라.

반드시 아래 JSON 형식으로만 반환. 마크다운 코드블록 금지.
{
  "current": "지금 대운 풀이 (4~5문장, 표의 지금 대운 간지·나이·연도를 그대로 인용)",
  "next10": "다음 대운으로 넘어가며 달라지는 점 (3~4문장, 표의 다음 구간 연도 인용)",
  "career": "일·재물 흐름 (3~4문장)",
  "love": "인연·관계 흐름 (3~4문장)",
  "health": "몸과 생활 리듬 (2~3문장, 진단하지 말고 생활 습관 위주)",
  "warning": "이 대운에서 조심할 것 (2~3문장)",
  "advice": "핵심 조언 (2문장)"
}`

    const result = await askJson('daeun', `${characterVoice(input.characterId, 'sinRyeong')} 너는 사주명리의 대운을 풀이한다. 주어진 계산값만 근거로 쓰고, 반드시 JSON만 출력한다.`, prompt,
      ['current', 'next10', 'career', 'love', 'health', 'warning', 'advice'], req.signal)
    return wireResponse({ ...chart.manse, daeun: chart.rows, currentDaeun: chart.now, readingDate: today.iso, solar: chart.solar }, result)
  } catch (e) {
    console.error('[daeun]', e instanceof Error ? e.message : 'error')
    return NextResponse.json({ error: '서버 오류' }, { status: 500 })
  }
}

export const POST = guardedGeneration('daeun', generate)
export const maxDuration = 300
