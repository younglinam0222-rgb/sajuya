'use client'

import Link from 'next/link'
import { buildCore } from '@/lib/reading-core'
import ReadingResult, { sajuReadingSections, type ReadingManse, type ReadingTitle } from '@/app/components/reading/ReadingResult'

// 병인·임진·계사 여섯 글자(나무 1, 불 2, 땅 1, 금속 0, 물 2)를 근거로 쓴 가상 예시
const titles: ReadingTitle[] = [
  { id: '1', category: '성격', title: '겉은 잔잔한데 속은 벌써 뛰고 있지', teaser: '여섯 글자에서 보이는 나의 중심', content: '네 중심은 물이야. 그런데 바로 아래 자리에 불이 앉았어. 겉은 조용해 보여도 속으로는 벌써 세 번은 결정했지.\n\n그래서 남들은 네가 느긋하다고 하고 너는 네가 급하다고 해. 둘 다 맞는 말이야.\n\n⚠️ 조심할 것들: 마음이 급한 날에는 답장을 한 시간 뒤에 보내.' },
  { id: '2', category: '재물운', title: '돈 들어올 문은 둘, 담을 그릇도 둘', teaser: '불은 돈, 물은 나', content: '물인 너에게 불은 돈이야. 불이 둘 보이고 너와 같은 물도 둘이지. 벌 자리와 담을 힘이 엇비슷하다는 얘기야.\n\n욕심내서 문을 더 열면 담는 쪽이 먼저 지쳐. 들어온 돈의 자리부터 정해.\n\n⚠️ 조심할 것들: 새 일은 한 번에 하나만 잡아.' },
  { id: '3', category: '애정운', title: '좋아할수록 말이 줄어드는 사람', teaser: '물 위에 앉은 불', content: '네 앉은 자리가 불이라 마음은 빨리 달아올라. 그런데 물은 속을 잘 안 보여주거든.\n\n상대는 식었다고 느낄 수 있어. 고마운 일은 그날 안에 말로 꺼내.\n\n⚠️ 조심할 것들: 서운함을 사흘 넘게 묵히지 마.' },
  { id: '4', category: '직업운', title: '맡겨주면 오래 가는 사람', teaser: '땅은 일과 책임', content: '물인 너에게 땅은 일과 책임이야. 땅이 하나라 한 자리에 힘을 모을 때 편해.\n\n이것저것 벌이는 것보다 네 이름이 남는 작은 일 하나가 나아.\n\n⚠️ 조심할 것들: 지친 날에 그만둔다는 말부터 하지 마.' },
  { id: '5', category: '건강운', title: '밤에 켜지는 생각을 끄는 법', teaser: '불과 물의 균형', content: '불과 물이 나란해서 낮에는 달리고 밤에는 생각이 많아지기 쉬워.\n\n잠들기 전 화면부터 꺼. 물 한 잔과 짧은 산책이면 시작으로 충분해.\n\n⚠️ 조심할 것들: 불편이 이어지면 운세 말고 병원에서 확인해.' },
  { id: '6', category: '인간관계', title: '거절이 늦어서 생기는 피로', teaser: '나와 같은 물이 하나 더', content: '너와 같은 물이 하나 더 있어. 사람 마음을 잘 읽는 만큼 부탁도 잘 들어오지.\n\n바로 답하지 말고 “내일 알려줄게” 하고 숨 쉴 틈을 만들어.\n\n⚠️ 조심할 것들: 돈 부탁은 그 자리에서 답하지 마.' },
  { id: '7', category: '대운', title: '10년마다 바뀌는 바람', teaser: '실제 풀이에서는 나이와 함께 계산', content: '이 자리에는 네 생일로 계산한 10년 흐름이 들어가. 지금 구간과 다음 구간이 어떻게 다른지 나이를 짚어서 말해주지.\n\n예시는 가상 인물이라 나이는 적지 않았어.\n\n⚠️ 조심할 것들: 다음 때만 기다리며 멈춰 있지 마.' },
  { id: '8', category: '인생흐름', title: '버티던 사람이 고르는 사람으로', teaser: '여섯 글자를 이어 읽기', content: '나무가 하나 있어. 물이 나무를 키우니 네 재주는 천천히 자라는 쪽이야.\n\n젊을 때 버틴 힘을 이제는 고르는 데 써. 덜어낼 일 하나를 먼저 적어.\n\n⚠️ 조심할 것들: 남의 속도를 네 기준으로 삼지 마.' },
  { id: '9', category: '어울리는 지역', title: '쇠 냄새보다 바람 드는 자리', teaser: '비어 있는 금속', content: '금속이 하나도 안 보여. 물에게 금속은 배움과 도움이니, 배우는 사람이 모이는 자리가 어울려.\n\n이사부터 할 것 없어. 도서관이나 공부 모임 하나면 돼.\n\n⚠️ 조심할 것들: 방향만 보고 큰 돈을 쓰지 마.' },
  { id: '10', category: '올해 총운', title: '남은 날은 정리, 새해는 한도부터', teaser: '질문한 시각에 남은 기간만 말하기', content: '실제 풀이는 질문한 날짜를 기준으로 남은 기간만 짚어줘. 지난 달을 앞으로 올 것처럼 말하지 않지.\n\n새로 벌이기 전에 묶인 일부터 풀어.\n\n⚠️ 조심할 것들: 연말 약속에 무리하지 마.' },
  { id: '11', category: '위기관리', title: '말이 빨라지면 쉬라는 신호', teaser: '불이 앞설 때', content: '불이 앞서면 말이 빨라지고 결정이 커져. 그때가 쉬어야 할 때야.\n\n종이에 세 줄만 쓰고 자. 아침에 다시 보면 절반은 줄어 있어.\n\n⚠️ 조심할 것들: 밤에 내린 결정은 아침에 다시 봐.' },
  { id: '12', category: '결혼운', title: '함께 사는 규칙이 마음을 지켜', teaser: '앉은 자리의 불', content: '함께 사는 자리에 불이 있으니 좋을 때는 금방 풀리고 싸울 때도 금방 커져.\n\n돈과 집안일은 말보다 글로 정해. 한 달에 한 번 같이 달력을 봐.\n\n⚠️ 조심할 것들: 가족 일은 혼자 정하지 마.' },
]
const manse: ReadingManse = {
  hourPillar: null,
  dayPillar: { stem: '癸', branch: '巳', stemKr: '계', branchKr: '사', stemElement: '水', branchElement: '火' },
  monthPillar: { stem: '壬', branch: '辰', stemKr: '임', branchKr: '진', stemElement: '水', branchElement: '土' },
  yearPillar: { stem: '丙', branch: '寅', stemKr: '병', branchKr: '인', stemElement: '火', branchElement: '木' },
  elementCount: { 木: 1, 火: 2, 土: 1, 金: 0, 水: 2 }, animal: '호랑이',
  hourStr: '시간 미입력 · 배열은 화면 설명용 가상 예시',
}

export default function SajuExamplePage() {
  const strategy = {
    overview: '잔잔한 물 아래 불씨를 품은 사주야. 벌 자리와 담을 힘이 엇비슷하니, 하나씩 잡으면 오래 가.',
    lifecycle: [
      { age: '20대', score: 0, season: '봄', desc: '가상 예시 · 몸으로 부딪히며 배우는 때.' },
      { age: '30대', score: 0, season: '여름', desc: '가상 예시 · 일과 돈이 함께 바빠지는 때.' },
      { age: '40대', score: 0, season: '가을', desc: '가상 예시 · 사람과 문서를 모으는 때.' },
      { age: '50대', score: 0, season: '가을', desc: '가상 예시 · 쌓은 것을 나누는 때.' },
      { age: '60대', score: 0, season: '겨울', desc: '가상 예시 · 속도를 고르는 때.' },
    ],
    golden_period: '실제 풀이에서는 네 10년 흐름을 근거로 힘을 쓰기 좋은 구간을 말해줘. 예시에는 가상 인물의 나이를 적지 않았어.',
    peak_guide: '첫째, 잘하는 일을 글로 남겨.\n\n둘째, 도와줄 사람과 자주 연락해.\n\n셋째, 쓸 돈의 한도를 정해.',
    warning: '⚠️ 첫째, 급한 계약은 하루 미뤄.\n\n⚠️ 둘째, 혼자 다 떠안지 마.',
    final_word: '잘 버텼다. 이제는 네 그릇부터 챙겨. 천천히 가도 할매는 안 잊어.',
  }
  const personal = {
    question: '가상 질문 · 새로운 일을 준비하면서 지금 하는 일도 계속할 수 있을까요?',
    answer: '둘 다 쥐고 싶으면 시간부터 나눠. 벌 자리와 담을 힘이 엇비슷한 사주라 한꺼번에 키우면 먼저 네가 지쳐.\n\n새 일은 일주일에 하루만 떼어서 석 달 해봐. 그다음에 정해도 늦지 않아.',
  }
  const sections = sajuReadingSections({ titles, strategy, personal })
  return <ReadingResult title="연우님의 사주 해석" subtitle="가상 인물 · 화면 구성 예시" character="baekhalma" manse={manse} sections={sections} expectedCoreCount={12}
    coreItems={buildCore({ titles, strategy, personal, intent: '직업/진로', manse })} topicCategory="직업운"
    midAction={<Link className="rr-mid" href="/saju">내 사주로 보기 →</Link>}
    statusLabel="공개 예시 · 실제 분석 아님"
    notice={<aside className="rr-status"><strong>실제 고객의 결과가 아닌 가상 예시입니다.</strong><p>인물과 사주 여섯 글자는 예시로 정한 값이고, 글은 결과 모습을 보여주려고 미리 써 둔 예시입니다. 실제 생년월일을 계산한 결과가 아니며, 분석 요청이나 결제는 발생하지 않습니다.</p></aside>}
    disclaimer="공개 예시 화면입니다. 실제 고객 정보와 상담 내용은 포함하지 않습니다."
  ><Link href="/saju">내 정보로 사주 해석 시작하기 →</Link></ReadingResult>
}
