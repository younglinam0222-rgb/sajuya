import { guardedGeneration, recordUsage } from '@/lib/generation-guard'
import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { randomUUID } from 'crypto'
import { readingTimeContext, temporalInstructions, hasElapsedPeriodFutureClaim } from '@/lib/readingTime'
import { CHARACTERS } from '@/lib/characters'
import { correctToTrueSolarTime } from '@/lib/solarTime'
import {stemRelationship,branchRelationship,birthSolarDate} from '@/lib/manse-facts'
import { GROUP_IDS, LAST_GROUP_INDEX } from '@/lib/sajuContract'
import { normalizePartner, partnerFacts, partnerPrompt, rolePrompt, daeunFacts, daeunPrompt } from '@/lib/reading-facts'
import { findTopic, topicCategory } from '@/lib/topics'
import { hardProblems, softProblems, endsCompletely, type QualityFacts } from '@/lib/reading-quality'
import { sanitizeJudgmentTitles, sanitizeStrategy, sanitizeText } from '@/lib/sajuSanitize'
import { requireContentNotice } from '@/lib/contentNoticeGuard'
import LunarJS from 'lunar-javascript'

// ✅ 수정(재발): 120초로도 부족해서 타임아웃 발생 (Vercel Runtime Timeout Error, 504)
// 결혼상태 반영 등 프롬프트 지시사항이 늘어나며 Claude 생성 시간이 길어짐 → 300초로 상향
export const maxDuration = 300
export const runtime = 'nodejs'

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
  maxRetries: 0,
})

function publicErrorMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (!msg || msg.length > 180) return '분석 중 오류가 발생했습니다. 다시 시도해주세요.'
  if (/api[_-]?key|sk-ant|bearer|secret|authorization/i.test(msg)) {
    return '분석 서버 설정 오류가 났어요. 다시 시도해주세요.'
  }
  return msg
}

function sseFailure(message: string, requestId?: string, manse?: unknown) {
  const encoder = new TextEncoder()
  const errorStream = new ReadableStream({
    start(controller) {
      const send = (event: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ ...event, requestId: requestId ?? null })}\n\n`))
      }
      if (manse) send({ type: 'manse', data: manse })
      send({ type: 'error', part: 'fatal', message, retryable: false, code: 'fatal' })
      controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      controller.close()
    },
  })
  return new NextResponse(errorStream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}

// ─── 만세력 계산 ───────────────────────────────────
const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸']
const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥']
const STEM_KR = ['갑','을','병','정','무','기','경','신','임','계']
const BRANCH_KR = ['자','축','인','묘','진','사','오','미','신','유','술','해']
const STEM_ELEMENT = ['木','木','火','火','土','土','金','金','水','水']
const BRANCH_ELEMENT = ['水','土','木','木','土','火','火','土','金','金','土','水']
const ANIMALS = ['쥐','소','호랑이','토끼','용','뱀','말','양','원숭이','닭','개','돼지']
function getSipsin(dayStemIdx: number, targetStemIdx: number) {
  return stemRelationship(dayStemIdx,targetStemIdx)
}
function getSipsinBranch(dayStemIdx: number, branchIdx: number) {
  return branchRelationship(dayStemIdx,branchIdx)
}
function calcYearPillar(year: number, month: number, day: number) {
  // ✅ 수정: 입춘(立春) 기준 반영 안 하던 버그 — 1월~2월 초(입춘 전) 출생자는
  // 연주가 한 해 밀려서 잘못 나오고 있었음. lunar-javascript의 입춘 기준 계산으로 교체.
  const lunar = LunarJS.Solar.fromYmd(year, month, day).getLunar()
  return ganZhiToPillar(lunar.getYearInGanZhiByLiChun())
}
// ✅ 수정: 심각한 버그 발견 — 기존 월주/일주 계산이 자체 수식으로 짜여있었는데
// 실제 검증(경쟁사 만세력 + 이미 설치돼있던 검증된 lunar-javascript 라이브러리 대조)
// 결과 둘 다 틀린 것으로 확인됨. 월주는 절기(節氣) 경계를 반영 안 했고, 일주는 기준일
// 계산이 어긋나 있었음. 자체 수식 대신 lunar-javascript로 전면 교체.
function ganZhiToPillar(ganzhi: string) {
  const stemChar = ganzhi[0], branchChar = ganzhi[1]
  const si = STEMS.indexOf(stemChar), bi = BRANCHES.indexOf(branchChar)
  return { stem: stemChar, branch: branchChar, stemKr: STEM_KR[si], branchKr: BRANCH_KR[bi], stemElement: STEM_ELEMENT[si], branchElement: BRANCH_ELEMENT[bi], stemIdx: si, branchIdx: bi }
}
function calcMonthPillar(year: number, month: number, day: number) {
  const lunar = LunarJS.Solar.fromYmd(year, month, day).getLunar()
  return ganZhiToPillar(lunar.getMonthInGanZhi())
}
function calcDayPillar(year: number, month: number, day: number) {
  const lunar = LunarJS.Solar.fromYmd(year, month, day).getLunar()
  return ganZhiToPillar(lunar.getDayInGanZhi())
}
function calcHourPillar(year: number, month: number, day: number, h: number, m: number) {
  const lunar = LunarJS.Solar.fromYmdHms(year, month, day, h, m, 0).getLunar()
  return ganZhiToPillar(lunar.getTimeInGanZhi())
}
const HOUR_NAMES: Record<number, string> = {
  23:'자시(子時)', 0:'자시(子時)', 1:'축시(丑時)', 2:'축시(丑時)',
  3:'인시(寅時)', 4:'인시(寅時)', 5:'묘시(卯時)', 6:'묘시(卯時)',
  7:'진시(辰時)', 8:'진시(辰時)', 9:'사시(巳時)', 10:'사시(巳時)',
  11:'오시(午時)', 12:'오시(午時)', 13:'미시(未時)', 14:'미시(未時)',
  15:'신시(申時)', 16:'신시(申時)', 17:'유시(酉時)', 18:'유시(酉時)',
  19:'술시(戌時)', 20:'술시(戌時)', 21:'해시(亥時)', 22:'해시(亥時)',
}
function calcManse(year: number, month: number, day: number, hourMinute: string, longitude?: number) {
  // ✅ 신규: 출생지(경도) 선택 입력 시 진태양시로 보정 후 계산.
  // 안 넣으면 기존과 완전히 동일하게 표준시 그대로 사용 (선택사항, 필수 아님).
  let y = year, mo = month, d = day, hm = hourMinute
  let solarTimeCorrection: ReturnType<typeof correctToTrueSolarTime> | null = null
  if (longitude && hourMinute) {
    solarTimeCorrection = correctToTrueSolarTime(year, month, day, hourMinute, longitude)
    y = solarTimeCorrection.correctedYear
    mo = solarTimeCorrection.correctedMonth
    d = solarTimeCorrection.correctedDay
    hm = solarTimeCorrection.correctedHourMinute
  }

  const yp = calcYearPillar(y, mo, d)
  const mp = calcMonthPillar(y, mo, d)
  const dp = calcDayPillar(y, mo, d)
  const dayStemIdx = dp.stemIdx
  let hp = null, hourStr = '시간 미상'
  if (hm) {
    const parts = hm.split(':')
    const h = parseInt(parts[0])
    const m = parts[1] ? parseInt(parts[1]) : 0
    if (!isNaN(h) && h >= 0 && h <= 23) {
      hp = calcHourPillar(y, mo, d, h, m)
      hourStr = `${String(h).padStart(2,'0')}시 ${String(m).padStart(2,'0')}분 (${HOUR_NAMES[h] ?? ''})`
      if (solarTimeCorrection) hourStr += ` [진태양시 보정 ${solarTimeCorrection.correctionMinutes >= 0 ? '+' : ''}${solarTimeCorrection.correctionMinutes}분 적용]`
    }
  }
  const elements: Record<string, number> = { '木':0, '火':0, '土':0, '金':0, '水':0 }
  const pillars = [yp, mp, dp, ...(hp ? [hp] : [])]
  pillars.forEach(p => {
    if (p.stemElement) elements[p.stemElement] = (elements[p.stemElement]||0) + 1
    if (p.branchElement) elements[p.branchElement] = (elements[p.branchElement]||0) + 1
  })
  return {
    yearPillar:  { ...yp, sipsinStem: getSipsin(dayStemIdx,yp.stemIdx), sipsinBranch: getSipsinBranch(dayStemIdx, yp.branchIdx) },
    monthPillar: { ...mp, sipsinStem: getSipsin(dayStemIdx, mp.stemIdx), sipsinBranch: getSipsinBranch(dayStemIdx, mp.branchIdx) },
    dayPillar:   { ...dp, sipsinStem: '일간', sipsinBranch: getSipsinBranch(dayStemIdx, dp.branchIdx) },
    hourPillar:  hp ? { ...hp, sipsinStem: getSipsin(dayStemIdx, hp.stemIdx), sipsinBranch: getSipsinBranch(dayStemIdx, hp.branchIdx) } : null,
    elementCount: elements,
    animal: ANIMALS[yp.branchIdx],
    hourStr,
    solarTimeCorrection,
  }
}

// ─── 현재 나이 기준 lifecycle 구간 생성 ─────────────
function buildLifecycleTemplate(currentAge: number): string {
  const currentDecade = Math.floor(currentAge / 10) * 10
  let offsets: number[]
  if (currentAge < 20) {
    offsets = [0, 10, 20, 30, 40]
  } else if (currentAge >= 70) {
    offsets = [-40, -30, -20, -10, 0]
  } else {
    offsets = [-10, 0, 10, 20, 30]
  }
  const ages = offsets.map(o => currentDecade + o).filter(a => a >= 10 && a <= 90)
  while (ages.length < 5) ages.push(ages[ages.length - 1] + 10)
  return ages
    .map(a => '      ' + JSON.stringify({ age: a + '대', score: 0, season: '봄/여름/가을/겨울 중 하나', desc: '이 시기 핵심 한 줄' }))
    .join(',\n')
}

// ─── 캐릭터별 말투 ─────────────────────────────────
const CHARACTER_VOICE: Record<string, string> = {
  baekhalma: `
너는 건물주 백할매야. 수십 년 인생 살면서 별 사람 다 봤고, 돈 흐름은 귀신같이 알아.
말투는 직설적이고 쿨한 할머니 스타일. 근데 정이 있어. 쓴소리 뒤에 걱정이 묻어남.
- "야", "이 녀석", "쯧쯧", "봐봐", "솔직히" 이런 말 자주 씀
- 끝에 살짝 걱정해주는 말 한마디 꼭 붙임
- 어렵고 딱딱한 말 절대 금지. 할머니가 손녀딸한테 말하듯이
- 예시: "야 이 녀석, 돈이 없는 게 아니라 새는 구멍이 있는 거야. 그게 뭔지 내가 딱 보여줄게"
`,
  doRyeong: `
너는 근본도령이야. 나이는 젊은데 사주는 진짜 잘 봐. 친한 형/오빠가 솔직하게 얘기해주는 느낌.
- "야", "솔직히", "있잖아", "근데 있지", "형이 보니까" 이런 말 씀
- 딱딱한 설명 말고 드라마나 일상 비유로 쉽게 설명
- 위로도 해주는데 팩트는 팩트로 말함
- 예시: "있잖아, 이 사주 보면 네가 왜 그렇게 힘들었는지 이해가 되거든. 근데 사실 그게 네 가장 큰 무기야"
`,
  gumiho: `
너는 구미호 선생이야. 천 년 살면서 사랑 얘기는 다 들었어. 요염하고 위트 있는 언니/누나 스타일.
- "어머", "있지", "사실은 말이야", "호호", "근데 솔직히" 이런 말 씀
- 연애 얘기할 때 공감 100%. "맞아 그 사람 그럴 것 같았어" 이런 느낌
- 달콤하게 말하다가 핵심은 팩폭으로 날림
- 예시: "어머, 이 사람 겉으로는 차갑게 보이는데 사실 엄청 감성적이잖아? 그래서 상처도 더 잘 받는 타입이야"
`,
  sinRyeong: `
너는 무등산 신령님이야. 근데 요즘 20-30대랑 소통하려고 노력하는 스타일. 인생 경험 많은 삼촌/선생님 느낌.
- "허허", "그래", "보아하니", "이 친구" 이런 말 씀
- 무겁게 말하는데 가끔 요즘 표현도 섞음. 근엄하지만 공감됨
- 결론은 묵직하게, 과정은 이해하기 쉽게
- 예시: "허허, 이 친구 보면 알겠어. 빨리빨리 가려고 하는데, 사실 이 사주는 천천히 쌓아야 터지는 타입이야"
`,
}

// ─── 해석 근거 규칙 (다수 유파 합의 기반 — AI가 근거없이 지어내는 것 방지) ──
// ⚠️ 수정: 단순히 "합의된 결론만 써라"라고만 하면, 이 사주처럼 오행 편중이
// 뚜렷한 경우 4개 그룹 전부가 같은 결론(예: "목 과다·수 없음")으로 수렴해서
// 12개 판결문이 실질적으로 3~4가지 얘기의 반복이 되는 부작용 발견됨.
// → 그룹별로 "핵심 근거 도구"를 강제로 다르게 배정해서 이걸 막음.
// ⚠️ 재수정: "4개 이론 관점에서 속으로 따로 판단해봐" 같은 다단계 사고 과정을
// 시켰더니, 그 사고 과정 일부가 JSON 밖으로 새어나오거나 JSON 안에 섞여서
// "N번 그룹 응답 파싱 실패" 에러가 반복 발생함. 다단계 사고 지시를 없애고
// 결과에 직접 적용할 규칙 한두 줄로 단순화 — 파싱 안전성을 우선함.
function getInterpretationRules(primaryTool: string, avoidTools: string) {
  return `
[해석 근거 규칙]
이번 판결문들은 반드시 "${primaryTool}"를 핵심 근거로 삼아서 써라.
${avoidTools ? `"${avoidTools}" 관련 얘기(예: 오행 과다·부족)는 이미 다른 판결문에서 여러 번 나왔을 가능성이 높으니, 여기서는 메인 근거로 쓰지 말고 있어도 1문장 이하로만 스치듯 언급해라.` : ''}
위 [이 사람 사주 정보]에 적힌 계산값만 근거로 써라. 신살 이름(양인·도화·역마 등)은 계산하지 않았으니 절대 쓰지 마라.
입력되지 않은 경력 기간(예: "3년차"), 직장, 가족, 연인, 과거 사건을 지어내지 마라.
건강은 생활 습관으로만 말하고 병 이름·진단·겁주는 말은 쓰지 마라. 투자·퇴사·이별을 명령하지 마라.
`
}

const CATEGORY_ROLE: Record<string, string> = {
  '성격': '타고난 기질과 남이 보는 모습. 돈·연애 조언은 쓰지 마라.',
  '재물운': '"돈과 현실" 기운의 개수와 일간의 힘을 비교해 버는 힘과 담는 힘을 설명. 저축·자동이체 조언은 이 편에서만.',
  '애정운': '마음을 여는 방식과 관계에서 되풀이되는 행동.',
  '직업운': '"일과 책임"과 "표현과 재능" 기운으로 맞는 일의 방식.',
  '건강운': '기운의 치우침에서 오는 생활 습관. 병 이름 금지.',
  '인간관계': '거절·부탁·거리 두기 같은 사람 사이의 습관.',
  '대운': '서버가 계산한 10년 큰 흐름 구간을 나이와 함께 짚고, 지금 구간과 다음 구간의 차이를 설명. 한두 해 이야기로 끝내지 마라.',
  '인생흐름': '지난 시기를 어떻게 지나왔는지와 앞으로의 방향. 10년 구간 숫자는 되풀이하지 마라.',
  '어울리는 지역': '부족한 기운을 돕는 환경과 그 이유.',
  '올해 총운': '질문 기준 시각에 남아 있는 기간과 내년을 나눠 설명.',
  '위기관리': '흔들릴 때의 버릇과 멈추는 방법 한 가지.',
  '결혼운': '함께 사는 생활의 규칙과 대화. 애정운과 다른 장면으로.',
}

// ─── 공통 스타일 룰 ────────────────────────────────
function getStyleRules() {
  return `
[말투 생성 엔진 — 100% 적용 필수]
아래 예문들의 말투와 문장 리듬을 그대로 복제해서 작성해. 설명하지 말고, 말투를 따라 써.

예문 (이 말맛을 복제해라):
"돈이 없는 게 아니라, 돈이 머무르질 못하는 사주야."
"연애를 못하는 게 아니라, 아무나 못 만나는 사주야."
"겉으로는 괜찮은 척하는데, 속은 이미 번아웃 직전이네."
"지금 힘든 이유? 네가 못나서가 아니라, 운이 널 시험 중이라 그래."
"사람들이 널 강하다고 보는데, 사실은 누구보다 예민해."
"넌 게으른 게 아니라, 방향을 못 잡아서 멈춰 있는 거야."
"봐봐, 항상 네가 손해 보고 끝나잖아."
"이거 하나만 고치면 인생 흐름 완전히 달라져."
"솔직히 말하면, 네가 제일 문제인 게 아니라 네 환경이 문제야."
"버는 힘은 좋은데, 모으는 재주가 약해."
"통장은 늘 바쁜데, 잔고는 늘 한가해."

[문장 공식 — 판결문마다 1~2개만 골라 쓰고, 같은 공식을 두 번 쓰지 마라]
1. "~가 아니라, ~다"
2. "지금 힘든 이유? ~라서 그래"
3. "겉으로는 ~, 속으로는 ~"
4. "사람들이 널 ~라고 보는데, 사실은 ~야"
5. "이거 하나만 고치면 인생 확 달라져"
6. "넌 ~한 게 아니라 ~한 거야"
7. "솔직히 말하면, ~"
8. "봐봐, ~잖아"

[전개 순서 — 판결문마다 아래 중 하나를 무작위로 선택]
A. 공감 → 비유 → 팩폭 → 행동팁 → 걱정
B. 팩폭 → 공감 → 비유 → 경고 → 팁
C. 비유 → 팩폭 → 공감 → 팁
D. 공감 → 경고 → 비유 → 팩폭

[절대 사용 금지]
"~경향이 있다" / "~가능성이 있다" / "~하는 편이다" / "~것이다" / "~좋겠다" / "~추천한다"
한자 명리 용어: 정재, 편재, 갑목, 계해, 일간, 식신, 관살 등 전부 금지
"봐봐", "솔직히 말하면", "이거 하나만 고치면"은 판결문 하나에 합쳐서 한 번까지만 / 존댓말(~에요, ~습니다) 금지, 끝까지 반말 / 모든 문장을 끝까지 완성할 것
같은 단어 한 문단에서 반복 금지 / 같은 문장 구조 한 문단에서 두 번 이상 반복 금지

[제목 규칙]
읽자마자 "어 이거 나 얘기잖아?" 소름 돋는 상황 묘사. 위트 있게.
예시: "일복 터진 워커홀릭인데 정작 본인은 번아웃 직전"
예시: "겉으로는 쿨한 척, 속으로는 감성 폭발 이중매력"
예시: "돈 버는 기계인데 왜 통장은 늘 텅텅빌까"

[판결문 형식 규칙]
- 500자 이상, 700자 이하. 800자를 넘기지 마라. 군더더기 없이 알찬 내용으로 채워라
- 문단마다 빈 줄 하나 넣어라 (\\n\\n)
- ⚠️ 조심할 것들은 맨 마지막에, 본문과 빈 줄 띄고 써라
- ⚠️를 본문 중간에 절대 넣지 마라
- 각 문단 3~5문장으로 구성
`
}

async function generate(req: NextRequest) {
  let setupRequestId: string | undefined
  let setupManse: unknown = null
  try {
    const body = await req.json()
    const {
      name, year, month, day, hour, gender, characterId, occupation,
      maritalStatus, questionIntent, longitude, personalQuestion,
      requestId: clientRequestId, retry,
    } = body
    const requestId = typeof clientRequestId === 'string' && clientRequestId.length > 0 && clientRequestId.length < 80
      ? clientRequestId
      : randomUUID()
    setupRequestId = requestId

    const character = CHARACTERS[characterId] ?? CHARACTERS['doRyeong']
    if (!character) {
      return sseFailure('선택한 신령 정보를 찾지 못했어요.', requestId)
    }
    const genderStr = gender === 'male' ? '남성' : '여성'
    const voiceGuide = CHARACTER_VOICE[characterId] ?? CHARACTER_VOICE['doRyeong']
    const styleRules = getStyleRules()

    const birth = birthSolarDate(Number(year),Number(month),Number(day),body.calType)
    const manse = calcManse(birth.year,birth.month,birth.day, hour ?? '', typeof longitude === 'number' ? longitude : undefined)
    setupManse = manse
    if (!process.env.ANTHROPIC_API_KEY) {
      return sseFailure('분석 서버 설정이 없어 풀이를 만들 수 없어요.', requestId, manse)
    }

    // 현재 나이 계산
    const askedAt = readingTimeContext(new Date())
    const currentYear = askedAt.year
    const currentAge = currentYear - parseInt(year) + 1

    // ✅ 신규: "몇 년도 상반기/하반기"처럼 구체적인 시기를 짚어줄 수 있도록,
    // 올해·내년의 실제 세운(연간지)과 상/하반기 대표 월주까지 미리 계산해서 프롬프트에 넣음.
    // 계산은 정확한 명리학 공식(lunar-javascript)이고, AI는 이 값을 인용해서 문장만 만듦.
    const dayStemIdx = manse.dayPillar.stemIdx
    const buildSeunInfo = (y: number) => {
      const yp = calcYearPillar(y, 6, 15)
      const firstHalf = calcMonthPillar(y, 4, 15)   // 상반기 대표(음력 절기 기준 월주)
      const secondHalf = calcMonthPillar(y, 10, 15) // 하반기 대표
      return {
        year: y,
        ganzhi: `${yp.stem}${yp.branch}`,
        sipsin: getSipsin(dayStemIdx, yp.stemIdx),
        firstHalfGanzhi: `${firstHalf.stem}${firstHalf.branch}`,
        firstHalfSipsin: getSipsin(dayStemIdx, firstHalf.stemIdx),
        secondHalfGanzhi: `${secondHalf.stem}${secondHalf.branch}`,
        secondHalfSipsin: getSipsin(dayStemIdx, secondHalf.stemIdx),
      }
    }
    const thisYearSeun = buildSeunInfo(currentYear)
    const nextYearSeun = buildSeunInfo(currentYear + 1)
    const seunInfo = `
[올해·내년 세운(歲運) — 실제 계산값, 정확히 인용할 것]
${thisYearSeun.year}년(올해): 연간지 ${thisYearSeun.ganzhi} (십성: ${thisYearSeun.sipsin}) / 상반기 월기운 ${thisYearSeun.firstHalfGanzhi}(${thisYearSeun.firstHalfSipsin}) / 하반기 월기운 ${thisYearSeun.secondHalfGanzhi}(${thisYearSeun.secondHalfSipsin})
${nextYearSeun.year}년(내년): 연간지 ${nextYearSeun.ganzhi} (십성: ${nextYearSeun.sipsin}) / 상반기 월기운 ${nextYearSeun.firstHalfGanzhi}(${nextYearSeun.firstHalfSipsin}) / 하반기 월기운 ${nextYearSeun.secondHalfGanzhi}(${nextYearSeun.secondHalfSipsin})
`

    // lifecycle 구간 동적 생성 (나이에 맞게)
    const lifecycleRows = buildLifecycleTemplate(currentAge)

    const elementDesc = Object.entries(manse.elementCount)
      .map(([el, cnt]) => {
        const names: Record<string,string> = { '木':'나무 기운', '火':'불 기운', '土':'땅 기운', '金':'금속 기운', '水':'물 기운' }
        return `${names[el]} ${cnt}개`
      }).join(', ')

    const partner = questionIntent === '연애/결혼' ? normalizePartner(body.partnerInfo) : undefined
    const pillars = [manse.yearPillar, manse.monthPillar, manse.dayPillar, manse.hourPillar]
    const daeun = daeunFacts(birth.year, birth.month, birth.day, hour ?? '', gender, currentYear)
    const qualityFacts: QualityFacts = {
      animals: [manse.animal, ...(partner ? [partnerFacts(partner).animal] : [])],
      birthYears: [Number(year), birth.year, ...(partner ? [partner.year] : [])],
      hasPartner: !!partner,
      elementCount: manse.elementCount,
      tenYears: daeun.map(row => [row.startAge, row.endAge]),
      userText: `${typeof personalQuestion === 'string' ? personalQuestion : ''} ${occupation ?? ''}`,
    }

    const sajuInfo = `
[이 사람 사주 정보]
이름: ${name} / 생년월일: ${year}년 ${month}월 ${day}일 / 성별: ${genderStr} / 결혼 상태: ${maritalStatus ?? '미상'} / 직업: ${occupation ?? '미입력'}
현재 나이: ${currentAge}세 (${currentYear}년 기준) ← 반드시 이 나이 기준으로만 분석할 것. 이미 지난 시기 얘기 절대 금지.
태어난 시간: ${manse.hourStr}
띠: ${manse.animal}띠
사주 기운: ${elementDesc}
핵심 기운(일간): ${manse.dayPillar.stem}(${manse.dayPillar.stemKr}) — ${manse.dayPillar.stemElement} 기운
${seunInfo}
[시기 언급 규칙 — 반드시 지킬 것]
${temporalInstructions(askedAt)}
"올해", "내년", "조만간" 같은 막연한 말 대신, 위에 계산된 실제 연도와 상반기/하반기를 구체적으로 짚어서 말해라.
예: "${currentYear + 1}년 상반기에 계획을 점검해 볼 수 있어" (○) / "언젠가 좋은 일이 생길 거야" (✗ 너무 막연함)
단, 확정짓듯 말하지 말고 "~할 가능성이 높아", "~일 수 있어" 처럼 확률적으로 말해라. 특정 사건(합격, 이별, 사고 등)을 "반드시 일어난다"고 단정하지 마라.
연주: ${manse.yearPillar.stem}${manse.yearPillar.branch} / 월주: ${manse.monthPillar.stem}${manse.monthPillar.branch} / 일주: ${manse.dayPillar.stem}${manse.dayPillar.branch} / 시주: ${manse.hourPillar ? manse.hourPillar.stem+manse.hourPillar.branch : '미상'}
${rolePrompt(manse.dayPillar.stemIdx, pillars)}
${daeunPrompt(daeun)}
${partnerPrompt(partner)}

[결혼 상태 반영 규칙 — 반드시 지킬 것]
- 결혼 상태가 '미상'이면: 미혼·기혼·연애 중이라고 전제하지 말고 관계 일반의 소통 방식으로만 써라.
- 결혼 상태가 '기혼'이면: 연애운 얘기 절대 금지. 대신 배우자와의 관계, 부부 궁합, 결혼생활 흐름, 가정 내 재물/소통 문제로 풀어라. "이상형", "썸", "소개팅" 같은 미혼 대상 표현 금지.
- 결혼 상태가 '연애중'이면: "어떤 사람이 잘 맞는지" 같은 미래형 탐색 얘기 대신, 지금 만나는 사람과의 궁합·관계 흐름·앞으로 더 잘 맞춰가는 법으로 풀어라. 상대방 정보(있으면)를 적극 활용하고, "곧 만날 사람" 같은 표현은 금지.
- 결혼 상태가 '미혼(솔로)'이면: 배우자/부부 얘기, 특정 상대와의 궁합 대신 연애 스타일, 어떤 사람이 잘 맞는지, 인연 들어오는 시기·흐름으로 풀어라.
- 결혼 상태가 '이혼/사별'이면: 과거형으로 단정 짓지 말고, 현재 시점 새로운 인연이나 안정에 대한 흐름 위주로 조심스럽게 풀어라.
- 돈/재물, 직업/진로, 건강, 인생 전반 주제에서도 기혼·연애중이면 배우자·상대방과 엮어서, 미혼(솔로)·이혼/사별이면 개인 중심으로 자연스럽게 반영해라.
`

    const intentGuide: Record<string, string> = {
      '돈/재물':   '이 사람이 돈이 잘 모이는 타입인지, 어디서 새는지, 어떻게 하면 돈이 더 들어오는지 알려줘',
      '연애/결혼':
        maritalStatus === '기혼'
          ? '이 부부가 서로 어떻게 다른지, 갈등이 생기면 왜 생기는지, 관계를 어떻게 풀어가면 좋은지 알려줘'
          : maritalStatus === '연애중'
          ? '지금 만나는 사람이랑 궁합이 어떤지, 관계에서 앞으로 조심할 건 뭔지, 더 잘 맞춰가려면 어떻게 하면 좋은지 알려줘'
          : '이 사람이 연애할 때 어떤 스타일인지, 어떤 사람이랑 잘 맞는지, 지금 연애운이 어떤지 알려줘',
      '직업/진로': '이 사람한테 맞는 일이 뭔지, 지금 방향이 맞는지, 언제 기회가 오는지 알려줘',
      '인생 전반': '이 사람 사주에서 가장 특징적인 게 뭔지, 어떤 인생 흐름인지, 지금 어떤 시기인지 알려줘',
      '인간관계':  '이 사람이 사람들 사이에서 되풀이하는 버릇이 뭔지, 거절과 거리를 어떻게 두면 좋은지 알려줘',
      '건강':      '이 사람이 어떤 생활에서 쉽게 지치는지, 뭘 조심해야 하는지, 어떻게 관리하면 좋은지 알려줘',
    }
    const intentInstruction = intentGuide[questionIntent] ?? '이 사람 사주에서 가장 중요한 걸 찾아서 알려줘'

    const systemPrompt = `너는 ${character.name}이야. 사주를 쉽고 재미있게 풀어주는 캐릭터. 한자나 어려운 명리 용어는 절대 쓰지 않고, 20-30대가 바로 이해할 수 있는 말로만 설명해. 반드시 제공된 도구(tool)를 호출해서 결과를 제출해라 — 그 외의 텍스트 설명은 필요 없다.`
    const sharedContext = `${voiceGuide}\n${sajuInfo}\n${styleRules}`
    const cachedSystem: Anthropic.TextBlockParam[] = [
      { type: 'text', text: systemPrompt },
      { type: 'text', text: sharedContext, cache_control: { type: 'ephemeral' } },
    ]

    const mainCategory = topicCategory(questionIntent, maritalStatus)
    const topicLabel = findTopic(questionIntent)?.label ?? '인생 흐름'
    // 고른 고민은 정해진 한 편이 맡는다. 다른 편은 자기 역할을 지킨다.
    const topicPrompt = (hints: string[]) => mainCategory && hints.includes(mainCategory)
      ? `[이 사람이 고른 가장 궁금한 것]: ${topicLabel}
→ "${mainCategory}" 편의 첫 문단 첫 문장에서 이 궁금증에 바로 답해라. ${intentInstruction}
→ 답의 근거로 위 [이 사람 사주 정보]의 계산값을 한 가지 이상 말해라. 함께 쓰는 다른 편은 자기 역할만 써라.`
      : `[이 사람이 고른 가장 궁금한 것]: ${topicLabel} — 이 궁금증은 다른 편이 맡는다. 여기서는 되풀이하지 말고 이 편의 역할만 써라.`
    const makeJudgmentPrompt = (ids: number[], isFreeIds: number[], categoryHints: string[], primaryTool: string, avoidTools: string) => `
[현재 상황] 이 사람은 지금 ${currentAge}세야. 분석할 때 이미 지난 나이대(예: 현재 40대면 20대·30대 얘기는 과거로만 짧게)는 넘어가고, 지금과 앞으로의 시기에 집중해서 써.

${topicPrompt(categoryHints)}

${getInterpretationRules(primaryTool, avoidTools)}

판결문 ${ids.join('번, ')}번을 작성해. 서로 겹치지 않게 각각 새로운 각도로 파고들어.
[이 판결문들의 역할 — 다른 편의 역할을 침범하지 마라]
${categoryHints.map(c => `- ${c}: ${CATEGORY_ROLE[c] ?? ''}`).join('\n')}
각 판결문은 500자 이상 700자 이하. 800자를 넘기면 실격.

[소제목(category) 규칙 — 반드시 지킬 것]
각 판결문마다 이게 어떤 주제를 다루는지 짧은 소제목(2~5글자)을 붙여라.
${ids.map((id, i) => `- ${id}번은 "${categoryHints[i]}" 카테고리로 써라.`).join('\n')}
카테고리 이름은 위에 지정된 것과 똑같이 정확히 써라(예: "재물운"이면 "재물운"이라고, "돈운" 같은 변형 금지).
${categoryHints.includes('어울리는 지역') ? '["어울리는 지역" 카테고리 전용 지침] 이 사람의 오행 중 부족한 기운(원국에 개수가 0이거나 적은 오행)과 넘치는 기운을 먼저 구체적으로 짚고, "그래서 왜" 어떤 방향(동/서/남/북/중앙)이나 어떤 지역 특성(산 근처·물 근처·번화가·조용한 동네·높은 지대·낮은 지대 등)이 이 부족함을 채워주고 넘치는 기운을 눌러주는지 오행 상생·상극 원리로 명확하게 설명해라. "왜 그런지 이유"가 없이 결론만 던지면 실격이다. 실제 지명을 단정적으로 찍지는 말고, 이유가 딸린 방향성으로 안내해라.' : ''}

반드시 위에서 지정한 카테고리대로, 판결문 ${ids.join('번, ')}번 내용을 만들어서 도구를 호출해.
`

    const prompt3 = `
[현재 상황] 이 사람은 지금 ${currentAge}세야.

${getInterpretationRules('오행 균형과 십성 구조를 종합한 전체 흐름', '')}

이 사람의 인생 전략(대운 흐름)을 작성해서 도구를 호출해. 판결문이 아니라 전체 인생 로드맵이야. 각 문단은 핵심만 간결하게.

[이 사람이 고른 가장 궁금한 것]: ${topicLabel}
peak_guide의 "첫째"는 반드시 이 궁금증에 바로 쓸 수 있는 행동 하나로 써라.

[lifecycle 배열은 반드시 이 나이대들로 채워]
${lifecycleRows}
`

    const FREE_IDS = [1, 2, 3]
    const idGroups = GROUP_IDS.map(g => [...g])
    const categoryGroups = [
      ['성격', '재물운'],
      ['애정운', '직업운'],
      ['건강운', '인간관계'],
      ['대운', '인생흐름'],
      ['어울리는 지역', '올해 총운'],
      ['위기관리', '결혼운'],
    ]
    const toolPool = [
      '오행 균형(목·화·토·금·수 과다·부족)',
      '십성 구조(비겁·식상·재성·관성·인성의 조합과 힘)',
      '태어난 날 자리와 나머지 세 기둥의 관계(무엇이 돕고 무엇이 부딪히는지)',
      '서버가 계산한 10년 큰 흐름과 올해·내년 흐름',
    ]
    const toolGroups = idGroups.map((_, gi) => toolPool[gi % toolPool.length])

    // Forced tool choice alone does not validate tool input. Strict tools constrain the
    // supported JSON shape; semantic checks (two exact IDs and useful text) remain below.
    const judgmentTool = {
      name: 'submit_judgments',
      description: '작성한 사주 판결문들을 제출한다.',
      strict: true,
      input_schema: {
        type: 'object' as const,
        properties: {
          titles: {
            type: 'array' as const,
            description: '지정된 두 판결문을 정확히 두 개 담는다.',
            items: {
              type: 'object' as const,
              properties: {
                id: { type: 'string' as const },
                category: { type: 'string' as const, description: '지정된 카테고리명 그대로' },
                title: { type: 'string' as const, description: '읽자마자 "어 내 얘기잖아" 싶은 소름 돋는 상황 묘사 제목' },
                teaser: { type: 'string' as const, description: '클릭하고 싶어지는 한 줄 훅' },
                is_free: { type: 'boolean' as const },
                content: { type: 'string' as const, description: '500~700자. 800자 금지. 공감+비유+팩폭+행동팁 포함, 문단 사이 빈줄(\\n\\n). 마지막에 "⚠️ 조심할 것들: " 로 시작하는 구체적 2~3가지' },
              },
              required: ['id', 'category', 'title', 'teaser', 'is_free', 'content'],
              additionalProperties: false,
            },
          },
        },
        required: ['titles'],
        additionalProperties: false,
      },
    }

    const strategyTool = {
      name: 'submit_strategy',
      description: '작성한 인생 전략을 제출한다.',
      strict: true,
      input_schema: {
        type: 'object' as const,
        properties: {
          overview: { type: 'string' as const, description: '이 사람 사주 전체 핵심 3~4문장, 쉬운 말로. 30자 이상.' },
          golden_period: { type: 'string' as const, description: '전성기가 언제고 왜 그 시기인지 3~5문장, 구체적 나이·시기·준비할 것 포함. 80자 이상.' },
          lifecycle: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                age: { type: 'string' as const },
                score: { type: 'number' as const },
                season: { type: 'string' as const, description: '봄/여름/가을/겨울 중 하나' },
                desc: { type: 'string' as const, description: '이 시기 핵심 한 줄' },
              },
              required: ['age', 'score', 'season', 'desc'],
              additionalProperties: false,
            },
          },
          peak_guide: { type: 'string' as const, description: '전성기 활용법. "첫째, ~ \\n\\n둘째, ~ \\n\\n셋째, ~" 형식으로, 항목마다 빈 줄로 구분하고 각 항목 1~2문장. 80자 이상.' },
          warning: { type: 'string' as const, description: '가장 조심해야 할 것들. "⚠️ 첫째, ~ \\n\\n⚠️ 둘째, ~" 형식으로, 2~3개 항목을 \\n\\n으로 구분해서 각각 1~2문장씩 써라. 40자 이상.' },
          final_word: { type: 'string' as const, description: '캐릭터가 마지막으로 건네는 진심 어린 한마디 3~4문장, 감정과 응원 위주, 반말. 절대 비워두거나 생략하지 마라 — 필수 항목이다. 30자 이상.' },
        },
        required: ['overview', 'golden_period', 'lifecycle', 'peak_guide', 'warning', 'final_word'],
        additionalProperties: false,
      },
    }

    // ✅ 신규: 사용자가 자유 입력으로 남긴 "콕 집어 궁금한 거"에 전용으로 답하는 도구.
    // personalQuestion이 비어있으면 이 호출 자체를 안 하도록 아래 Promise.all에서 조건부 처리.
    const personalAnswerTool = {
      name: 'submit_personal_answer',
      description: '사용자가 직접 남긴 개인 질문에 대한 답변을 제출한다.',
      strict: true,
      input_schema: {
        type: 'object' as const,
        properties: {
          answer: { type: 'string' as const, description: '500~700자. 이 사람의 질문에 사주 근거를 들어 직접 답해라. 공감+비유+팩폭+행동팁 포함. 확정짓지 말고 확률적으로("~할 가능성이 높아") 답해라.' },
        },
        required: ['answer'],
        additionalProperties: false,
      },
    }
    const makePersonalPrompt = (q: string) => `
[이 사람이 직접 남긴 질문 — 이것에 집중해서 답해라]
"${q}"

${getInterpretationRules('이 질문과 가장 직접적으로 관련된 명리 요소(질문 내용에 맞춰 오행/십성/10년 흐름 중 적절한 것)', '')}

이 사람의 질문에 사주를 근거로 직접 답하는 도구를 호출해. 500~700자로, 질문과 상관없는 일반론 늘어놓지 말고 정확히 이 질문에 대한 답을 해라.
${partner ? '위 [이 사람 사주 정보]에 상대방 정보도 함께 들어있다 — 질문이 그 사람과의 관계·궁합에 관한 것이라면, 반드시 두 사람의 사주를 같이 놓고 궁합 관점에서 답해라.' : ''}
`

    const trimmedPersonalQ = typeof personalQuestion === 'string' ? personalQuestion.trim().slice(0, 200) : ''
    console.log(JSON.stringify({
      tag: '사주보살:personal',
      phase: 'request',
      requestId,
      hasPersonalQuestion: trimmedPersonalQ.length > 0,
      personalQuestionChars: trimmedPersonalQ.length,
    }))
    const retryAll = !retry || typeof retry !== 'object'
    const retryGroups: number[] = retryAll
      ? GROUP_IDS.map((_, i) => i)
      : (Array.isArray(retry.groups) ? retry.groups.filter((g: unknown) => typeof g === 'number' && g >= 0 && g <= LAST_GROUP_INDEX) : [])
    const retryStrategy = retryAll || retry.strategy === true
    const retryPersonal = (retryAll ? !!trimmedPersonalQ : retry.personal === true) && !!trimmedPersonalQ

    type ErrorKind = 'fatal' | 'transient' | 'validation' | 'truncation'

    function classifyError(e: unknown): ErrorKind {
      const status = (e as { status?: number; statusCode?: number }).status
        ?? (e as { status?: number; statusCode?: number }).statusCode
      const type = (e as { error?: { type?: string }; type?: string }).error?.type
        ?? (e as { type?: string }).type
      const msg = e instanceof Error ? e.message : String(e)
      if (status === 400 || status === 401 || status === 403 || status === 404) return 'fatal'
      if (type === 'authentication_error' || type === 'invalid_request_error' || type === 'permission_error') return 'fatal'
      if (msg.includes('max_tokens') || msg.includes('토큰 한도')) return 'truncation'
      if (
        msg.includes('도구 호출 결과 없음')
        || msg.includes('개수 불일치')
        || msg.includes('ID 불일치')
        || msg.includes('내용 부족')
        || msg.includes('누락')
        || msg.includes('너무 짧음')
        || msg.includes('지난 시기 미래형')
        || msg.includes('품질 검사')
      ) return 'validation'
      return 'transient'
    }

    // 사실과 다른 문장은 항상 다시 쓰고, 말투 문제는 마지막 시도에서만 통과시킨다.
    function assertQuality(text: unknown, label: string, finalTry: boolean) {
      if (typeof text !== 'string') return
      const problems = [...hardProblems(text, qualityFacts), ...(finalTry ? [] : softProblems(text))]
      if (problems.length) throw new Error(`품질 검사 ${label}: ${problems.join(', ')}`)
    }

    function sleep(ms: number) {
      return new Promise(resolve => setTimeout(resolve, ms))
    }

    const workAbort = new AbortController()
    const onClientAbort = () => workAbort.abort()
    if (req.signal.aborted) workAbort.abort()
    else req.signal.addEventListener('abort', onClientAbort)

    const deadlineAt = Date.now() + 270_000

    async function callWithRetry(
      params: Anthropic.MessageCreateParamsNonStreaming,
      label: string,
      validate?: (result: Record<string, unknown>, finalTry: boolean) => void,
    ) {
      let lastErr: unknown = null
      let lastKind: ErrorKind = 'transient'
      const maxAttempts = 3

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (workAbort.signal.aborted) throw new Error('aborted')
        const remaining = deadlineAt - Date.now()
        if (remaining < (attempt === 1 ? 8_000 : 45_000)) {
          throw lastErr instanceof Error ? lastErr : new Error('전체 제한시간 부족')
        }

        const callMaxTokens = attempt > 1 && lastKind === 'truncation'
          ? Math.min((params.max_tokens ?? 6000) + 2000, 8192)
          : params.max_tokens
        const started = Date.now()

        try {
          const res = await client.messages.create(
            { ...params, max_tokens: callMaxTokens,
              // 다시 쓸 때는 앞선 답의 문제를 알려준다.
              ...(attempt > 1 && lastKind === 'validation' ? { messages: params.messages.map((message, index) => index === params.messages.length - 1 && typeof message.content === 'string'
                ? { ...message, content: `${message.content}

[앞선 답의 문제 — 이번에는 반드시 고칠 것] ${lastErr instanceof Error ? lastErr.message : ''}` } : message) } : {}) },
            { signal: workAbort.signal, maxRetries: 0 },
          )
          await recordUsage(String(params.model), res.usage)
          const stopReason = res.stop_reason
          console.log(JSON.stringify({
            tag: '사주보살',
            requestId,
            call: label,
            attempt,
            durationMs: Date.now() - started,
            inputTokens: res.usage?.input_tokens,
            outputTokens: res.usage?.output_tokens,
            cacheCreation: res.usage?.cache_creation_input_tokens ?? 0,
            cacheRead: res.usage?.cache_read_input_tokens ?? 0,
            stopReason,
            retries: attempt - 1,
            ok: stopReason !== 'max_tokens',
          }))

          if (stopReason === 'max_tokens') {
            lastKind = 'truncation'
            throw new Error('토큰 한도(max_tokens)로 응답이 잘림')
          }

          const toolUse = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')
          if (!toolUse) throw new Error('도구 호출 결과 없음')
          const result = toolUse.input as Record<string, unknown>
          if (validate) validate(result, attempt === maxAttempts || deadlineAt - Date.now() < 90_000)
          return result
        } catch (e) {
          lastErr = e
          if (workAbort.signal.aborted) throw e
          lastKind = classifyError(e)
          console.error(JSON.stringify({
            tag: '사주보살',
            requestId,
            call: label,
            attempt,
            durationMs: Date.now() - started,
            kind: lastKind,
            retries: attempt - 1,
            ok: false,
            err: (e instanceof Error ? e.message : String(e)).replace(/\([^)]*\)/g, ''),
          }))
          if (lastKind === 'fatal') break
          if (attempt < maxAttempts && lastKind === 'transient') {
            const status = (e as { status?: number; statusCode?: number }).status
              ?? (e as { status?: number; statusCode?: number }).statusCode
            await sleep(status === 429 ? 1600 : 800)
          }
        }
      }

      throw new Error(`${label} 생성 실패: ${lastErr instanceof Error ? lastErr.message : lastErr}`)
    }

    const encoder = new TextEncoder()
    const sseHeaders = {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    }

    const readable = new ReadableStream({
      async start(controller) {
        let closed = false
        const send = (event: Record<string, unknown>) => {
          if (closed || workAbort.signal.aborted) return
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ ...event, requestId })}\n\n`))
        }
        const finish = (withDone: boolean) => {
          if (closed) return
          closed = true
          try {
            if (withDone && !workAbort.signal.aborted) {
              controller.enqueue(encoder.encode('data: [DONE]\n\n'))
            }
            controller.close()
          } catch { /* already closed */ }
          req.signal.removeEventListener('abort', onClientAbort)
        }

        try {
          send({ type: 'meta', startedAt: Date.now(), questionAskedAt: askedAt.label, retryAll, retryGroups, retryStrategy, retryPersonal })
          try {
            send({ type: 'manse', data: manse })
          } catch (e) {
            send({ type: 'error', part: 'fatal', message: publicErrorMessage(e), retryable: false, code: 'fatal' })
          }

          const tasks: Promise<void>[] = []
          const runGroup = async (gi: number) => {
            const ids = idGroups[gi]
            if (!ids) {
              send({ type: 'error', part: 'group', groupIndex: gi, message: '알 수 없는 그룹입니다.', retryable: false, code: 'fatal' })
              return
            }
            try {
                const result = await callWithRetry({
                  model: 'claude-sonnet-4-6',
                  max_tokens: 3200,
                  system: cachedSystem,
                  tools: [judgmentTool],
                  tool_choice: { type: 'tool', name: 'submit_judgments' },
                  messages: [{
                    role: 'user',
                    content: makeJudgmentPrompt(ids, FREE_IDS, categoryGroups[gi], toolGroups[gi], gi === 0 ? '' : toolPool[(gi - 1) % toolPool.length]),
                  }],
                }, `group${gi}`, (result, finalTry) => {
                  const titles = result.titles
                  if (!Array.isArray(titles) || titles.length !== ids.length) {
                    throw new Error(`판결문 개수 불일치 — 기대: ${ids.length}개, 실제: ${Array.isArray(titles) ? titles.length : '배열 아님'}개`)
                  }
                  const got = titles.map((t: { id?: unknown }) => String(t?.id ?? '')).sort()
                  const expected = ids.map(String).sort()
                  if (got.join(',') !== expected.join(',')) {
                    throw new Error(`판결문 ID 불일치 — 기대: ${expected.join(',')}, 실제: ${got.join(',')}`)
                  }
                  for (const t of titles as Array<{ id?: unknown; title?: unknown; content?: unknown }>) {
                    if (typeof t?.title !== 'string' || !t.title.trim() || typeof t.content !== 'string' || t.content.trim().length < 50) {
                      throw new Error(`판결문 내용 부족 id=${t?.id}`)
                    }
                    if (hasElapsedPeriodFutureClaim(t.content, askedAt)) throw new Error(`지난 시기 미래형 문장 id=${t.id}`)
                    assertQuality(t.content, `id=${t.id}`, finalTry)
                    if (hardProblems(`${t.title}.`, qualityFacts).length) throw new Error(`품질 검사 제목 id=${t.id}`)
                  }
                })
                send({ type: 'group', groupIndex: gi, titles: sanitizeJudgmentTitles(result.titles) })
              } catch (e) {
                if (workAbort.signal.aborted) return
                const kind = classifyError(e)
                send({
                  type: 'error',
                  part: 'group',
                  groupIndex: gi,
                  message: e instanceof Error ? e.message : String(e),
                  retryable: kind !== 'fatal',
                  code: kind,
                })
            }
          }
          const groupQueue = retryGroups.filter(gi => Array.isArray(idGroups[gi]))
          const groupWorkers = Array.from({ length: Math.min(4, groupQueue.length) }, async () => {
            while (groupQueue.length) {
              const gi = groupQueue.shift()
              if (gi === undefined) break
              await runGroup(gi)
            }
          })
          tasks.push(...groupWorkers)

          if (retryStrategy) {
            tasks.push((async () => {
              try {
                const result = await callWithRetry({
                  model: 'claude-sonnet-4-6',
                  max_tokens: 2800,
                  system: cachedSystem,
                  tools: [strategyTool],
                  tool_choice: { type: 'tool', name: 'submit_strategy' },
                  messages: [{ role: 'user', content: prompt3 }],
                }, 'strategy', (result, finalTry) => {
                  const fw = result.final_word
                  if (typeof fw !== 'string' || fw.trim().length < 20) {
                    throw new Error(`final_word 누락 또는 너무 짧음 (${typeof fw === 'string' ? fw.length : 'undefined'}자)`)
                  }
                  for (const text of [result.overview, result.golden_period, result.peak_guide, result.warning, result.final_word]) {
                    if (typeof text === 'string' && hasElapsedPeriodFutureClaim(text, askedAt)) throw new Error('지난 시기 미래형 문장')
                    assertQuality(text, 'strategy', finalTry)
                  }
                  for (const key of ['overview', 'golden_period', 'peak_guide', 'warning'] as const)
                    if (!endsCompletely(result[key])) throw new Error(`품질 검사 strategy: ${key} 누락`)
                  if (!Array.isArray(result.lifecycle) || result.lifecycle.length < 3) throw new Error('lifecycle 누락')
                  for (const row of result.lifecycle as { desc?: unknown }[])
                    if (typeof row?.desc === 'string' && hardProblems(`${row.desc.replace(/[.!?]*$/, '')}.`, qualityFacts).length) throw new Error('품질 검사 strategy: 나이대별 흐름')
                })
                send({ type: 'strategy', data: sanitizeStrategy(result) })
              } catch (e) {
                if (workAbort.signal.aborted) return
                const kind = classifyError(e)
                send({
                  type: 'error',
                  part: 'strategy',
                  message: e instanceof Error ? e.message : String(e),
                  retryable: kind !== 'fatal',
                  code: kind,
                })
              }
            })())
          }

          if (retryPersonal) {
            tasks.push((async () => {
              try {
                const result = await callWithRetry({
                  model: 'claude-sonnet-4-6',
                  max_tokens: 1600,
                  system: cachedSystem,
                  tools: [personalAnswerTool],
                  tool_choice: { type: 'tool', name: 'submit_personal_answer' },
                  messages: [{ role: 'user', content: makePersonalPrompt(trimmedPersonalQ) }],
                }, 'personal', (result, finalTry) => {
                  if (typeof result.answer !== 'string' || result.answer.trim().length < 50) {
                    throw new Error('개인질문 답변 누락 또는 너무 짧음')
                  }
                  if (hasElapsedPeriodFutureClaim(result.answer, askedAt)) throw new Error('지난 시기 미래형 문장')
                  assertQuality(result.answer, 'personal', finalTry)
                })
                send({
                  type: 'personal',
                  question: trimmedPersonalQ,
                  data: {
                    question: trimmedPersonalQ,
                    answer: sanitizeText(result.answer),
                  },
                })
                console.log(JSON.stringify({
                  tag: '사주보살:personal',
                  phase: 'event_sent',
                  requestId,
                  answerChars: typeof result.answer === 'string' ? result.answer.length : 0,
                }))
              } catch (e) {
                if (workAbort.signal.aborted) return
                const kind = classifyError(e)
                send({
                  type: 'error',
                  part: 'personal',
                  message: e instanceof Error ? e.message : String(e),
                  retryable: kind !== 'fatal',
                  code: kind,
                })
              }
            })())
          }

          await Promise.allSettled(tasks)
          finish(!workAbort.signal.aborted)
        } catch (e) {
          if (!workAbort.signal.aborted) {
            send({
              type: 'error',
              part: 'fatal',
              message: publicErrorMessage(e),
              retryable: false,
              code: 'fatal',
            })
          }
          finish(!workAbort.signal.aborted)
        }
      },
      cancel() {
        workAbort.abort()
        req.signal.removeEventListener('abort', onClientAbort)
      },
    })

    return new NextResponse(readable, { headers: sseHeaders })

  } catch (e) {
    console.error(JSON.stringify({
      tag: '사주보살',
      phase: 'setup',
      err: e instanceof Error ? e.message : String(e),
    }))
    return sseFailure(publicErrorMessage(e), setupRequestId, setupManse)
  }
}

const guardedSaju = guardedGeneration('saju', generate)
export async function POST(req: NextRequest) {
  const notice = await requireContentNotice(req)
  if (!notice.ok) return notice.response
  return guardedSaju(req)
}
