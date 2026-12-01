// ‘내 사주 핵심 3가지’: 문장은 이미 만든 풀이에서 그대로 옮기고, 근거는 계산값으로만 보여준다.
import { findTopic, topicCategory } from './topics'

const PLAIN: Record<string, string> = { 木: '나무', 火: '불', 土: '땅', 金: '금속', 水: '물' }
const ELEMENTS = ['木', '火', '土', '金', '水']
type Pillar = { stem?: string; branch?: string; stemKr?: string; branchKr?: string; stemElement?: string; branchElement?: string }
export type CoreManse = { dayPillar?: Pillar | null; hourPillar?: Pillar | null; elementCount?: Record<string, number> }
export type CoreDaeun = { startAge: number; endAge: number; startYear: number; endYear: number; current: boolean; elements: string }
export type CoreItem = { label: string; say: string; evidence: string[]; target: string; targetLabel: string }

const clean = (text: unknown) => typeof text === 'string' ? text.replace(/\\n/g, '\n').replace(/\s+/g, ' ').trim() : ''
/** 첫 문장들을 120자 안에서 그대로 옮긴다. */
export function firstWords(text: unknown, limit = 120) {
  const sentences = clean(text).match(/[^.!?]+[.!?]+/g) ?? []
  let out = ''
  for (const sentence of sentences) {
    if (out && (out + sentence).length > limit) break
    out += sentence
    if (out.length > 45) break
  }
  return out.trim()
}
export function roleElements(dayElement?: string) {
  const me = ELEMENTS.indexOf(dayElement ?? '')
  if (me < 0) return null
  const at = (step: number) => ELEMENTS[(me + step) % 5]
  return { self: at(0), talent: at(1), money: at(2), duty: at(3), learn: at(4) }
}
function eui(word: string) { return `${word} 기운` }

export function topicEvidence(intent: unknown, manse: CoreManse, daeun: CoreDaeun[] = []) {
  const roles = roleElements(manse.dayPillar?.stemElement), count = manse.elementCount ?? {}
  const n = (element: string) => count[element] ?? 0
  if (!roles) return []
  if (intent === '돈/재물') return [`나에게 돈을 뜻하는 것은 ${eui(PLAIN[roles.money])} · ${n(roles.money)}개`, `나와 같은 ${eui(PLAIN[roles.self])} · ${n(roles.self)}개`]
  if (intent === '직업/진로') return [`일과 책임을 뜻하는 ${eui(PLAIN[roles.duty])} · ${n(roles.duty)}개`, `재능과 표현을 뜻하는 ${eui(PLAIN[roles.talent])} · ${n(roles.talent)}개`]
  if (intent === '연애/결혼') return manse.dayPillar?.branch ? [`함께 사는 자리(일지)는 ${manse.dayPillar.branch}(${manse.dayPillar.branchKr ?? ''}) · ${eui(PLAIN[manse.dayPillar.branchElement ?? ''] ?? '')}`] : []
  if (intent === '인간관계') return [`나와 나란히 서는 ${eui(PLAIN[roles.self])} · ${n(roles.self)}개`, `나를 돕는 ${eui(PLAIN[roles.learn])} · ${n(roles.learn)}개`]
  if (intent === '건강') return balance(count)
  const now = daeun.find(item => item.current)
  return now ? [`지금 10년 구간은 ${now.startAge}~${now.endAge}세 · ${now.elements} 기운`] : balance(count)
}
function balance(count: Record<string, number>) {
  const rows = ELEMENTS.map(element => [PLAIN[element], count[element] ?? 0] as const)
  const most = Math.max(...rows.map(row => row[1])), none = rows.filter(row => row[1] === 0).map(row => row[0])
  return [`가장 많은 것은 ${rows.filter(row => row[1] === most).map(row => row[0]).join('·')} 기운 · ${most}개`, none.length ? `보이지 않는 것은 ${none.join('·')} 기운` : '다섯 기운이 모두 있어요']
}

export function buildCore({ titles, strategy, personal, intent, maritalStatus, manse, daeun = [] }: {
  titles: { id?: string; category?: string; content?: string }[]; strategy?: { overview?: string } | null
  personal?: { answer?: string } | null; intent?: unknown; maritalStatus?: unknown; manse: CoreManse; daeun?: CoreDaeun[]
}): CoreItem[] {
  const by = (category?: string) => category ? titles.find(item => item.category === category) : undefined
  const count = manse.elementCount ?? {}
  const note = manse.hourPillar ? [] : ['태어난 시각을 몰라 여섯 글자로 셌어요']
  const items: CoreItem[] = []
  const self = by('성격') ?? titles[0]
  const selfSay = firstWords(strategy?.overview) || firstWords(self?.content)
  const day = manse.dayPillar
  if (selfSay) items.push({
    label: '타고난 나', say: selfSay,
    evidence: [...(day?.stem ? [`나를 나타내는 글자는 ${day.stem}(${day.stemKr ?? ''}) · ${PLAIN[day.stemElement ?? ''] ?? ''} 기운`] : []), ...balance(count), ...note],
    target: self?.id ? `reading-title-${self.id}` : 'reading-origin', targetLabel: `${self?.category ?? '첫 번째'} 편 읽기`,
  })
  const topic = findTopic(intent), topicCard = by(topicCategory(intent, maritalStatus))
  const answered = firstWords(personal?.answer)
  const topicSay = answered || firstWords(topicCard?.content)
  if (topic && topicSay) items.push({
    label: answered ? '내 질문에 대한 답' : `내가 고른 고민 · ${topic.label}`, say: topicSay, evidence: topicEvidence(intent, manse, daeun),
    target: answered ? 'reading-personal' : `reading-title-${topicCard?.id}`, targetLabel: answered ? '답변 전체 읽기' : `${topicCard?.category} 편 읽기`,
  })
  const time = by('대운') ?? by('올해 총운'), now = daeun.findIndex(item => item.current)
  const timeSay = firstWords(time?.content)
  if (timeSay) items.push({
    label: '지금 시기', say: timeSay,
    evidence: now < 0 ? [] : [
      `지금 10년: ${daeun[now].startAge}~${daeun[now].endAge}세(${daeun[now].startYear}~${daeun[now].endYear}년) · ${daeun[now].elements} 기운`,
      ...(daeun[now + 1] ? [`다음 10년: ${daeun[now + 1].startAge}~${daeun[now + 1].endAge}세 · ${daeun[now + 1].elements} 기운`] : []),
      manse.hourPillar ? '나이는 세는나이예요' : '나이는 세는나이이고, 시각을 몰라 정오로 어림했어요',
    ],
    target: `reading-title-${time?.id}`, targetLabel: `${time?.category} 편 읽기`,
  })
  return items
}
