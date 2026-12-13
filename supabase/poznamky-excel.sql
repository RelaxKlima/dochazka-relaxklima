-- Poznámky z RK Výkaz do Excelu zakázky (přes Make)
-- Soubor: Složka Z / Zakázky / Zakázky 20RR / RK-RRMM / <číslo a název zakázky> / Poznámky <číslo>.xlsx, list „Poznámky“
-- Každá nová poznámka = nový řádek: RRMMDD | iniciály | text. Nic se nemaže ani nepřepisuje.
-- Tento skript nic nemaže: jen přidává funkci a trigger.

create extension if not exists pg_net with schema extensions;

create or replace function public.entries_note_notify() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  hook text := 'ADRESA_WEBHOOKU';
  j    record;
  who  text;
  ini  text;
  row  jsonb;
begin
  if coalesce(trim(new.note),'') = '' then return null; end if;
  select code, name into j from jobs where id = new.job_id;
  if j.code !~ '^RK-[0-9]{7}$' then return null; end if;
  select name into who from members where id = new.member_id;
  select string_agg(upper(left(w,1)),'') into ini
    from regexp_split_to_table(trim(coalesce(who,'')), '\s+') w where w <> '';
  row := jsonb_build_array(to_char(new.date,'YYMMDD'), coalesce(ini,''), trim(new.note));
  perform net.http_post(
    url  := hook,
    body := jsonb_build_object(
      'file',  '/Složka Z/Zakázky/Zakázky 20' || substr(j.code,4,2)
               || '/' || substr(j.code,1,7)
               || '/' || j.code || ' ' || j.name
               || '/Poznámky ' || j.code || '.xlsx',
      'row',   jsonb_build_array(row)::text,
      'first', jsonb_build_array(jsonb_build_array('Datum','Iniciály','Text'), row)::text
    ));
  return null;
end $$;

drop trigger if exists entries_note_notify on public.entries;
create trigger entries_note_notify after insert on public.entries
  for each row execute function public.entries_note_notify();
