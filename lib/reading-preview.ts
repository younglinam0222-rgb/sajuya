import { calcManse } from './sajuCalc'
import { birthSolarDate } from './manse-facts'

export type BirthPreview = { year: string | number; month: string | number; day: string | number; hour?: string; calType?: string; longitude?: number }
/** 기다리는 화면용 계산. 서버 풀이와 같은 만세력 계산을 쓰며 어디에도 보내거나 저장하지 않는다. */
export function previewManse(birth: BirthPreview) {
  const date = birthSolarDate(Number(birth.year), Number(birth.month), Number(birth.day), birth.calType ?? 'solar')
  return calcManse(date.year, date.month, date.day, birth.hour ?? '', birth.longitude)
}
export function previewBirth(birth: BirthPreview) {
  return { manse: previewManse(birth), solar: birthSolarDate(Number(birth.year), Number(birth.month), Number(birth.day), birth.calType ?? 'solar') }
}
