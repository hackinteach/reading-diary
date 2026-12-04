create table if not exists public.reading_journals (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision integer not null default 1 check (revision > 0),
  journal jsonb not null
);

alter table public.reading_journals enable row level security;
revoke all on public.reading_journals from public, anon, authenticated;
grant select on public.reading_journals to authenticated;
drop policy if exists "Read own journal" on public.reading_journals;
create policy "Read own journal" on public.reading_journals
  for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.save_reading_journal(account_id uuid, expected_revision integer, next_journal jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  saved_revision integer;
begin
  if owner_id is null or owner_id is distinct from account_id then
    raise exception 'Sign in to save a journal' using errcode = '42501';
  end if;
  if jsonb_typeof(next_journal) is distinct from 'object'
    or jsonb_typeof(next_journal->'entries') is distinct from 'array'
    or jsonb_typeof(next_journal->'transactions') is distinct from 'array'
    or jsonb_typeof(next_journal->'books') is distinct from 'array'
    or jsonb_typeof(next_journal->'rewards') is distinct from 'array'
    or coalesce(next_journal->>'goal', '') not in ('10', '20', '30')
    or coalesce(next_journal->>'freeze', '') not in ('0', '1', '2') then
    raise exception 'Invalid journal' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(next_journal->'entries') as entry
    where coalesce(entry->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$'
      or coalesce(btrim(entry->>'text'), '') = ''
      or coalesce(entry->>'minutes', '') !~ '^[1-9][0-9]{0,3}$'
      or coalesce(entry->>'goalAtClaim', '') not in ('10', '20', '30')
      or coalesce(entry->>'coinsEarned', '') not in ('0', '20')
  ) or exists (
    select 1 from jsonb_array_elements(next_journal->'entries') as entry
    group by entry->>'date' having count(*) > 1
  ) then
    raise exception 'Each reading day must have one valid reflection' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(next_journal->'entries') as entry
    where (entry->>'minutes')::integer > 1440
      or (entry->>'coinsEarned')::integer <>
         case when (entry->>'minutes')::integer >= (entry->>'goalAtClaim')::integer then 20 else 0 end
  ) or exists (
    select 1 from jsonb_array_elements(next_journal->'transactions') as tx
    where coalesce(tx->>'amount', '') !~ '^-?[1-9][0-9]{0,6}$'
      or jsonb_typeof(tx->'label') is distinct from 'string'
  ) then
    raise exception 'Invalid coin ledger' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(next_journal->'transactions') as tx
    where (tx->>'amount')::integer > 0 and
      (tx->>'label' <> 'Daily claim' or (tx->>'amount')::integer <> 20 or not exists (
        select 1 from jsonb_array_elements(next_journal->'entries') as entry
        where entry->>'date' = tx->>'date' and entry->>'coinsEarned' = '20'
      ))
  ) or exists (
    select 1 from jsonb_array_elements(next_journal->'entries') as entry
    where entry->>'coinsEarned' = '20' and (
      select count(*) from jsonb_array_elements(next_journal->'transactions') as tx
      where (tx->>'amount')::integer > 0 and tx->>'date' = entry->>'date'
    ) <> 1
  ) or (
    select coalesce(sum((tx->>'amount')::integer), 0)
    from jsonb_array_elements(next_journal->'transactions') as tx
  ) < 0 then
    raise exception 'Coin credits must match claimed reading days and spending cannot exceed the balance'
      using errcode = '22023';
  end if;

  if expected_revision = 0 then
    insert into public.reading_journals (user_id, journal)
    values (owner_id, next_journal)
    on conflict (user_id) do nothing
    returning revision into saved_revision;
  else
    update public.reading_journals
    set journal = next_journal, revision = revision + 1
    where user_id = owner_id and revision = expected_revision
    returning revision into saved_revision;
  end if;
  return saved_revision;
end;
$$;

revoke all on function public.save_reading_journal(uuid, integer, jsonb) from public, anon, authenticated;
grant execute on function public.save_reading_journal(uuid, integer, jsonb) to authenticated;
