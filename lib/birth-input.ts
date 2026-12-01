export type TimeInput = { h: string; m: string; unknown: boolean }
export type BirthInput = { name: string; year: string; month: string; day: string; gender: string; calType: 'solar' | 'lunar'; time: TimeInput }

export const timeValue = (time: TimeInput) => !time.unknown && time.h && time.m ? `${time.h}:${time.m}` : ''
export function readTime(hour?: string, unknown = false): TimeInput {
  const [h = '', m = ''] = (hour ?? '').split(':')
  return { h: h.padStart(h ? 2 : 0, '0'), m: h ? (m || '00') : '', unknown: !h && unknown }
}
/** 다음으로 넘어가기 전에 알려줄 첫 번째 문제. 없으면 빈 문자열 */
export function birthProblem(birth: BirthInput): string {
  if (!birth.name.trim()) return '이름을 적어주세요. 별명도 괜찮아요.'
  if (!birth.year || !birth.month || !birth.day) return '태어난 해·달·날을 모두 골라주세요.'
  if (birth.calType === 'solar') {
    const [y, m, d] = [birth.year, birth.month, birth.day].map(Number)
    const date = new Date(Date.UTC(y, m - 1, d))
    if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return '달력에 없는 날짜예요. 일을 다시 골라주세요.'
  }
  if (!birth.time.unknown && Boolean(birth.time.h) !== Boolean(birth.time.m)) return '시와 분을 모두 고르거나 ‘태어난 시각을 몰라요’에 표시해주세요.'
  if (!birth.time.unknown && !birth.time.h) return '태어난 시각을 고르거나 ‘태어난 시각을 몰라요’에 표시해주세요.'
  if (!['male', 'female'].includes(birth.gender)) return '성별을 골라주세요. 10년 흐름의 방향을 계산할 때 써요.'
  return ''
}
