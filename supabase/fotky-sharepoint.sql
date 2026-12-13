-- Fotky z RK Výkaz hned po uložení do SharePointu (přes Make)
-- Cíl: Složka Z / Zakázky / Zakázky 20RR / RK-RRMM / <číslo a název zakázky> / Fotky / RRMMDD XY / foto.jpg
-- PŘED SPUŠTĚNÍM: na řádku s ADRESA_WEBHOOKU vložte adresu webhooku z Make (https://hook.eu1.make.com/...)
-- Spusťte v Supabase: SQL Editor -> New query -> vložit -> Run

create extension if not exists pg_net with schema extensions;

create or replace function public.photo_archive_notify() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  hook text := 'ADRESA_WEBHOOKU';
  ini  text;
begin
  -- jen zakázky s číslem RK-RRMMxxx (mají svou složku na SharePointu)
  if new.job_code !~ '^RK-[0-9]{7}$' then return null; end if;
  select string_agg(upper(left(w,1)),'') into ini
    from regexp_split_to_table(trim(coalesce(new.member_name,'')), '\s+') w where w <> '';
  perform net.http_post(
    url  := hook,
    body := jsonb_build_object(
      'path',     new.path,
      'folder',   '/Složka Z/Zakázky/Zakázky 20' || substr(new.job_code,4,2)
                  || '/' || substr(new.job_code,1,7)
                  || '/' || new.job_code || ' ' || new.job_name
                  || '/Fotky/' || to_char(new.date,'YYMMDD') || ' ' || coalesce(ini,''),
      'filename', regexp_replace(new.path, '^.*/', '')
    ));
  return null;
end $$;

drop trigger if exists photo_archive_notify on public.photo_archive;
create trigger photo_archive_notify after insert on public.photo_archive
  for each row execute function public.photo_archive_notify();
