-- Run before Drizzle compares enums and constraints.
begin;

-- 1. Migrate legacy user_role enum to strict 3-role model (ADMIN, PANITIA, KONTINGEN)
do $$
begin
  if exists (
    select from pg_enum where enumtypid=to_regtype('public.user_role')
    and enumlabel in ('SUPER_ADMIN','EVENT_ADMIN','ADMIN_VERIFIKASI','PETUGAS_TIMBANG','OPERATOR','VIEWER')
  ) then
    alter table users add column if not exists suspended boolean not null default false;
    update users set suspended=true where role::text='VIEWER';
    alter table users alter column role drop default;
    alter type user_role rename to legacy_user_role;
    create type user_role as enum ('ADMIN','PANITIA','KONTINGEN');
    alter table users alter column role type user_role using
      (case role::text
        when 'SUPER_ADMIN' then 'ADMIN'
        when 'EVENT_ADMIN' then 'ADMIN'
        when 'ADMIN' then 'ADMIN'
        when 'KONTINGEN' then 'KONTINGEN'
        else 'PANITIA'
      end)::user_role;
    alter table users alter column role set default 'KONTINGEN';
    drop type legacy_user_role;
  end if;
end $$;

-- 2. Migrate users table for username login, optional email reset, and extensible permissions
do $$
begin
  if to_regclass('public.users') is not null then
    alter table users add column if not exists username text;
    alter table users add column if not exists permissions jsonb not null default '{}'::jsonb;
    alter table users add column if not exists preferred_locale text;
    alter table users alter column email drop not null;

    -- Clean up any legacy "Super Admin" display name
    update users set name = 'Admin Kejuaraan'
    where email = 'admin@tkd.local' and name ilike '%super admin%';

    -- Backfill unique usernames from email local-part or name
    with candidates as (
      select
        id,
        coalesce(
          nullif(
            lower(regexp_replace(coalesce(nullif(split_part(email, '@', 1), ''), name, 'user'), '[^a-zA-Z0-9_.-]', '', 'g')),
            ''
          ),
          'user'
        ) as base_username,
        created_at
      from users
      where username is null or trim(username) = ''
    ),
    ranked as (
      select
        c.id,
        c.base_username,
        row_number() over (partition by c.base_username order by c.created_at, c.id) as rn
      from candidates c
    )
    update users u
    set username = case
      when r.rn = 1 and not exists (
        select 1 from users x where x.id <> u.id and lower(x.username) = r.base_username
      ) then r.base_username
      else r.base_username || '_' || substr(replace(u.id::text, '-', ''), 1, 6)
    end
    from ranked r
    where u.id = r.id;

    alter table users alter column username set not null;
    if not exists (
      select 1 from pg_constraint
      where conrelid = 'public.users'::regclass and conname = 'users_username_unique'
    ) then
      alter table users add constraint users_username_unique unique (username);
    end if;
  end if;
end $$;

-- 3. Drop single-event unique constraint on contingents.owner_user_id for reusable multi-event Kontingen
alter table if exists contingents drop constraint if exists contingents_owner_user_id_unique;
alter table if exists contingents drop constraint if exists contingents_owner_event_unique;
drop index if exists contingents_owner_user_id_unique;
do $$
begin
  -- Fresh databases have no tables yet; Drizzle creates the index there.
  if to_regclass('public.contingents') is not null then
    create unique index if not exists contingents_owner_event_unique on contingents (owner_user_id, event_id);
  end if;
end $$;

-- 4. Drop global code unique constraint on competition_classes so multiple events can instantiate master classes
alter table if exists competition_classes drop constraint if exists competition_classes_code_unique;
alter table if exists competition_classes drop constraint if exists competition_classes_event_code_unique;
drop index if exists competition_classes_code_unique;
alter table if exists competition_classes
  drop column if exists min_birth_year,
  drop column if exists max_birth_year;
do $$
begin
  if to_regclass('public.competition_classes') is not null then
    create unique index if not exists competition_classes_event_code_unique on competition_classes (event_id, code);
  end if;
end $$;

-- 5. Backfill event status & date fields on existing events before Drizzle adds defaults
do $$
begin
  if to_regclass('public.events') is not null then
    if not exists (
      select from information_schema.columns
      where table_schema='public' and table_name='events' and column_name='status'
    ) then
      alter table events add column status text not null default 'DRAFT';
      update events set status = case when registration_open then 'OPEN' else 'READY' end;
    end if;
  end if;
end $$;

-- 6. Legacy transfer_policy cleanup & audit log impersonator column
do $$
begin
  if exists (
    select from information_schema.columns
    where table_schema='public' and table_name='events' and column_name='transfer_policy'
  ) then
    update events set transfer_policy = 'ORGANIZER' where transfer_policy = 'SU_ONLY';
  end if;
  if exists (
    select from information_schema.columns
    where table_schema='public' and table_name='events' and column_name='su_transfer_only'
  ) then
    alter table events add column if not exists transfer_policy text not null default 'BOTH_TEAMS';
    update events set transfer_policy = 'ORGANIZER' where su_transfer_only and transfer_policy = 'BOTH_TEAMS';
    alter table events drop column su_transfer_only;
  end if;
  if to_regclass('tournament.transfers') is not null then
    alter table tournament.transfers add column if not exists policy text not null default 'BOTH_TEAMS';
    if exists (
      select from information_schema.columns
      where table_schema='tournament' and table_name='transfers' and column_name='su_only'
    ) then
      update tournament.transfers set policy = 'ORGANIZER' where su_only or policy = 'SU_ONLY';
      alter table tournament.transfers drop column su_only;
    else
      update tournament.transfers set policy = 'ORGANIZER' where policy = 'SU_ONLY';
    end if;
  end if;
  if to_regclass('tournament.history') is not null then
    alter table tournament.history add column if not exists impersonator uuid;
  end if;
  if to_regclass('tournament.officials') is not null then
    update tournament.officials set duty = 'Coach' where duty in ('Pelatih', 'Head Coach');
    update tournament.officials set duty = 'Ast. Coach' where duty in ('Asisten Pelatih', 'Assistant Coach');
    update tournament.officials set duty = 'Official' where duty in ('Ofisial');
  end if;
end $$;

commit;
