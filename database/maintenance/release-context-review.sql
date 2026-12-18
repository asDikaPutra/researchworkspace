-- Run via psql as an operator, after verifying that the provider call has
-- ended and no usable result was delivered. Never repeat the provider request.
\set ON_ERROR_STOP on
BEGIN;
SELECT set_config('riset.project_id', :'project', true),
       set_config('riset.recovery_job', :'job', true);
DO $$
DECLARE p uuid:=riset.active_project(); j uuid:=current_setting('riset.recovery_job')::uuid; owner_account uuid;
BEGIN
  SELECT owner_id INTO STRICT owner_account FROM riset.projects pr
    JOIN riset.tenants t ON t.id=pr.tenant_id WHERE pr.id=p FOR SHARE OF pr;
  PERFORM set_config('riset.actor_id',owner_account::text,true);
  UPDATE riset.jobs SET state='running' WHERE project_id=p AND id=j
    AND fingerprint LIKE 'context-v1:%' AND operation='review'
    AND (state='unknown' OR (state='running' AND created_at < now()-interval '5 minutes'))
    AND NOT EXISTS (SELECT FROM riset.job_results WHERE project_id=p AND job_id=j);
  IF NOT FOUND THEN RAISE EXCEPTION 'review_not_recoverable'; END IF;
  PERFORM riset.finish_context_review(j,'failed',NULL,NULL,NULL);
END $$;
COMMIT;
