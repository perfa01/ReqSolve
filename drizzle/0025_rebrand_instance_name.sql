-- Rebrand data fix: existing installs stored the old default instance name
-- ("Trove") in the settings blob, so the sidebar kept showing it after the
-- rename. Rewrite exactly that old default to "ReqSolve"; a custom name an
-- admin chose deliberately is left untouched.
UPDATE "settings"
SET "value" = jsonb_set("value", '{general,instanceName}', '"ReqSolve"')
WHERE "key" = 'system'
  AND "value" #>> '{general,instanceName}' = 'Trove';
