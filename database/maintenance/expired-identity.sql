-- Schedule with a restricted maintenance role. Audit events have a separate retention policy.
DELETE FROM authn.session WHERE "expiresAt" <= now();
DELETE FROM authn.verification WHERE "expiresAt" <= now();
DELETE FROM authn.attempt WHERE expires_at <= now();
