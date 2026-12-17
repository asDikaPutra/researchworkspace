-- PostgreSQL 17. Run once in an empty application database as migration owner.
BEGIN;
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;
CREATE SCHEMA riset;
REVOKE ALL ON SCHEMA riset FROM PUBLIC;
SET LOCAL search_path = riset, pg_catalog;
ALTER DEFAULT PRIVILEGES IN SCHEMA riset REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

CREATE TABLE accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  issuer text NOT NULL, subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), disabled_at timestamptz,
  UNIQUE (issuer,subject)
);
CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES accounts,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants,
  name text NOT NULL CHECK (btrim(name)<>''),
  degree text NOT NULL CHECK (degree IN ('S1','S2')),
  field text, language text NOT NULL DEFAULT 'id', stage text NOT NULL DEFAULT 'explore',
  ai_mode text NOT NULL DEFAULT 'manual' CHECK (ai_mode IN ('manual','review','draft')),
  policy_version int NOT NULL DEFAULT 1 CHECK (policy_version>0),
  archived_at timestamptz, deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id,id)
);
CREATE INDEX projects_catalog ON projects(tenant_id,created_at DESC) WHERE deleted_at IS NULL;
CREATE TABLE guidelines (
  project_id uuid NOT NULL REFERENCES projects, version int NOT NULL CHECK (version>0),
  origin text NOT NULL, rules jsonb NOT NULL, confirmed_at timestamptz,
  PRIMARY KEY(project_id,version)
);
CREATE TABLE decisions (
  project_id uuid NOT NULL REFERENCES projects, id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL, item_key text NOT NULL DEFAULT 'single',
  current_version int NOT NULL CHECK (current_version>0),
  PRIMARY KEY(project_id,id), UNIQUE(project_id,kind,item_key)
);
CREATE TABLE decision_versions (
  project_id uuid NOT NULL, decision_id uuid NOT NULL, version int NOT NULL CHECK (version>0),
  value jsonb NOT NULL, rationale text NOT NULL, origin text NOT NULL,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id,decision_id,version),
  FOREIGN KEY(project_id,decision_id) REFERENCES decisions
);
ALTER TABLE decisions ADD FOREIGN KEY(project_id,id,current_version)
  REFERENCES decision_versions DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE research_links (
  project_id uuid NOT NULL, from_id uuid NOT NULL, from_version int NOT NULL,
  to_id uuid NOT NULL, to_version int NOT NULL, relation text NOT NULL,
  PRIMARY KEY(project_id,from_id,from_version,to_id,to_version,relation),
  FOREIGN KEY(project_id,from_id,from_version) REFERENCES decision_versions,
  FOREIGN KEY(project_id,to_id,to_version) REFERENCES decision_versions,
  CHECK(from_id<>to_id)
);
CREATE TABLE supervision_notes (
  project_id uuid NOT NULL REFERENCES projects, id uuid NOT NULL DEFAULT gen_random_uuid(),
  original_text text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id,id)
);
CREATE TABLE tasks (
  project_id uuid NOT NULL REFERENCES projects, id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL, mandatory boolean NOT NULL DEFAULT true, due_at timestamptz,
  state text NOT NULL DEFAULT 'todo' CHECK (state IN
    ('todo','doing','blocked','review','done','cancelled','archived')),
  outcome text, confirmed_at timestamptz, review_reason text,
  PRIMARY KEY(project_id,id),
  CHECK (state<>'done' OR (confirmed_at IS NOT NULL AND outcome IS NOT NULL AND btrim(outcome)<>''))
);
CREATE INDEX tasks_next ON tasks(project_id,state,due_at) WHERE mandatory;
CREATE TABLE note_tasks (
  project_id uuid NOT NULL, note_id uuid NOT NULL, task_id uuid NOT NULL,
  PRIMARY KEY(project_id,note_id,task_id),
  FOREIGN KEY(project_id,note_id) REFERENCES supervision_notes,
  FOREIGN KEY(project_id,task_id) REFERENCES tasks
);
CREATE TABLE task_dependencies (
  project_id uuid NOT NULL, task_id uuid NOT NULL, requires_id uuid NOT NULL,
  PRIMARY KEY(project_id,task_id,requires_id), CHECK(task_id<>requires_id),
  FOREIGN KEY(project_id,task_id) REFERENCES tasks,
  FOREIGN KEY(project_id,requires_id) REFERENCES tasks
);
CREATE TABLE task_decisions (
  project_id uuid NOT NULL, task_id uuid NOT NULL, decision_id uuid NOT NULL,
  basis_version int NOT NULL,
  PRIMARY KEY(project_id,task_id,decision_id),
  FOREIGN KEY(project_id,task_id) REFERENCES tasks,
  FOREIGN KEY(project_id,decision_id,basis_version) REFERENCES decision_versions
);
CREATE INDEX decision_impact ON task_decisions(project_id,decision_id,basis_version);
CREATE VIEW progress WITH (security_invoker=true) AS
 SELECT project_id, count(*) FILTER(WHERE state='done') AS completed, count(*) AS required,
   round(100.0*count(*) FILTER(WHERE state='done')/count(*)) AS pct
 FROM tasks WHERE mandatory AND state NOT IN ('archived','cancelled') GROUP BY project_id;

CREATE TABLE sections (
  project_id uuid NOT NULL REFERENCES projects, id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL, position int NOT NULL, current_version int,
  PRIMARY KEY(project_id,id), UNIQUE(project_id,position) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE section_versions (
  project_id uuid NOT NULL, section_id uuid NOT NULL, version int NOT NULL CHECK (version>0),
  request_id uuid NOT NULL, body jsonb NOT NULL, origin text NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id,section_id,version), UNIQUE(project_id,section_id,request_id),
  FOREIGN KEY(project_id,section_id) REFERENCES sections
);
ALTER TABLE sections ADD FOREIGN KEY(project_id,id,current_version)
  REFERENCES section_versions DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE snapshots (
  project_id uuid NOT NULL REFERENCES projects, id uuid NOT NULL DEFAULT gen_random_uuid(),
  title text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id,id)
);
CREATE TABLE snapshot_sections (
  project_id uuid NOT NULL, snapshot_id uuid NOT NULL, section_id uuid NOT NULL,
  version int NOT NULL, title text NOT NULL, position int NOT NULL,
  PRIMARY KEY(project_id,snapshot_id,section_id), UNIQUE(project_id,snapshot_id,position),
  FOREIGN KEY(project_id,snapshot_id) REFERENCES snapshots,
  FOREIGN KEY(project_id,section_id,version) REFERENCES section_versions
);
CREATE TABLE sources (
  project_id uuid NOT NULL REFERENCES projects, id uuid NOT NULL DEFAULT gen_random_uuid(),
  doi text, metadata jsonb NOT NULL, verified boolean NOT NULL DEFAULT false,
  withdrawn_at timestamptz, deleted_at timestamptz,
  PRIMARY KEY(project_id,id), CHECK(doi IS NULL OR btrim(doi)<>'')
);
CREATE UNIQUE INDEX unique_source_doi ON sources(project_id,lower(btrim(doi)))
  WHERE doi IS NOT NULL AND deleted_at IS NULL;
CREATE TABLE source_versions (
  project_id uuid NOT NULL, source_id uuid NOT NULL, version int NOT NULL CHECK (version>0),
  access_level text NOT NULL CHECK (access_level IN ('metadata','abstract','full')),
  object_key text, content_hash text, extracted_at timestamptz,
  PRIMARY KEY(project_id,source_id,version),
  FOREIGN KEY(project_id,source_id) REFERENCES sources
);
CREATE TABLE evidence (
  project_id uuid NOT NULL, id uuid NOT NULL DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL, source_version int NOT NULL,
  pdf_page int CHECK (pdf_page>0), printed_page text, locator text,
  quotation text NOT NULL CHECK(btrim(quotation)<>''), translation text,
  PRIMARY KEY(project_id,id),
  FOREIGN KEY(project_id,source_id,source_version) REFERENCES source_versions,
  CHECK (pdf_page IS NOT NULL OR NULLIF(btrim(locator),'') IS NOT NULL)
);
CREATE INDEX evidence_by_source ON evidence(project_id,source_id,source_version);
CREATE TABLE claims (
  project_id uuid NOT NULL, id uuid NOT NULL DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL, version int NOT NULL, anchor text NOT NULL,
  needs_review boolean NOT NULL DEFAULT false,
  PRIMARY KEY(project_id,id),
  FOREIGN KEY(project_id,section_id,version) REFERENCES section_versions
);
CREATE TABLE claim_evidence (
  project_id uuid NOT NULL, claim_id uuid NOT NULL, evidence_id uuid NOT NULL,
  support text NOT NULL CHECK (support IN ('full','partial','contradicts','unrated')),
  PRIMARY KEY(project_id,claim_id,evidence_id),
  FOREIGN KEY(project_id,claim_id) REFERENCES claims,
  FOREIGN KEY(project_id,evidence_id) REFERENCES evidence
);
CREATE INDEX evidence_impact ON claim_evidence(project_id,evidence_id);
CREATE TABLE citations (
  project_id uuid NOT NULL, section_id uuid NOT NULL, version int NOT NULL,
  anchor text NOT NULL, source_id uuid NOT NULL, source_version int NOT NULL,
  PRIMARY KEY(project_id,section_id,version,anchor,source_id),
  FOREIGN KEY(project_id,section_id,version) REFERENCES section_versions,
  FOREIGN KEY(project_id,source_id,source_version) REFERENCES source_versions
);
CREATE TABLE embeddings (
  project_id uuid NOT NULL, evidence_id uuid NOT NULL, model_revision text NOT NULL,
  dimensions int NOT NULL CHECK(dimensions>0), embedding public.vector NOT NULL,
  PRIMARY KEY(project_id,model_revision,dimensions,evidence_id),
  FOREIGN KEY(project_id,evidence_id) REFERENCES evidence,
  CHECK (public.vector_dims(embedding)=dimensions)
);

CREATE TABLE plan_versions (
  plan_code text NOT NULL, version int NOT NULL CHECK(version>0),
  features jsonb NOT NULL, PRIMARY KEY(plan_code,version)
);
CREATE TABLE subscriptions (
  tenant_id uuid NOT NULL REFERENCES tenants, id uuid NOT NULL DEFAULT gen_random_uuid(),
  plan_code text NOT NULL, plan_version int NOT NULL, provider text NOT NULL,
  external_id text NOT NULL, access_until timestamptz NOT NULL,
  state text NOT NULL CHECK(state IN ('trial','active','grace','expired','cancelled')),
  PRIMARY KEY(tenant_id,id), UNIQUE(provider,external_id),
  FOREIGN KEY(plan_code,plan_version) REFERENCES plan_versions
);
CREATE TABLE billing_events (
  provider text NOT NULL, event_id text NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz, PRIMARY KEY(provider,event_id)
);
CREATE TABLE quota_periods (
  tenant_id uuid NOT NULL, id uuid NOT NULL DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL, starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
  allowance bigint NOT NULL CHECK(allowance>=0), reserved bigint NOT NULL DEFAULT 0,
  used bigint NOT NULL DEFAULT 0, PRIMARY KEY(tenant_id,id),
  FOREIGN KEY(tenant_id,subscription_id) REFERENCES subscriptions,
  UNIQUE(tenant_id,subscription_id,starts_at), CHECK(ends_at>starts_at),
  CHECK(reserved>=0 AND used>=0 AND reserved+used<=allowance)
);
CREATE TABLE ai_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), provider text NOT NULL, model text NOT NULL,
  purpose text NOT NULL, revision int NOT NULL CHECK(revision>0), enabled boolean NOT NULL DEFAULT false,
  UNIQUE(provider,model,purpose,revision)
);
CREATE TABLE jobs (
  project_id uuid NOT NULL, id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL, operation text NOT NULL, request_id uuid NOT NULL,
  fingerprint text NOT NULL, policy_version int NOT NULL, snapshot_id uuid,
  state text NOT NULL DEFAULT 'queued' CHECK(state IN
    ('queued','running','unknown','succeeded','failed','cancelled','stale')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id,id), UNIQUE(project_id,operation,request_id),
  UNIQUE(tenant_id,project_id,id),
  FOREIGN KEY(tenant_id,project_id) REFERENCES projects(tenant_id,id),
  FOREIGN KEY(project_id,snapshot_id) REFERENCES snapshots
);
CREATE INDEX jobs_activity ON jobs(project_id,created_at DESC);
CREATE TABLE job_results (
  project_id uuid NOT NULL, job_id uuid NOT NULL, payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(project_id,job_id),
  FOREIGN KEY(project_id,job_id) REFERENCES jobs,
  CHECK(jsonb_typeof(payload)='object' AND payload<>'{}'::jsonb)
);
CREATE TABLE outbox (
  project_id uuid NOT NULL, job_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz, PRIMARY KEY(project_id,job_id),
  FOREIGN KEY(project_id,job_id) REFERENCES jobs
);
CREATE INDEX pending_outbox ON outbox(created_at) WHERE sent_at IS NULL;
CREATE TABLE usage_entries (
  project_id uuid NOT NULL, job_id uuid NOT NULL, tenant_id uuid NOT NULL, period_id uuid NOT NULL,
  units bigint NOT NULL CHECK(units>0), status text NOT NULL DEFAULT 'reserved'
    CHECK(status IN ('reserved','charged','released')),
  settled_at timestamptz, PRIMARY KEY(project_id,job_id),
  FOREIGN KEY(tenant_id,project_id,job_id) REFERENCES jobs(tenant_id,project_id,id),
  FOREIGN KEY(tenant_id,period_id) REFERENCES quota_periods,
  CHECK((status='reserved')=(settled_at IS NULL))
);
CREATE INDEX usage_by_period ON usage_entries(tenant_id,period_id,status);
CREATE TABLE provider_attempts (
  project_id uuid NOT NULL, job_id uuid NOT NULL, attempt int NOT NULL CHECK(attempt>0),
  route_id uuid NOT NULL REFERENCES ai_routes, provider_ref text,
  status text NOT NULL, input_tokens bigint CHECK(input_tokens>=0),
  output_tokens bigint CHECK(output_tokens>=0), cost numeric(20,8) CHECK(cost>=0),
  currency char(3), PRIMARY KEY(project_id,job_id,attempt),
  FOREIGN KEY(project_id,job_id) REFERENCES jobs, CHECK(cost IS NULL OR currency IS NOT NULL)
);
CREATE TABLE conversations (
  project_id uuid NOT NULL REFERENCES projects, id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(project_id,id)
);
CREATE TABLE messages (
  project_id uuid NOT NULL, id uuid NOT NULL DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL,
  speaker text NOT NULL CHECK(speaker IN ('student','mentor')), content text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(project_id,id),
  FOREIGN KEY(project_id,conversation_id) REFERENCES conversations ON DELETE CASCADE
);
CREATE TABLE suggestions (
  project_id uuid NOT NULL, id uuid NOT NULL DEFAULT gen_random_uuid(), job_id uuid NOT NULL,
  section_id uuid NOT NULL, base_version int NOT NULL, proposed jsonb NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','rejected','stale')),
  result_version int, PRIMARY KEY(project_id,id),
  FOREIGN KEY(project_id,job_id) REFERENCES jobs,
  FOREIGN KEY(project_id,section_id,base_version) REFERENCES section_versions,
  FOREIGN KEY(project_id,section_id,result_version) REFERENCES section_versions,
  CHECK((state='accepted')=(result_version IS NOT NULL))
);
COMMIT;
