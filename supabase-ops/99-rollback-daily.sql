-- 일일운세 함수를 이전(사주만 허용) 상태로 되돌립니다. 저장된 결과와 후기는 지우지 않습니다.
BEGIN;
CREATE OR REPLACE FUNCTION public.reserve_generation(
  p_user text, p_hash text, p_product text, p_request text, p_input jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE j public.generation_jobs; linked uuid; a uuid;
BEGIN
  IF p_product <> 'saju' OR p_user IS NULL OR p_hash IS NULL OR p_request IS NULL
     OR p_input IS NULL OR jsonb_typeof(p_input) <> 'object' THEN
    RETURN jsonb_build_object('error','unavailable');
  END IF;
  PERFORM 1 FROM public.users WHERE id=p_user FOR UPDATE;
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
  IF (SELECT count(*) FROM public.generation_attempts
      WHERE user_id=p_user AND created_at>now()-interval '10 minutes') >= 6 THEN
    RETURN jsonb_build_object('error','rate');
  END IF;
  a=gen_random_uuid();
  IF j.id IS NULL THEN
    INSERT INTO public.generation_jobs(user_id,fingerprint,product,attempt,trial,input)
      VALUES(p_user,p_hash,'saju',a,true,p_input) RETURNING * INTO j;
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
     OR j.status<>'running' OR j.product<>'saju' THEN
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
    p_result::text,false,true,'saju'
  ) RETURNING id INTO rid;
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
COMMIT;
