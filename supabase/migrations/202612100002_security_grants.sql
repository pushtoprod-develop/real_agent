-- Supabase may grant table privileges by default. RLS is an additional layer,
-- not a substitute for explicitly denying unvalidated direct mutations.
revoke insert, update, delete, truncate, references, trigger on public.agencies, public.agency_members, public.subscriptions, public.subscription_events, public.founding_customer_allocations, public.billing_requests, public.properties, public.customers, public.customer_requirements, public.subscription_plans, public.plan_prices, public.plan_entitlements from public, anon, authenticated;
revoke all on public.agencies, public.agency_members, public.subscriptions, public.subscription_events, public.founding_customer_allocations, public.billing_requests, public.properties, public.customers, public.customer_requirements from public, anon;
drop policy if exists property_insert on public.properties;
drop policy if exists property_update on public.properties;
revoke all on function public.save_customer_record(jsonb,jsonb) from public, anon, authenticated;
