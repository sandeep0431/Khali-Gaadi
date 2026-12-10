

-- Khali Gaadi: Supabase Postgres Schema
create extension if not exists pgcrypto;

create table if not exists hubs (
  code text primary key,           -- 'BBSR'
  name_en text not null,
  name_or text,                    -- Odia name
  aliases text[] not null default '{}',
  lat double precision not null,
  lng double precision not null
);

create table if not exists drivers (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  name text,
  vehicle_reg text,
  vehicle_status text default 'unverified',   -- verified | unverified
  language text default 'or',
  no_show_count int default 0,
  assisted_by text,
  created_at timestamptz default now()
);

create table if not exists consents (
  id uuid primary key default gen_random_uuid(),
  phone_hash text not null,        -- sha256 of phone, survives data deletion
  purpose text not null,
  channel text not null,           -- ivr | sms | assisted
  granted_at timestamptz default now(),
  withdrawn_at timestamptz
);

create table if not exists traders (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  name text,
  assisted_by text,
  created_at timestamptz default now()
);

create table if not exists loads (
  id uuid primary key default gen_random_uuid(),
  short_id serial unique,          -- shown as L-045
  trader_id uuid references traders(id),
  pickup_hub text references hubs(code),
  drop_hub text references hubs(code),
  goods text not null,
  weight_t numeric not null,
  price_inr int,
  pickup_by timestamptz,
  ewb_no text,
  entry_mode text default 'api',   -- api | manual
  status text default 'open',      -- open | matched | assigned | delivered
  created_at timestamptz default now()
);

create table if not exists driver_requests (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid references drivers(id) on delete cascade,
  origin_hub text references hubs(code),
  dest_hub text references hubs(code),
  transcript text,
  extraction jsonb,
  source text,                     -- voice | sms | ops
  status text default 'waiting',   -- waiting | matched | needs_help | expired
  created_at timestamptz default now()
);

create table if not exists matches (
  id uuid primary key default gen_random_uuid(),
  short_id serial unique,          -- shown as M-123
  request_id uuid references driver_requests(id) on delete cascade,
  driver_id uuid references drivers(id) on delete cascade,
  load_id uuid references loads(id),
  score_km numeric,
  status text default 'offered',   -- offered | pending_approval | accepted | declined | expired | contacts_revealed | completed | no_show | cancelled
  offered_at timestamptz default now(),
  responded_at timestamptz,
  approved_by text,
  approved_at timestamptz
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  direction text not null,         -- in | out
  phone text not null,
  body text not null,
  provider_msg_id text unique,     -- de-duplicates resends
  match_id uuid references matches(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists audit_events (
  id bigserial primary key,
  at timestamptz default now(),
  actor text not null,             -- driver | trader | system | ops:<name>
  entity text not null,            -- match | load | driver | interop
  entity_id text,
  action text not null,
  old_status text,
  new_status text,
  detail jsonb
);

create table if not exists system_flags (
  key text primary key,
  value jsonb
);

insert into system_flags (key, value)
values ('interop_outage', 'false'::jsonb)
on conflict (key) do nothing;

create table if not exists keep_alive (
  id int primary key,
  pinged_at timestamptz
);

insert into keep_alive (id, pinged_at)
values (1, now())
on conflict (id) do nothing;

-- Indexes for corridor dispatch and ops queries
create index if not exists idx_loads_status_pickup on loads(status, pickup_hub);
create index if not exists idx_matches_status on matches(status);
create index if not exists idx_messages_phone_created on messages(phone, created_at);
create index if not exists idx_audit_events_at on audit_events(at desc);
create index if not exists idx_consents_phone_hash on consents(phone_hash);

-- Haversine distance in km
create or replace function haversine_km(lat1 float8, lon1 float8, lat2 float8, lon2 float8)
returns float8 language sql immutable as $$
  select 2 * 6371 * asin(sqrt(
    least(1.0,
      power(sin(radians(lat2 - lat1) / 2), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)
    )
  ));
$$;

-- Deterministic load matching within p_radius km of origin and destination
create or replace function find_loads(p_origin text, p_dest text, p_radius float8 default 30)
returns table (load_id uuid, pickup_km float8, drop_km float8, score_km float8)
language sql stable as $$
  with o as (select lat, lng from hubs where code = p_origin),
       d as (select lat, lng from hubs where code = p_dest),
       c as (
         select l.id,
                haversine_km(o.lat, o.lng, ph.lat, ph.lng) as pickup_km,
                haversine_km(d.lat, d.lng, dh.lat, dh.lng) as drop_km
         from loads l
         join hubs ph on ph.code = l.pickup_hub
         join hubs dh on dh.code = l.drop_hub
         cross join o cross join d
         where l.status = 'open'
       )
  select id, pickup_km, drop_km, pickup_km + drop_km as score_km
  from c
  where pickup_km <= p_radius and drop_km <= p_radius
  order by pickup_km + drop_km
  limit 3;
$$;

-- Atomic accept: only the first YES moves an open load to matched
create or replace function accept_match(p_match_id uuid, p_load_id uuid)
returns boolean
language plpgsql
as $$
declare
  v_load_id uuid;
  v_match_id uuid;
begin
  update loads
  set status = 'matched'
  where id = p_load_id and status = 'open'
  returning id into v_load_id;

  if v_load_id is null then
    return false;
  end if;

  update matches
  set status = 'accepted', responded_at = now()
  where id = p_match_id and status = 'offered'
  returning id into v_match_id;

  if v_match_id is null then
    update loads set status = 'open' where id = p_load_id and status = 'matched';
    return false;
  end if;

  return true;
end;
$$;

-- Lock down all tables with Row Level Security (no public policies; server uses service_role)
alter table hubs enable row level security;
alter table drivers enable row level security;
alter table consents enable row level security;
alter table traders enable row level security;
alter table loads enable row level security;
alter table driver_requests enable row level security;
alter table matches enable row level security;
alter table messages enable row level security;
alter table audit_events enable row level security;
alter table system_flags enable row level security;
alter table keep_alive enable row level security;
