-- The upload action uses the server-side service role after validating the
-- signed-in agency membership. Keep browser privileges restricted while
-- allowing the trusted server action to persist image metadata.
grant select, insert, update, delete on table public.property_images to service_role;
