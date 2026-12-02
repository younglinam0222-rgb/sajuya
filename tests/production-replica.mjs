// 2026-12-02 운영 DB에서 확인한 표 구조와 함수를 복제해 복구와 되돌리기를 예행연습한다.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
const q = f => fs.readFileSync('supabase-ops/' + f, 'utf8')
const db = new PGlite()
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE TABLE users(id text PRIMARY KEY,name text,email text UNIQUE,image text,yeobjeun_balance integer DEFAULT 0,streak_days integer,last_visit timestamptz,created_at timestamptz DEFAULT now());
CREATE TABLE readings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),share_id text NOT NULL UNIQUE,saju_data jsonb,character_id text,occupation_id text,ai_result text,is_paid boolean,created_at timestamptz DEFAULT now(),user_id text,user_email text,access_verified boolean NOT NULL DEFAULT false,product text NOT NULL DEFAULT 'saju');
CREATE TABLE generation_jobs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id text NOT NULL REFERENCES users(id),fingerprint text NOT NULL,product text NOT NULL,status text NOT NULL DEFAULT 'running' CHECK(status IN('running','failed','done')),attempt uuid NOT NULL,trial boolean NOT NULL,input jsonb NOT NULL,response text,reading_id uuid REFERENCES readings(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(user_id,fingerprint));
CREATE TABLE generation_requests(user_id text NOT NULL REFERENCES users(id),request_id text NOT NULL,job_id uuid NOT NULL REFERENCES generation_jobs(id),PRIMARY KEY(user_id,request_id));
CREATE TABLE generation_attempts(id uuid PRIMARY KEY,user_id text NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now());
INSERT INTO users(id,yeobjeun_balance) SELECT 'u'||g,CASE WHEN g=1 THEN 5 ELSE 0 END FROM generate_series(1,7) g;
INSERT INTO readings(share_id,user_id,ai_result,access_verified) SELECT 's'||g,'u'||(1+g%7),'x',g<=12 FROM generate_series(1,91) g;`)
await db.exec(q('98-restore-production-functions-20261202.sql'))
const value = async (s, a = []) => (await db.query(s, a)).rows[0]?.value
const functions = async () => JSON.stringify((await db.query(`SELECT proname,md5(regexp_replace(prosrc,'\\s+','','g')) m,length(prosrc) l,proacl::text a FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND proname LIKE '%_generation' ORDER BY 1`)).rows)
const data = () => value("SELECT json_build_object('u',(SELECT count(*) FROM users),'b',(SELECT sum(yeobjeun_balance) FROM users),'r',(SELECT md5(string_agg(r::text,'' ORDER BY id)) FROM readings r))::text value")
const before = await functions(), rows = await data()
if (process.argv.includes('--show')) console.log(before)
const reserve = (u, h, p) => value('SELECT reserve_generation($1,$2,$3,$2,$4) value', [u, h, p, {}])
assert.equal((await reserve('u2', 'h', 'daily')).error, 'unavailable')
await db.exec(q('01-daily-and-reviews.sql')); await db.exec(q('01-daily-and-reviews.sql'))
assert.equal(await data(), rows)
const job = await reserve('u2', 'h', 'daily'); assert.ok(job.id)
assert.ok((await value('SELECT finish_generation($1,$2,true,$3,$4,$5) value', [job.id, job.attempt, 'ok', { a: 1 }, { y: 1 }])).shareId)
assert.equal((await reserve('u2', 'h2', 'daily')).error, 'trial_used')
assert.ok((await reserve('u3', 's', 'saju')).id)
assert.deepEqual((await value('SELECT list_public_reviews() value')).items, [])
assert.equal((await value("SELECT my_review_status('u2') value")).eligible, true)
assert.ok((await value("SELECT save_my_review('u2',5,'t') value")).review)
assert.equal((await value('SELECT list_public_reviews() value')).items.length, 1)
assert.equal(await value('SELECT sum(yeobjeun_balance)::int value FROM users'), 5)
for (const role of ['anon', 'authenticated']) assert.equal(await value(`SELECT has_function_privilege('${role}','public.save_my_review(text,integer,text)','EXECUTE') value`), false)
// 02: 대운·연도별·궁합·택일 상품별 처음 1회 무료
assert.equal((await reserve('u4', 'd0', 'daeun')).error, 'unavailable')
const beforeTrials = await data()
await db.exec(q('02-product-trials.sql')); await db.exec(q('02-product-trials.sql'))
assert.equal(await data(), beforeTrials)
const finish = (j, ok = true) => value('SELECT finish_generation($1,$2,$3,$4,$5,$6) value', [j.id, j.attempt, ok, ok ? 'ok' : null, ok ? { a: 1 } : null, ok ? { y: 1 } : null])
const d1 = await reserve('u4', 'd1', 'daeun'); assert.ok(d1.id); await finish(d1, false)
assert.equal(await value("SELECT count(*)::int value FROM product_trials WHERE user_id='u4'"), 0, '실패하면 무료 횟수를 쓰지 않음')
const d2 = await reserve('u4', 'd1', 'daeun'); assert.ok(d2.id); assert.ok((await finish(d2)).shareId)
assert.equal((await reserve('u4', 'd1', 'daeun')).cached, true, '같은 입력은 저장된 결과를 다시 보여줌')
assert.equal((await reserve('u4', 'd2', 'daeun')).error, 'trial_used', '다른 입력으로 두 번째 대운은 막음')
await db.exec("UPDATE generation_jobs SET reading_id=NULL WHERE user_id='u4'; DELETE FROM generation_requests WHERE user_id='u4'; DELETE FROM generation_jobs WHERE user_id='u4'; DELETE FROM readings WHERE user_id='u4' AND product='daeun'")
assert.equal((await reserve('u4', 'd3', 'daeun')).error, 'trial_used', '결과를 지워도 무료 횟수는 돌아오지 않음')
for (const [h, p] of [['y1', 'yearly'], ['g1', 'gunghap'], ['t1', 'taekil']]) { const j = await reserve('u4', h, p); assert.ok(j.id, p); assert.ok((await finish(j)).shareId, p) }
assert.equal(await value("SELECT count(*)::int value FROM product_trials WHERE user_id='u4'"), 4)
assert.equal((await reserve('u5', 'd9', 'other')).error, 'unavailable')
assert.equal(await value('SELECT sum(yeobjeun_balance)::int value FROM users'), 5, '엽전은 그대로')
for (const role of ['anon', 'authenticated']) assert.equal(await value(`SELECT has_table_privilege('${role}','public.product_trials','SELECT') value`), false)
await db.exec(q('01-daily-and-reviews.sql'))
assert.equal((await reserve('u6', 'd0', 'daeun')).error, 'unavailable', '01을 다시 실행하면 되돌아감')
await db.exec(q('98-restore-production-functions-20261202.sql'))
assert.equal(await functions(), before)
console.log('production-replica: ok')
