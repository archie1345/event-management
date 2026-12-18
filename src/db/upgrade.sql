-- Run before Drizzle compares enums. PostgreSQL cannot remove individual enum labels.
begin;
do $$
begin
  if exists (
    select from pg_enum where enumtypid=to_regtype('public.user_role')
    and enumlabel in ('EVENT_ADMIN','ADMIN_VERIFIKASI','PETUGAS_TIMBANG','OPERATOR','VIEWER')
  ) then
    alter table users add column if not exists suspended boolean not null default false;
    update users set suspended=true where role::text='VIEWER';
    alter table users alter column role drop default;
    alter type user_role rename to legacy_user_role;
    create type user_role as enum ('SUPER_ADMIN','ADMIN','PANITIA','KONTINGEN');
    alter table users alter column role type user_role using
      (case role::text
        when 'EVENT_ADMIN' then 'ADMIN'
        when 'SUPER_ADMIN' then 'SUPER_ADMIN'
        when 'KONTINGEN' then 'KONTINGEN'
        else 'PANITIA'
      end)::user_role;
    alter table users alter column role set default 'KONTINGEN';
    drop type legacy_user_role;
  end if;
end $$;
alter table if exists competition_classes
  drop column if exists min_birth_year,
  drop column if exists max_birth_year;
commit;
