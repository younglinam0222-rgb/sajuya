-- 대운·연도별·궁합·택일을 "계정당 상품별 처음 1회 무료"로 저장할 수 있게 합니다 (여러 번 실행해도 안전합니다).
-- 전제: 01-daily-and-reviews.sql이 적용된 DB.
-- 바꾸지 않는 것: 엽전 잔액, 결제·환불 행, 기존 결과, 사주 풀이 무료 정책, 일일운세 무료 1회.
-- 되돌리기: 01-daily-and-reviews.sql을 다시 실행하면 생성 함수가 사주·일일운세만 받는 상태로 돌아갑니다.
--           product_trials 표는 남지만 아무 함수도 쓰지 않습니다.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM information_schema.columns
                WHERE table_schema='public' AND table_name='users' AND column_name='daily_trial_used') THEN
    RAISE EXCEPTION '중단: 01-daily-and-reviews.sql이 먼저 필요합니다.';
  END IF;
  IF EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
            WHERE n.nspname='public' AND p.proname IN ('reserve_generation','finish_generation')
              AND (p.prosrc LIKE '%credit_lots%' OR p.prosrc LIKE '%yeobjeun_balance%')) THEN
    RAISE EXCEPTION '중단: 엽전 지갑 버전의 생성 함수가 적용돼 있습니다.';
  END IF;
END $$;

-- 상품별 무료 1회 사용 기록. 결과를 지워도 무료 횟수는 돌아오지 않습니다.
CREATE TABLE IF NOT EXISTS public.product_trials (
  user_id text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  product text NOT NULL CHECK (product IN ('daeun','yearly','gunghap','taekil')),
  used_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product)
);
ALTER TABLE public.product_trials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_trials FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.product_trials TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_generation(
  p_user text, p_hash text, p_product text, p_request text, p_input jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE j public.generation_jobs; linked uuid; a uuid; trial_used boolean;
BEGIN
  IF p_product IS NULL OR p_product NOT IN ('saju','daily','daeun','yearly','gunghap','taekil') OR p_user IS NULL OR p_hash IS NULL OR p_request IS NULL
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
  IF p_product IN ('daeun','yearly','gunghap','taekil') AND EXISTS(SELECT 1 FROM public.product_trials
       WHERE user_id=p_user AND product=p_product) THEN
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
     OR j.status<>'running' OR j.product NOT IN ('saju','daily','daeun','yearly','gunghap','taekil') THEN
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
  IF j.product IN ('daeun','yearly','gunghap','taekil') THEN
    INSERT INTO public.product_trials(user_id,product) VALUES(j.user_id,j.product) ON CONFLICT DO NOTHING;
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


NOTIFY pgrst, 'reload schema';
COMMIT;
