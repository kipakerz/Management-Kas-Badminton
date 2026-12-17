-- =============================================================================
-- Kas Shuttle - Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Jalankan seluruh script ini di Supabase SQL Editor.
-- =============================================================================

-- 1. Tabel Anggota (members)
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Tabel Sesi Main (sessions)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  location text not null,
  shuttlecock_cost integer not null check (shuttlecock_cost >= 0),
  other_cost integer not null default 0 check (other_cost >= 0),
  total_cost integer not null check (total_cost >= 0),
  notes text,
  created_at timestamptz not null default now()
);

-- 3. Tabel Peserta Sesi & Status Patungan (session_participants)
create table if not exists public.session_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  amount_due integer not null check (amount_due >= 0),
  is_paid boolean not null default false,
  paid_at timestamptz,
  unique (session_id, member_id)
);

-- 4. Tabel Buku Besar / Alur Kas (transactions)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  type text not null check (type in ('income', 'expense')),
  category text not null,
  description text not null,
  amount integer not null check (amount >= 0),
  member_id uuid references public.members(id) on delete set null,
  session_id uuid references public.sessions(id) on delete set null,
  participant_id uuid references public.session_participants(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- Indexes untuk performa query
-- =============================================================================
create index if not exists idx_sessions_date on public.sessions (date desc);
create index if not exists idx_session_participants_session_id on public.session_participants (session_id);
create index if not exists idx_session_participants_member_id on public.session_participants (member_id);
create index if not exists idx_session_participants_is_paid on public.session_participants (is_paid);
create index if not exists idx_transactions_date on public.transactions (date desc, created_at desc);
create index if not exists idx_transactions_type on public.transactions (type);
create index if not exists idx_transactions_member_id on public.transactions (member_id);
create index if not exists idx_transactions_participant_id on public.transactions (participant_id);

-- =============================================================================
-- Table Grants untuk role anon & authenticated
-- =============================================================================
grant usage on schema public to anon, authenticated;

-- Pastikan anon hanya boleh SELECT dan tidak memiliki izin tulis sama sekali
revoke insert, update, delete, truncate on table
  public.members,
  public.sessions,
  public.session_participants,
  public.transactions
from anon;

grant select on table
  public.members,
  public.sessions,
  public.session_participants,
  public.transactions
to anon, authenticated;

grant insert, update, delete on table
  public.members,
  public.sessions,
  public.session_participants,
  public.transactions
to authenticated;

-- =============================================================================
-- Row Level Security (RLS)
-- Transparansi Publik: anon & authenticated boleh SELECT.
-- Admin Only: hanya authenticated yang boleh INSERT, UPDATE, DELETE.
-- =============================================================================

alter table public.members enable row level security;
alter table public.sessions enable row level security;
alter table public.session_participants enable row level security;
alter table public.transactions enable row level security;

-- Policies: members
drop policy if exists "Public read members" on public.members;
create policy "Public read members"
  on public.members for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin insert members" on public.members;
create policy "Admin insert members"
  on public.members for insert
  to authenticated
  with check (true);

drop policy if exists "Admin update members" on public.members;
create policy "Admin update members"
  on public.members for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admin delete members" on public.members;
create policy "Admin delete members"
  on public.members for delete
  to authenticated
  using (true);

-- Policies: sessions
drop policy if exists "Public read sessions" on public.sessions;
create policy "Public read sessions"
  on public.sessions for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin insert sessions" on public.sessions;
create policy "Admin insert sessions"
  on public.sessions for insert
  to authenticated
  with check (true);

drop policy if exists "Admin update sessions" on public.sessions;
create policy "Admin update sessions"
  on public.sessions for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admin delete sessions" on public.sessions;
create policy "Admin delete sessions"
  on public.sessions for delete
  to authenticated
  using (true);

-- Policies: session_participants
drop policy if exists "Public read session_participants" on public.session_participants;
create policy "Public read session_participants"
  on public.session_participants for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin insert session_participants" on public.session_participants;
create policy "Admin insert session_participants"
  on public.session_participants for insert
  to authenticated
  with check (true);

drop policy if exists "Admin update session_participants" on public.session_participants;
create policy "Admin update session_participants"
  on public.session_participants for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admin delete session_participants" on public.session_participants;
create policy "Admin delete session_participants"
  on public.session_participants for delete
  to authenticated
  using (true);

-- Policies: transactions
drop policy if exists "Public read transactions" on public.transactions;
create policy "Public read transactions"
  on public.transactions for select
  to anon, authenticated
  using (true);

drop policy if exists "Admin insert transactions" on public.transactions;
create policy "Admin insert transactions"
  on public.transactions for insert
  to authenticated
  with check (true);

drop policy if exists "Admin update transactions" on public.transactions;
create policy "Admin update transactions"
  on public.transactions for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Admin delete transactions" on public.transactions;
create policy "Admin delete transactions"
  on public.transactions for delete
  to authenticated
  using (true);

-- =============================================================================
-- Realtime Publication (opsional, agar UI otomatis update tanpa refresh)
-- =============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'members'
    ) then
      alter publication supabase_realtime add table public.members;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sessions'
    ) then
      alter publication supabase_realtime add table public.sessions;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'session_participants'
    ) then
      alter publication supabase_realtime add table public.session_participants;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'transactions'
    ) then
      alter publication supabase_realtime add table public.transactions;
    end if;
  end if;
end $$;
