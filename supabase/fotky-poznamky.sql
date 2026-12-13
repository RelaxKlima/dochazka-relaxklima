-- Záznamy „Fotky a poznámka“ bez času (RK Výkaz)
-- Spusťte jednou v Supabase: SQL Editor -> New query -> vložit -> Run

-- 1) čas záznamu už není povinný; buď je vyplněné od i do, nebo nic
alter table public.entries alter column time_from drop not null;
alter table public.entries alter column time_to   drop not null;
alter table public.entries drop constraint if exists entries_time_both;
alter table public.entries add constraint entries_time_both check ((time_from is null) = (time_to is null));

-- 2) nový stav 'note' = záznam bez času (neschvaluje se, nepočítá se do hodin)
alter table public.entries drop constraint if exists entries_status_check;
alter table public.entries add constraint entries_status_check check (status in ('pending','approved','returned','note'));

-- 3) pravidla pro záznamy: záznam bez času má 0 h a stav 'note'
create or replace function public.entries_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_member_id();
  lead boolean := public.is_lead();
  mins int;
begin
  new.updated_at := now();

  if new.time_from is null or new.time_to is null then
    if coalesce(trim(new.note),'') = '' and coalesce(array_length(new.photos,1),0) = 0 then
      raise exception 'Záznam bez času musí mít poznámku nebo fotku';
    end if;
    new.time_from := null; new.time_to := null;
    new.hours := 0; new.break_min := 0; new.km := 0;
    new.kind := 'Fotky a poznámka';
    new.status := 'note'; new.ret_msg := '';
    new.approved_by := null; new.approved_at := null;
    if not lead then
      new.member_id := coalesce(case when tg_op = 'UPDATE' then old.member_id end, me);
    end if;
    return new;
  end if;

  -- hodiny se vždy dopočítají z času od–do a pauzy
  mins := extract(epoch from (new.time_to - new.time_from))::int / 60;
  if mins <= 0 then mins := mins + 1440; end if;
  mins := mins - new.break_min;
  if mins <= 0 then raise exception 'Odpracovaný čas musí být kladný'; end if;
  new.hours := round(mins / 60.0, 2);

  if not lead then
    -- montér: záznam se po každé změně vrací ke schválení
    new.member_id := coalesce(case when tg_op = 'UPDATE' then old.member_id end, me);
    new.status := 'pending';
    new.ret_msg := '';
    new.approved_by := null;
    new.approved_at := null;
  else
    if new.status = 'note' then new.status := 'approved'; end if;
    if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
      new.approved_by := me; new.approved_at := now(); new.ret_msg := '';
    elsif new.status = 'returned' and (tg_op = 'INSERT' or old.status is distinct from 'returned') then
      new.approved_by := me; new.approved_at := now();
    end if;
  end if;
  return new;
end $$;

-- 4) denní export do Excelu (Make) bere jen záznamy s časem
create or replace function public.export_csv(ym text default null) returns text
language sql stable security definer set search_path = public as $$
  with q as (
    select e.date, m.name as clovek, j.code, j.name as zakazka, j.client, e.kind,
           to_char(e.time_from,'HH24:MI') as od, to_char(e.time_to,'HH24:MI') as do_,
           e.break_min, e.hours, e.km, e.note,
           case e.status when 'approved' then 'schváleno' when 'returned' then 'vráceno' else 'čeká' end as stav,
           coalesce(array_length(e.photos,1),0) as fotek
    from entries e join members m on m.id = e.member_id join jobs j on j.id = e.job_id
    where e.time_from is not null
      and (ym is null or to_char(e.date,'YYYY-MM') = ym)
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
grant execute on function public.export_csv(text) to service_role;
