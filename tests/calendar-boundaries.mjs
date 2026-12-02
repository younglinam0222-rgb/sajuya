// 현재 계산(하루 단위 절기)과 절기 시각까지 따진 계산을 비교해, 차이가 절기 당일에만 나는지 확인한다.
import assert from 'node:assert/strict'
import Lunar from 'lunar-javascript'
import { validReadingInput } from '../lib/input-validation.ts'
import { birthSolarDate } from '../lib/manse-facts.ts'
let days = 0, differ = 0
for (let t = Date.UTC(1920, 0, 1); t < Date.UTC(2026, 0, 1); t += 86400000) {
  const d = new Date(t), ymd = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]
  const lunar = Lunar.Solar.fromYmdHms(...ymd, 12, 0, 0).getLunar(); days++
  const day = [lunar.getYearInGanZhiByLiChun(), lunar.getMonthInGanZhi()], exact = [lunar.getYearInGanZhiExact(), lunar.getMonthInGanZhiExact()]
  if (day.join() !== exact.join()) { differ++; assert.ok(lunar.getJie(), '절기 당일이 아닌 날의 차이: ' + ymd) }
  assert.equal(lunar.getDayInGanZhi(), lunar.getDayInGanZhiExact2(), ymd.join())
}
const time = (h, m = 0, d = 19) => { const l = Lunar.Solar.fromYmdHms(1986, 4, d, h, m, 0).getLunar(); return [l.getDayInGanZhi(), l.getTimeInGanZhi()] }
assert.equal(time(22, 59)[1][1], '亥')
for (const [h, m] of [[23, 0], [23, 59], [0, 0], [0, 59]]) assert.equal(time(h, m)[1][1], '子')
assert.equal(time(1)[1][1], '丑')
assert.equal(time(23)[0], time(12)[0]); assert.notEqual(time(0, 0, 20)[0], time(23)[0])
const input = { name: '가', year: '1990', month: '2', day: '3', calType: 'solar', hour: '' }
const ok = extra => validReadingInput('saju', { ...input, ...extra })
assert.ok(ok({})); assert.ok(ok({ year: '1900' })); assert.ok(ok({ year: String(new Date().getFullYear()) }))
for (const bad of [{ year: '1899' }, { year: String(new Date().getFullYear() + 1) }, { year: '' }, { month: '' }, { day: '' }, { day: '30' }, { hour: '24:00' }, { isLeapMonth: true }]) assert.equal(ok(bad), false, JSON.stringify(bad))
assert.ok(birthSolarDate(1990, 1, 1, 'lunar'))
console.log(`calendar-boundaries: ok (${days}일 중 정오 기준 절기 시각 차이 ${differ}일, 모두 절기 당일)`)
