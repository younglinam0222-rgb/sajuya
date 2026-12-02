// 풀이를 저장·공개하기 전에 확인하는 순수 검사 함수.
export type QualityFacts = {
  animals: string[]              // 본인과 (입력된) 상대방의 띠
  birthYears: number[]           // 본인과 (입력된) 상대방의 출생 연도
  hasPartner: boolean
  elementCount: Record<string, number>
  tenYears?: number[][]          // 서버가 계산한 10년 구간(세는나이)
  userText: string               // 이용자가 직접 쓴 질문·직업
}

const ANIMAL = /(호랑이|원숭이|토끼|돼지|쥐|소|용|뱀|말|양|닭|개)\s?띠/g
const SINSAL = /(양인|도화|역마|화개|백호|괴강|원진|귀문관?|홍염|고란)\s?살|천을귀인|천덕귀인|월덕귀인/
const ELEMENT: Record<string, string> = { 나무: '木', 불: '火', 땅: '土', 흙: '土', 금속: '金', 쇠: '金', 물: '水' }
const COUNT = /(나무|불|땅|흙|금속|쇠|물)\s?기운[이은는도가]?\s?(?:무려\s?|딱\s?)?(\d)\s?개/g

/** 문장이 중간에 끊기지 않았는지 확인한다. */
export function endsCompletely(text: unknown): boolean {
  if (typeof text !== 'string') return false
  const end = text.trim().replace(/[\s*_]+$/, '')
  return /[.!?。…~)\]"'”’』」]$/.test(end) || /\p{Extended_Pictographic}️?$/u.test(end)
}

/** 반드시 다시 만들어야 하는 문제 */
export function hardProblems(text: string, facts: QualityFacts): string[] {
  const problems: string[] = []
  if (!endsCompletely(text)) problems.push('문장 끊김')
  for (const match of text.matchAll(ANIMAL))
    if (!facts.animals.includes(match[1])) problems.push(`계산과 다른 띠(${match[1]}띠)`)
  for (const match of text.matchAll(/((?:19|20)\d{2})년\s?(?:\d{1,2}월\s?(?:\d{1,2}일\s?)?)?생/g))
    if (!facts.birthYears.includes(Number(match[1]))) problems.push(`입력하지 않은 출생 연도(${match[1]})`)
  for (const match of text.matchAll(/(\d{1,2})\s?년\s?차(?!이)/g))
    if (!facts.userText.includes(match[0]) && !new RegExp(`${match[1]}\\s?년`).test(facts.userText)) problems.push(`입력하지 않은 경력(${match[0]})`)
  if (SINSAL.test(text) && !SINSAL.test(facts.userText)) problems.push('계산하지 않은 신살')
  if (!facts.hasPartner) for (const match of text.matchAll(COUNT))
    if (facts.elementCount[ELEMENT[match[1]]] !== Number(match[2])) problems.push(`오행 개수 불일치(${match[0]})`)
  if (facts.tenYears) for (const match of text.matchAll(/(\d{1,2})\s?세?\s?[~∼〜-]\s?(\d{1,2})\s?세/g))
    if (Number(match[2]) - Number(match[1]) === 9 && !facts.tenYears.some(([from, to]) => from === Number(match[1]) && to === Number(match[2]))) problems.push(`계산과 다른 10년 구간(${match[0]})`)
  if (/(반드시|틀림없이|100%)\s?(?:이혼|이별|사고|암|죽|파산|합격|당첨)/.test(text)) problems.push('미래 단정')
  if (/(암|당뇨|고혈압|우울증|심근경색|뇌졸중)(?:에 걸|이 온|이 생|입니다|이야)/.test(text)) problems.push('질병 단정')
  return [...new Set(problems)]
}

/** 한 번 다시 써 보되, 끝까지 남으면 통과시키는 문제 */
export function softProblems(text: string): string[] {
  const plain = text.replace(/["“'‘][^"”'’\n]{0,120}["”'’]/g, '')
  const problems: string[] = []
  if (/(?:에요|예요|습니다|세요)(?=[.!?\s]|$)/.test(plain)) problems.push('존댓말 섞임')
  const stock = ['봐봐', '솔직히', '이거 하나만', '게 아니라'].reduce((sum, word) => sum + plain.split(word).length - 1, 0)
  if (stock > 4) problems.push('같은 말버릇 반복')
  return problems
}

/** 12편 전체에서 되풀이된 제목을 찾는다. */
export function duplicateTitles(titles: { title?: unknown }[]): boolean {
  const keys = titles.map(item => String(item.title ?? '').replace(/[^가-힣a-z0-9]/gi, ''))
  return new Set(keys).size !== keys.length
}

/** 예전에 저장된 풀이에서 지금 계산값과 어긋나는 문장을 찾는다. */
export function contradictions(texts: unknown[], facts: QualityFacts): string[] {
  const found = texts.flatMap(text => typeof text === 'string' ? hardProblems(`${text.trim()}.`, facts) : [])
  return [...new Set(found.filter(item => /^(계산과 다른|입력하지 않은 출생|오행 개수|계산하지 않은 신살)/.test(item)))]
}
