create extension if not exists btree_gist;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null,
  staff_id uuid not null,
  service_id uuid not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  constraint bookings_valid_time check (end_at > start_at)
);

-- PostgreSQL tekshiruvni parallel transactionlar orasida ham atomar bajaradi.
alter table public.bookings
  add constraint bookings_staff_no_overlap
  exclude using gist (
    staff_id with =,
    tstzrange(start_at, end_at, '[)') with &&
  ) where (status in ('pending', 'confirmed'));

create index if not exists bookings_client_start_idx
  on public.bookings (client_id, start_at desc);
