// 빌드된 Next 서버 + 실제 SQL 함수(PGlite) + 가짜 AI 로 생성 과정을 처음부터 끝까지 검사한다.
// 실제 Supabase와 AI는 호출하지 않는다. 실행 전 `npm run build`가 필요하다.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { encode } from 'next-auth/jwt'
import { PGlite } from '@electric-sql/pglite'
import { registerHooks } from 'node:module'

registerHooks({ resolve: (specifier, context, next) => next(/^\.\/[\w-]+$/.test(specifier) && context.parentURL?.includes('/lib/') ? specifier + '.ts' : specifier, context) })
const { previewManse } = await import('../lib/reading-preview.ts')

const origin = 'http://127.0.0.1:3133'
const sql = path => readFileSync(path, 'utf8')
const pg = new PGlite()
await pg.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;`)
for (const file of ['supabase-schema.sql', 'supabase-schema-upgrade.sql']) await pg.exec(sql(file))
await pg.exec("INSERT INTO users(id,yeobjeun_balance) VALUES ('old',0),('a',3),('b',0),('p',0)")
await pg.exec(sql('supabase-saju-free-recovery.sql'))

// ── 필요한 만큼만 흉내 낸 Supabase ────────────────────
const failRpc = new Set()
const rpcTypes = { p_input: 'jsonb', p_result: 'jsonb', p_manse: 'jsonb' }
const dbServer = createServer(async (req, res) => {
  let raw = ''; for await (const chunk of req) raw += chunk
  const body = raw ? JSON.parse(raw) : {}, url = new URL(req.url, 'http://x')
  res.setHeader('Content-Type', 'application/json')
  const path = url.pathname.replace('/rest/v1/', '')
  try {
    if (path.startsWith('rpc/')) {
      const name = path.slice(4)
      if (failRpc.has(name) && body.p_success !== false) { res.statusCode = 500; return res.end(JSON.stringify({ code: 'XX000', message: 'CUSTOMER_SECRET_TEXT' })) }
      const keys = Object.keys(body)
      const args = keys.map(key => rpcTypes[key] && body[key] !== null ? JSON.stringify(body[key]) : body[key])
      const out = await pg.query(`SELECT public.${name}(${keys.map((key, i) => `${key} => $${i + 1}`).join(',')}) value`, args)
      return res.end(JSON.stringify(out.rows[0].value))
    }
    if (path === 'content_notice_acks') return res.end(JSON.stringify({ acknowledged_at: '2026-01-01T00:00:00.000Z', notice_version: 'content-notice-v1-20260908' }))
    if (req.method === 'POST') { res.statusCode = 201; return res.end('null') }
    const where = [], args = []
    for (const [key, value] of url.searchParams) if (value.startsWith('eq.')) { args.push(value.slice(3)); where.push(`${key}::text=$${args.length}`) }
    const order = url.searchParams.get('order') ? ' ORDER BY created_at DESC' : ''
    const rows = (await pg.query(`SELECT * FROM ${path}${where.length ? ' WHERE ' + where.join(' AND ') : ''}${order} LIMIT 5`, args)).rows
    const single = (req.headers.accept ?? '').includes('vnd.pgrst.object')
    if (single && !rows.length) { res.statusCode = 406; return res.end(JSON.stringify({ code: 'PGRST116', details: 'The result contains 0 rows', message: 'none' })) }
    return res.end(JSON.stringify(single ? rows[0] : rows))
  } catch (error) {
    res.statusCode = error.code === '42883' ? 404 : 400
    return res.end(JSON.stringify({ code: error.code ?? 'XX', message: error.message }))
  }
})
await new Promise(resolve => dbServer.listen(3134, '127.0.0.1', resolve))

// ── 가짜 AI ──────────────────────────────────────────
const para = '겉으로는 차분해 보여도 속으로는 기준이 또렷한 사람이야. 하고 싶은 일을 작게 시작하면 오래 이어갈 수 있어. 오늘은 할 일 하나만 정해서 끝까지 해봐.'
const goodDaily = { overall: para, overall_score: 72, money: para, money_score: 60, love: para, love_score: 66, health: para, health_score: 70, lucky: '흰색 / 3 / 동쪽', warning: '급하게 약속하지 마.', today_word: '천천히 가자' }
let dailyMode = [], daeunMode = [], prompts = [], badSajuOnce = ''
const daily = { good: () => JSON.stringify(goodDaily), json: () => '{"overall": "끊긴', missing: () => JSON.stringify({ ...goodDaily, money: '' }), cut: () => JSON.stringify({ ...goodDaily, love: '좋은 날이야. 그러니까' }) }
const ai = createServer(async (req, res) => {
  let raw = ''; for await (const chunk of req) raw += chunk
  const body = JSON.parse(raw), prompt = body.messages.map(m => typeof m.content === 'string' ? m.content : JSON.stringify(m.content)).join('\n')
  prompts.push(prompt + JSON.stringify(body.system ?? ''))
  res.setHeader('Content-Type', 'application/json')
  const reply = (content, stop = 'end_turn') => res.end(JSON.stringify({ id: 'msg', type: 'message', role: 'assistant', model: body.model, content, stop_reason: stop, usage: { input_tokens: 1, output_tokens: 1 } }))
  const tool = body.tool_choice?.name
  if (!tool && prompt.includes('대운(10년 단위 큰 흐름) 풀이')) {
    if (daeunMode.shift() === 'error') { res.statusCode = 529; return res.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'x' } })) }
    return reply([{ type: 'text', text: JSON.stringify({ current: para, next10: para, career: para, love: para, health: para, warning: '무리한 약속은 하루 뒤에 답해.', advice: para }) }])
  }
  if (!tool) {
    const mode = dailyMode.shift() ?? 'good'
    if (mode === 'error') { res.statusCode = 529; return res.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'x' } })) }
    if (mode === 'max') return reply([{ type: 'text', text: daily.good() }], 'max_tokens')
    return reply([{ type: 'text', text: daily[mode]() }])
  }
  const use = input => reply([{ type: 'tool_use', id: 't', name: tool, input }], 'tool_use')
  const long = [para, para, para, '⚠️ 조심할 것들: 무리한 약속은 하루 뒤에 답해.'].join('\n\n')
  if (tool === 'submit_judgments') {
    const ids = prompt.match(/판결문 ([\d번, ]+)을 작성해/)[1].match(/\d+/g)
    const bad = badSajuOnce; badSajuOnce = ''
    const titles = ids.map(id => ({ id, category: '성격', title: `${id}번째 이야기를 꺼내볼게`, teaser: '한 줄', is_free: true, content: bad ? `${long}\n\n${bad}` : long }))
    return use({ titles })
  }
  if (tool === 'submit_strategy') return use({ overview: para, golden_period: para, peak_guide: para, warning: '⚠️ 첫째, 무리한 약속은 미뤄두고 하루 뒤에 다시 답해.', final_word: para,
    lifecycle: ['20대', '30대', '40대', '50대', '60대'].map(age => ({ age, score: 60, season: '봄', desc: '기준을 세우는 시기야.' })) })
  return use({ answer: long })
})
await new Promise(resolve => ai.listen(3135, '127.0.0.1', resolve))

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3133'], { env: {
  PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NEXTAUTH_URL: origin, NEXTAUTH_SECRET: 'build-placeholder', SUPABASE_URL: 'http://127.0.0.1:3134', NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:3134',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'build-placeholder', SUPABASE_SERVICE_ROLE_KEY: 'build-placeholder', ANTHROPIC_API_KEY: 'test', ANTHROPIC_BASE_URL: 'http://127.0.0.1:3135' }, stdio: ['ignore', 'pipe', 'pipe'] })
let logs = ''; for (const stream of [server.stdout, server.stderr]) stream.on('data', chunk => { logs += chunk })
try {
  for (let i = 0; ; i++) { try { if ((await fetch(origin + '/daily')).ok) break } catch {} assert.ok(i < 100, 'server start: ' + logs); await new Promise(r => setTimeout(r, 200)) }
  const headers = async user => ({ Cookie: 'next-auth.session-token=' + await encode({ token: { sub: user }, secret: 'build-placeholder' }), Origin: origin, 'Content-Type': 'application/json' })
  const post = async (user, route, body) => { const r = await fetch(`${origin}/api/${route}`, { method: 'POST', headers: await headers(user), body: JSON.stringify(body) }); return { status: r.status, text: await r.text() } }
  const get = async (user, route) => { const r = await fetch(`${origin}/api/${route}`, { headers: user ? await headers(user) : {} }); return { status: r.status, body: await r.json() } }
  const scalar = async (q, a = []) => Object.values((await pg.query(q, a)).rows[0])[0]
  const birth = { name: '홍길동', year: '1986', month: '4', day: '19', hour: '09:35', gender: 'male', characterId: 'baekhalma', calType: 'solar' }

  // 1. 이전 함수: 운영과 같은 503
  let r = await post('old', 'daily', { ...birth, requestId: 'request-old-1' })
  assert.equal(r.status, 503); assert.match(r.text, /무료 이용권은 사용되지 않았어요/); assert.match(r.text, /PRODUCT_UNAVAILABLE/)
  r = await get(null, 'reviews')
  assert.equal(r.status, 503, '함수가 없으면 0건으로 숨기지 않고 오류로 알린다'); assert.ok(r.body.errorId)
  assert.match(logs, /"operation":"list_public_reviews"/)

  // 2. 마이그레이션 적용 뒤
  await pg.exec(sql('supabase-ops/01-daily-and-reviews.sql'))
  r = await get(null, 'reviews'); assert.equal(r.status, 200); assert.deepEqual(r.body.items, [])
  const used = user => scalar('SELECT daily_trial_used FROM users WHERE id=$1', [user])
  const saved = user => scalar("SELECT count(*)::int FROM readings WHERE user_id=$1 AND product='daily'", [user])
  // AI 오류·형식 오류·누락·끊김·길이 초과: 두 번 다 실패하면 저장하지 않고 이용권도 그대로다.
  const cool = () => pg.exec("UPDATE generation_jobs SET created_at=now()-interval '20 minutes',updated_at=now()-interval '20 minutes'; DELETE FROM generation_requests; UPDATE generation_attempts SET created_at=now()-interval '20 minutes'")
  let n = 0
  for (const mode of ['error', 'json', 'missing', 'cut', 'max']) {
    dailyMode = [mode, mode]
    r = await post('a', 'daily', { ...birth, requestId: `request-fail-${++n}` })
    assert.ok(r.status >= 500, `${mode} ${r.status}`)
    assert.equal(await used('a'), false, mode); assert.equal(await saved('a'), 0, mode)
    await cool()
  }
  // DB 저장 실패
  failRpc.add('finish_generation'); dailyMode = ['good']
  r = await post('a', 'daily', { ...birth, requestId: 'request-save-fail' })
  assert.ok(r.status >= 500); assert.ok(!r.text.includes('CUSTOMER_SECRET')); assert.ok(!logs.includes('CUSTOMER_SECRET'))
  assert.equal(await used('a'), false); assert.equal(await saved('a'), 0)
  failRpc.clear(); await cool()
  // 한 번 실패한 뒤 자동 재시도로 성공, 동시 요청은 한 건만 생성
  dailyMode = ['cut', 'good']; prompts = []
  const twice = await Promise.all(['request-ok-0001', 'request-ok-0002'].map(requestId => post('a', 'daily', { ...birth, requestId })))
  assert.deepEqual(twice.map(x => x.status).sort(), [200, 409], JSON.stringify(twice).slice(0, 300))
  assert.equal(prompts.length, 2); assert.equal(await saved('a'), 1); assert.equal(await used('a'), true)
  r = await get('a', 'daily'); assert.equal(r.body.trialUsed, true); assert.equal(r.body.cached.result.overall_score, 72)
  const shareId = r.body.cached.shareId
  assert.equal((await get('a', `readings/${shareId}`)).status, 200)
  assert.notEqual((await get('b', `readings/${shareId}`)).status, 200, '다른 사람은 볼 수 없다')
  assert.equal((await get(null, `readings/${shareId}`)).status, 401)
  assert.equal((await post('a', 'daily', { ...birth, name: '다른이름', requestId: 'request-second' })).status, 403)
  assert.equal(await scalar("SELECT yeobjeun_balance FROM users WHERE id='a'"), 3)
  // 요청 날짜가 결과에 남고, 자정이 지나면 오늘 결과로 보이지 않는다.
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' })
  assert.equal(await scalar("SELECT saju_data->'saju'->>'readingDate' FROM readings WHERE product='daily'"), today)
  await pg.exec("UPDATE readings SET saju_data=jsonb_set(saju_data,'{saju,readingDate}','\"2026-01-01\"') WHERE product='daily'")
  r = await get('a', 'daily'); assert.equal(r.body.cached, null); assert.equal(r.body.trialUsed, true)

  // 3. 상대방 세 경우: 저장값과 AI 전달값
  const saju = { ...birth, gender: 'female', year: '1991', month: '8', day: '24', hour: '14:20', name: '사라킴', questionIntent: '연애/결혼', maritalStatus: '미혼', occupation: '프리랜서', personalQuestion: '지금 만나는 사람과 결혼해도 될까요?' }
  const stored = async () => scalar("SELECT input->'partnerInfo' FROM generation_jobs WHERE product='saju' ORDER BY created_at DESC LIMIT 1")
  const run = async (extra, requestId) => { prompts = []; await cool(); const out = await post('p', 'saju', { ...saju, ...extra, requestId }); assert.equal(out.status, 200, out.text.slice(0, 400) + logs.slice(-1500)); assert.ok(out.text.includes('[DONE]')); return prompts.join('\n') }
  const entered = await run({ partnerInfo: { entered: true, name: '', year: '1992', month: '5', day: '10', hour: '', gender: 'male' } }, 'request-partner-1')
  assert.match(entered, /1992년 5월 10일생\(양력\) \/ 남성 \/ 원숭이띠/); assert.equal((await stored()).year, 1992)
  for (const [i, partnerInfo] of [{ name: '', year: '1990', month: '1', day: '1', hour: '', gender: 'male' }, undefined].entries()) {
    const text = await run({ partnerInfo, occupation: '프리랜서' + i }, `request-partner-${i + 2}`)
    assert.ok(!text.includes('1990')); assert.match(text, /\[상대방 정보\] 입력되지 않음/); assert.equal(await stored(), null)
  }
  assert.equal((await post('p', 'saju', { ...saju, partnerInfo: { entered: true, year: '1990', month: '', day: '', gender: 'male' }, requestId: 'request-partner-4' })).status, 400)
  // 고른 고민은 정해진 한 편과 실행 조언에만 들어가고, 질문은 따로 답한다.
  for (const [intent, marital, category] of [['돈/재물', '', '재물운'], ['연애/결혼', '기혼', '결혼운'], ['인간관계', '', '인간관계']]) {
    const text = await run({ questionIntent: intent, maritalStatus: marital, personalQuestion: '', occupation: '고민' + category }, 'request-topic-' + (++n))
    const asked = prompts.filter(p => /판결문 [\d번, ]+을 작성해/.test(p))
    assert.equal(asked.filter(p => p.includes(`"${category}" 편의 첫 문단 첫 문장에서`)).length, 1, category)
    assert.equal(asked.filter(p => p.includes('이 궁금증은 다른 편이 맡는다')).length, 5)
    assert.equal(prompts.filter(p => p.includes('peak_guide의 "첫째"는 반드시 이 궁금증')).length, 1); assert.ok(!text.includes('undefined'))
  }
  // 기다리는 화면의 사주는 서버가 저장하는 사주와 같다.
  await pg.exec("INSERT INTO users(id) VALUES ('w') ON CONFLICT DO NOTHING")
  const cases = [{}, { hour: '' }, { hour: '23:30' }, { hour: '00:20' }, { year: '1990', month: '2', day: '4' }, { calType: 'lunar', year: '1988', month: '1', day: '15' }, { hour: '13:10', longitude: 126.85 }]
  for (const [i, extra] of cases.entries()) {
    await cool()
    const input = { ...birth, ...extra, name: '비교' + i }
    const out = await post('w', 'saju', { ...input, requestId: `request-preview-${i}` })
    assert.equal(out.status, 200, out.text.slice(0, 200))
    const server = out.text.split('\n').filter(line => line.startsWith('data: {')).map(line => JSON.parse(line.slice(6))).find(event => event.type === 'manse').data
    const mine = previewManse(input)
    for (const key of ['yearPillar', 'monthPillar', 'dayPillar', 'hourPillar'])
      assert.equal(mine[key] && mine[key].stem + mine[key].branch, server[key] && server[key].stem + server[key].branch, JSON.stringify(extra) + key)
    assert.deepEqual({ ...mine.elementCount }, server.elementCount)
  }
  // 계산하지 않은 사실이 섞이면 다시 쓰고, 저장 결과에는 남지 않는다.
  badSajuOnce = '양인살이 있어서 1990년생 말띠 남자친구와는 어려워.'
  await run({ occupation: '다시쓰기' }, 'request-quality-1')
  assert.ok(prompts.length > 8, '문제 있는 묶음만 다시 생성'); assert.ok(prompts.some(p => p.includes('앞선 답의 문제')))
  assert.equal(await scalar("SELECT count(*)::int FROM readings WHERE ai_result::text LIKE '%양인살%'"), 0)
  assert.ok(!logs.includes('사라킴') && !logs.includes('결혼해도'), '로그에 이름과 질문이 남지 않는다')
  // 대운: 서버 계산값으로 풀이, 처음 1회 무료 (02 적용 전에는 준비 중)
  await pg.exec("INSERT INTO users(id) VALUES ('dv'),('dw') ON CONFLICT DO NOTHING")
  const dv = { ...birth, name: '대운손님', year: '1990', month: '1', day: '15', hour: '', characterId: 'sinRyeong' }
  await cool()
  let d = await post('dv', 'daeun', { ...dv, requestId: 'request-daeun-0' })
  assert.equal(d.status, 503, d.text); assert.ok(d.text.includes('사용되지 않'))
  assert.equal((await get('dv', 'daeun')).body.open, false, '표가 없으면 준비 중')
  await pg.exec(sql('supabase-ops/02-product-trials.sql'))
  assert.deepEqual((await get(null, 'daeun')).body, { open: true, trialUsed: false, latest: null })
  assert.equal((await get('dv', 'daeun')).body.trialUsed, false)
  daeunMode = ['error', 'error']; await cool()
  d = await post('dw', 'daeun', { ...dv, requestId: 'request-daeun-err' })
  assert.notEqual(d.status, 200)
  assert.equal(await scalar("SELECT count(*)::int FROM product_trials WHERE user_id='dw'"), 0, 'AI 실패는 무료 횟수를 쓰지 않음')
  prompts = []; await cool()
  d = await post('dv', 'daeun', { ...dv, requestId: 'request-daeun-1' })
  assert.equal(d.status, 200, d.text.slice(0, 300))
  const dp = prompts.find(p => p.includes('10년 대운 표'))
  assert.ok(dp && dp.includes('뱀띠') && !dp.includes('말띠'), '1990년 1월생은 입춘 전이라 뱀띠')
  assert.ok(dp.includes('← 지금') && dp.includes('정오 기준'))
  const dm = d.text.split('\n').filter(l => l.startsWith('data: {')).map(l => JSON.parse(l.slice(6))).find(e => e.type === 'manse').data
  assert.ok(Array.isArray(dm.daeun) && dm.daeun.length >= 8 && dm.daeun.filter(r => r.current).length === 1)
  assert.equal(dm.yearPillar.stem + dm.yearPillar.branch, '己巳')
  assert.equal(await scalar("SELECT count(*)::int FROM readings WHERE user_id='dv' AND product='daeun' AND access_verified"), 1)
  assert.equal(await scalar("SELECT count(*)::int FROM product_trials WHERE user_id='dv' AND product='daeun'"), 1)
  const st = (await get('dv', 'daeun')).body
  assert.equal(st.trialUsed, true); assert.ok(st.latest)
  const savedDaeun = await get('dv', 'readings/' + st.latest)
  assert.equal(savedDaeun.body.full_access, true); assert.ok(savedDaeun.body.ai_result.includes('current'))
  await cool()
  assert.equal((await post('dv', 'daeun', { ...dv, requestId: 'request-daeun-1' })).status, 200, '같은 요청은 저장된 결과')
  await cool()
  const again = await post('dv', 'daeun', { ...dv, name: '다른이름', requestId: 'request-daeun-2' })
  assert.equal(again.status, 403); assert.ok(again.text.includes('무료'))
  assert.equal(await scalar("SELECT count(*)::int FROM readings WHERE user_id='dv' AND product='daeun'"), 1)
  for (const p of ['yearly', 'gunghap', 'taekil']) { await cool(); assert.equal((await post('dv', p, { ...dv, targetYear: 2027, targetMonth: 3, requestId: 'request-closed-' + p })).status, 503, p + ' 아직 닫힘') }
  console.log('generation-http: ok')
} catch (error) { console.error(logs.slice(-4000)); throw error } finally { server.kill(); dbServer.close(); ai.close(); await pg.close() }
process.exit(0)
