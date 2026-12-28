-- Adds the Azeroth theme's avatar and class to profiles, so they follow the
-- account instead of the browser. For databases created before 2026-12-28;
-- schema.sql already includes both columns.
--
-- Only adds nullable columns: existing rows and policies are untouched, and it
-- is safe to run twice. The existing "Users can update own profile" policy
-- means each user can only change their own look.
alter table public.profiles
  add column if not exists avatar text
    check (avatar is null or avatar ~ '^[a-z]{1,20}$'),
  add column if not exists wow_class text
    check (wow_class is null or wow_class ~ '^[a-z]{1,20}$');

-- Make the API pick up the new columns right away.
notify pgrst, 'reload schema';
