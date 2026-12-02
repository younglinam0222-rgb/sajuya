import assert from 'node:assert/strict'
import { normalizePartner, partnerFacts, partnerPrompt, daeunFacts, rolePrompt } from '../lib/reading-facts.ts'
import { hardProblems, softProblems, endsCompletely, duplicateTitles } from '../lib/reading-quality.ts'
import { hasElapsedPeriodFutureClaim, readingTimeContext } from '../lib/readingTime.ts'

// ── 상대방 정보 세 경우 ─────────────────────────────
const filled = { entered: true, name: '', year: '1990', month: '1', day: '1', hour: '', gender: 'male' }
// ① 실제로 입력한 경우: 그대로 사용한다.
assert.deepEqual(normalizePartner(filled), { name: '', year: 1990, month: 1, day: 1, hour: '', gender: 'male' })
// ② 칸을 열었지만 바꾸지 않은 경우(이전 화면의 기본값 전송 포함): 쓰지 않는다.
assert.equal(normalizePartner({ name: '', year: '1990', month: '1', day: '1', hour: '', gender: 'male' }), undefined)
assert.equal(normalizePartner({ entered: true, name: '', year: '', month: '', day: '', hour: '', gender: 'male' }), undefined)
// ③ 칸을 쓰지 않은 경우
assert.equal(normalizePartner(undefined), undefined)
assert.match(partnerPrompt(undefined), /입력되지 않음/)
// 일부만 입력하거나 없는 날짜
for (const bad of [{ day: '' }, { month: '13' }, { month: '2', day: '30' }, { year: '1800' }, { hour: '25:00' }, { gender: 'x' }])
  assert.throws(() => normalizePartner({ ...filled, ...bad }))

// 상대방의 띠는 입춘 기준으로 서버가 계산한다.
assert.equal(partnerFacts(normalizePartner(filled)).animal, '뱀')
assert.equal(partnerFacts(normalizePartner({ ...filled, month: '3' })).animal, '말')
assert.match(partnerPrompt(normalizePartner(filled)), /뱀띠/)

// ── 10년 흐름 ───────────────────────────────────────
const hong = daeunFacts(1986, 4, 19, '09:35', 'male', 2026)
assert.equal(hong.find(row => row.current).ganzhi, '丙申')
assert.equal(hong[hong.findIndex(row => row.current) + 1].ganzhi, '丁酉')
assert.equal(daeunFacts(1991, 8, 24, '14:20', 'female', 2026).find(row => row.current).ganzhi, '庚子')
// 계수 일간에게 돈의 기운은 불(4개)이다. 금속이 아니다.
const pillars = [{ stemIdx: 2, branchIdx: 2 }, { stemIdx: 8, branchIdx: 4 }, { stemIdx: 9, branchIdx: 5 }, { stemIdx: 3, branchIdx: 5 }]
assert.match(rolePrompt(9, pillars), /돈과 현실\(재성\): 불 기운 4개/)
assert.match(rolePrompt(9, pillars), /배움과 도움\(인성\): 금속 기운 0개/)

// ── 실제로 발견된 잘못된 문장들 ─────────────────────
const facts = { animals: ['양'], birthYears: [1991], hasPartner: false, userText: '지금 만나는 사람과 결혼해도 될까요? 프리랜서', elementCount: { 木: 2, 火: 2, 土: 2, 金: 2, 水: 0 } }
const has = (text, part) => assert.ok(hardProblems(text, facts).some(p => p.includes(part)), `${part}: ${text}`)
has('위장으로 직행하는 타입이라고. 그러니까', '문장 끊김')
has('1990년생 말띠 남자친구는 느려.', '띠')
has('상대방은 1990년 1월 1일생. 겨울 태생이야.', '출생 연도')
has('프리랜서 3년차인데 왜 불안할까.', '경력')
has('양인살 기운이 있어서 그래.', '신살')
has('불 기운 4개나 있어.', '오행')
assert.deepEqual(hardProblems('양띠답게 부드러워. 불 기운 2개, 물 기운은 하나도 없어.\n\n⚠️ 조심할 것들: 하루 쉬어.', facts), [])
assert.deepEqual(hardProblems('1991년생인 너는 프리랜서로 잘 맞아.', facts), [])
assert.ok(hardProblems('3년차라며.', { ...facts, userText: '프리랜서 3년차예요' }).length === 0)
for (const ok of ['그런 모양인데 괜찮아.', '하얀 도화지 같아.', '열 살, 10년 차이가 나도 괜찮아.'])
  assert.deepEqual(hardProblems(ok, facts), [], ok)
assert.ok(softProblems('천천히 돌아오는 타이밍이에요. 잘했어.').includes('존댓말 섞임'))
assert.ok(!softProblems('"고마워요"라고 말해봐.').includes('존댓말 섞임'))
assert.ok(softProblems('봐봐. 솔직히 말해. 봐봐. 솔직히. 이거 하나만.').includes('같은 말버릇 반복'))
assert.ok(endsCompletely('좋아 ✨') && endsCompletely('끝.') && !endsCompletely('그러니까'))
assert.ok(duplicateTitles([{ title: '돈이 새' }, { title: '돈이 새!' }]))
// 지난 기간을 미래처럼 말하지 않는다.
const asked = readingTimeContext(new Date('2026-11-28T03:00:00Z'))
assert.ok(hasElapsedPeriodFutureClaim('2026년 상반기에 기회가 올 것이다.', asked))
assert.ok(!hasElapsedPeriodFutureClaim('2027년 상반기에 기회가 올 수 있어.', asked))
console.log('reading-quality: ok')
