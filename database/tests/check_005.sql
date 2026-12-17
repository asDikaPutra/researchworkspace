DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM authn.session WHERE token='synthetic-prior-session') THEN
    RAISE EXCEPTION 'migration lost existing session';
  END IF;
END $$;
BEGIN;
SET LOCAL ROLE riset_runtime;
SET LOCAL riset.actor_id='10000000-0000-4000-8000-000000000001';
SET LOCAL riset.project_id='20000000-0000-4000-8000-000000000001';
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM riset.projects WHERE id=riset.active_project()
                 AND policy_version=4 AND version=1 AND name='Existing')
     OR (SELECT count(*) FROM riset.project_versions)<>1
     OR NOT EXISTS (SELECT FROM riset.project_versions WHERE changed_by IS NULL AND name='Existing')
     OR NOT EXISTS (SELECT FROM riset.guidelines WHERE version=7 AND rules='{"note":"old"}'
                    AND confirmed_at='2026-01-02T03:04:05Z' AND confirmed_by IS NULL) THEN
    RAISE EXCEPTION 'legacy data changed';
  END IF;
  IF riset.confirm_guideline(riset.active_project(),gen_random_uuid(),4,true,'New','manual','Test')<>5
    OR riset.update_project(riset.active_project(),gen_random_uuid(),1,'Edited','proposal',false)<>2 THEN
    RAISE EXCEPTION 'legacy version mismatch';
  END IF;
  IF NOT EXISTS (SELECT FROM riset.guidelines WHERE version=8 AND policy_version=5
                 AND confirmed_by=riset.actor_id()) THEN
    RAISE EXCEPTION 'legacy guideline lost';
  END IF;
END $$;
ROLLBACK;
