-- Run only on the disposable test database after auth.integration.ts.
DO $$
DECLARE actor uuid;
BEGIN
  SELECT u.id INTO STRICT actor FROM authn."user" u
    JOIN riset.accounts a ON a.id=u.id AND a.issuer='better-auth' AND a.subject=u.id::text
    JOIN riset.tenants t ON t.owner_id=a.id WHERE u.email='student@example.org';
  IF NOT EXISTS (SELECT FROM authn.event WHERE outcome='limited')
    OR EXISTS (SELECT FROM authn.event WHERE subject_hash LIKE '%@%') THEN
    RAISE EXCEPTION 'audit check failed';
  END IF;
  IF NOT EXISTS (SELECT FROM authn.session WHERE "userId"=actor) THEN
    RAISE EXCEPTION 'session missing';
  END IF;
  UPDATE riset.accounts SET disabled_at=now() WHERE id=actor;
  IF EXISTS (SELECT FROM authn.session WHERE "userId"=actor) THEN
    RAISE EXCEPTION 'disabled account still has sessions';
  END IF;
  IF has_schema_privilege('riset_app','authn','USAGE') THEN
    RAISE EXCEPTION 'academic role can access credentials';
  END IF;
END $$;
