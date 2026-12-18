-- Synchronous, single-provider review. Claim in the same transaction as reserve_ai
-- so the outbox never publishes this job to a second consumer.
BEGIN;
SET LOCAL search_path=riset,pg_catalog;
GRANT UPDATE(sent_at) ON outbox TO riset_tx;
GRANT INSERT ON ai_routes,provider_attempts TO riset_tx;
GRANT UPDATE(status,input_tokens,output_tokens) ON provider_attempts TO riset_tx;
CREATE FUNCTION claim_context_review(j uuid, vendor text, model_name text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,riset,pg_temp AS $$
DECLARE p uuid:=active_project(); route uuid;
BEGIN
  UPDATE jobs SET state='running' WHERE project_id=p AND id=j AND operation='review'
    AND state='queued' AND fingerprint LIKE 'context-v1:%';
  IF NOT FOUND THEN RAISE EXCEPTION 'request_conflict'; END IF;
  UPDATE outbox SET sent_at=now() WHERE project_id=p AND job_id=j AND sent_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'request_conflict'; END IF;
  INSERT INTO ai_routes(provider,model,purpose,revision,enabled)
    VALUES(vendor,model_name,'context-extraction',1,true) ON CONFLICT DO NOTHING;
  SELECT id INTO route FROM ai_routes WHERE provider=vendor AND model=model_name
    AND purpose='context-extraction' AND revision=1 AND enabled;
  IF NOT FOUND THEN RAISE EXCEPTION 'action_not_allowed'; END IF;
  INSERT INTO provider_attempts(project_id,job_id,attempt,route_id,status) VALUES(p,j,1,route,'running');
END $$;
CREATE FUNCTION finish_context_review(j uuid, outcome text, payload jsonb, tokens_in bigint, tokens_out bigint) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,riset,pg_temp AS $$
DECLARE p uuid:=active_project();
BEGIN
  PERFORM 1 FROM jobs WHERE project_id=p AND id=j AND state='running'
    AND operation='review' AND fingerprint LIKE 'context-v1:%' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'request_conflict'; END IF;
  UPDATE provider_attempts SET status=outcome,input_tokens=tokens_in,output_tokens=tokens_out
    WHERE project_id=p AND job_id=j AND attempt=1;
  IF outcome='unknown' THEN
    UPDATE jobs SET state='unknown' WHERE project_id=p AND id=j;
  ELSE
    PERFORM settle_ai(p,j,outcome,payload);
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION claim_context_review(uuid,text,text),finish_context_review(uuid,text,jsonb,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION claim_context_review(uuid,text,text),finish_context_review(uuid,text,jsonb,bigint,bigint) TO riset_runtime;
GRANT CREATE ON SCHEMA riset TO riset_tx;
ALTER FUNCTION claim_context_review(uuid,text,text) OWNER TO riset_tx;
ALTER FUNCTION finish_context_review(uuid,text,jsonb,bigint,bigint) OWNER TO riset_tx;
REVOKE CREATE ON SCHEMA riset FROM riset_tx;
COMMIT;
