-- Project-specific orientation and working notes. Manuscript, references,
-- supervision and tasks continue to use their existing domain tables.
BEGIN;
SET LOCAL search_path=riset,pg_catalog;
CREATE TABLE workspace (
  project_id uuid PRIMARY KEY REFERENCES projects,
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  entry text CHECK (entry IN ('idea','topic','source','draft')),
  topic text NOT NULL DEFAULT '', reason text NOT NULL DEFAULT '',
  question text NOT NULL DEFAULT '', objective text NOT NULL DEFAULT '', method text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE workspace_requests (
  project_id uuid NOT NULL REFERENCES workspace,
  request_id uuid NOT NULL,
  fingerprint bytea NOT NULL CHECK (octet_length(fingerprint)=32),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id,request_id)
);
CREATE INDEX workspace_request_time ON workspace_requests(created_at);
ALTER TABLE tasks ADD COLUMN area text NOT NULL DEFAULT 'tinjauan'
  CHECK (area IN ('eksplorasi','pustaka','rancangan','naskah','tinjauan','seminar')),
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT clock_timestamp();
ALTER TABLE workspace ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY project_scope ON workspace TO riset_runtime USING (
  project_id=active_project() AND project_id IN (SELECT id FROM projects WHERE archived_at IS NULL));
CREATE POLICY project_scope ON workspace_requests TO riset_runtime USING (
  project_id=active_project() AND project_id IN (SELECT id FROM projects WHERE archived_at IS NULL));
GRANT SELECT,INSERT,UPDATE ON workspace TO riset_runtime;
GRANT SELECT,INSERT ON workspace_requests TO riset_runtime;
-- Serialize against archive/restore without granting runtime direct project writes.
CREATE FUNCTION lock_workspace() RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
  SET search_path=pg_catalog,riset,pg_temp AS $$
DECLARE p uuid;
BEGIN
  SELECT id INTO STRICT p FROM projects WHERE id=active_project() AND archived_at IS NULL FOR SHARE;
  RETURN p;
END $$;
REVOKE EXECUTE ON FUNCTION lock_workspace() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION lock_workspace() TO riset_runtime;
GRANT CREATE ON SCHEMA riset TO riset_tx;
ALTER FUNCTION lock_workspace() OWNER TO riset_tx;
REVOKE CREATE ON SCHEMA riset FROM riset_tx;
COMMIT;
