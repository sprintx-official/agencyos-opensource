-- Hiring is no longer a module. A role that opened nothing else is kept with no access ({}),
-- so the people holding it stay locked to nothing instead of falling back to a built-in role.
UPDATE "access_roles"
SET "modules" = "modules" - 'hiring', "updatedAt" = (now() AT TIME ZONE 'UTC')
WHERE "modules" -> 'hiring' IS NOT NULL;
