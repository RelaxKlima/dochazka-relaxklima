-- Napojení na OneDrive přes Make.com
-- 1) export_csv(): celá evidence (nebo jeden měsíc) jako CSV pro Excel (středník, UTF-8 s BOM)
-- 2) photo_archive: fronta fotek ke zkopírování na OneDrive (plní se automaticky při uložení záznamu)
-- Obojí smí číst jen Make přes tajný klíč (secret key), ne uživatelé aplikace.

create or replace function public.export_csv(ym text default null) returns text
language sql stable security definer set search_path = public as $$
  with q as (
    select e.date, m.name as clovek, j.code, j.name as zakazka, j.client, e.kind,
           to_char(e.time_from,'HH24:MI') as od, to_char(e.time_to,'HH24:MI') as do_,
           e.break_min, e.hours, e.km, e.note,
           case e.status when 'approved' then 'schváleno' when 'returned' then 'vráceno' else 'čeká' end as stav,
           coalesce(array_length(e.photos,1),0) as fotek
    from entries e join members m on m.id = e.member_id join jobs j on j.id = e.job_id
    where ym is null or to_char(e.date,'YYYY-MM') = ym
  )
  select chr(65279) ||
    'Datum;Zaměstnanec;Zakázka;Název zakázky;Klient;Typ práce;Od;Do;Pauza (min);Hodiny;Km;Poznámka;Stav;Fotek' || chr(13) || chr(10) ||
    coalesce(string_agg(
      concat_ws(';',
        to_char(date,'DD.MM.YYYY'),
        '"' || replace(clovek,'"','""') || '"',
        '"' || replace(code,'"','""') || '"',
        '"' || replace(zakazka,'"','""') || '"',
        '"' || replace(client,'"','""') || '"',
        '"' || replace(kind,'"','""') || '"',
        od, do_, break_min::text,
        replace(trim(to_char(hours,'FM9990.00')),'.',','),
        km::text,
        '"' || replace(replace(replace(note,'"','""'),chr(13),' '),chr(10),' ') || '"',
        stav, fotek::text),
      chr(13) || chr(10) order by date, clovek, od), '')
  from q
$$;
revoke execute on function public.export_csv(text) from public, anon, authenticated;
grant usage on schema public to service_role;
grant execute on function public.export_csv(text) to service_role;

create table if not exists public.photo_archive (
  path        text primary key,
  entry_id    uuid,
  date        date,
  job_code    text,
  job_name    text,
  member_name text,
  created_at  timestamptz not null default now()
);
alter table public.photo_archive enable row level security;   -- bez pravidel = aplikace sem nevidí
grant select, insert, update, delete on public.photo_archive to service_role;

create or replace function public.entries_photo_archive() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into photo_archive (path, entry_id, date, job_code, job_name, member_name)
  select p, new.id, new.date, j.code, j.name, m.name
  from unnest(new.photos) as p
  join jobs j on j.id = new.job_id
  join members m on m.id = new.member_id
  on conflict (path) do nothing;
  return null;
end $$;

drop trigger if exists entries_photo_archive on public.entries;
create trigger entries_photo_archive after insert or update of photos on public.entries
  for each row execute function public.entries_photo_archive();
