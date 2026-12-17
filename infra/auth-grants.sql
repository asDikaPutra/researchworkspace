GRANT USAGE ON SCHEMA authn TO riset_login;
GRANT SELECT,INSERT,UPDATE,DELETE ON authn."user",authn.account,authn.session,
  authn.verification,authn.attempt TO riset_login;
GRANT INSERT ON authn.event TO riset_login;
