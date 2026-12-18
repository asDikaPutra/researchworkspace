-- Retire project AI settings without deleting the existing guideline archive.
-- RLS, plan features, quota accounting and the application consent check remain.
BEGIN;
SET LOCAL search_path=riset,pg_catalog;
DROP FUNCTION set_policy(uuid,uuid,integer,text,boolean,text,text,text);
DROP FUNCTION confirm_guideline(uuid,uuid,integer,boolean,text,text,text);
DROP FUNCTION mode_rank(text);
REVOKE SELECT ON guidelines FROM riset_runtime;
REVOKE INSERT ON guidelines FROM riset_tx;
REVOKE UPDATE(ai_mode,policy_version) ON projects FROM riset_tx;
-- Keep the legacy job column for prior receipts. New jobs use its neutral default.
ALTER TABLE jobs ALTER COLUMN policy_version SET DEFAULT 1;
CREATE OR REPLACE FUNCTION reserve_ai(p uuid, period uuid, req uuid, op text, digest text, amount bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,riset,pg_temp AS $$
DECLARE pr projects; j uuid; old jobs;
BEGIN
  IF amount IS NULL OR amount<=0 OR op IS NULL OR op NOT IN ('review','draft')
    OR req IS NULL OR digest IS NULL THEN RAISE EXCEPTION 'invalid_action'; END IF;
  SELECT * INTO STRICT pr FROM projects WHERE id=p AND archived_at IS NULL
    AND deleted_at IS NULL FOR SHARE;
  INSERT INTO jobs(project_id,tenant_id,operation,request_id,fingerprint)
    VALUES(p,pr.tenant_id,op,req,digest)
    ON CONFLICT(project_id,operation,request_id) DO NOTHING RETURNING id INTO j;
  IF j IS NULL THEN
    SELECT * INTO STRICT old FROM jobs WHERE project_id=p AND operation=op AND request_id=req;
    IF old.fingerprint<>digest OR NOT EXISTS (
      SELECT 1 FROM usage_entries WHERE project_id=p AND job_id=old.id
        AND units=amount AND period_id=period)
    THEN RAISE EXCEPTION 'request_conflict'; END IF;
    RETURN old.id;
  END IF;
  UPDATE quota_periods q SET reserved=q.reserved+amount
    FROM subscriptions sub JOIN plan_versions pv ON
      (pv.plan_code,pv.version)=(sub.plan_code,sub.plan_version)
    WHERE q.tenant_id=pr.tenant_id AND q.id=period
      AND (sub.tenant_id,sub.id)=(q.tenant_id,q.subscription_id)
      AND sub.state IN ('trial','active','grace') AND sub.access_until>now()
      AND pv.features @> jsonb_build_object(op,true)
      AND q.starts_at<=now() AND q.ends_at>now() AND q.allowance-q.used-q.reserved>=amount;
  IF NOT FOUND THEN RAISE EXCEPTION 'quota_or_entitlement'; END IF;
  INSERT INTO usage_entries(project_id,job_id,tenant_id,period_id,units)
    VALUES(p,j,pr.tenant_id,period,amount);
  INSERT INTO outbox(project_id,job_id) VALUES(p,j);
  RETURN j;
END $$;

-- Call in the same transaction that persists the validated result.
-- "unknown" must first be reconciled. Never auto-retry ambiguous provider calls.
CREATE OR REPLACE FUNCTION settle_ai(p uuid, j uuid, outcome text, result jsonb DEFAULT NULL) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,riset,pg_temp AS $$
DECLARE u usage_entries; job jobs; pr projects;
BEGIN
  IF outcome IS NULL OR outcome NOT IN ('succeeded','failed','cancelled','stale')
    THEN RAISE EXCEPTION 'invalid_outcome'; END IF;
  SELECT * INTO STRICT pr FROM projects WHERE id=p FOR SHARE;
  SELECT * INTO STRICT job FROM jobs WHERE project_id=p AND id=j FOR UPDATE;
  SELECT * INTO STRICT u FROM usage_entries WHERE project_id=p AND job_id=j FOR UPDATE;
  IF u.status<>'reserved' THEN
    IF job.state<>outcome THEN RAISE EXCEPTION 'terminal_conflict'; END IF;
    IF outcome='succeeded' AND NOT EXISTS (
      SELECT 1 FROM job_results WHERE project_id=p AND job_id=j AND payload=result)
    THEN RAISE EXCEPTION 'result_conflict'; END IF;
    RETURN u.status;
  END IF;
  IF job.state='unknown' THEN RAISE EXCEPTION 'reconcile_first'; END IF;
  IF outcome='succeeded' AND (pr.archived_at IS NOT NULL OR NOT EXISTS (
    SELECT FROM quota_periods q
    JOIN subscriptions sub ON (sub.tenant_id,sub.id)=(q.tenant_id,q.subscription_id)
    JOIN plan_versions pv ON (pv.plan_code,pv.version)=(sub.plan_code,sub.plan_version)
    WHERE q.tenant_id=u.tenant_id AND q.id=u.period_id AND q.starts_at<=now() AND q.ends_at>now()
      AND sub.state IN ('trial','active','grace') AND sub.access_until>now()
      AND pv.features @> jsonb_build_object(job.operation,true)
  )) THEN RAISE EXCEPTION 'entitlement_changed'; END IF;
  IF outcome='succeeded' THEN
    IF result IS NULL THEN RAISE EXCEPTION 'missing_result'; END IF;
    INSERT INTO job_results(project_id,job_id,payload) VALUES(p,j,result);
  ELSIF result IS NOT NULL THEN
    RAISE EXCEPTION 'unexpected_result';
  END IF;
  UPDATE quota_periods SET reserved=reserved-u.units,
    used=used+CASE WHEN outcome='succeeded' THEN u.units ELSE 0 END
    WHERE tenant_id=u.tenant_id AND id=u.period_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'missing_period'; END IF;
  UPDATE jobs SET state=outcome WHERE project_id=p AND id=j;
  UPDATE usage_entries SET status=CASE WHEN outcome='succeeded' THEN 'charged' ELSE 'released' END,
    settled_at=now() WHERE project_id=p AND job_id=j RETURNING status INTO u.status;
  RETURN u.status;
END $$;
COMMIT;
