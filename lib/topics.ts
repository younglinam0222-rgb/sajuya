// 이용자가 고르는 고민 하나와, 그 고민이 실제로 반영되는 풀이의 위치
export const TOPICS = [
  { id: '돈/재물', label: '돈과 재물', hint: '버는 힘, 담는 힘', category: '재물운', character: 'baekhalma', examples: ['지금 하는 일로 돈을 더 모을 수 있을까요?', '부업을 시작해도 괜찮을까요?'] },
  { id: '직업/진로', label: '일과 진로', hint: '맞는 일, 옮길 때', category: '직업운', character: 'baekhalma', examples: ['지금 하는 일을 계속해도 될까요?', '일을 옮긴다면 무엇부터 준비할까요?'] },
  { id: '연애/결혼', label: '연애와 결혼', hint: '가까워지는 방식', category: '애정운', character: 'gumiho', examples: ['왜 자꾸 비슷한 사람에게 끌릴까요?', '지금 관계에서 제가 바꿀 점은 무엇일까요?'] },
  { id: '인간관계', label: '인간관계', hint: '거절과 거리', category: '인간관계', character: 'doRyeong', examples: ['거절을 못 하는 이유가 뭘까요?', '가까운 사람과 자꾸 부딪히는데 어떻게 할까요?'] },
  { id: '건강', label: '몸과 생활', hint: '쉬는 습관', category: '건강운', character: 'doRyeong', examples: ['쉽게 지치는데 어떤 습관부터 바꿀까요?'] },
  { id: '인생 전반', label: '인생 흐름', hint: '지금은 어떤 때', category: '인생흐름', character: 'sinRyeong', examples: ['지금은 움직일 때인가요, 다질 때인가요?', '앞으로 무엇에 힘을 쓰면 좋을까요?'] },
] as const
export type TopicId = typeof TOPICS[number]['id']
export const findTopic = (id: unknown) => TOPICS.find(topic => topic.id === id)
/** 고른 고민에 답하는 편. 기혼이면 연애 대신 결혼 편이 맡는다. */
export function topicCategory(id: unknown, maritalStatus?: unknown) {
  if (id === '연애/결혼' && maritalStatus === '기혼') return '결혼운'
  return findTopic(id)?.category
}
