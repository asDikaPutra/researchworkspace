-- Better Auth 1.7.30. Only the identity login can read credentials.
BEGIN;
CREATE SCHEMA authn;
REVOKE ALL ON SCHEMA authn FROM PUBLIC;
CREATE TABLE authn."user" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, email text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false, image text,
  "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE UNIQUE INDEX identity_email ON authn."user"(lower(email));
CREATE TABLE authn.account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "userId" uuid NOT NULL REFERENCES authn."user" ON DELETE CASCADE,
  "accountId" text NOT NULL, "providerId" text NOT NULL, password text,
  "accessToken" text, "refreshToken" text, "idToken" text, scope text,
  "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
  "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL,
  UNIQUE ("providerId","accountId")
);
CREATE INDEX identity_provider_user ON authn.account("userId");
CREATE TABLE authn.session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "userId" uuid NOT NULL REFERENCES authn."user" ON DELETE CASCADE,
  token text NOT NULL UNIQUE, "expiresAt" timestamptz NOT NULL,
  "ipAddress" text, "userAgent" text,
  "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE INDEX identity_session_user ON authn.session("userId");
CREATE INDEX identity_session_expiry ON authn.session("expiresAt");
CREATE TABLE authn.verification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identifier text NOT NULL, value text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE INDEX identity_verification_key ON authn.verification(identifier);
CREATE INDEX identity_verification_expiry ON authn.verification("expiresAt");
CREATE TABLE authn.attempt (
  digest text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE INDEX identity_limit_expiry ON authn.attempt(expires_at);
CREATE TABLE authn.event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), happened_at timestamptz NOT NULL DEFAULT now(),
  action text NOT NULL, outcome text NOT NULL CHECK(outcome IN ('ok','denied','limited','error')),
  subject_hash text
);
CREATE INDEX identity_event_time ON authn.event(happened_at);

-- Keep the existing RLS actor ID. A failed insert rolls the entire registration back.
CREATE FUNCTION authn.provision_actor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  INSERT INTO riset.accounts(id,issuer,subject) VALUES(NEW.id,'better-auth',NEW.id::text);
  INSERT INTO riset.tenants(owner_id) VALUES(NEW.id);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION authn.provision_actor() FROM PUBLIC;
CREATE TRIGGER identity_provision AFTER INSERT ON authn."user"
  FOR EACH ROW EXECUTE FUNCTION authn.provision_actor();

CREATE FUNCTION authn.session_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  PERFORM 1 FROM riset.accounts WHERE id=NEW."userId" AND issuer='better-auth'
    AND disabled_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'inactive_identity'; END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION authn.session_guard() FROM PUBLIC;
CREATE TRIGGER identity_check BEFORE INSERT ON authn.session
  FOR EACH ROW EXECUTE FUNCTION authn.session_guard();
CREATE FUNCTION authn.revoke_disabled() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
BEGIN
  DELETE FROM authn.session WHERE "userId"=NEW.id;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION authn.revoke_disabled() FROM PUBLIC;
CREATE TRIGGER identity_disabled AFTER UPDATE OF disabled_at ON riset.accounts
  FOR EACH ROW WHEN (NEW.disabled_at IS NOT NULL) EXECUTE FUNCTION authn.revoke_disabled();
COMMIT;
