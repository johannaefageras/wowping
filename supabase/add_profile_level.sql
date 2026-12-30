-- Azeroth-temat: visar vännernas level även när de är offline.
-- Kör en gång på en befintlig databas. Nya databaser får kolumnen via schema.sql.
alter table public.profiles
  add column if not exists wow_level smallint
    check (wow_level is null or wow_level between 1 and 90);
