-- 읽기 전용 백업. 지금 운영에 있는 함수 정의·권한·표 구조만 읽습니다. 고객 행은 조회하지 않습니다.
-- 결과를 저장해 두면 복구 전 상태로 정확히 되돌릴 수 있습니다.
SELECT '함수' AS kind, p.oid::regprocedure::text AS name, pg_get_functiondef(p.oid) AS definition, coalesce(p.proacl::text,'') AS grants
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN ('reserve_generation','finish_generation','list_public_reviews','my_review_status','save_my_review','delete_my_review')
UNION ALL
SELECT '열', c.table_name||'.'||c.column_name, c.data_type||CASE WHEN c.is_nullable='NO' THEN ' NOT NULL' ELSE '' END||coalesce(' DEFAULT '||c.column_default,''), ''
FROM information_schema.columns c
WHERE c.table_schema='public' AND c.table_name IN ('users','readings','reviews','review_write_limits','generation_jobs','generation_requests','generation_attempts')
UNION ALL
SELECT '제약', k.conrelid::regclass::text||'.'||k.conname, pg_get_constraintdef(k.oid), ''
FROM pg_constraint k
WHERE k.conrelid IN (SELECT to_regclass(t) FROM unnest(ARRAY['public.users','public.readings','public.reviews','public.generation_jobs','public.generation_requests']) t)
ORDER BY 1,2;
