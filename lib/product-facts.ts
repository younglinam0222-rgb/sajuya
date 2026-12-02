// 대운·연도별·궁합·택일에 넘기는 서버 계산값. AI는 이 값만 근거로 쓴다.
import { calcManse, type ManseResult, type Pillar } from './sajuCalc'
import { birthSolarDate } from './manse-facts'
import { daeunFacts } from './reading-facts'
import { KOREA_REGIONS } from './solarTime'

const ELEMENT_KR: Record<string, string> = { 木: '나무', 火: '불', 土: '땅', 金: '금속', 水: '물' }
export type BirthIn = { name?: unknown; year: unknown; month: unknown; day: unknown; calType?: unknown; hour?: unknown; gender?: unknown; birthPlace?: unknown }

/** 입력 → 양력 생일, 만세력, 성별 */
export function birthChart(input: BirthIn) {
  const solar = birthSolarDate(Number(input.year), Number(input.month), Number(input.day), String(input.calType ?? 'solar'))
  const hour = typeof input.hour === 'string' && /^\d{1,2}:\d{2}$/.test(input.hour) ? input.hour : ''
  const longitude = KOREA_REGIONS.find(region => region.name === input.birthPlace)?.longitude
  const manse = calcManse(solar.year, solar.month, solar.day, hour, longitude)
  return { solar, hour, manse, gender: input.gender === 'female' ? 'female' : 'male' as const }
}

const pillarText = (label: string, p: Pillar | null) => p ? `${label} ${p.stem}${p.branch}(${p.stemKr}${p.branchKr}, ${ELEMENT_KR[p.stemElement]}·${ELEMENT_KR[p.branchElement]})` : `${label} 모름(태어난 시각 미상)`
export function chartPrompt(m: ManseResult) {
  const count = Object.entries(m.elementCount).map(([k, v]) => `${ELEMENT_KR[k]} ${v}`).join(', ')
  return `[사주 원국 — 서버 만세력 계산값]
${[pillarText('연주', m.yearPillar), pillarText('월주', m.monthPillar), pillarText('일주', m.dayPillar), pillarText('시주', m.hourPillar)].join(' / ')}
일간(나): ${m.dayPillar.stem}(${m.dayPillar.stemKr}, ${ELEMENT_KR[m.dayPillar.stemElement]}) · 띠: ${m.animal}띠(입춘 기준) · 오행 개수: ${count}`
}

/** 대운: 원국 + 서버가 계산한 10년 대운 표 */
export function daeunChart(input: BirthIn, currentYear: number) {
  const chart = birthChart(input)
  const rows = daeunFacts(chart.solar.year, chart.solar.month, chart.solar.day, chart.hour, chart.gender, currentYear)
  const now = rows.findIndex(row => row.current)
  return { ...chart, rows, now }
}
export function daeunTable(rows: ReturnType<typeof daeunFacts>) {
  return rows.map(row => `${row.startAge}~${row.endAge}세(${row.startYear}~${row.endYear}년) ${row.ganzhi} ${row.elements}${row.current ? ' ← 지금' : ''}`).join('\n')
}
