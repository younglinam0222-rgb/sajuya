import { generationDate, guardedGeneration, recordUsage } from '@/lib/generation-guard'
import { endsCompletely } from '@/lib/reading-quality'
import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth-options'
import { createServerSupabase } from '@/lib/supabase'
import { correctToTrueSolarTime } from '@/lib/solarTime'
import {koreanDate,birthSolarDate} from '@/lib/manse-facts'
import { requireContentNotice } from '@/lib/contentNoticeGuard'
import LunarJS from 'lunar-javascript'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! })

// 한국 시간(KST) 기준 오늘 날짜 (YYYY-MM-DD)
function getTodayDateKST() {
  return koreanDate().iso
}

// ✅ 추가: 로그인한 유저의 "오늘자 캐시된 일일운세"와 "마지막 입력 프로필"을 조회
// 로그인 안 한 사용자는 이 라우트를 호출하지 않으므로 기존 무료 이용 흐름은 그대로 유지됨
export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ cached: null, birthProfile: null })
    }
    const userId = (session.user as { id?: string }).id
    if (!userId) return NextResponse.json({ cached: null, birthProfile: null })

    const supabase = createServerSupabase()
    const today = getTodayDateKST()

    const {data:rows,error}=await supabase.from('readings').select('share_id,saju_data,ai_result,character_id,created_at').eq('user_id',userId).eq('product','daily').eq('access_verified',true).order('created_at',{ascending:false}).limit(1)
    if(error) throw error
    const row=rows?.[0]
    const date=row ? row.saju_data?.saju?.readingDate ?? new Date(row.created_at).toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'}) : null
    return NextResponse.json({cached:row&&date===today?{manse:row.saju_data.saju,result:JSON.parse(row.ai_result),characterId:row.character_id,shareId:row.share_id}:null,
      birthProfile:row?.saju_data?.form??null,trialUsed:!!row},{headers:{'Cache-Control':'private, no-store'}})

  } catch (e) {
    console.error('[사주보살] 일일운세 조회 오류:', e)
    return NextResponse.json({ cached: null, birthProfile: null })
  }
}

const STEMS    = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸']
const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥']
const STEM_KR  = ['갑','을','병','정','무','기','경','신','임','계']
const BRANCH_KR = ['자','축','인','묘','진','사','오','미','신','유','술','해']
const STEM_ELEMENT   = ['木','木','火','火','土','土','金','金','水','水']
const BRANCH_ELEMENT = ['水','土','木','木','土','火','火','土','金','金','土','水']
const ANIMALS = ['쥐','소','호랑이','토끼','용','뱀','말','양','원숭이','닭','개','돼지']

// ✅ 수정: saju/route.ts와 동일한 버그(월주/일주/연주 계산 오류) 발견돼서 동일하게 교체.
// 자체 수식 대신 검증된 lunar-javascript 라이브러리 사용.
function ganZhiToPillar(ganzhi: string) {
  const stemChar = ganzhi[0], branchChar = ganzhi[1]
  const si = STEMS.indexOf(stemChar), bi = BRANCHES.indexOf(branchChar)
  return { stem: stemChar, branch: branchChar, stemKr: STEM_KR[si], branchKr: BRANCH_KR[bi], stemElement: STEM_ELEMENT[si], branchElement: BRANCH_ELEMENT[bi], stemIdx: si, branchIdx: bi }
}
function calcYearPillar(year: number, month: number, day: number) {
  const lunar = LunarJS.Solar.fromYmd(year, month, day).getLunar()
  return ganZhiToPillar(lunar.getYearInGanZhiByLiChun())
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
function calcTodayPillar(today=koreanDate()) {
  return calcDayPillar(today.year,today.month,today.day)
}
function calcManse(year: number, month: number, day: number, hourStr?: string, longitude?: number) {
  // ✅ 신규: 출생지(경도) 선택 입력 시 진태양시로 보정 (사주풀이 route.ts와 동일 로직)
  let y = year, mo = month, d = day, hm = hourStr
  if (longitude && hourStr) {
    const c = correctToTrueSolarTime(year, month, day, hourStr, longitude)
    y = c.correctedYear; mo = c.correctedMonth; d = c.correctedDay; hm = c.correctedHourMinute
  }
  const yp = calcYearPillar(y, mo, d)
  const mp = calcMonthPillar(y, mo, d)
  const dp = calcDayPillar(y, mo, d)
  let hp = null
  if (hm) {
    const h = parseInt(hm.split(':')[0])
    const m = hm.split(':')[1] ? parseInt(hm.split(':')[1]) : 0
    if (!isNaN(h) && h >= 0 && h <= 23) hp = calcHourPillar(y, mo, d, h, m)
  }
  const elements: Record<string, number> = { '木':0, '火':0, '土':0, '金':0, '水':0 }
  const pillars = [yp, mp, dp, ...(hp ? [hp] : [])]
  pillars.forEach(p => {
    elements[p.stemElement] = (elements[p.stemElement]||0) + 1
    elements[p.branchElement] = (elements[p.branchElement]||0) + 1
  })
  return { yearPillar: yp, monthPillar: mp, dayPillar: dp, hourPillar: hp, elementCount: elements, animal: ANIMALS[yp.branchIdx] }
}

const CHARACTER_VOICE: Record<string, string> = {
  baekhalma: `너는 건물주 백할매야. 직설적이고 쿨한 할머니. "야", "봐봐", "쯧쯧" 씀. 팩폭 뒤에 걱정 한마디 붙임.`,
  doRyeong:  `너는 근본도령이야. 친한 형/오빠가 솔직하게 말해주는 느낌. "야", "솔직히", "있잖아" 씀.`,
  gumiho:    `너는 구미호 선생이야. 요염하고 위트있는 언니. "어머", "있지", "호호" 씀. 달콤하다 팩폭.`,
  sinRyeong: `너는 무등산 신령님이야. 묵직하고 근엄. "허허", "그래", "이 친구" 씀. 자연 비유 씀.`,
}

const TEXT_KEYS = ['overall', 'money', 'love', 'health', 'lucky', 'warning', 'today_word'] as const
const SCORE_KEYS = ['overall_score', 'money_score', 'love_score', 'health_score'] as const
function parseDaily(raw: string): Record<string, unknown> {
  const clean = raw.replace(/```(?:json)?/g, '').trim()
  const start = clean.indexOf('{'), end = clean.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('daily format')
  const value = JSON.parse(clean.slice(start, end + 1)) as Record<string, unknown>
  for (const key of TEXT_KEYS) if (typeof value[key] !== 'string' || !(value[key] as string).trim()) throw new Error('daily missing')
  for (const key of ['overall', 'money', 'love', 'health', 'warning']) if (!endsCompletely(value[key])) throw new Error('daily truncated')
  for (const key of SCORE_KEYS) {
    const score = Math.round(Number(value[key]))
    if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error('daily score')
    value[key] = score
  }
  return value
}
async function createDaily(prompt: string, signal: AbortSignal) {
  let last: unknown
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await client.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: attempt === 1 ? 1800 : 2600,
        system: '너는 사주보살 서비스의 일일운세 캐릭터야. 반드시 순수 JSON만 출력. 마크다운 코드블록 절대 금지.',
        messages: [{ role: 'user', content: prompt }],
      }, { signal, maxRetries: 0 })
      await recordUsage(response.model, response.usage)
      if (response.stop_reason === 'max_tokens') throw new Error('daily truncated')
      const block = response.content.find(item => item.type === 'text')
      return parseDaily(block?.type === 'text' ? block.text : '')
    } catch (error) {
      last = error
      const status = (error as { status?: number }).status
      if (signal.aborted || (status && status < 500 && status !== 429)) break
      console.error(JSON.stringify({ tag: '사주보살:daily', attempt, reason: error instanceof Error ? error.message.slice(0, 60) : 'unknown', status }))
    }
  }
  throw last instanceof Error ? last : new Error('daily failed')
}

async function generate(req: NextRequest) {
  try {
    const { name, year, month, day, hour, gender, characterId, calType, longitude } = await req.json()
    // Access and the lifetime trial reservation are enforced by guardedGeneration.
    const now = generationDate()
    const todayStr  = `${now.year}년 ${now.month}월 ${now.day}일`
    const genderStr = gender === 'male' ? '남성' : '여성'
    const calTypeStr = calType === 'lunar' ? '음력' : '양력'
    const age       = now.year - parseInt(year) + 1

    const birth=birthSolarDate(Number(year),Number(month),Number(day),calType)
    const manse      = calcManse(birth.year,birth.month,birth.day, hour, typeof longitude === 'number' ? longitude : undefined)
    const todayPillar = calcTodayPillar(now)

    const elementNames: Record<string,string> = { '木':'나무', '火':'불', '土':'땅', '金':'금속', '水':'물' }
    const elementDesc = Object.entries(manse.elementCount)
      .map(([el, cnt]) => `${elementNames[el]} ${cnt}개`).join(', ')

    const voice = CHARACTER_VOICE[characterId] ?? CHARACTER_VOICE['doRyeong']

    const prompt = `
${voice}

오늘은 ${todayStr}이야.
오늘 날짜 일주: ${todayPillar.stem}${todayPillar.branch} (${todayPillar.stemKr}${todayPillar.branchKr})

상담자: ${name} (${year}년 ${month}월 ${day}일생 ${calTypeStr}, ${manse.animal}띠, ${genderStr}, ${age}세)
사주 기운: ${elementDesc}
일간: ${manse.dayPillar.stem}(${manse.dayPillar.stemKr}) — ${manse.dayPillar.stemElement} 기운
연주: ${manse.yearPillar.stem}${manse.yearPillar.branch} / 월주: ${manse.monthPillar.stem}${manse.monthPillar.branch} / 일주: ${manse.dayPillar.stem}${manse.dayPillar.branch} / 시주: ${manse.hourPillar ? manse.hourPillar.stem+manse.hourPillar.branch : '미상'}

오늘 날짜 기운과 이 사람 사주 기운이 어떻게 만나는지 분석해서 일일운세를 줘.
캐릭터 말투 100% 유지. 어려운 명리 용어 절대 금지. 20-30대 말로.
- "~가 아니라 ~야" / "봐봐, ~잖아" / "솔직히 ~" 패턴 섞어서
- 판결하듯이 써. 읽으면 "맞다" 싶게
- 각 섹션 3~4문장. 구체적으로.
- 건강은 생활 습관만 말하고 병 이름이나 진단을 쓰지 마.
- 반드시 일어난다고 단정하지 마. 입력하지 않은 직업·가족·연인을 지어내지 마.
- 모든 문장을 마침표로 끝내.

반드시 아래 JSON만 출력. 마크다운 없이. 점수는 0~100 사이 정수.

{
  "overall": "오늘 총운 3~4문장",
  "overall_score": 75,
  "money": "재물운 2~3문장",
  "money_score": 70,
  "love": "연애운 2~3문장",
  "love_score": 80,
  "health": "건강운 2~3문장",
  "health_score": 65,
  "lucky": "행운의 방향: OO / 행운의 색: OO / 행운의 숫자: OO / 오늘의 한마디: 한문장",
  "warning": "오늘 조심할 것 2문장",
  "today_word": "오늘을 한마디로 — 짧고 임팩트있게"
}
`

    // ── 완성된 결과만 보낸다. 끊김·형식 오류는 한 번 더 만든다. ──────
    const parsed = await createDaily(prompt, req.signal)

    // ── SSE로 만세력 + 결과 전송 ────────────────────────
    const encoder = new TextEncoder()
    const readable = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(
          `data: ${JSON.stringify({ type: 'manse', data: { ...manse, todayPillar, readingDate: now.iso } })}\n\n`
        ))
        const jsonStr = JSON.stringify(parsed)
        const chunkSize = 200
        for (let i = 0; i < jsonStr.length; i += chunkSize) {
          controller.enqueue(encoder.encode(
            `data: ${JSON.stringify({ text: jsonStr.slice(i, i + chunkSize) })}\n\n`
          ))
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
        controller.close()
      },
    })

    return new NextResponse(readable, {
      headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' },
    })
  } catch (e) {
    console.error('[일일운세] 서버 오류:', e)
    return NextResponse.json({ error: '서버 오류' }, { status: 500 })
  }
}

const guardedDaily = guardedGeneration('daily', generate)
export async function POST(req: NextRequest) {
  const notice = await requireContentNotice(req)
  if (!notice.ok) return notice.response
  return guardedDaily(req)
}
export const maxDuration = 300
