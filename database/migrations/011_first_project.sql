-- One automatic invitation per account, even across browsers and sessions.
ALTER TABLE authn."user" ADD COLUMN first_project_prompt_key uuid;
