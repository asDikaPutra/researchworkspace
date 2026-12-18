-- Extend the existing project-scoped profile without duplicating topic or design.
BEGIN;
ALTER TABLE riset.workspace
  ADD COLUMN title text NOT NULL DEFAULT '' CHECK (length(title)<=500),
  ADD COLUMN scope text NOT NULL DEFAULT '' CHECK (length(scope)<=2000),
  ADD COLUMN data_source text NOT NULL DEFAULT '' CHECK (length(data_source)<=2000),
  ADD COLUMN contribution text NOT NULL DEFAULT '' CHECK (length(contribution)<=2000),
  ADD COLUMN creation_digest bytea CHECK (octet_length(creation_digest)=32);
COMMIT;
