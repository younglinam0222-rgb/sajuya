import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
registerHooks({ resolve: (specifier, context, next) => next(/^\.\/[\w-]+$/.test(specifier) && context.parentURL?.includes('/lib/') ? specifier + '.ts' : specifier, context) })
const { birthProblem, readTime, timeValue } = await import('../lib/birth-input.ts')
const { TOPICS, topicCategory } = await import('../lib/topics.ts')
const { buildCore, firstWords, topicEvidence } = await import('../lib/reading-core.ts')
const { contradictions, hardProblems } = await import('../lib/reading-quality.ts')
const { previewBirth } = await import('../lib/reading-preview.ts')
const { daeunFacts } = await import('../lib/reading-facts.ts')
const { GUIDE_LINES } = await import('../lib/guide-lines.ts')

// 입력 오류가 결과로 이어지지 않는다.
const ok = { name: '홍길동', year: '1986', month: '4', day: '19', gender: 'male', calType: 'solar', time: { h: '09', m: '35', unknown: false } }
assert.equal(birthProblem(ok), '')
assert.equal(birthProblem({ ...ok, time: { h: '', m: '', unknown: true } }), '')
for (const [patch, part] of [[{ name: ' ' }, '이름'], [{ day: '' }, '모두'], [{ month: '2', day: '30' }, '없는 날짜'], [{ year: '1990', month: '2', day: '29' }, '없는 날짜'],
  [{ time: { h: '09', m: '', unknown: false } }, '시와 분'], [{ time: { h: '', m: '30', unknown: false } }, '시와 분'], [{ time: { h: '', m: '', unknown: false } }, '시각'], [{ gender: '' }, '성별']])
  assert.match(birthProblem({ ...ok, ...patch }), new RegExp(part))
assert.equal(timeValue({ h: '09', m: '', unknown: false }), ''); assert.equal(timeValue({ h: '09', m: '35', unknown: true }), ''); assert.equal(timeValue(ok.time), '09:35')
assert.deepEqual(readTime('9:35'), { h: '09', m: '35', unknown: false }); assert.deepEqual(readTime('', true), { h: '', m: '', unknown: true })
assert.throws(() => previewBirth({ ...ok, calType: 'lunar', year: 1986, month: 1, day: 30 })) // 1986년 음력 1월은 29일까지

// 고민마다 반영되는 편이 하나씩 있고, 근거가 나온다.
const made = previewBirth({ ...ok, hour: '09:35' })
assert.equal(made.manse.dayPillar.stem, '癸')
const daeun = daeunFacts(1986, 4, 19, '09:35', 'male', 2026)
for (const topic of TOPICS) { assert.ok(topicCategory(topic.id)); assert.ok(topicEvidence(topic.id, made.manse, daeun).length, topic.id); assert.ok(topic.examples.length) }
assert.equal(topicCategory('연애/결혼', '기혼'), '결혼운'); assert.equal(topicCategory('연애/결혼', '연애중'), '애정운'); assert.equal(topicCategory('없는 주제'), undefined)
assert.match(topicEvidence('돈/재물', made.manse)[0], /불 기운 · 4개/)

// 핵심 3가지: 문장은 풀이에서 그대로, 근거는 계산값
const titles = [{ id: '1', category: '성격', content: '성격 첫 문장이야.' }, { id: '2', category: '재물운', content: '돈은 이렇게 봐. 둘째 문장이야.' }, { id: '7', category: '대운', content: '지금은 36~45세 구간이야.' }]
let core = buildCore({ titles, strategy: { overview: '큰 그림이야.' }, intent: '돈/재물', manse: made.manse, daeun })
assert.equal(core.length, 3); assert.equal(core[0].say, '큰 그림이야.'); assert.ok(titles[1].content.startsWith(core[1].say)); assert.equal(core[1].target, 'reading-title-2')
assert.match(core[2].evidence[0], /36~45세/); assert.match(core[0].evidence.join(), /癸.*물 기운.*불.*4개.*금속/)
core = buildCore({ titles, personal: { answer: '질문에 대한 답이야.' }, intent: '돈/재물', manse: made.manse, daeun })
assert.equal(core[1].label, '내 질문에 대한 답'); assert.equal(core[1].target, 'reading-personal')
core = buildCore({ titles, intent: '', manse: { ...made.manse, hourPillar: null }, daeun: [] }) // 예전 결과·시각 모름
assert.equal(core.length, 2); assert.match(core[0].evidence.join(), /여섯 글자/)
assert.equal(firstWords('끝이 없는 글'), '')

// 계산과 다른 10년 구간과 예전 풀이의 어긋남을 찾는다.
const facts = { animals: ['호랑이'], birthYears: [1986], hasPartner: false, elementCount: made.manse.elementCount, userText: '', tenYears: daeun.map(row => [row.startAge, row.endAge]) }
assert.deepEqual(hardProblems('지금은 36~45세 구간이야.', facts), []); assert.match(hardProblems('지금은 35~44세 구간이야.', facts).join(), /10년 구간/)
assert.deepEqual(hardProblems('30세~50세에는 천천히 가.', facts), [])
assert.equal(contradictions(['1990년생 말띠 애인이야', '불 기운 3개야.'], facts).length, 3); assert.deepEqual(contradictions(['불 기운 4개야.', '끊긴 글'], facts), [])
for (const lines of Object.values(GUIDE_LINES)) assert.ok(!/상위|억|반드시|마감|할인/.test(JSON.stringify(lines)))
console.log('flow: ok')
