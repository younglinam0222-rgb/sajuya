import assert from 'node:assert/strict'
import { readingTimeContext, temporalInstructions, hasElapsedPeriodFutureClaim } from '../lib/readingTime.ts'
import { birthYearOptions } from '../lib/birthYears.ts'

const lateNovember = readingTimeContext(new Date('2026-11-27T16:30:00.000Z'))
assert.equal(lateNovember.label, '2026-11-28 01:30 KST')
assert.equal(lateNovember.quarter, 4)
assert.match(temporalInstructions(lateNovember), /이미 지난 분기: 2026년 1분기·2026년 2분기·2026년 3분기/)
assert.equal(hasElapsedPeriodFutureClaim('2026년 상반기에는 큰 기회가 올 것입니다.', lateNovember), true)
assert.equal(hasElapsedPeriodFutureClaim('2026년 3분기부터 사업이 좋아질 거야.', lateNovember), true)
assert.equal(hasElapsedPeriodFutureClaim('2026년 하반기부터 기회가 열릴 거야.', lateNovember), true)
assert.equal(hasElapsedPeriodFutureClaim('지난 2026년 상반기에는 계획을 세웠고, 2027년에 검토합니다.', lateNovember), false)
assert.equal(hasElapsedPeriodFutureClaim('2026년 4분기의 남은 기간에는 계약을 확인하세요.', lateNovember), false)
const thirdQuarter = readingTimeContext(new Date('2026-06-30T15:00:00.000Z'))
assert.equal(thirdQuarter.date, '2026-07-01')
assert.equal(thirdQuarter.quarter, 3)
assert.equal(birthYearOptions(new Date('2026-11-27T15:00:00.000Z'))[0], 2012)
assert.equal(birthYearOptions(new Date('2026-11-27T15:00:00.000Z')).at(-1), 1900)
console.log('reading time checks passed')
