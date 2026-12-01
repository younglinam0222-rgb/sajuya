// 서버가 계산한 사실만 AI에 전달하기 위한 모듈. 여기에 없는 사실은 풀이에 쓰지 않게 한다.
import LunarJS from 'lunar-javascript'

const STEMS = '甲乙丙丁戊己庚辛壬癸'
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥'
const STEM_ELEMENT = '木木火火土土金金水水'
const BRANCH_ELEMENT = '水土木木土火火土金金土水'
export const ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지']
const ELEMENTS = ['木', '火', '土', '金', '水']
const PLAIN: Record<string, string> = { 木: '나무', 火: '불', 土: '땅', 金: '금속', 水: '물' }

export type PartnerInput = { name: string; year: number; month: number; day: number; hour: string; gender: 'male' | 'female' }

/**
 * 상대방 정보는 이용자가 직접 입력했다고 표시한 경우(entered)에만 사용한다.
 * 날짜가 모두 비어 있으면 상대방 정보 없음, 일부만 있으면 오류다.
 */
export function normalizePartner(value: unknown): PartnerInput | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const raw = value as Record<string, unknown>
  if (raw.entered !== true) return undefined
  const parts = [raw.year, raw.month, raw.day].map(part => String(part ?? '').trim())
  if (parts.every(part => !part)) return undefined
  const [year, month, day] = parts.map(Number)
  const real = new Date(Date.UTC(year, month - 1, day))
  if (parts.some(part => !/^\d{1,4}$/.test(part)) || year < 1900 || year > new Date().getFullYear() ||
      real.getUTCFullYear() !== year || real.getUTCMonth() !== month - 1 || real.getUTCDate() !== day)
    throw new Error('partner date')
  const hour = typeof raw.hour === 'string' ? raw.hour.trim() : ''
  if (hour && !/^([01]?\d|2[0-3])(:[0-5]\d)?$/.test(hour)) throw new Error('partner hour')
  if (raw.gender !== 'male' && raw.gender !== 'female') throw new Error('partner gender')
  return { name: typeof raw.name === 'string' ? raw.name.trim().slice(0, 40) : '', year, month, day, hour, gender: raw.gender }
}

export function partnerFacts(partner: PartnerInput) {
  const lunar = LunarJS.Solar.fromYmd(partner.year, partner.month, partner.day).getLunar()
  const pillars: string[] = [lunar.getYearInGanZhiByLiChun(), lunar.getMonthInGanZhi(), lunar.getDayInGanZhi()]
  const count: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 }
  for (const pillar of pillars) {
    count[STEM_ELEMENT[STEMS.indexOf(pillar[0])]]++
    count[BRANCH_ELEMENT[BRANCHES.indexOf(pillar[1])]]++
  }
  return { pillars, animal: ANIMALS[BRANCHES.indexOf(pillars[0][1])], dayElement: STEM_ELEMENT[STEMS.indexOf(pillars[2][0])], count }
}

export function partnerPrompt(partner?: PartnerInput) {
  if (!partner) return `
[상대방 정보] 입력되지 않음.
상대방의 이름·생년월일·띠·계절·오행·성격·속마음을 절대 만들어내지 마라. 관계 이야기는 이 사람의 성향과 이 사람이 할 수 있는 행동으로만 써라.`
  const f = partnerFacts(partner)
  return `
[상대방 정보 — 서버 계산값, 이것만 사실로 쓸 것]
${partner.name || '이름 미상'} / ${partner.year}년 ${partner.month}월 ${partner.day}일생(양력) / ${partner.gender === 'male' ? '남성' : '여성'} / ${f.animal}띠
핵심 기운: ${PLAIN[f.dayElement]} / 기운 개수(시주 제외): ${ELEMENTS.map(e => `${PLAIN[e]} ${f.count[e]}`).join(', ')}
모든 편에서 상대방의 띠와 기운을 위와 똑같이 말해라. 상대방의 속마음·과거·직업은 알 수 없으니 단정하지 마라.`
}

type PillarLike = { stemIdx: number; branchIdx: number } | null
/** 일간을 기준으로 어떤 기운이 돈·일·배움에 해당하는지 쉬운 말로 알려준다. */
export function rolePrompt(dayStemIdx: number, pillars: PillarLike[]) {
  const me = ELEMENTS.indexOf(STEM_ELEMENT[dayStemIdx])
  const roles = [
    ['나와 동료(비겁)', me], ['표현과 재능(식상)', (me + 1) % 5], ['돈과 현실(재성)', (me + 2) % 5],
    ['일과 책임(관성)', (me + 3) % 5], ['배움과 도움(인성)', (me + 4) % 5],
  ] as const
  const counts: Record<string, number> = {}
  pillars.forEach(pillar => {
    if (!pillar) return
    counts[STEM_ELEMENT[pillar.stemIdx]] = (counts[STEM_ELEMENT[pillar.stemIdx]] ?? 0) + 1
    counts[BRANCH_ELEMENT[pillar.branchIdx]] = (counts[BRANCH_ELEMENT[pillar.branchIdx]] ?? 0) + 1
  })
  return `[이 사람에게 각 기운의 역할 — 여덟 글자 전체 개수, 이 짝을 바꾸지 말 것]
${roles.map(([name, element]) => `${name}: ${PLAIN[ELEMENTS[element]]} 기운 ${counts[ELEMENTS[element]] ?? 0}개`).join(' / ')}
돈 이야기는 "돈과 현실" 기운을, 일 이야기는 "일과 책임" 기운을 근거로 써라.`
}

export function daeunFacts(year: number, month: number, day: number, hourMinute: string, gender: string, currentYear: number) {
  const [h, m] = /^\d/.test(hourMinute) ? hourMinute.split(':').map(Number) : [12, 0]
  const eight = LunarJS.Solar.fromYmdHms(year, month, day, h || 0, m || 0, 0).getLunar().getEightChar()
  const rows = eight.getYun(gender === 'male' ? 1 : 0).getDaYun(9)
  return rows.filter(row => row.getGanZhi()).map(row => ({
    ganzhi: row.getGanZhi(), startAge: row.getStartAge(), endAge: row.getEndAge(),
    startYear: row.getStartYear(), endYear: row.getEndYear(),
    current: row.getStartYear() <= currentYear && currentYear <= row.getEndYear(),
    elements: PLAIN[STEM_ELEMENT[STEMS.indexOf(row.getGanZhi()[0])]] + '·' + PLAIN[BRANCH_ELEMENT[BRANCHES.indexOf(row.getGanZhi()[1])]],
  }))
}

export function daeunPrompt(rows: ReturnType<typeof daeunFacts>) {
  const now = rows.findIndex(row => row.current)
  const near = rows.slice(Math.max(0, now), Math.max(0, now) + 3)
  if (!near.length) return ''
  return `[10년 큰 흐름 — 서버 계산값(세는나이, 태어난 시각을 모르면 정오 기준 어림값)]
${near.map(row => `${row.startAge}~${row.endAge}세(${row.startYear}~${row.endYear}년): ${row.elements} 기운${row.current ? ' ← 지금' : ''}`).join(' / ')}
전성기나 10년 흐름을 말할 때는 반드시 이 구간을 근거로 쓰고, 여기에 없는 구간은 만들지 마라.`
}
