-- 일일운세 503과 후기 503 복구 마이그레이션 (여러 번 실행해도 안전합니다).
-- 전제: supabase-saju-free-recovery.sql이 적용된 DB.
-- 바꾸지 않는 것: 엽전 잔액, 결제·환불 행, 기존 결과, 사주 풀이 무료 정책.
-- 되돌리기: supabase-ops/99-rollback-daily.sql
BEGIN;
DO $$
BEGIN
  IF to_regclass('public.generation_jobs') IS NULL THEN
    RAISE EXCEPTION '중단: supabase-saju-free-recovery.sql이 먼저 필요합니다.';
  END IF;
  -- 엽전을 차감하는 함수가 이미 있으면 덮어쓰지 않습니다.
  IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
            WHERE n.nspname='public' AND p.proname IN ('reserve_generation','finish_generation')
              AND (p.prosrc LIKE '%credit_lots%' OR p.prosrc LIKE '%yeobjeun_balance%')) THEN
    RAISE EXCEPTION '중단: 엽전 지갑 버전의 생성 함수가 적용돼 있습니다.';
  END IF;
END $$;

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS daily_trial_used boolean NOT NULL DEFAULT false;
-- 이미 받은 일일운세가 있으면 무료 1회를 쓴 것으로 봅니다.
UPDATE public.users u SET daily_trial_used=true
 WHERE NOT u.daily_trial_used AND EXISTS(SELECT 1 FROM public.readings r
   WHERE r.user_id=u.id AND r.product='daily' AND r.access_verified);

CREATE OR REPLACE FUNCTION public.reserve_generation(
  p_user text, p_hash text, p_product text, p_request text, p_input jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE j public.generation_jobs; linked uuid; a uuid; trial_used boolean;
BEGIN
  IF p_product IS NULL OR p_product NOT IN ('saju','daily') OR p_user IS NULL OR p_hash IS NULL OR p_request IS NULL
     OR p_input IS NULL OR jsonb_typeof(p_input) <> 'object' THEN
    RETURN jsonb_build_object('error','unavailable');
  END IF;
  SELECT daily_trial_used INTO trial_used FROM public.users WHERE id=p_user FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','account'); END IF;
  UPDATE public.generation_jobs SET status='failed',updated_at=now()
    WHERE user_id=p_user AND status='running'
      AND updated_at < now()-interval '20 minutes';
  SELECT * INTO j FROM public.generation_jobs
    WHERE user_id=p_user AND fingerprint=p_hash FOR UPDATE;
  SELECT job_id INTO linked FROM public.generation_requests
    WHERE user_id=p_user AND request_id=p_request;
  IF linked IS NOT NULL AND (j.id IS NULL OR linked<>j.id) THEN
    RETURN jsonb_build_object('error','conflict');
  END IF;
  IF j.id IS NOT NULL THEN
    INSERT INTO public.generation_requests(user_id,request_id,job_id)
      VALUES(p_user,p_request,j.id) ON CONFLICT DO NOTHING;
    IF j.status='done' THEN
      RETURN jsonb_build_object('cached',true,'response',j.response,'id',j.id);
    END IF;
    IF j.status='running' THEN RETURN jsonb_build_object('error','busy'); END IF;
  END IF;
  IF EXISTS(SELECT 1 FROM public.generation_jobs
            WHERE user_id=p_user AND status='running') THEN
    RETURN jsonb_build_object('error','busy');
  END IF;
  -- 저장된 일일운세는 위에서 다시 보여줍니다. 새로 만들 때만 무료 1회를 확인하고,
  -- 이용권은 finish_generation이 성공했을 때만 소진됩니다.
  IF p_product='daily' AND trial_used THEN
    RETURN jsonb_build_object('error','trial_used');
  END IF;
  IF (SELECT count(*) FROM public.generation_attempts
      WHERE user_id=p_user AND created_at>now()-interval '10 minutes') >= 6 THEN
    RETURN jsonb_build_object('error','rate');
  END IF;
  a=gen_random_uuid();
  IF j.id IS NULL THEN
    INSERT INTO public.generation_jobs(user_id,fingerprint,product,attempt,trial,input)
      VALUES(p_user,p_hash,p_product,a,true,p_input) RETURNING * INTO j;
  ELSE
    UPDATE public.generation_jobs SET status='running',attempt=a,updated_at=now()
      WHERE id=j.id RETURNING * INTO j;
  END IF;
  INSERT INTO public.generation_attempts(id,user_id) VALUES(a,p_user);
  INSERT INTO public.generation_requests(user_id,request_id,job_id)
    VALUES(p_user,p_request,j.id) ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('id',j.id,'attempt',a);
END $$;

CREATE OR REPLACE FUNCTION public.finish_generation(
  p_job uuid, p_attempt uuid, p_success boolean,
  p_response text DEFAULT NULL, p_result jsonb DEFAULT NULL, p_manse jsonb DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE j public.generation_jobs; rid uuid; sid text; uid text;
BEGIN
  SELECT user_id INTO uid FROM public.generation_jobs WHERE id=p_job;
  PERFORM 1 FROM public.users WHERE id=uid FOR UPDATE;
  SELECT * INTO j FROM public.generation_jobs WHERE id=p_job FOR UPDATE;
  IF j.id IS NULL OR j.attempt IS DISTINCT FROM p_attempt
     OR j.status<>'running' OR j.product NOT IN ('saju','daily') THEN
    RETURN jsonb_build_object('error','stale');
  END IF;
  IF NOT p_success THEN
    UPDATE public.generation_jobs SET status='failed',updated_at=now() WHERE id=j.id;
    RETURN jsonb_build_object('released',true);
  END IF;
  IF p_result IS NULL OR p_response IS NULL OR p_manse IS NULL THEN
    RAISE EXCEPTION 'missing result';
  END IF;
  sid=replace(gen_random_uuid()::text,'-','');
  INSERT INTO public.readings(
    share_id,user_id,character_id,occupation_id,saju_data,ai_result,
    is_paid,access_verified,product
  ) VALUES (
    sid,j.user_id,coalesce(j.input->>'characterId','sinRyeong'),
    coalesce(j.input->>'occupation','general'),
    jsonb_build_object('form',j.input,'saju',p_manse,'partner',j.input->'partnerInfo'),
    p_result::text,false,true,j.product
  ) RETURNING id INTO rid;
  IF j.product='daily' THEN
    UPDATE public.users SET daily_trial_used=true WHERE id=j.user_id;
  END IF;
  UPDATE public.generation_jobs
    SET status='done',reading_id=rid,response=p_response,updated_at=now()
    WHERE id=j.id;
  RETURN jsonb_build_object('shareId',sid);
END $$;

REVOKE ALL ON FUNCTION public.reserve_generation(text,text,text,text,jsonb),
  public.finish_generation(uuid,uuid,boolean,text,jsonb,jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_generation(text,text,text,text,jsonb),
  public.finish_generation(uuid,uuid,boolean,text,jsonb,jsonb) TO service_role;

-- 후기 (supabase-reviews.sql과 같은 내용)
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 400 AND body=btrim(body)),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reviews_created_idx ON public.reviews(created_at DESC,id DESC);
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reviews FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.reviews TO service_role;
CREATE TABLE IF NOT EXISTS public.review_write_limits (
 user_id text PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
 last_written timestamptz NOT NULL
);
ALTER TABLE public.review_write_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.review_write_limits FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.review_write_limits TO service_role;

CREATE OR REPLACE FUNCTION public.list_public_reviews(p_before_time timestamptz DEFAULT NULL,p_before_id uuid DEFAULT NULL,p_limit integer DEFAULT 12)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF p_limit IS NULL OR p_limit<1 OR p_limit>20 OR ((p_before_time IS NULL)<>(p_before_id IS NULL)) THEN RAISE EXCEPTION 'invalid page'; END IF;
 WITH page AS (
  SELECT id,rating,body,created_at,updated_at FROM public.reviews
  WHERE p_before_time IS NULL OR (created_at,id)<(p_before_time,p_before_id)
  ORDER BY created_at DESC,id DESC LIMIT p_limit+1
 ), numbered AS (SELECT *,row_number() OVER(ORDER BY created_at DESC,id DESC) AS n FROM page)
 SELECT jsonb_build_object('items',COALESCE(jsonb_agg(jsonb_build_object('id',id,'rating',rating,'body',body,'created_at',created_at,'updated_at',updated_at) ORDER BY created_at DESC,id DESC) FILTER(WHERE n<=p_limit),'[]'::jsonb),'hasMore',count(*)>p_limit) INTO result FROM numbered;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.my_review_status(p_user text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object(
 'eligible',EXISTS(SELECT 1 FROM public.reviews WHERE user_id=p_user) OR EXISTS(SELECT 1 FROM public.readings WHERE user_id=p_user AND access_verified=true AND ai_result IS NOT NULL AND length(ai_result)>0),
 'review',(SELECT jsonb_build_object('id',id,'rating',rating,'body',body,'created_at',created_at,'updated_at',updated_at) FROM public.reviews WHERE user_id=p_user));
$$;

CREATE OR REPLACE FUNCTION public.save_my_review(p_user text,p_rating integer,p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE previous public.reviews; saved public.reviews;
BEGIN
 IF p_rating IS NULL OR p_rating<1 OR p_rating>5 OR p_body IS NULL OR char_length(btrim(p_body))<1 OR char_length(p_body)>400 OR p_body<>btrim(p_body) THEN RAISE EXCEPTION 'invalid review'; END IF;
 PERFORM 1 FROM public.users WHERE id=p_user FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('error','ineligible'); END IF;
 SELECT * INTO previous FROM public.reviews WHERE user_id=p_user;
 -- Identical retry has no extra writes and keeps the original timestamps.
 IF previous.id IS NOT NULL AND previous.rating=p_rating AND previous.body=p_body THEN
  RETURN jsonb_build_object('review',jsonb_build_object('id',previous.id,'rating',previous.rating,'body',previous.body,'created_at',previous.created_at,'updated_at',previous.updated_at));
 END IF;
 -- A later refund must not prevent an existing reviewer from editing criticism.
 IF previous.id IS NULL AND NOT EXISTS(SELECT 1 FROM public.readings WHERE user_id=p_user AND access_verified=true AND ai_result IS NOT NULL AND length(ai_result)>0) THEN RETURN jsonb_build_object('error','ineligible'); END IF;
 IF EXISTS(SELECT 1 FROM public.review_write_limits WHERE user_id=p_user AND last_written>now()-interval '10 seconds') THEN RETURN jsonb_build_object('error','rate_limited'); END IF;
 INSERT INTO public.reviews(user_id,rating,body) VALUES(p_user,p_rating,p_body)
 ON CONFLICT(user_id) DO UPDATE SET rating=excluded.rating,body=excluded.body,updated_at=now()
 RETURNING * INTO saved;
 INSERT INTO public.review_write_limits(user_id,last_written) VALUES(p_user,now()) ON CONFLICT(user_id) DO UPDATE SET last_written=excluded.last_written;
 RETURN jsonb_build_object('review',jsonb_build_object('id',saved.id,'rating',saved.rating,'body',saved.body,'created_at',saved.created_at,'updated_at',saved.updated_at));
END $$;

CREATE OR REPLACE FUNCTION public.delete_my_review(p_user text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM 1 FROM public.users WHERE id=p_user FOR UPDATE;
 DELETE FROM public.reviews WHERE user_id=p_user;
 RETURN jsonb_build_object('deleted',true);
END $$;
REVOKE ALL ON FUNCTION public.list_public_reviews(timestamptz,uuid,integer),public.my_review_status(text),public.save_my_review(text,integer,text),public.delete_my_review(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_public_reviews(timestamptz,uuid,integer),public.my_review_status(text),public.save_my_review(text,integer,text),public.delete_my_review(text) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
