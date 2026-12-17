-- Project metadata, personal guideline confirmations and retry receipts.
BEGIN;
SET LOCAL search_path = riset, pg_catalog;

ALTER TABLE projects ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0);
CREATE INDEX projects_page ON projects (tenant_id, (archived_at IS NOT NULL), created_at DESC, id DESC)
  WHERE deleted_at IS NULL;

-- Only mutable metadata belongs here. A pre-migration snapshot has no known editor.
CREATE TABLE project_versions (
  project_id uuid NOT NULL REFERENCES projects,
  version integer NOT NULL CHECK (version > 0),
  name text NOT NULL, stage text NOT NULL, archived_at timestamptz,
  changed_by uuid REFERENCES accounts,
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (project_id,version)
);
INSERT INTO project_versions(project_id,version,name,stage,archived_at)
  SELECT id,version,name,stage,archived_at FROM projects WHERE deleted_at IS NULL;
ALTER TABLE project_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY metadata_history ON project_versions TO riset_runtime
  USING (project_id=active_project() AND project_id IN (SELECT id FROM projects))
  WITH CHECK ((version=1 OR project_id=active_project()) AND project_id IN (SELECT id FROM projects)
    AND changed_by=actor_id());

-- Legacy timestamps are preserved. Never infer a signer from ownership.
ALTER TABLE guidelines
  ADD COLUMN confirmed_by uuid REFERENCES accounts,
  ADD COLUMN policy_version integer,
  ADD COLUMN maximum_mode text CHECK (maximum_mode IN ('manual','review','draft')),
  ADD UNIQUE (project_id,policy_version),
  ADD CONSTRAINT confirmed_guideline CHECK (
    (confirmed_by IS NULL AND policy_version IS NULL AND maximum_mode IS NULL)
    OR (confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL AND maximum_mode IS NOT NULL
      AND policy_version IS NOT NULL AND policy_version > 0));

-- No academic content in the receipt. Create is scoped to the tenant until an ID exists.
CREATE TABLE project_requests (
  actor uuid NOT NULL REFERENCES accounts,
  tenant_id uuid NOT NULL, project_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('createProject','updateProject','confirmGuideline')),
  scope_id uuid GENERATED ALWAYS AS
    (CASE WHEN operation='createProject' THEN tenant_id ELSE project_id END) STORED,
  request_id uuid NOT NULL,
  fingerprint bytea NOT NULL CHECK (octet_length(fingerprint)=32),
  result_version integer NOT NULL CHECK (result_version > 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (actor,tenant_id,operation,scope_id,request_id),
  FOREIGN KEY (tenant_id,project_id) REFERENCES projects(tenant_id,id)
);
CREATE INDEX project_requests_age ON project_requests(created_at);
ALTER TABLE project_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_receipt ON project_requests TO riset_tx USING (
  actor=actor_id() AND tenant_id IN (SELECT id FROM tenants)
  AND (operation='createProject' OR
    (project_id=active_project() AND (operation='updateProject' OR
      project_id IN (SELECT id FROM projects WHERE archived_at IS NULL)))));

-- API callers can no longer bypass version checks through column grants from 003.
REVOKE INSERT(tenant_id,name,degree,field,language,stage), UPDATE(name,stage)
  ON projects FROM riset_runtime;
REVOKE INSERT ON guidelines FROM riset_runtime;
GRANT SELECT ON project_versions TO riset_runtime;
GRANT INSERT(tenant_id,name,degree,field,language,stage),
  UPDATE(name,stage,archived_at,version,policy_version) ON projects TO riset_tx;
GRANT INSERT ON project_versions,guidelines TO riset_tx;
GRANT SELECT,INSERT ON project_requests TO riset_tx;

CREATE FUNCTION create_project(req uuid, title text, level_code text, subject_area text,
                               lang text, phase text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,riset,pg_temp AS $$
DECLARE owner_space uuid; prior project_requests; created projects; sig bytea;
BEGIN
  SELECT id INTO STRICT owner_space FROM tenants WHERE owner_id=actor_id();
  IF req IS NULL THEN RAISE EXCEPTION 'missing_request'; END IF;
  sig := sha256(convert_to(jsonb_build_array(title,level_code,subject_area,lang,phase)::text,'UTF8'));
  -- No project row to lock yet. The unique constraint also guards against duplicates.
  PERFORM pg_advisory_xact_lock(hashtextextended('createProject:'||owner_space::text||':'||req::text,0));
  SELECT * INTO prior FROM project_requests WHERE actor=actor_id()
    AND tenant_id=owner_space AND operation='createProject' AND scope_id=owner_space AND request_id=req;
  IF FOUND THEN
    -- A receipt alone never proves current access to the result.
    PERFORM 1 FROM projects WHERE id=prior.project_id FOR SHARE;
    IF NOT FOUND THEN RAISE NO_DATA_FOUND; END IF;
    IF prior.fingerprint<>sig THEN RAISE EXCEPTION 'request_conflict'; END IF;
    RETURN prior.project_id;
  END IF;
  IF title IS NULL OR title !~ '[^[:space:]]' OR length(title)>140
    OR level_code IS NULL OR level_code NOT IN ('S1','S2')
    OR (subject_area IS NOT NULL AND (subject_area !~ '[^[:space:]]' OR length(subject_area)>120))
    OR lang IS NULL OR lang NOT IN ('id','en')
    OR phase IS NULL OR phase NOT IN ('explore','proposal','revision','seminar')
    THEN RAISE EXCEPTION 'invalid_input'; END IF;
  INSERT INTO projects(tenant_id,name,degree,field,language,stage)
    VALUES(owner_space,title,level_code,subject_area,lang,phase) RETURNING * INTO created;
  INSERT INTO project_versions(project_id,version,name,stage,changed_by)
    VALUES(created.id,created.version,created.name,created.stage,actor_id());
  INSERT INTO project_requests(actor,tenant_id,project_id,operation,request_id,fingerprint,result_version)
    VALUES(actor_id(),owner_space,created.id,'createProject',req,sig,created.version);
  RETURN created.id;
END $$;

CREATE FUNCTION update_project(p uuid, req uuid, base integer, title text, phase text, archive boolean)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,riset,pg_temp AS $$
DECLARE pr projects; prior project_requests; sig bytea;
BEGIN
  SELECT * INTO STRICT pr FROM projects WHERE id=p AND id=active_project() FOR UPDATE;
  IF req IS NULL THEN RAISE EXCEPTION 'missing_request'; END IF;
  sig := sha256(convert_to(jsonb_build_array(base,title,phase,archive)::text,'UTF8'));
  SELECT * INTO prior FROM project_requests WHERE actor=actor_id() AND tenant_id=pr.tenant_id
    AND operation='updateProject' AND scope_id=p AND request_id=req;
  IF FOUND THEN
    IF prior.fingerprint<>sig THEN RAISE EXCEPTION 'request_conflict'; END IF;
    RETURN prior.result_version;
  END IF;
  IF base IS DISTINCT FROM pr.version THEN RAISE EXCEPTION 'stale_version'; END IF;
  IF title IS NULL OR title !~ '[^[:space:]]' OR length(title)>140 OR archive IS NULL
    OR phase IS NULL OR phase NOT IN ('explore','proposal','revision','seminar')
    THEN RAISE EXCEPTION 'invalid_input'; END IF;
  IF pr.archived_at IS NOT NULL AND (archive OR title<>pr.name OR phase<>pr.stage)
    THEN RAISE EXCEPTION 'project_archived'; END IF;
  -- Archiving hides jobs under RLS. Never strand an unresolved reservation.
  IF archive AND (EXISTS (SELECT FROM jobs WHERE project_id=p AND state IN ('queued','running','unknown'))
    OR EXISTS (SELECT FROM usage_entries WHERE project_id=p AND status='reserved'))
    THEN RAISE EXCEPTION 'project_busy'; END IF;
  UPDATE projects SET name=title,stage=phase,version=version+1,
    archived_at=CASE WHEN archive THEN clock_timestamp() END
    WHERE id=p RETURNING * INTO pr;
  INSERT INTO project_versions(project_id,version,name,stage,archived_at,changed_by)
    VALUES(p,pr.version,pr.name,pr.stage,pr.archived_at,actor_id());
  INSERT INTO project_requests(actor,tenant_id,project_id,operation,request_id,fingerprint,result_version)
    VALUES(actor_id(),pr.tenant_id,p,'updateProject',req,sig,pr.version);
  RETURN pr.version;
END $$;

-- This path captures a personal confirmation only. It never grants AI privileges.
CREATE FUNCTION confirm_guideline(p uuid, req uuid, base integer, confirmed boolean,
                                 source_name text, ceiling text, content text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,riset,pg_temp AS $$
DECLARE pr projects; prior project_requests; sig bytea; next_guideline integer;
BEGIN
  SELECT * INTO STRICT pr FROM projects WHERE id=p AND id=active_project() AND archived_at IS NULL FOR UPDATE;
  IF req IS NULL THEN RAISE EXCEPTION 'missing_request'; END IF;
  sig := sha256(convert_to(jsonb_build_array(base,confirmed,source_name,ceiling,content)::text,'UTF8'));
  SELECT * INTO prior FROM project_requests WHERE actor=actor_id() AND tenant_id=pr.tenant_id
    AND operation='confirmGuideline' AND scope_id=p AND request_id=req;
  IF FOUND THEN
    IF prior.fingerprint<>sig THEN RAISE EXCEPTION 'request_conflict'; END IF;
    RETURN prior.result_version;
  END IF;
  IF base IS DISTINCT FROM pr.policy_version THEN RAISE EXCEPTION 'stale_version'; END IF;
  IF pr.ai_mode<>'manual' THEN RAISE EXCEPTION 'policy_review_required'; END IF;
  IF confirmed IS NOT TRUE OR source_name IS NULL OR source_name !~ '[^[:space:]]' OR length(source_name)>120
    OR ceiling IS NULL OR ceiling NOT IN ('manual','review','draft')
    OR content IS NULL OR content !~ '[^[:space:]]' OR length(content)>4000
    THEN RAISE EXCEPTION 'invalid_input'; END IF;
  SELECT coalesce(max(version),0)+1 INTO next_guideline FROM guidelines WHERE project_id=p;
  UPDATE projects SET policy_version=policy_version+1 WHERE id=p RETURNING * INTO pr;
  INSERT INTO guidelines(project_id,version,origin,rules,confirmed_at,confirmed_by,policy_version,maximum_mode)
    VALUES(p,next_guideline,source_name,jsonb_build_object('rules',content),clock_timestamp(),
           actor_id(),pr.policy_version,ceiling);
  INSERT INTO project_requests(actor,tenant_id,project_id,operation,request_id,fingerprint,result_version)
    VALUES(actor_id(),pr.tenant_id,p,'confirmGuideline',req,sig,pr.policy_version);
  RETURN pr.policy_version;
END $$;

REVOKE EXECUTE ON FUNCTION create_project(uuid,text,text,text,text,text),
  update_project(uuid,uuid,integer,text,text,boolean),
  confirm_guideline(uuid,uuid,integer,boolean,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_project(uuid,text,text,text,text,text),
  update_project(uuid,uuid,integer,text,text,boolean),
  confirm_guideline(uuid,uuid,integer,boolean,text,text,text) TO riset_runtime;
GRANT CREATE ON SCHEMA riset TO riset_tx;
ALTER FUNCTION create_project(uuid,text,text,text,text,text) OWNER TO riset_tx;
ALTER FUNCTION update_project(uuid,uuid,integer,text,text,boolean) OWNER TO riset_tx;
ALTER FUNCTION confirm_guideline(uuid,uuid,integer,boolean,text,text,text) OWNER TO riset_tx;
REVOKE CREATE ON SCHEMA riset FROM riset_tx;
COMMIT;
