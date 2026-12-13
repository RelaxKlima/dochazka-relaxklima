-- Evidence času na zakázky – Relax Klima
-- Spusťte celý skript jednou v Supabase: SQL Editor → New query → vložit → Run.
-- PŘED SPUŠTĚNÍM nahraďte na konci skriptu e-mail jednatele.

create extension if not exists pgcrypto;

-- ============ Tabulky ============

create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  email       text unique,                -- prázdné u ukázkových lidí bez přihlášení
  name        text not null default '',
  role        text not null check (role in ('jednatel','vedouci','monter')),
  active      boolean not null default true,
  demo        boolean not null default false,
  created_at  timestamptz not null default now(),
  constraint email_lower check (email is null or email = lower(email))
);

create table if not exists public.jobs (
  id          uuid primary key default gen_random_uuid(),
  code        text not null default '',
  name        text not null check (length(name) between 1 and 160),
  client      text not null default '',
  addr        text not null default '',
  ext         text not null default '',   -- ID projektu v RAYNETu
  src         text not null default 'ručně',
  active      boolean not null default true,
  demo        boolean not null default false,
  created_at  timestamptz not null default now()
);
create unique index if not exists jobs_code_uq on public.jobs (lower(code)) where code <> '';

create table if not exists public.month_locks (
  ym          text primary key check (ym ~ '^\d{4}-\d{2}$'),
  locked      boolean not null default true,
  locked_by   uuid references public.members(id) on delete set null,
  locked_at   timestamptz not null default now()
);

create table if not exists public.entries (
  id           uuid primary key default gen_random_uuid(),
  member_id    uuid not null references public.members(id) on delete cascade,
  date         date not null,
  job_id       uuid not null references public.jobs(id),
  kind         text not null default 'Montáž',
  time_from    time not null,
  time_to      time not null,
  break_min    int  not null default 0 check (break_min between 0 and 600),
  hours        numeric(5,2) not null default 0,
  km           int  not null default 0 check (km between 0 and 5000),
  note         text not null default '' check (length(note) <= 1000),
  photos       text[] not null default '{}',
  status       text not null default 'pending' check (status in ('pending','approved','returned')),
  ret_msg      text not null default '' check (length(ret_msg) <= 500),
  approved_by  uuid references public.members(id) on delete set null,
  approved_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint photos_max check (coalesce(array_length(photos,1),0) <= 30)
);
create index if not exists entries_member_date on public.entries (member_id, date);
create index if not exists entries_job on public.entries (job_id);
create index if not exists entries_date on public.entries (date);

-- ============ Pomocné funkce (kdo jsem, jakou mám roli) ============

create or replace function public.my_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from members where email = lower(auth.jwt() ->> 'email') and active limit 1
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from members where email = lower(auth.jwt() ->> 'email') and active limit 1
$$;

create or replace function public.is_lead() returns boolean
language sql stable as $$ select coalesce(public.my_role() in ('jednatel','vedouci'), false) $$;

create or replace function public.is_boss() returns boolean
language sql stable as $$ select coalesce(public.my_role() = 'jednatel', false) $$;

create or replace function public.is_locked(d date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from month_locks where ym = to_char(d, 'YYYY-MM') and locked)
$$;

-- ============ Pravidla pro záznamy (počítá hodiny, hlídá stav) ============

create or replace function public.entries_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_member_id();
  lead boolean := public.is_lead();
  mins int;
begin
  -- hodiny se vždy dopočítají z času od–do a pauzy
  mins := extract(epoch from (new.time_to - new.time_from))::int / 60;
  if mins <= 0 then mins := mins + 1440; end if;
  mins := mins - new.break_min;
  if mins <= 0 then raise exception 'Odpracovaný čas musí být kladný'; end if;
  new.hours := round(mins / 60.0, 2);
  new.updated_at := now();

  if not lead then
    -- montér: záznam se po každé změně vrací ke schválení
    new.member_id := coalesce(case when tg_op = 'UPDATE' then old.member_id end, me);
    new.status := 'pending';
    new.ret_msg := '';
    new.approved_by := null;
    new.approved_at := null;
  else
    if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
      new.approved_by := me; new.approved_at := now(); new.ret_msg := '';
    elsif new.status = 'returned' and (tg_op = 'INSERT' or old.status is distinct from 'returned') then
      new.approved_by := me; new.approved_at := now();
    end if;
  end if;
  return new;
end $$;

drop trigger if exists entries_guard on public.entries;
create trigger entries_guard before insert or update on public.entries
  for each row execute function public.entries_guard();

-- ============ Řízení přístupu (Row Level Security) ============

alter table public.members     enable row level security;
alter table public.jobs        enable row level security;
alter table public.month_locks enable row level security;
alter table public.entries     enable row level security;

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated
  using (public.is_lead() or email = lower(auth.jwt() ->> 'email'));
drop policy if exists members_write on public.members;
create policy members_write on public.members for all to authenticated
  using (public.is_boss()) with check (public.is_boss());

drop policy if exists jobs_read on public.jobs;
create policy jobs_read on public.jobs for select to authenticated
  using (public.my_role() is not null);
drop policy if exists jobs_write on public.jobs;
create policy jobs_write on public.jobs for all to authenticated
  using (public.is_lead()) with check (public.is_lead());

drop policy if exists locks_read on public.month_locks;
create policy locks_read on public.month_locks for select to authenticated
  using (public.my_role() is not null);
drop policy if exists locks_write on public.month_locks;
create policy locks_write on public.month_locks for all to authenticated
  using (public.is_boss()) with check (public.is_boss());

drop policy if exists entries_read on public.entries;
create policy entries_read on public.entries for select to authenticated
  using (member_id = public.my_member_id() or public.is_lead());

drop policy if exists entries_insert on public.entries;
create policy entries_insert on public.entries for insert to authenticated
  with check (
    public.my_role() is not null
    and (member_id = public.my_member_id() or public.is_lead())
    and (not public.is_locked(date) or public.is_boss()));

drop policy if exists entries_update on public.entries;
create policy entries_update on public.entries for update to authenticated
  using (
    ((member_id = public.my_member_id() and status <> 'approved') or public.is_lead())
    and (not public.is_locked(date) or public.is_boss()))
  with check (
    (member_id = public.my_member_id() or public.is_lead())
    and (not public.is_locked(date) or public.is_boss()));

drop policy if exists entries_delete on public.entries;
create policy entries_delete on public.entries for delete to authenticated
  using (
    ((member_id = public.my_member_id() and status <> 'approved') or public.is_lead())
    and (not public.is_locked(date) or public.is_boss()));

-- ============ Práva pro přihlášené (nové projekty Supabase je nedávají automaticky) ============
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.members, public.jobs, public.month_locks, public.entries to authenticated;
grant execute on function public.my_member_id(), public.my_role(), public.is_lead(), public.is_boss(), public.is_locked(date) to authenticated;

-- ============ Fotky (soukromé úložiště) ============

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists photos_insert on storage.objects;
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = public.my_member_id()::text);
drop policy if exists photos_read on storage.objects;
create policy photos_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = public.my_member_id()::text or public.is_lead()));
drop policy if exists photos_delete on storage.objects;
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[1] = public.my_member_id()::text or public.is_lead()));

-- ============ První jednatel ============
-- >>> NAHRAĎTE e-mail a jméno svými údaji <<<
insert into public.members (email, name, role)
values (lower('VAS_EMAIL@relaxklima.cz'), 'Vaše jméno', 'jednatel')
on conflict (email) do update set role = 'jednatel', active = true;

-- ============ Celoroční interní zakázky ============
insert into public.jobs (code, name, client, src) values
  ('ADM-2026', 'Administrativa 2026', 'Relax Klima', 'interní'),
  ('SKOL-2026', 'Školení 2026', 'Relax Klima', 'interní')
on conflict do nothing;

-- Záznamy „Fotky a poznámka“ bez času: po tomto souboru spusťte ještě supabase/fotky-poznamky.sql
