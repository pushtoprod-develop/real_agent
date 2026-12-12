create or replace function public.update_agent_profile(
  target_display_name text,
  target_phone text,
  target_whatsapp_phone text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare agency uuid;
begin
  select m.agency_id into agency
  from public.agency_members m
  where m.user_id = auth.uid();
  if agency is null then
    raise exception 'Agency membership required' using errcode = '42501';
  end if;
  insert into public.profiles(user_id, agency_id, display_name, phone, whatsapp_phone, updated_at)
  values (auth.uid(), agency, btrim(target_display_name), btrim(target_phone), btrim(target_whatsapp_phone), now())
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    phone = excluded.phone,
    whatsapp_phone = excluded.whatsapp_phone,
    updated_at = now();
end;
$$;
revoke all on function public.update_agent_profile(text,text,text) from public, anon;
grant execute on function public.update_agent_profile(text,text,text) to authenticated;
