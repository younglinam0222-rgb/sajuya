import assert from 'node:assert/strict'
import { waitLines } from '../lib/wait-lines.ts'
const hong = { elementCount: { 木: 1, 火: 4, 土: 1, 金: 0, 水: 2 }, dayElement: '水', hourKnown: true }
for (const id of ['baekhalma', 'doRyeong', 'gumiho', 'sinRyeong']) {
  const lines = waitLines(id, hong).join(' ')
  assert.match(lines, /불 기운이 넷이나/); assert.match(lines, /금속 기운은/); assert.match(lines, /중심은 물 기운|한가운데 있는 건 물 기운/)
  assert.ok(!/여섯 글자/.test(lines)); assert.ok(!/반드시|틀림없이|운명/.test(lines))
  assert.match(waitLines(id, { ...hong, hourKnown: false }).join(' '), /여섯 글자/)
  assert.equal(waitLines(id, null).length, 5)
}
assert.match(waitLines('baekhalma', { elementCount: { 木: 2, 火: 2, 土: 2, 金: 1, 水: 1 }, dayElement: '木', hourKnown: true }).join(' '), /다섯 기운이 빠짐없이/)
console.log('motion: ok')
