-- Cross-Business RLS isolation test (ticket 01 acceptance).
-- NOT run yet: needs a real Supabase project with the migration applied.
-- Run in the SQL editor while signed in as a Clerk-JWT user of Business A
-- (anon key + Clerk "supabase" template token), or adapt to your test harness.
-- Expected: Business B's customer row is invisible (0 rows).

-- Setup (as service role / SQL editor): two businesses, one member each.
--   insert into businesses (id, owner_id, name) values
--     ('11111111-1111-1111-1111-111111111111','user_A','A'),
--     ('22222222-2222-2222-2222-222222222222','user_B','B');
--   insert into members values ('1111...','user_A','owner'), ('2222...','user_B','owner');
--   insert into customers (business_id, phone_e164) values
--     ('1111...','+201000000001'), ('2222...','+201000000002');

-- As user_A (JWT sub = 'user_A'): must return ONLY A's customer.
select phone_e164 from public.customers;

-- As user_B (JWT sub = 'user_B'): must return ONLY B's customer.
-- As a user with no membership: must return 0 rows.
