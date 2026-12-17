-- Run as a maintenance role with access across tenants. History and evidence remain intact.
DELETE FROM riset.project_requests WHERE created_at < now() - interval '24 hours';
DELETE FROM riset.workspace_requests WHERE created_at < now() - interval '24 hours';
