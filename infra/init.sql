-- Fresh local clusters only. Keep administrative access out of both Node processes.
\set ON_ERROR_STOP on
\getenv app_password RISETKU_DB_PASSWORD
CREATE ROLE riset_app LOGIN NOBYPASSRLS NOSUPERUSER PASSWORD :'app_password' IN ROLE riset_runtime;
