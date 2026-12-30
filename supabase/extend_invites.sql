-- Inbjudningslänkar gäller i 7 dagar i stället för 10 minuter, och en länk som
-- redan är skickad fortsätter att gälla när rutan öppnas igen.
-- Kör en gång på en befintlig databas. Nya databaser får funktionen via schema.sql.
create or replace function public.create_invite()
returns table (id uuid, expires_at timestamptz)
language plpgsql
security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_exp timestamptz;
begin
  select i.id, i.expires_at into v_id, v_exp
    from public.invites i
    where i.creator_id = auth.uid()
      and i.used_at is null
      and i.expires_at > now() + interval '1 day'
    order by i.expires_at desc
    limit 1;

  if v_id is null then
    v_exp := now() + interval '7 days';
    insert into public.invites (creator_id, expires_at)
      values (auth.uid(), v_exp)
      returning invites.id into v_id;
  end if;

  return query select v_id, v_exp;
end;
$$;
