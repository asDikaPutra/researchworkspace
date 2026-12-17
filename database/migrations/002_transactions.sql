BEGIN;
SET LOCAL search_path = riset, pg_catalog;

-- Lock the same section for both retries and new writes. Version zero means no text yet.
CREATE FUNCTION save_section(p uuid, sid uuid, base int, req uuid, content jsonb)
RETURNS int LANGUAGE plpgsql SET search_path=pg_catalog,riset AS $$
DECLARE v int; prior section_versions;
BEGIN
  SELECT coalesce(current_version,0) INTO STRICT v FROM sections
    WHERE project_id=p AND id=sid FOR UPDATE;
  SELECT * INTO prior FROM section_versions
    WHERE project_id=p AND section_id=sid AND request_id=req;
  IF FOUND THEN
    IF prior.body IS DISTINCT FROM content OR prior.version IS DISTINCT FROM base+1 THEN
      RAISE EXCEPTION 'request_conflict';
    END IF;
    RETURN prior.version;
  END IF;
  IF v IS DISTINCT FROM base THEN RAISE EXCEPTION 'stale_version'; END IF;
  INSERT INTO section_versions(project_id,section_id,version,request_id,body,origin)
    VALUES(p,sid,v+1,req,content,'student');
  UPDATE sections SET current_version=v+1 WHERE project_id=p AND id=sid;
  RETURN v+1;
END $$;

-- The API validates the preview token before entering this transaction.
ALTER TABLE decision_versions ADD COLUMN request_id uuid;
CREATE UNIQUE INDEX decision_retry ON decision_versions(project_id,decision_id,request_id)
  WHERE request_id IS NOT NULL;
CREATE FUNCTION revise_decision(p uuid, d uuid, base int, req uuid, val jsonb, reason text)
RETURNS int LANGUAGE plpgsql SET search_path=pg_catalog,riset AS $$
DECLARE v int; prev decision_versions;
BEGIN
  IF req IS NULL THEN RAISE EXCEPTION 'missing_request'; END IF;
  SELECT current_version INTO STRICT v FROM decisions WHERE project_id=p AND id=d FOR UPDATE;
  SELECT * INTO prev FROM decision_versions WHERE project_id=p AND decision_id=d AND request_id=req;
  IF FOUND THEN
    IF prev.value IS DISTINCT FROM val OR prev.version IS DISTINCT FROM base+1
       OR prev.rationale IS DISTINCT FROM reason THEN RAISE EXCEPTION 'request_conflict'; END IF;
    RETURN prev.version;
  END IF;
  IF v IS DISTINCT FROM base THEN RAISE EXCEPTION 'stale_version'; END IF;
  INSERT INTO decision_versions(project_id,decision_id,version,value,rationale,origin,request_id)
    VALUES(p,d,v+1,val,reason,'student',req);
  UPDATE decisions SET current_version=v+1 WHERE project_id=p AND id=d;
  UPDATE tasks t SET state='review', review_reason=reason
    FROM task_decisions x WHERE x.project_id=p AND x.decision_id=d
    AND x.basis_version<=v AND t.project_id=p AND x.task_id=t.id AND t.state='done';
  RETURN v+1;
END $$;

-- Serialize graph changes per project. Use READ COMMITTED.
CREATE FUNCTION check_task_graph() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,riset AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.project_id::text,0));
  IF EXISTS (
    WITH RECURSIVE deps(id) AS (
      SELECT NEW.requires_id
      UNION
      SELECT d.requires_id FROM task_dependencies d JOIN deps ON d.task_id=deps.id
        WHERE d.project_id=NEW.project_id
    ) SELECT 1 FROM deps WHERE id=NEW.task_id
  ) THEN RAISE EXCEPTION 'cyclic_dependency'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER no_task_cycles BEFORE INSERT ON task_dependencies
  FOR EACH ROW EXECUTE FUNCTION check_task_graph();

CREATE FUNCTION check_source() RETURNS trigger LANGUAGE plpgsql
SET search_path=pg_catalog,riset AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM source_versions v JOIN sources s
      ON (s.project_id,s.id)=(v.project_id,v.source_id)
      WHERE v.project_id=NEW.project_id AND v.source_id=NEW.source_id
        AND v.version=NEW.source_version AND v.access_level<>'metadata'
        AND s.withdrawn_at IS NULL AND s.deleted_at IS NULL)
  THEN RAISE EXCEPTION 'unreadable_evidence'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER readable_source BEFORE INSERT ON evidence
  FOR EACH ROW EXECUTE FUNCTION check_source();

-- Reserve a single logical AI action, independent of provider attempts.
CREATE FUNCTION reserve_ai(p uuid, period uuid, req uuid, op text, digest text, amount bigint)
RETURNS uuid LANGUAGE plpgsql SET search_path=pg_catalog,riset AS $$
DECLARE pr projects; j uuid; old jobs;
BEGIN
  IF amount IS NULL OR amount<=0 OR op IS NULL OR op NOT IN ('review','draft')
    OR req IS NULL OR digest IS NULL THEN RAISE EXCEPTION 'invalid_action'; END IF;
  SELECT * INTO STRICT pr FROM projects WHERE id=p AND archived_at IS NULL
    AND deleted_at IS NULL FOR SHARE;
  IF pr.ai_mode='manual' OR (op='draft' AND pr.ai_mode<>'draft')
    THEN RAISE EXCEPTION 'action_not_allowed'; END IF;
  INSERT INTO jobs(project_id,tenant_id,operation,request_id,fingerprint,policy_version)
    VALUES(p,pr.tenant_id,op,req,digest,pr.policy_version)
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
CREATE FUNCTION settle_ai(p uuid, j uuid, outcome text, result jsonb DEFAULT NULL) RETURNS text
LANGUAGE plpgsql SET search_path=pg_catalog,riset AS $$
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
  IF outcome='succeeded' AND (job.policy_version<>pr.policy_version OR pr.ai_mode='manual'
      OR (job.operation='draft' AND pr.ai_mode<>'draft') OR pr.archived_at IS NOT NULL)
    THEN RAISE EXCEPTION 'policy_changed'; END IF;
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
-- Redact source metadata before the background object purge. Keep citation anchors.
CREATE FUNCTION revoke_source(p uuid, sid uuid) RETURNS void LANGUAGE plpgsql
SET search_path=pg_catalog,riset AS $$
BEGIN
  PERFORM 1 FROM sources WHERE project_id=p AND id=sid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'missing_source'; END IF;
  UPDATE claims c SET needs_review=true WHERE c.project_id=p AND EXISTS (
    SELECT 1 FROM claim_evidence ce JOIN evidence e
      ON (e.project_id,e.id)=(ce.project_id,ce.evidence_id)
    WHERE ce.project_id=c.project_id AND ce.claim_id=c.id AND e.source_id=sid);
  UPDATE sources SET deleted_at=coalesce(deleted_at,now()),doi=NULL,metadata='{}',verified=false
    WHERE project_id=p AND id=sid;
END $$;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA riset FROM PUBLIC;
COMMIT;
