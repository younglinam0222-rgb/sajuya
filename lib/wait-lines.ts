// 기다리는 동안 보여줄 대사. 계산값(오행 개수·일간)만 말하고 미래나 성격은 말하지 않는다.
export type WaitFacts = { elementCount: Record<string, number>; dayElement: string; hourKnown: boolean }
const PLAIN: Record<string, string> = { 木: '나무', 火: '불', 土: '땅', 金: '금속', 水: '물' }
const COUNT = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟']

type Voice = {
  open: string; hour: string; strong: (element: string, count: string) => string; none: (element: string) => string
  full: string; center: (element: string) => string; wait: string[]
}
const VOICES: Record<string, Voice> = {
  baekhalma: {
    open: '어디 보자… 네 사주를 한 장씩 펴볼까?', hour: '태어난 시각이 없으니 여섯 글자로 볼게.',
    strong: (e, n) => `${e} 기운이 ${n}이나 있네?`, none: e => `${e} 기운은 하나도 안 보이는구나.`,
    full: '다섯 기운이 빠짐없이 다 있네.', center: e => `네 중심은 ${e} 기운이야.`,
    wait: ['할매가 한 글자씩 짚어보는 중이야.', '대충 볼 거면 시작도 안 했어.', '급하게 굴지 말고 물이나 한 잔 마셔.', '거의 다 봤어. 자리 지키고 있어.'],
  },
  doRyeong: {
    open: '자, 네 사주를 근본부터 짚어볼게.', hour: '태어난 시각이 없으니 여섯 글자로 볼게.',
    strong: (e, n) => `${e} 기운이 ${n}이나 모여 있네.`, none: e => `${e} 기운은 글자에 보이지 않아.`,
    full: '다섯 기운이 고루 다 들어 있네.', center: e => `너를 나타내는 중심은 ${e} 기운이야.`,
    wait: ['글자끼리 어떻게 어울리는지 보고 있어.', '어려운 말은 쉽게 바꾸는 중이야.', '조금 걸리지만 꼼꼼히 볼게.', '천천히 숨 한번 고르고 기다려줘.'],
  },
  gumiho: {
    open: '어머, 어디 네 마음부터 펼쳐볼까?', hour: '태어난 시각은 비밀이구나. 여섯 글자로 볼게.',
    strong: (e, n) => `호호, ${e} 기운이 ${n}이나 숨어 있네.`, none: e => `${e} 기운은 한 톨도 안 보이는걸.`,
    full: '다섯 기운이 하나도 빠지지 않았네.', center: e => `네 한가운데 있는 건 ${e} 기운이야.`,
    wait: ['서두르면 재미없잖아. 조금만 기다려.', '글자 사이에 숨은 이야기를 읽는 중이야.', '내가 허투루 말하는 거 봤니?', '곧 다 들려줄게.'],
  },
  sinRyeong: {
    open: '허허, 이 사람. 어디 한번 펼쳐보세.', hour: '태어난 시각을 모르니 여섯 글자로 보겠네.',
    strong: (e, n) => `${e} 기운이 ${n}이나 자리를 잡았구먼.`, none: e => `${e} 기운은 보이지 않는구먼.`,
    full: '다섯 기운이 모두 갖추어져 있구먼.', center: e => `자네의 중심은 ${e} 기운일세.`,
    wait: ['산은 서두르지 않는 법이지.', '글자 하나하나를 들여다보고 있네.', '바람 소리 한번 듣고 있게나.', '이제 곧 이야기를 들려주겠네.'],
  },
}

export function waitLines(characterId: string, facts?: WaitFacts | null): string[] {
  const voice = VOICES[characterId] ?? VOICES.baekhalma
  if (!facts) return [voice.open, ...voice.wait]
  const entries = Object.entries(PLAIN).map(([key, name]) => [name, facts.elementCount[key] ?? 0] as const)
  const strong = entries.reduce((best, item) => item[1] > best[1] ? item : best)
  const none = entries.find(item => item[1] === 0)
  return [
    voice.open,
    ...(facts.hourKnown ? [] : [voice.hour]),
    voice.center(PLAIN[facts.dayElement]),
    voice.strong(strong[0], COUNT[strong[1]]),
    none ? voice.none(none[0]) : voice.full,
    ...voice.wait,
  ]
}
