-- Khali Gaadi: Synthetic Seed Data (15 Odisha hubs, 5 drivers, 5 traders, 10 loads)
-- All phone numbers, vehicle registrations and e-way bills are strictly synthetic.

insert into hubs (code, name_en, name_or, aliases, lat, lng) values
  ('BBSR', 'Bhubaneswar', 'ଭୁବନେଶ୍ୱର', array['bbsr','bhubaneshwar','bhubneswar','bhubaneswar','bhubaneswara','ଭୁବନେଶ୍ୱର'], 20.2961, 85.8245),
  ('CTC',  'Cuttack',     'କଟକ',       array['ctc','cuttak','katak','kataka','cuttack','କଟକ'], 20.4625, 85.8830),
  ('PURI', 'Puri',        'ପୁରୀ',       array['puri','shrikhetra','ପୁରୀ'], 19.8135, 85.8312),
  ('KHD',  'Khurda',      'ଖୋର୍ଦ୍ଧା',    array['khd','khordha','khurda','khorda','ଖୋର୍ଦ୍ଧା'], 20.1820, 85.6180),
  ('JJP',  'Jajpur',      'ଯାଜପୁର',     array['jjp','jajpur','jajpur road','vyasanagar','ଯାଜପୁର'], 20.8500, 86.3300),
  ('BLS',  'Balasore',    'ବାଲେଶ୍ୱର',   array['bls','baleswar','baleshwar','balasore','ବାଲେଶ୍ୱର'], 21.4934, 86.9135),
  ('BAM',  'Berhampur',   'ବ୍ରହ୍ମପୁର',   array['bam','brahmapur','berhampur','berhampore','ବ୍ରହ୍ମପୁର'], 19.3150, 84.7941),
  ('ANG',  'Angul',       'ଅନୁଗୋଳ',     array['ang','anugul','angul','ଅନୁଗୋଳ'], 20.8400, 85.1012),
  ('DNK',  'Dhenkanal',   'ଢେଙ୍କାନାଳ',  array['dnk','dhenkanal','ଢେଙ୍କାନାଳ'], 20.6587, 85.5981),
  ('PRD',  'Paradip',     'ପାରାଦ୍ୱୀପ',  array['prd','paradeep','paradip','ପାରାଦ୍ୱୀପ'], 20.3164, 86.6085),
  ('KDP',  'Kendrapara',  'କେନ୍ଦ୍ରାପଡ଼ା', array['kdp','kendrapada','kendrapara','କେନ୍ଦ୍ରାପଡ଼ା'], 20.5000, 86.4200),
  ('BHD',  'Bhadrak',     'ଭଦ୍ରକ',      array['bhd','bhadrak','ଭଦ୍ରକ'], 21.0583, 86.4950),
  ('SBP',  'Sambalpur',   'ସମ୍ବଲପୁର',   array['sbp','sambalpur','ସମ୍ବଲପୁର'], 21.4669, 83.9812),
  ('RKL',  'Rourkela',    'ରାଉରକେଲା',  array['rkl','rourkela','ରାଉରକେଲା'], 22.2604, 84.8536),
  ('NYG',  'Nayagarh',    'ନୟାଗଡ଼',     array['nyg','nayagarh','ନୟାଗଡ଼'], 20.1290, 85.0956)
on conflict (code) do update set
  name_en = excluded.name_en,
  name_or = excluded.name_or,
  aliases = excluded.aliases,
  lat = excluded.lat,
  lng = excluded.lng;

-- Synthetic drivers (phone numbers 9000000001 - 9000000005)
insert into drivers (id, phone, name, vehicle_reg, vehicle_status, language, no_show_count, assisted_by) values
  ('10000000-0000-0000-0000-000000000001', '9000000001', 'Raju Behera',    'OD 05 X 1234', 'verified',   'or', 0, null),
  ('10000000-0000-0000-0000-000000000002', '9000000002', 'Sukanta Swain',  'OD 02 X 4521', 'verified',   'or', 0, null),
  ('10000000-0000-0000-0000-000000000003', '9000000003', 'Manas Rout',     'OD 13 X 7788', 'unverified', 'or', 1, 'Cuttack Truck Union Desk'),
  ('10000000-0000-0000-0000-000000000004', '9000000004', 'Pradip Mohanty', 'OD 04 X 9910', 'verified',   'or', 0, null),
  ('10000000-0000-0000-0000-000000000005', '9000000005', 'Bikash Das',     'OD 01 X 3309', 'verified',   'or', 3, null)
on conflict (phone) do nothing;

-- Synthetic consent records for pre-seeded drivers (sha256 of phone)
insert into consents (phone_hash, purpose, channel) values
  (encode(digest('9000000001', 'sha256'), 'hex'), 'return_load_matching', 'ivr'),
  (encode(digest('9000000002', 'sha256'), 'hex'), 'return_load_matching', 'ivr'),
  (encode(digest('9000000003', 'sha256'), 'hex'), 'return_load_matching', 'assisted'),
  (encode(digest('9000000004', 'sha256'), 'hex'), 'return_load_matching', 'ivr'),
  (encode(digest('9000000005', 'sha256'), 'hex'), 'return_load_matching', 'ivr');

-- Synthetic traders (phone numbers 9000010001 - 9000010005)
insert into traders (id, phone, name, assisted_by) values
  ('20000000-0000-0000-0000-000000000001', '9000010001', 'Balaram Sahoo (Malgodown)', null),
  ('20000000-0000-0000-0000-000000000002', '9000010002', 'Nirmala FPO Puri',         'Pipili Mandi Desk'),
  ('20000000-0000-0000-0000-000000000003', '9000010003', 'Satyajit Patra Traders',   null),
  ('20000000-0000-0000-0000-000000000004', '9000010004', 'Kalinga Agro Supply',      null),
  ('20000000-0000-0000-0000-000000000005', '9000010005', 'Maa Tarini Hardware',      null)
on conflict (id) do nothing;

-- Synthetic loads (8 open loads across corridors + 2 active demo loads for ops queue)
insert into loads (id, short_id, trader_id, pickup_hub, drop_hub, goods, weight_t, price_inr, pickup_by, ewb_no, entry_mode, status) values
  ('30000000-0000-0000-0000-000000000041', 41, '20000000-0000-0000-0000-000000000001', 'CTC',  'BBSR', 'parboiled rice',   2.0, 2600, now() + interval '3 hours', 'EWB-OD-1001', 'api',    'open'),
  ('30000000-0000-0000-0000-000000000042', 42, '20000000-0000-0000-0000-000000000003', 'CTC',  'KHD',  '2 t rice bags',    2.0, 3200, now() + interval '4 hours', 'EWB-OD-1002', 'api',    'open'),
  ('30000000-0000-0000-0000-000000000043', 43, '20000000-0000-0000-0000-000000000004', 'CTC',  'BBSR', 'chana dal sacks',  1.5, 2300, now() + interval '5 hours', null,          'manual', 'open'),
  ('30000000-0000-0000-0000-000000000044', 44, '20000000-0000-0000-0000-000000000002', 'PURI', 'BBSR', '40 crates tomato', 0.8, 2100, now() + interval '3 hours', null,          'manual', 'open'),
  ('30000000-0000-0000-0000-000000000045', 45, '20000000-0000-0000-0000-000000000005', 'JJP',  'CTC',  'cement bags',      3.0, 4100, now() + interval '6 hours', 'EWB-OD-1003', 'api',    'open'),
  ('30000000-0000-0000-0000-000000000046', 46, '20000000-0000-0000-0000-000000000001', 'BBSR', 'PURI', 'edible oil tins',  1.2, 2400, now() + interval '4 hours', null,          'manual', 'open'),
  ('30000000-0000-0000-0000-000000000047', 47, '20000000-0000-0000-0000-000000000004', 'PRD',  'CTC',  'fertiliser bags',  3.5, 4400, now() + interval '5 hours', null,          'manual', 'open'),
  ('30000000-0000-0000-0000-000000000048', 48, '20000000-0000-0000-0000-000000000005', 'RKL',  'SBP',  'steel TMT bars',   5.0, 8500, now() + interval '8 hours', 'EWB-OD-1004', 'api',    'open'),
  ('30000000-0000-0000-0000-000000000049', 49, '20000000-0000-0000-0000-000000000002', 'PURI', 'BBSR', 'fresh brinjal',    1.0, 2200, now() + interval '2 hours', null,          'manual', 'matched'),
  ('30000000-0000-0000-0000-000000000050', 50, '20000000-0000-0000-0000-000000000005', 'JJP',  'CTC',  'fly-ash bricks',   3.0, 3900, now() + interval '2 hours', null,          'manual', 'assigned')
on conflict (id) do nothing;

select setval(pg_get_serial_sequence('loads', 'short_id'), greatest((select coalesce(max(short_id), 50) from loads), 50));

-- Seed 2 existing demo requests and matches so the ops dashboard shows live state on first visit
insert into driver_requests (id, driver_id, origin_hub, dest_hub, transcript, extraction, source, status) values
  ('40000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000003', 'PURI', 'BBSR', 'Mu Puri ru Bhubaneswar pheruchi', '{"origin":"PURI","destination":"BBSR","confidence":"high"}'::jsonb, 'voice', 'matched'),
  ('40000000-0000-0000-0000-000000000102', '10000000-0000-0000-0000-000000000004', 'JJP',  'CTC',  'Jajpur ru Cuttack jibi khali gaadi', '{"origin":"JJP","destination":"CTC","confidence":"high"}'::jsonb, 'voice', 'matched')
on conflict (id) do nothing;

insert into matches (id, short_id, request_id, driver_id, load_id, score_km, status, offered_at, responded_at, approved_by, approved_at) values
  ('50000000-0000-0000-0000-000000000124', 124, '40000000-0000-0000-0000-000000000101', '10000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000049', 0, 'accepted',          now() - interval '15 minutes', now() - interval '10 minutes', null, null),
  ('50000000-0000-0000-0000-000000000119', 119, '40000000-0000-0000-0000-000000000102', '10000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000050', 0, 'contacts_revealed', now() - interval '45 minutes', now() - interval '40 minutes', 'ops:coordinator', now() - interval '35 minutes')
on conflict (id) do nothing;

select setval(pg_get_serial_sequence('matches', 'short_id'), greatest((select coalesce(max(short_id), 124) from matches), 124));

insert into audit_events (actor, entity, entity_id, action, old_status, new_status, detail) values
  ('driver', 'match', '50000000-0000-0000-0000-000000000124', 'driver_accepted', 'offered', 'accepted', '{"matchShortId":124,"route":"PURI->BBSR"}'::jsonb),
  ('ops:coordinator', 'match', '50000000-0000-0000-0000-000000000119', 'contacts_revealed', 'accepted', 'contacts_revealed', '{"matchShortId":119,"route":"JJP->CTC"}'::jsonb);
