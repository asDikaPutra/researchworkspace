-- Run database/bootstrap.sql once per cluster. Never use the migration owner at runtime.
BEGIN;
SET LOCAL search_path=riset,pg_catalog;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='riset_runtime'
    AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcanlogin)
  THEN RAISE EXCEPTION 'expected restricted riset_runtime group role'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='riset_tx'
    AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcanlogin AND rolinherit)
    OR NOT pg_has_role('riset_tx','riset_runtime','USAGE')
    OR pg_has_role('riset_runtime','riset_tx','MEMBER')
  THEN RAISE EXCEPTION 'expected restricted riset_tx function owner'; END IF;
END $$;
GRANT USAGE ON SCHEMA riset TO riset_runtime;
CREATE FUNCTION actor_id() RETURNS uuid LANGUAGE sql STABLE AS
  $$SELECT nullif(current_setting('riset.actor_id',true),'')::uuid$$;
CREATE FUNCTION active_project() RETURNS uuid LANGUAGE sql STABLE AS
  $$SELECT nullif(current_setting('riset.project_id',true),'')::uuid$$;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA riset FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA riset TO riset_runtime;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_account ON accounts FOR SELECT TO riset_runtime
  USING(id=actor_id() AND disabled_at IS NULL);
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_tenant ON tenants FOR SELECT TO riset_runtime
  USING(owner_id IN (SELECT id FROM accounts));
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY owned_projects ON projects TO riset_runtime
  USING(tenant_id IN (SELECT id FROM tenants) AND deleted_at IS NULL)
  WITH CHECK(tenant_id IN (SELECT id FROM tenants) AND deleted_at IS NULL);
GRANT SELECT ON accounts,tenants,projects,subscriptions,quota_periods,plan_versions,ai_routes,progress TO riset_runtime;
GRANT INSERT(tenant_id,name,degree,field,language,stage),UPDATE(name,stage)
  ON projects TO riset_runtime;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_subscription ON subscriptions FOR SELECT TO riset_runtime
  USING(tenant_id IN (SELECT id FROM tenants));
ALTER TABLE quota_periods ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_period ON quota_periods TO riset_runtime
  USING(tenant_id IN (SELECT id FROM tenants));
GRANT UPDATE(reserved,used) ON quota_periods TO riset_tx;
-- billing_events is reachable only by a separate trusted billing process.
ALTER TABLE billing_events ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE rel text;
BEGIN
  FOREACH rel IN ARRAY ARRAY[
    'guidelines','decisions','decision_versions','research_links','supervision_notes',
    'tasks','note_tasks','task_dependencies','task_decisions','sections','section_versions',
    'snapshots','snapshot_sections','sources','source_versions','evidence','claims',
    'claim_evidence','citations','embeddings','jobs','job_results','outbox','usage_entries',
    'provider_attempts','conversations','messages','suggestions'
  ] LOOP
    EXECUTE format('ALTER TABLE riset.%I ENABLE ROW LEVEL SECURITY',rel);
    EXECUTE format('CREATE POLICY project_scope ON riset.%I TO riset_runtime
      USING (project_id=(SELECT riset.active_project()) AND project_id IN
        (SELECT id FROM riset.projects WHERE archived_at IS NULL))',rel);
    EXECUTE format('GRANT SELECT, INSERT ON riset.%I TO riset_runtime',rel);
  END LOOP;
END $$;
GRANT UPDATE(current_version) ON decisions TO riset_tx;
GRANT UPDATE(title,position) ON sections TO riset_runtime;
GRANT UPDATE(current_version) ON sections TO riset_tx;
GRANT UPDATE(title,mandatory,due_at,state,outcome,confirmed_at,review_reason) ON tasks TO riset_runtime;
GRANT UPDATE(basis_version) ON task_decisions TO riset_runtime;
GRANT UPDATE(needs_review) ON claims TO riset_runtime;
GRANT UPDATE(state) ON jobs TO riset_tx;
GRANT UPDATE(status,settled_at) ON usage_entries TO riset_tx;
GRANT UPDATE(state,result_version) ON suggestions TO riset_runtime;
GRANT DELETE ON conversations,task_dependencies TO riset_runtime;
-- A revoked source leaves a tombstone; its content and vectors become inaccessible.
CREATE POLICY live_sources ON source_versions AS RESTRICTIVE TO riset_runtime
  USING(EXISTS(SELECT 1 FROM sources s WHERE s.id=source_id AND s.deleted_at IS NULL));
CREATE POLICY live_evidence ON evidence AS RESTRICTIVE TO riset_runtime
  USING(EXISTS(SELECT 1 FROM sources s WHERE s.id=source_id AND s.deleted_at IS NULL));
CREATE POLICY live_embeddings ON embeddings AS RESTRICTIVE TO riset_runtime
  USING(EXISTS(SELECT 1 FROM evidence e WHERE e.id=evidence_id));
-- No direct writes to balances or the action pipeline by runtime.
REVOKE INSERT ON jobs,job_results,outbox,usage_entries,provider_attempts,section_versions FROM riset_runtime;
GRANT INSERT ON jobs,job_results,outbox,usage_entries,section_versions TO riset_tx;
GRANT UPDATE(deleted_at,doi,metadata,verified) ON sources TO riset_tx;
GRANT CREATE ON SCHEMA riset TO riset_tx;
DO $$
DECLARE fn regprocedure;
BEGIN
  FOR fn IN SELECT p.oid::regprocedure FROM pg_proc p
    WHERE p.pronamespace='riset'::regnamespace AND p.proname IN
      ('save_section','revise_decision','reserve_ai','settle_ai','revoke_source')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path=pg_catalog,riset,pg_temp',fn);
    EXECUTE format('ALTER FUNCTION %s SECURITY DEFINER',fn);
    EXECUTE format('ALTER FUNCTION %s OWNER TO riset_tx',fn);
  END LOOP;
END $$;
REVOKE CREATE ON SCHEMA riset FROM riset_tx;
COMMIT;
