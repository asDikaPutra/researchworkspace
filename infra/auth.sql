-- Only for the local cluster. Apply once after migration 004.
\set ON_ERROR_STOP on
\getenv auth_password RISETKU_AUTH_DB_PASSWORD
CREATE ROLE riset_login LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD :'auth_password';
