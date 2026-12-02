import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const sql = path => readFileSync(path, 'utf8')
async function base() {
  const db = new PGlite()
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;`)
  await db.exec(sql('supabase-schema.sql'))
  await db.exec(sql('supabase-schema-upgrade.sql'))
  await db.exec("INSERT INTO users(id,yeobjeun_balance) VALUES ('a',3),('b',0),('c',0)")
  await db.exec(sql('supabase-saju-free-recovery.sql'))
  const value = async (statement, args = []) => (await db.query(statement, args)).rows[0]?.value
  const reserve = (user, hash, product = 'daily', request = hash) => value(
    'SELECT public.reserve_generation($1,$2,$3,$4,$5) value', [user, hash, product, request, { characterId: 'baekhalma' }])
  const finish = (job, ok) => value('SELECT public.finish_generation($1,$2,$3,$4,$5,$6) value',
    [job.id, job.attempt, ok, ok ? 'data: [DONE]\n\n' : null, ok ? { overall: 't' } : null, ok ? { yearPillar: {} } : null])
  return { db, value, reserve, finish }
}

// 1. 이전 함수에서 운영 증상을 재현한다.
{
  const { db, reserve } = await base()
  assert.equal((await reserve('a', 'd1')).error, 'unavailable')
  await assert.rejects(db.query('SELECT public.list_public_reviews()'), /does not exist/)
  await db.close()
}

// 2. 마이그레이션 이후 일일운세
const { db, value, reserve, finish } = await base()
await db.exec(sql('supabase-ops/01-daily-and-reviews.sql'))
await db.exec(sql('supabase-ops/01-daily-and-reviews.sql'))
const used = user => value('SELECT daily_trial_used value FROM users WHERE id=$1', [user])
const first = await reserve('a', 'd1')
assert.ok(first.id)
assert.equal((await reserve('a', 'd1')).error, 'busy')
assert.deepEqual(await finish(first, false), { released: true })
assert.equal(await used('a'), false, '실패는 무료 이용권을 쓰지 않는다')
const again = await reserve('a', 'd1')
assert.notEqual(again.attempt, first.attempt)
assert.equal((await finish(first, true)).error, 'stale')
const saved = await finish(again, true)
assert.ok(saved.shareId)
assert.equal(await used('a'), true)
assert.equal((await reserve('a', 'd1', 'daily', 'other')).cached, true, '같은 결과는 다시 볼 수 있다')
assert.equal((await reserve('a', 'd2')).error, 'trial_used')
assert.equal(await used('b'), false)
assert.equal(await value('SELECT product value FROM readings WHERE share_id=$1', [saved.shareId]), 'daily')
assert.equal(await value('SELECT user_id value FROM readings WHERE share_id=$1', [saved.shareId]), 'a')
assert.equal(await value("SELECT count(*)::int value FROM readings WHERE user_id='a'"), 1)
assert.equal(await value("SELECT yeobjeun_balance value FROM users WHERE id='a'"), 3, '엽전은 변하지 않는다')

// 사주 무료 정책 유지, 검증 전 상품은 계속 차단
const saju = await reserve('a', 's1', 'saju')
assert.ok((await finish(saju, true)).shareId)
for (const product of ['gunghap', 'daeun', 'yearly', 'taekil', 'chat'])
  assert.equal((await reserve('b', 'x' + product, product)).error, 'unavailable')

// 결과가 빠진 저장은 거부되고 다시 시도할 수 있다.
const broken = await reserve('b', 'bd')
await assert.rejects(value('SELECT public.finish_generation($1,$2,true) value', [broken.id, broken.attempt]), /missing result/)
assert.equal(await used('b'), false)
await finish(broken, false)
assert.ok((await reserve('b', 'bd')).id)

// 3. 후기
const list = () => value('SELECT public.list_public_reviews() value')
const save = (user, rating, body) => value('SELECT public.save_my_review($1,$2,$3) value', [user, rating, body])
assert.deepEqual(await list(), { items: [], hasMore: false })
assert.equal((await save('c', 5, '이용 전')).error, 'ineligible')
assert.equal((await save('a', 1, '아쉬웠어요')).review.rating, 1)
assert.equal((await save('a', 2, '바로 수정')).error, 'rate_limited')
await db.exec("UPDATE review_write_limits SET last_written=now()-interval '1 minute'")
assert.equal((await save('a', 2, '수정')).review.body, '수정')
await assert.rejects(save('a', 6, 'x'))
await assert.rejects(save('a', 3, '가'.repeat(401)))
const items = (await list()).items
assert.equal(items.length, 1)
assert.deepEqual(Object.keys(items[0]).sort(), ['body', 'created_at', 'id', 'rating', 'updated_at'])
await value("SELECT public.delete_my_review('b') value")
assert.equal((await list()).items.length, 1, '다른 사람은 지울 수 없다')
await value("SELECT public.delete_my_review('a') value")
assert.equal((await list()).items.length, 0)
for (const [role, allowed] of [['anon', false], ['authenticated', false], ['service_role', true]])
  assert.equal(await value("SELECT has_function_privilege($1,'public.list_public_reviews(timestamptz,uuid,integer)','EXECUTE') value", [role]), allowed)
const diagnosis = (await db.query(sql('supabase-ops/00-diagnose-readonly.sql'))).rows
for (const name of ['reserve_generation', 'finish_generation'])
  assert.equal(diagnosis.find(row => row.name === name).status, '일일운세 허용 버전')

// 4. 되돌리기: 저장 결과는 남는다.
await db.exec(sql('supabase-ops/99-rollback-daily.sql'))
assert.equal((await reserve('c', 'z')).error, 'unavailable')
assert.equal(await value("SELECT count(*)::int value FROM readings WHERE product='daily'"), 1)
await db.close()

// 5. 엽전을 차감하는 함수가 있는 DB에서는 스스로 멈춘다.
{
  const { db } = await base()
  await db.exec("CREATE OR REPLACE FUNCTION public.reserve_generation(p_user text,p_hash text,p_product text,p_request text,p_input jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$ BEGIN UPDATE users SET yeobjeun_balance=yeobjeun_balance-1; RETURN '{}'; END $$")
  await assert.rejects(db.exec(sql('supabase-ops/01-daily-and-reviews.sql')), /엽전 지갑/)
  await db.close()
}
console.log('daily-reviews-recovery: ok')
