-- 읽기 전용 진단. 아무것도 바꾸지 않으며 고객 정보 행을 조회하지 않습니다.
-- Supabase 대시보드 > SQL Editor에서 실행하세요.
SELECT '1. 생성 함수' AS item, p.proname::text AS name,
  CASE WHEN p.prosrc LIKE '%p_product <> ''saju''%' OR p.prosrc LIKE '%j.product<>''saju''%' THEN '사주만 허용 (일일운세 503의 원인)'
       WHEN p.prosrc LIKE '%credit_lots%' THEN '엽전 지갑 버전 (복구 SQL 적용 금지)'
       WHEN p.prosrc LIKE '%''saju'',''daily''%' THEN '일일운세 허용 버전'
       ELSE '알 수 없는 버전' END AS status
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname IN ('reserve_generation','finish_generation')
UNION ALL
SELECT '2. 후기 함수', f, CASE WHEN to_regprocedure(f) IS NULL THEN '없음 (후기 503의 원인)'
  WHEN NOT has_function_privilege('service_role',to_regprocedure(f),'EXECUTE') THEN 'service_role 실행 권한 없음' ELSE '정상' END
FROM unnest(ARRAY['public.list_public_reviews(timestamptz,uuid,integer)','public.my_review_status(text)',
  'public.save_my_review(text,integer,text)','public.delete_my_review(text)']) AS f
UNION ALL
SELECT '3. 테이블', t, CASE WHEN to_regclass(t) IS NULL THEN '없음'
  ELSE '있음, RLS '||(SELECT CASE WHEN relrowsecurity THEN '켜짐' ELSE '꺼짐' END FROM pg_class WHERE oid=to_regclass(t)) END
FROM unnest(ARRAY['public.users','public.readings','public.reviews','public.review_write_limits','public.generation_jobs','public.credit_lots']) AS t
UNION ALL
SELECT '4. 열', v.t||'.'||v.c, CASE WHEN EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=v.t AND column_name=v.c) THEN '있음' ELSE '없음' END
FROM (VALUES ('users','daily_trial_used'),('readings','access_verified'),('readings','product')) AS v(t,c)
ORDER BY 1,2;
