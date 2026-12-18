-- Local-only sample data. Run through npm run db:seed:dummy. Every person, phone
-- number and business is fictional. Each agency with fewer than 5 properties and
-- fewer than 5 customers receives 50 properties and 10 customers with active
-- requirements, so running it again changes nothing.
begin;
do $$
declare
  target record;
  stamp text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  localities text[] := array['Wakad','Baner','Balewadi','Hinjawadi','Kharadi','Hadapsar','Pimple Saudagar','Aundh'];
  societies text[] := array['Cedar Court','Orchid Terraces','Maple Grove','Riverstone','Juniper House','Silver Oak','Lotus Heights','Palm Meadows'];
  types text[] := array['FLAT','FLAT','FLAT','FLAT','FLAT','FLAT','VILLA','INDEPENDENT_HOUSE','OFFICE','SHOP','PLOT','WAREHOUSE'];
  type_labels jsonb := '{"FLAT":"Flat","VILLA":"Villa","INDEPENDENT_HOUSE":"Independent house","OFFICE":"Office","SHOP":"Shop","PLOT":"Plot","WAREHOUSE":"Warehouse"}';
  furnishings text[] := array['FURNISHED','SEMI_FURNISHED','UNFURNISHED'];
  owners text[] := array['Meera Kulkarni','Rohan Deshpande','Anita Joshi','Sanjay Patil','Kavita Rao','Vikram Shah','Neha Bhosale','Arjun Pawar','Pooja Naik','Imran Shaikh'];
  i int; ptype text; txn text; locality text; society text; bhk int; area int; price bigint; rate int;
  avail text; property_id uuid; customer_id uuid; row_data record; p jsonb; c jsonb; r jsonb; ident jsonb;
begin
  for target in
    select a.id from public.agencies a
    where (select count(*) from public.properties p where p.agency_id = a.id) < 5
      and (select count(*) from public.customers c where c.agency_id = a.id) < 5
  loop
    ident := jsonb_build_object('agencyId', target.id, 'createdAt', stamp, 'updatedAt', stamp);

    for i in 1..50 loop
      ptype := types[1 + (i % array_length(types, 1))];
      txn := case when i % 3 = 0 then 'RENT' else 'SALE' end;
      locality := localities[1 + (i % array_length(localities, 1))];
      society := societies[1 + ((i * 3) % array_length(societies, 1))];
      bhk := case when ptype in ('FLAT','VILLA','INDEPENDENT_HOUSE') then 1 + (i % 4) end;
      area := case ptype
        when 'FLAT' then 380 + bhk * 220 + (i % 5) * 20
        when 'VILLA' then 1800 + (i % 5) * 150
        when 'INDEPENDENT_HOUSE' then 1200 + (i % 5) * 120
        when 'OFFICE' then 400 + (i % 8) * 150
        when 'SHOP' then 200 + (i % 7) * 100
        when 'WAREHOUSE' then 2500 + (i % 6) * 500
        else 1000 + (i % 9) * 250 end;
      rate := case when txn = 'SALE' then 6500 + (i % 7) * 900 else 25 + (i % 6) * 4 end;
      price := round(area * rate, case when txn = 'SALE' then -4 else -3 end)::bigint;
      avail := case when i % 17 = 0 then 'CLOSED' when i % 11 = 0 then 'RESERVED' else 'AVAILABLE' end;
      property_id := gen_random_uuid();
      p := jsonb_strip_nulls(jsonb_build_object(
        'id', property_id,
        'title', coalesce(bhk::text || ' BHK ', '') || (type_labels->>ptype) || ' in ' || locality,
        'city', 'Pune',
        'locality', locality,
        'societyName', society,
        'transactionType', txn,
        'propertyType', ptype,
        'availability', avail,
        'bhk', bhk,
        'carpetAreaSqft', case when ptype <> 'PLOT' then area end,
        'landAreaSqft', case when ptype = 'PLOT' then area end,
        'priceInr', price,
        'furnishing', case when ptype not in ('PLOT','WAREHOUSE') then furnishings[1 + (i % 3)] end,
        'ownerName', owners[1 + (i % array_length(owners, 1))],
        'ownerPhone', '+1202555' || lpad(i::text, 4, '0'),
        'description', 'Fictional sample listing for local testing.',
        'internalNotes', 'Sample data. Not a real property.'
      )) || ident || jsonb_build_object(
        'createdAt', to_char((now() - make_interval(days => i)) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'archivedAt', null);
      insert into public.properties(id, agency_id, data) values (property_id, target.id, p);
    end loop;

    for row_data in
      select * from (values
        (1,'Aditya Menon','BUY','FLAT','NEW','WHATSAPP',array['Wakad','Baner'],array[2,3],null::int,9000000,'IMMEDIATE'),
        (2,'Sneha Kapoor','BUY','FLAT','CONTACTED','REFERRAL',array['Kharadi'],array[2],5500000,8500000,'WITHIN_ONE_MONTH'),
        (3,'Rahul Verma','RENT','FLAT','INTERESTED','WEBSITE',array['Hinjawadi','Balewadi'],array[1,2],null,35000,'IMMEDIATE'),
        (4,'Priya Nambiar','BUY','VILLA','CONTACTED','PROPERTY_PORTAL',array['Aundh'],array[3,4],null,25000000,'ONE_TO_THREE_MONTHS'),
        (5,'Karan Malhotra','BUY','FLAT','NEW','WALK_IN',array['Hadapsar'],array[2],null,6500000,'EXPLORING'),
        (6,'Divya Iyer','RENT','OFFICE','INTERESTED','SOCIAL_MEDIA',array['Baner','Aundh'],array[]::int[],null,60000,'WITHIN_ONE_MONTH'),
        (7,'Farhan Qureshi','BUY','FLAT','CLOSED','REFERRAL',array['Pimple Saudagar'],array[3],7000000,11000000,'THREE_TO_SIX_MONTHS'),
        (8,'Ishita Bansal','BUY','PLOT','NEW','WEBSITE',array['Hinjawadi'],array[]::int[],null,12000000,'EXPLORING'),
        (9,'Manoj Gaikwad','RENT','FLAT','LOST','WHATSAPP',array['Wakad'],array[1],null,22000,'IMMEDIATE'),
        (10,'Tanvi Sawant','BUY','FLAT','INTERESTED','OTHER',array['Balewadi','Baner','Wakad'],array[2,3],null,15000000,'ONE_TO_THREE_MONTHS')
      ) as t(n, name, txn, ptype, status, source, locs, bhks, min_budget, max_budget, timeline)
    loop
      customer_id := gen_random_uuid();
      c := jsonb_strip_nulls(jsonb_build_object(
        'id', customer_id,
        'name', row_data.name,
        'phone', '+1202555' || lpad((9000 + row_data.n)::text, 4, '0'),
        'email', lower(replace(row_data.name, ' ', '.')) || '@example.test',
        'status', row_data.status,
        'leadSource', row_data.source,
        'internalNotes', 'Sample data. Not a real customer.'
      )) || ident || jsonb_build_object('archivedAt', null);
      r := jsonb_strip_nulls(jsonb_build_object(
        'id', gen_random_uuid(),
        'customerId', customer_id,
        'isActive', true,
        'transactionType', row_data.txn,
        'propertyType', row_data.ptype,
        'city', 'Pune',
        'preferredLocalities', to_jsonb(row_data.locs),
        'preferredBhks', to_jsonb(row_data.bhks),
        'minimumBudgetInr', row_data.min_budget,
        'maximumBudgetInr', row_data.max_budget,
        'minimumCarpetAreaSqft', case when row_data.ptype in ('FLAT','VILLA') then 400 + row_data.n * 40 end,
        'minimumLandAreaSqft', case when row_data.ptype = 'PLOT' then 1200 end,
        'purchaseTimeline', row_data.timeline
      )) || ident;
      insert into public.customers(id, agency_id, data) values (customer_id, target.id, c);
      insert into public.customer_requirements(id, agency_id, customer_id, data)
        values ((r->>'id')::uuid, target.id, customer_id, r);
    end loop;
  end loop;
end $$;
commit;
