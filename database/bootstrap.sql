-- Run once per isolated PostgreSQL cluster as role administrator.
CREATE ROLE riset_runtime NOLOGIN NOBYPASSRLS;
CREATE ROLE riset_tx NOLOGIN NOBYPASSRLS;
GRANT riset_runtime TO riset_tx;
