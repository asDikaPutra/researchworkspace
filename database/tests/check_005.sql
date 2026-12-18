DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM authn.session WHERE token='synthetic-prior-session') THEN
    RAISE EXCEPTION 'migration lost existing session';
  END IF;
END $$;
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM riset.guidelines WHERE version=7 AND rules='{"note":"old"}'
   AND confirmed_at='2026-01-02T03:04:05Z' AND confirmed_by IS NULL) THEN
   RAISE EXCEPTION 'legacy guideline lost';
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
     OR has_table_privilege(current_user, 'riset.guidelines', 'SELECT')
     OR to_regprocedure('riset.set_policy(uuid,uuid,integer,text,boolean,text,text,text)') IS NOT NULL THEN
    RAISE EXCEPTION 'legacy data changed';
  END IF;
  IF riset.update_project(riset.active_project(),gen_random_uuid(),1,'Edited','proposal',false)<>2 THEN
    RAISE EXCEPTION 'legacy version mismatch';
  END IF;
END $$;
ROLLBACK;
