-- Local Supabase bootstrap. Hosted Supabase provides this event-trigger function.
-- The historical migration revokes EXECUTE on it. Local migrations explicitly
-- enable RLS on their own tables, so the local function needs no trigger.
do $bootstrap$
begin
  if to_regprocedure('public.rls_auto_enable()') is null then
    execute 'create function public.rls_auto_enable() returns event_trigger language plpgsql as ''begin return; end;''';
    revoke all on function public.rls_auto_enable() from public;
  end if;
end
$bootstrap$;
