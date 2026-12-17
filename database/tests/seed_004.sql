-- Synthetic data written using only Sprint 1.1 tables.
INSERT INTO authn."user"(id,name,email,"emailVerified","createdAt","updatedAt")
  VALUES('10000000-0000-4000-8000-000000000001','Legacy','legacy@example.invalid',true,now(),now());
INSERT INTO authn.session("userId",token,"expiresAt","createdAt","updatedAt")
  VALUES('10000000-0000-4000-8000-000000000001','synthetic-prior-session',now()+interval '1 hour',now(),now());
INSERT INTO riset.projects(id,tenant_id,name,degree,policy_version)
  SELECT '20000000-0000-4000-8000-000000000001',id,'Existing','S2',4
  FROM riset.tenants WHERE owner_id='10000000-0000-4000-8000-000000000001';
INSERT INTO riset.guidelines(project_id,version,origin,rules,confirmed_at)
  VALUES('20000000-0000-4000-8000-000000000001',7,'Legacy','{"note":"old"}','2026-01-02T03:04:05Z');
