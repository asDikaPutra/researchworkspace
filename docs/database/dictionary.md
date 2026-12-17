# Kamus data Risetku

40 tabel di skema `riset`. Dibentuk dari katalog PostgreSQL dengan `tools/database_docs.py`. Kunci, pemeriksaan, nilai bawaan dan indeks mengikuti hasil migrasi. Lihat migrasi 003 dan 005 untuk kebijakan akses.

## accounts

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| id · PK | uuid | Ya | gen_random_uuid() |
| issuer | text | Ya | — |
| subject | text | Ya | — |
| created_at | timestamp with time zone | Ya | now() |
| disabled_at | timestamp with time zone | Tidak | — |

~~~sql
PRIMARY KEY (id)
UNIQUE (issuer, subject)
CREATE UNIQUE INDEX accounts_issuer_subject_key ON riset.accounts USING btree (issuer, subject)
CREATE UNIQUE INDEX accounts_pkey ON riset.accounts USING btree (id)
~~~

## ai_routes

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| id · PK | uuid | Ya | gen_random_uuid() |
| provider | text | Ya | — |
| model | text | Ya | — |
| purpose | text | Ya | — |
| revision | integer | Ya | — |
| enabled | boolean | Ya | false |

~~~sql
CHECK ((revision > 0))
PRIMARY KEY (id)
UNIQUE (provider, model, purpose, revision)
CREATE UNIQUE INDEX ai_routes_pkey ON riset.ai_routes USING btree (id)
CREATE UNIQUE INDEX ai_routes_provider_model_purpose_revision_key ON riset.ai_routes USING btree (provider, model, purpose, revision)
~~~

## billing_events

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| provider · PK | text | Ya | — |
| event_id · PK | text | Ya | — |
| received_at | timestamp with time zone | Ya | now() |
| processed_at | timestamp with time zone | Tidak | — |

~~~sql
PRIMARY KEY (provider, event_id)
CREATE UNIQUE INDEX billing_events_pkey ON riset.billing_events USING btree (provider, event_id)
~~~

## citations

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| section_id · PK | uuid | Ya | — |
| version · PK | integer | Ya | — |
| anchor · PK | text | Ya | — |
| source_id · PK | uuid | Ya | — |
| source_version | integer | Ya | — |

~~~sql
FOREIGN KEY (project_id, section_id, version) REFERENCES section_versions(project_id, section_id, version)
FOREIGN KEY (project_id, source_id, source_version) REFERENCES source_versions(project_id, source_id, version)
PRIMARY KEY (project_id, section_id, version, anchor, source_id)
CREATE UNIQUE INDEX citations_pkey ON riset.citations USING btree (project_id, section_id, version, anchor, source_id)
~~~

## claim_evidence

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| claim_id · PK | uuid | Ya | — |
| evidence_id · PK | uuid | Ya | — |
| support | text | Ya | — |

~~~sql
CHECK ((support = ANY (ARRAY['full'::text, 'partial'::text, 'contradicts'::text, 'unrated'::text])))
FOREIGN KEY (project_id, claim_id) REFERENCES claims(project_id, id)
FOREIGN KEY (project_id, evidence_id) REFERENCES evidence(project_id, id)
PRIMARY KEY (project_id, claim_id, evidence_id)
CREATE UNIQUE INDEX claim_evidence_pkey ON riset.claim_evidence USING btree (project_id, claim_id, evidence_id)
CREATE INDEX evidence_impact ON riset.claim_evidence USING btree (project_id, evidence_id)
~~~

## claims

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| section_id | uuid | Ya | — |
| version | integer | Ya | — |
| anchor | text | Ya | — |
| needs_review | boolean | Ya | false |

~~~sql
FOREIGN KEY (project_id, section_id, version) REFERENCES section_versions(project_id, section_id, version)
PRIMARY KEY (project_id, id)
CREATE UNIQUE INDEX claims_pkey ON riset.claims USING btree (project_id, id)
~~~

## conversations

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| created_at | timestamp with time zone | Ya | now() |

~~~sql
FOREIGN KEY (project_id) REFERENCES projects(id)
PRIMARY KEY (project_id, id)
CREATE UNIQUE INDEX conversations_pkey ON riset.conversations USING btree (project_id, id)
~~~

## decision_versions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| decision_id · PK | uuid | Ya | — |
| version · PK | integer | Ya | — |
| value | jsonb | Ya | — |
| rationale | text | Ya | — |
| origin | text | Ya | — |
| confirmed_at | timestamp with time zone | Ya | now() |
| request_id | uuid | Tidak | — |

~~~sql
CHECK ((version > 0))
FOREIGN KEY (project_id, decision_id) REFERENCES decisions(project_id, id)
PRIMARY KEY (project_id, decision_id, version)
CREATE UNIQUE INDEX decision_retry ON riset.decision_versions USING btree (project_id, decision_id, request_id) WHERE (request_id IS NOT NULL)
CREATE UNIQUE INDEX decision_versions_pkey ON riset.decision_versions USING btree (project_id, decision_id, version)
~~~

## decisions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| kind | text | Ya | — |
| item_key | text | Ya | 'single'::text |
| current_version | integer | Ya | — |

~~~sql
CHECK ((current_version > 0))
FOREIGN KEY (project_id) REFERENCES projects(id)
FOREIGN KEY (project_id, id, current_version) REFERENCES decision_versions(project_id, decision_id, version) DEFERRABLE INITIALLY DEFERRED
PRIMARY KEY (project_id, id)
UNIQUE (project_id, kind, item_key)
CREATE UNIQUE INDEX decisions_pkey ON riset.decisions USING btree (project_id, id)
CREATE UNIQUE INDEX decisions_project_id_kind_item_key_key ON riset.decisions USING btree (project_id, kind, item_key)
~~~

## embeddings

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| evidence_id · PK | uuid | Ya | — |
| model_revision · PK | text | Ya | — |
| dimensions · PK | integer | Ya | — |
| embedding | vector | Ya | — |

~~~sql
CHECK ((vector_dims(embedding) = dimensions))
CHECK ((dimensions > 0))
FOREIGN KEY (project_id, evidence_id) REFERENCES evidence(project_id, id)
PRIMARY KEY (project_id, model_revision, dimensions, evidence_id)
CREATE UNIQUE INDEX embeddings_pkey ON riset.embeddings USING btree (project_id, model_revision, dimensions, evidence_id)
~~~

## evidence

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| source_id | uuid | Ya | — |
| source_version | integer | Ya | — |
| pdf_page | integer | Tidak | — |
| printed_page | text | Tidak | — |
| locator | text | Tidak | — |
| quotation | text | Ya | — |
| translation | text | Tidak | — |

~~~sql
CHECK (((pdf_page IS NOT NULL) OR (NULLIF(btrim(locator), ''::text) IS NOT NULL)))
CHECK ((pdf_page > 0))
CHECK ((btrim(quotation) <> ''::text))
FOREIGN KEY (project_id, source_id, source_version) REFERENCES source_versions(project_id, source_id, version)
PRIMARY KEY (project_id, id)
CREATE INDEX evidence_by_source ON riset.evidence USING btree (project_id, source_id, source_version)
CREATE UNIQUE INDEX evidence_pkey ON riset.evidence USING btree (project_id, id)
~~~

## guidelines

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| version · PK | integer | Ya | — |
| origin | text | Ya | — |
| rules | jsonb | Ya | — |
| confirmed_at | timestamp with time zone | Tidak | — |
| confirmed_by | uuid | Tidak | — |
| policy_version | integer | Tidak | — |
| maximum_mode | text | Tidak | — |
| institutional | boolean | Ya | false |

~~~sql
CHECK ((((confirmed_by IS NULL) AND (policy_version IS NULL) AND (maximum_mode IS NULL)) OR ((confirmed_by IS NOT NULL) AND (confirmed_at IS NOT NULL) AND (maximum_mode IS NOT NULL) AND (policy_version IS NOT NULL) AND (policy_version > 0))))
CHECK ((maximum_mode = ANY (ARRAY['manual'::text, 'review'::text, 'draft'::text])))
CHECK ((version > 0))
FOREIGN KEY (confirmed_by) REFERENCES accounts(id)
FOREIGN KEY (project_id) REFERENCES projects(id)
PRIMARY KEY (project_id, version)
UNIQUE (project_id, policy_version)
CREATE UNIQUE INDEX guidelines_pkey ON riset.guidelines USING btree (project_id, version)
CREATE UNIQUE INDEX guidelines_project_id_policy_version_key ON riset.guidelines USING btree (project_id, policy_version)
~~~

## job_results

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| job_id · PK | uuid | Ya | — |
| payload | jsonb | Ya | — |
| created_at | timestamp with time zone | Ya | now() |

~~~sql
CHECK (((jsonb_typeof(payload) = 'object'::text) AND (payload <> '{}'::jsonb)))
FOREIGN KEY (project_id, job_id) REFERENCES jobs(project_id, id)
PRIMARY KEY (project_id, job_id)
CREATE UNIQUE INDEX job_results_pkey ON riset.job_results USING btree (project_id, job_id)
~~~

## jobs

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| tenant_id | uuid | Ya | — |
| operation | text | Ya | — |
| request_id | uuid | Ya | — |
| fingerprint | text | Ya | — |
| policy_version | integer | Ya | — |
| snapshot_id | uuid | Tidak | — |
| state | text | Ya | 'queued'::text |
| created_at | timestamp with time zone | Ya | now() |

~~~sql
CHECK ((state = ANY (ARRAY['queued'::text, 'running'::text, 'unknown'::text, 'succeeded'::text, 'failed'::text, 'cancelled'::text, 'stale'::text])))
FOREIGN KEY (project_id, snapshot_id) REFERENCES snapshots(project_id, id)
FOREIGN KEY (tenant_id, project_id) REFERENCES projects(tenant_id, id)
PRIMARY KEY (project_id, id)
UNIQUE (project_id, operation, request_id)
UNIQUE (tenant_id, project_id, id)
CREATE INDEX jobs_activity ON riset.jobs USING btree (project_id, created_at DESC)
CREATE UNIQUE INDEX jobs_pkey ON riset.jobs USING btree (project_id, id)
CREATE UNIQUE INDEX jobs_project_id_operation_request_id_key ON riset.jobs USING btree (project_id, operation, request_id)
CREATE UNIQUE INDEX jobs_tenant_id_project_id_id_key ON riset.jobs USING btree (tenant_id, project_id, id)
~~~

## messages

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| conversation_id | uuid | Ya | — |
| speaker | text | Ya | — |
| content | text | Ya | — |
| sent_at | timestamp with time zone | Ya | now() |

~~~sql
CHECK ((speaker = ANY (ARRAY['student'::text, 'mentor'::text])))
FOREIGN KEY (project_id, conversation_id) REFERENCES conversations(project_id, id) ON DELETE CASCADE
PRIMARY KEY (project_id, id)
CREATE UNIQUE INDEX messages_pkey ON riset.messages USING btree (project_id, id)
~~~

## note_tasks

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| note_id · PK | uuid | Ya | — |
| task_id · PK | uuid | Ya | — |

~~~sql
FOREIGN KEY (project_id, note_id) REFERENCES supervision_notes(project_id, id)
FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id)
PRIMARY KEY (project_id, note_id, task_id)
CREATE UNIQUE INDEX note_tasks_pkey ON riset.note_tasks USING btree (project_id, note_id, task_id)
~~~

## outbox

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| job_id · PK | uuid | Ya | — |
| created_at | timestamp with time zone | Ya | now() |
| sent_at | timestamp with time zone | Tidak | — |

~~~sql
FOREIGN KEY (project_id, job_id) REFERENCES jobs(project_id, id)
PRIMARY KEY (project_id, job_id)
CREATE UNIQUE INDEX outbox_pkey ON riset.outbox USING btree (project_id, job_id)
CREATE INDEX pending_outbox ON riset.outbox USING btree (created_at) WHERE (sent_at IS NULL)
~~~

## plan_versions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| plan_code · PK | text | Ya | — |
| version · PK | integer | Ya | — |
| features | jsonb | Ya | — |

~~~sql
CHECK ((version > 0))
PRIMARY KEY (plan_code, version)
CREATE UNIQUE INDEX plan_versions_pkey ON riset.plan_versions USING btree (plan_code, version)
~~~

## project_requests

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| actor · PK | uuid | Ya | — |
| tenant_id · PK | uuid | Ya | — |
| project_id | uuid | Ya | — |
| operation · PK | text | Ya | — |
| scope_id · PK | uuid | Ya | CASE WHEN (operation = 'createProject'::text) THEN tenant_id ELSE project_id END |
| request_id · PK | uuid | Ya | — |
| fingerprint | bytea | Ya | — |
| result_version | integer | Ya | — |
| created_at | timestamp with time zone | Ya | clock_timestamp() |

~~~sql
CHECK ((octet_length(fingerprint) = 32))
CHECK ((operation = ANY (ARRAY['createProject'::text, 'updateProject'::text, 'confirmGuideline'::text, 'setPolicy'::text])))
CHECK ((result_version > 0))
FOREIGN KEY (actor) REFERENCES accounts(id)
FOREIGN KEY (tenant_id, project_id) REFERENCES projects(tenant_id, id)
PRIMARY KEY (actor, tenant_id, operation, scope_id, request_id)
CREATE INDEX project_requests_age ON riset.project_requests USING btree (created_at)
CREATE UNIQUE INDEX project_requests_pkey ON riset.project_requests USING btree (actor, tenant_id, operation, scope_id, request_id)
~~~

## project_versions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| version · PK | integer | Ya | — |
| name | text | Ya | — |
| stage | text | Ya | — |
| archived_at | timestamp with time zone | Tidak | — |
| changed_by | uuid | Tidak | — |
| recorded_at | timestamp with time zone | Ya | clock_timestamp() |

~~~sql
CHECK ((version > 0))
FOREIGN KEY (changed_by) REFERENCES accounts(id)
FOREIGN KEY (project_id) REFERENCES projects(id)
PRIMARY KEY (project_id, version)
CREATE UNIQUE INDEX project_versions_pkey ON riset.project_versions USING btree (project_id, version)
~~~

## projects

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| id · PK | uuid | Ya | gen_random_uuid() |
| tenant_id | uuid | Ya | — |
| name | text | Ya | — |
| degree | text | Ya | — |
| field | text | Tidak | — |
| language | text | Ya | 'id'::text |
| stage | text | Ya | 'explore'::text |
| ai_mode | text | Ya | 'manual'::text |
| policy_version | integer | Ya | 1 |
| archived_at | timestamp with time zone | Tidak | — |
| deleted_at | timestamp with time zone | Tidak | — |
| created_at | timestamp with time zone | Ya | now() |
| version | integer | Ya | 1 |

~~~sql
CHECK ((ai_mode = ANY (ARRAY['manual'::text, 'review'::text, 'draft'::text])))
CHECK ((degree = ANY (ARRAY['S1'::text, 'S2'::text])))
CHECK ((btrim(name) <> ''::text))
CHECK ((policy_version > 0))
CHECK ((version > 0))
FOREIGN KEY (tenant_id) REFERENCES tenants(id)
PRIMARY KEY (id)
UNIQUE (tenant_id, id)
CREATE INDEX projects_catalog ON riset.projects USING btree (tenant_id, created_at DESC) WHERE (deleted_at IS NULL)
CREATE INDEX projects_page ON riset.projects USING btree (tenant_id, ((archived_at IS NOT NULL)), created_at DESC, id DESC) WHERE (deleted_at IS NULL)
CREATE UNIQUE INDEX projects_pkey ON riset.projects USING btree (id)
CREATE UNIQUE INDEX projects_tenant_id_id_key ON riset.projects USING btree (tenant_id, id)
~~~

## provider_attempts

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| job_id · PK | uuid | Ya | — |
| attempt · PK | integer | Ya | — |
| route_id | uuid | Ya | — |
| provider_ref | text | Tidak | — |
| status | text | Ya | — |
| input_tokens | bigint | Tidak | — |
| output_tokens | bigint | Tidak | — |
| cost | numeric(20,8) | Tidak | — |
| currency | character(3) | Tidak | — |

~~~sql
CHECK ((attempt > 0))
CHECK (((cost IS NULL) OR (currency IS NOT NULL)))
CHECK ((cost >= (0)::numeric))
CHECK ((input_tokens >= 0))
CHECK ((output_tokens >= 0))
FOREIGN KEY (project_id, job_id) REFERENCES jobs(project_id, id)
FOREIGN KEY (route_id) REFERENCES ai_routes(id)
PRIMARY KEY (project_id, job_id, attempt)
CREATE UNIQUE INDEX provider_attempts_pkey ON riset.provider_attempts USING btree (project_id, job_id, attempt)
~~~

## quota_periods

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| tenant_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| subscription_id | uuid | Ya | — |
| starts_at | timestamp with time zone | Ya | — |
| ends_at | timestamp with time zone | Ya | — |
| allowance | bigint | Ya | — |
| reserved | bigint | Ya | 0 |
| used | bigint | Ya | 0 |

~~~sql
CHECK ((allowance >= 0))
CHECK ((ends_at > starts_at))
CHECK (((reserved >= 0) AND (used >= 0) AND ((reserved + used) <= allowance)))
FOREIGN KEY (tenant_id, subscription_id) REFERENCES subscriptions(tenant_id, id)
PRIMARY KEY (tenant_id, id)
UNIQUE (tenant_id, subscription_id, starts_at)
CREATE UNIQUE INDEX quota_periods_pkey ON riset.quota_periods USING btree (tenant_id, id)
CREATE UNIQUE INDEX quota_periods_tenant_id_subscription_id_starts_at_key ON riset.quota_periods USING btree (tenant_id, subscription_id, starts_at)
~~~

## research_links

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| from_id · PK | uuid | Ya | — |
| from_version · PK | integer | Ya | — |
| to_id · PK | uuid | Ya | — |
| to_version · PK | integer | Ya | — |
| relation · PK | text | Ya | — |

~~~sql
CHECK ((from_id <> to_id))
FOREIGN KEY (project_id, from_id, from_version) REFERENCES decision_versions(project_id, decision_id, version)
FOREIGN KEY (project_id, to_id, to_version) REFERENCES decision_versions(project_id, decision_id, version)
PRIMARY KEY (project_id, from_id, from_version, to_id, to_version, relation)
CREATE UNIQUE INDEX research_links_pkey ON riset.research_links USING btree (project_id, from_id, from_version, to_id, to_version, relation)
~~~

## section_versions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| section_id · PK | uuid | Ya | — |
| version · PK | integer | Ya | — |
| request_id | uuid | Ya | — |
| body | jsonb | Ya | — |
| origin | text | Ya | — |
| saved_at | timestamp with time zone | Ya | now() |

~~~sql
CHECK ((version > 0))
FOREIGN KEY (project_id, section_id) REFERENCES sections(project_id, id)
PRIMARY KEY (project_id, section_id, version)
UNIQUE (project_id, section_id, request_id)
CREATE UNIQUE INDEX section_versions_pkey ON riset.section_versions USING btree (project_id, section_id, version)
CREATE UNIQUE INDEX section_versions_project_id_section_id_request_id_key ON riset.section_versions USING btree (project_id, section_id, request_id)
~~~

## sections

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| title | text | Ya | — |
| position | integer | Ya | — |
| current_version | integer | Tidak | — |

~~~sql
FOREIGN KEY (project_id) REFERENCES projects(id)
FOREIGN KEY (project_id, id, current_version) REFERENCES section_versions(project_id, section_id, version) DEFERRABLE INITIALLY DEFERRED
PRIMARY KEY (project_id, id)
UNIQUE (project_id, "position") DEFERRABLE INITIALLY DEFERRED
CREATE UNIQUE INDEX sections_pkey ON riset.sections USING btree (project_id, id)
CREATE UNIQUE INDEX sections_project_id_position_key ON riset.sections USING btree (project_id, "position")
~~~

## snapshot_sections

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| snapshot_id · PK | uuid | Ya | — |
| section_id · PK | uuid | Ya | — |
| version | integer | Ya | — |
| title | text | Ya | — |
| position | integer | Ya | — |

~~~sql
FOREIGN KEY (project_id, section_id, version) REFERENCES section_versions(project_id, section_id, version)
FOREIGN KEY (project_id, snapshot_id) REFERENCES snapshots(project_id, id)
PRIMARY KEY (project_id, snapshot_id, section_id)
UNIQUE (project_id, snapshot_id, "position")
CREATE UNIQUE INDEX snapshot_sections_pkey ON riset.snapshot_sections USING btree (project_id, snapshot_id, section_id)
CREATE UNIQUE INDEX snapshot_sections_project_id_snapshot_id_position_key ON riset.snapshot_sections USING btree (project_id, snapshot_id, "position")
~~~

## snapshots

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| title | text | Ya | — |
| created_at | timestamp with time zone | Ya | now() |

~~~sql
FOREIGN KEY (project_id) REFERENCES projects(id)
PRIMARY KEY (project_id, id)
CREATE UNIQUE INDEX snapshots_pkey ON riset.snapshots USING btree (project_id, id)
~~~

## source_versions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| source_id · PK | uuid | Ya | — |
| version · PK | integer | Ya | — |
| access_level | text | Ya | — |
| object_key | text | Tidak | — |
| content_hash | text | Tidak | — |
| extracted_at | timestamp with time zone | Tidak | — |

~~~sql
CHECK ((access_level = ANY (ARRAY['metadata'::text, 'abstract'::text, 'full'::text])))
CHECK ((version > 0))
FOREIGN KEY (project_id, source_id) REFERENCES sources(project_id, id)
PRIMARY KEY (project_id, source_id, version)
CREATE UNIQUE INDEX source_versions_pkey ON riset.source_versions USING btree (project_id, source_id, version)
~~~

## sources

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| doi | text | Tidak | — |
| metadata | jsonb | Ya | — |
| verified | boolean | Ya | false |
| withdrawn_at | timestamp with time zone | Tidak | — |
| deleted_at | timestamp with time zone | Tidak | — |

~~~sql
CHECK (((doi IS NULL) OR (btrim(doi) <> ''::text)))
FOREIGN KEY (project_id) REFERENCES projects(id)
PRIMARY KEY (project_id, id)
CREATE UNIQUE INDEX sources_pkey ON riset.sources USING btree (project_id, id)
CREATE UNIQUE INDEX unique_source_doi ON riset.sources USING btree (project_id, lower(btrim(doi))) WHERE ((doi IS NOT NULL) AND (deleted_at IS NULL))
~~~

## subscriptions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| tenant_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| plan_code | text | Ya | — |
| plan_version | integer | Ya | — |
| provider | text | Ya | — |
| external_id | text | Ya | — |
| access_until | timestamp with time zone | Ya | — |
| state | text | Ya | — |

~~~sql
CHECK ((state = ANY (ARRAY['trial'::text, 'active'::text, 'grace'::text, 'expired'::text, 'cancelled'::text])))
FOREIGN KEY (plan_code, plan_version) REFERENCES plan_versions(plan_code, version)
FOREIGN KEY (tenant_id) REFERENCES tenants(id)
PRIMARY KEY (tenant_id, id)
UNIQUE (provider, external_id)
CREATE UNIQUE INDEX subscriptions_pkey ON riset.subscriptions USING btree (tenant_id, id)
CREATE UNIQUE INDEX subscriptions_provider_external_id_key ON riset.subscriptions USING btree (provider, external_id)
~~~

## suggestions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| job_id | uuid | Ya | — |
| section_id | uuid | Ya | — |
| base_version | integer | Ya | — |
| proposed | jsonb | Ya | — |
| state | text | Ya | 'pending'::text |
| result_version | integer | Tidak | — |

~~~sql
CHECK (((state = 'accepted'::text) = (result_version IS NOT NULL)))
CHECK ((state = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text, 'stale'::text])))
FOREIGN KEY (project_id, job_id) REFERENCES jobs(project_id, id)
FOREIGN KEY (project_id, section_id, base_version) REFERENCES section_versions(project_id, section_id, version)
FOREIGN KEY (project_id, section_id, result_version) REFERENCES section_versions(project_id, section_id, version)
PRIMARY KEY (project_id, id)
CREATE UNIQUE INDEX suggestions_pkey ON riset.suggestions USING btree (project_id, id)
~~~

## supervision_notes

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| original_text | text | Ya | — |
| recorded_at | timestamp with time zone | Ya | now() |

~~~sql
FOREIGN KEY (project_id) REFERENCES projects(id)
PRIMARY KEY (project_id, id)
CREATE UNIQUE INDEX supervision_notes_pkey ON riset.supervision_notes USING btree (project_id, id)
~~~

## task_decisions

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| task_id · PK | uuid | Ya | — |
| decision_id · PK | uuid | Ya | — |
| basis_version | integer | Ya | — |

~~~sql
FOREIGN KEY (project_id, decision_id, basis_version) REFERENCES decision_versions(project_id, decision_id, version)
FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id)
PRIMARY KEY (project_id, task_id, decision_id)
CREATE INDEX decision_impact ON riset.task_decisions USING btree (project_id, decision_id, basis_version)
CREATE UNIQUE INDEX task_decisions_pkey ON riset.task_decisions USING btree (project_id, task_id, decision_id)
~~~

## task_dependencies

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| task_id · PK | uuid | Ya | — |
| requires_id · PK | uuid | Ya | — |

~~~sql
CHECK ((task_id <> requires_id))
FOREIGN KEY (project_id, requires_id) REFERENCES tasks(project_id, id)
FOREIGN KEY (project_id, task_id) REFERENCES tasks(project_id, id)
PRIMARY KEY (project_id, task_id, requires_id)
CREATE UNIQUE INDEX task_dependencies_pkey ON riset.task_dependencies USING btree (project_id, task_id, requires_id)
~~~

## tasks

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| id · PK | uuid | Ya | gen_random_uuid() |
| title | text | Ya | — |
| mandatory | boolean | Ya | true |
| due_at | timestamp with time zone | Tidak | — |
| state | text | Ya | 'todo'::text |
| outcome | text | Tidak | — |
| confirmed_at | timestamp with time zone | Tidak | — |
| review_reason | text | Tidak | — |
| area | text | Ya | 'tinjauan'::text |
| created_at | timestamp with time zone | Ya | clock_timestamp() |

~~~sql
CHECK ((area = ANY (ARRAY['eksplorasi'::text, 'pustaka'::text, 'rancangan'::text, 'naskah'::text, 'tinjauan'::text, 'seminar'::text])))
CHECK (((state <> 'done'::text) OR ((confirmed_at IS NOT NULL) AND (outcome IS NOT NULL) AND (btrim(outcome) <> ''::text))))
CHECK ((state = ANY (ARRAY['todo'::text, 'doing'::text, 'blocked'::text, 'review'::text, 'done'::text, 'cancelled'::text, 'archived'::text])))
FOREIGN KEY (project_id) REFERENCES projects(id)
PRIMARY KEY (project_id, id)
CREATE INDEX tasks_next ON riset.tasks USING btree (project_id, state, due_at) WHERE mandatory
CREATE UNIQUE INDEX tasks_pkey ON riset.tasks USING btree (project_id, id)
~~~

## tenants

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| id · PK | uuid | Ya | gen_random_uuid() |
| owner_id | uuid | Ya | — |
| created_at | timestamp with time zone | Ya | now() |

~~~sql
FOREIGN KEY (owner_id) REFERENCES accounts(id)
PRIMARY KEY (id)
UNIQUE (owner_id)
CREATE UNIQUE INDEX tenants_owner_id_key ON riset.tenants USING btree (owner_id)
CREATE UNIQUE INDEX tenants_pkey ON riset.tenants USING btree (id)
~~~

## usage_entries

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| job_id · PK | uuid | Ya | — |
| tenant_id | uuid | Ya | — |
| period_id | uuid | Ya | — |
| units | bigint | Ya | — |
| status | text | Ya | 'reserved'::text |
| settled_at | timestamp with time zone | Tidak | — |

~~~sql
CHECK (((status = 'reserved'::text) = (settled_at IS NULL)))
CHECK ((status = ANY (ARRAY['reserved'::text, 'charged'::text, 'released'::text])))
CHECK ((units > 0))
FOREIGN KEY (tenant_id, period_id) REFERENCES quota_periods(tenant_id, id)
FOREIGN KEY (tenant_id, project_id, job_id) REFERENCES jobs(tenant_id, project_id, id)
PRIMARY KEY (project_id, job_id)
CREATE INDEX usage_by_period ON riset.usage_entries USING btree (tenant_id, period_id, status)
CREATE UNIQUE INDEX usage_entries_pkey ON riset.usage_entries USING btree (project_id, job_id)
~~~

## workspace

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| version | integer | Ya | 0 |
| entry | text | Tidak | — |
| topic | text | Ya | ''::text |
| reason | text | Ya | ''::text |
| question | text | Ya | ''::text |
| objective | text | Ya | ''::text |
| method | text | Ya | ''::text |
| updated_at | timestamp with time zone | Ya | now() |

~~~sql
CHECK ((entry = ANY (ARRAY['idea'::text, 'topic'::text, 'source'::text, 'draft'::text])))
CHECK ((version >= 0))
FOREIGN KEY (project_id) REFERENCES projects(id)
PRIMARY KEY (project_id)
CREATE UNIQUE INDEX workspace_pkey ON riset.workspace USING btree (project_id)
~~~

## workspace_requests

| Kolom | Tipe | Wajib | Bawaan |
| --- | --- | --- | --- |
| project_id · PK | uuid | Ya | — |
| request_id · PK | uuid | Ya | — |
| fingerprint | bytea | Ya | — |
| created_at | timestamp with time zone | Ya | now() |

~~~sql
CHECK ((octet_length(fingerprint) = 32))
FOREIGN KEY (project_id) REFERENCES workspace(project_id)
PRIMARY KEY (project_id, request_id)
CREATE INDEX workspace_request_time ON riset.workspace_requests USING btree (created_at)
CREATE UNIQUE INDEX workspace_requests_pkey ON riset.workspace_requests USING btree (project_id, request_id)
~~~
