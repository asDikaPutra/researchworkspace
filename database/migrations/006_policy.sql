-- Institutional guideline lock, project policy updates and atomic stale job cancellation.
BEGIN;
SET LOCAL search_path = riset, pg_catalog;

ALTER TABLE guidelines
  ADD COLUMN institutional boolean NOT NULL DEFAULT false;

ALTER TABLE project_requests
  DROP CONSTRAINT project_requests_operation_check,
  ADD CONSTRAINT project_requests_operation_check
    CHECK (operation IN ('createProject','updateProject','confirmGuideline','setPolicy'));

GRANT UPDATE(ai_mode) ON projects TO riset_tx;

CREATE FUNCTION mode_rank(mode text) RETURNS integer
LANGUAGE sql IMMUTABLE STRICT SET search_path = pg_catalog AS $$
  SELECT CASE mode
    WHEN 'manual' THEN 0
    WHEN 'review' THEN 1
    WHEN 'draft' THEN 2
    ELSE NULL
  END
$$;

CREATE FUNCTION set_policy(
  p uuid,
  req uuid,
  base integer,
  mode text,
  confirmed boolean,
  source_name text,
  ceiling text,
  content text
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, riset, pg_temp AS $$
DECLARE
  pr projects;
  prior project_requests;
  sig bytea;
  has_guideline boolean;
  inst_rank integer;
  latest_rank integer;
  next_guideline integer;
  stale_job uuid;
BEGIN
  SELECT * INTO STRICT pr FROM projects WHERE id=p AND id=active_project() FOR UPDATE;
  IF req IS NULL THEN RAISE EXCEPTION 'missing_request'; END IF;
  sig := sha256(convert_to(jsonb_build_array(
    base, mode, confirmed, source_name, ceiling, content
  )::text, 'UTF8'));
  SELECT * INTO prior FROM project_requests
    WHERE actor=actor_id() AND tenant_id=pr.tenant_id
      AND operation='setPolicy' AND scope_id=p AND request_id=req;
  IF FOUND THEN
    IF prior.fingerprint<>sig THEN RAISE EXCEPTION 'request_conflict'; END IF;
    RETURN prior.result_version;
  END IF;
  IF pr.archived_at IS NOT NULL THEN RAISE EXCEPTION 'project_archived'; END IF;
  IF base IS DISTINCT FROM pr.policy_version THEN RAISE EXCEPTION 'stale_version'; END IF;
  IF confirmed IS NOT TRUE OR mode IS NULL OR mode NOT IN ('manual','review','draft')
    THEN RAISE EXCEPTION 'invalid_input'; END IF;

  has_guideline := source_name IS NOT NULL OR ceiling IS NOT NULL OR content IS NOT NULL;
  IF has_guideline THEN
    IF source_name IS NULL OR source_name !~ '[^[:space:]]' OR length(source_name)>120
      OR ceiling IS NULL OR ceiling NOT IN ('manual','review','draft')
      OR content IS NULL OR content !~ '[^[:space:]]' OR length(content)>4000
      THEN RAISE EXCEPTION 'invalid_input'; END IF;
  END IF;

  -- Verified institutional policies can never be loosened by the project owner.
  SELECT min(mode_rank(maximum_mode)) INTO inst_rank
    FROM guidelines
   WHERE project_id=p AND institutional IS TRUE
     AND confirmed_at IS NOT NULL AND maximum_mode IS NOT NULL;
  IF inst_rank IS NOT NULL THEN
    IF mode_rank(mode) > inst_rank THEN
      RAISE EXCEPTION 'policy_restricted';
    END IF;
    IF has_guideline AND mode_rank(ceiling) > inst_rank THEN
      RAISE EXCEPTION 'policy_restricted';
    END IF;
  END IF;

  -- Project mode cannot exceed the active guideline's maximum allowed mode.
  IF has_guideline THEN
    IF mode_rank(mode) > mode_rank(ceiling) THEN
      RAISE EXCEPTION 'policy_restricted';
    END IF;
  ELSE
    SELECT mode_rank(maximum_mode) INTO latest_rank
      FROM guidelines
     WHERE project_id=p AND confirmed_at IS NOT NULL AND maximum_mode IS NOT NULL
     ORDER BY version DESC LIMIT 1;
    IF latest_rank IS NOT NULL AND mode_rank(mode) > latest_rank THEN
      RAISE EXCEPTION 'policy_restricted';
    END IF;
  END IF;

  UPDATE projects
     SET ai_mode=mode, policy_version=policy_version+1
   WHERE id=p
   RETURNING * INTO pr;

  IF has_guideline THEN
    SELECT coalesce(max(version),0)+1 INTO next_guideline
      FROM guidelines WHERE project_id=p;
    INSERT INTO guidelines(
      project_id, version, origin, rules, confirmed_at, confirmed_by,
      policy_version, maximum_mode, institutional
    ) VALUES (
      p, next_guideline, source_name, jsonb_build_object('rules', content),
      clock_timestamp(), actor_id(), pr.policy_version, ceiling, false
    );
  END IF;

  -- Release reserved quota for queued AI jobs that are no longer allowed under the new mode.
  FOR stale_job IN
    SELECT j.id FROM jobs j
     WHERE j.project_id=p AND j.state='queued'
       AND j.operation IN ('review','draft')
       AND (mode='manual' OR (j.operation='draft' AND mode<>'draft'))
     FOR UPDATE
  LOOP
    PERFORM settle_ai(p, stale_job, 'stale');
  END LOOP;

  INSERT INTO project_requests(
    actor, tenant_id, project_id, operation, request_id, fingerprint, result_version
  ) VALUES (
    actor_id(), pr.tenant_id, p, 'setPolicy', req, sig, pr.policy_version
  );

  RETURN pr.policy_version;
END $$;

REVOKE EXECUTE ON FUNCTION mode_rank(text),
  set_policy(uuid,uuid,integer,text,boolean,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mode_rank(text),
  set_policy(uuid,uuid,integer,text,boolean,text,text,text) TO riset_runtime;
GRANT CREATE ON SCHEMA riset TO riset_tx;
ALTER FUNCTION mode_rank(text) OWNER TO riset_tx;
ALTER FUNCTION set_policy(uuid,uuid,integer,text,boolean,text,text,text) OWNER TO riset_tx;
REVOKE CREATE ON SCHEMA riset FROM riset_tx;
COMMIT;
