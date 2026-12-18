begin;
create schema if not exists tournament;
update events set final_day='2027-02-15' where slug='kejurprov-tkd-open-2027' and final_day is null and event_date_label='13 - 15 Februari 2027';

create or replace function tournament.deadline(e events) returns timestamptz language sql stable as $$
 select ((e.final_day::date + 1) + e.cutoff::time) at time zone e.zone
$$;
create table if not exists tournament.history (
 seq bigserial primary key, event_id uuid, actor uuid, changed timestamptz default clock_timestamp(),
 action text not null, before_value jsonb, after_value jsonb, reason text
);
create index if not exists history_event on tournament.history(event_id,seq desc);
create table if not exists tournament.people (
 id uuid primary key default gen_random_uuid(), fingerprint text unique not null
);
create table if not exists tournament.roster (
 athlete_id uuid primary key references athletes, person uuid not null references tournament.people,
 event_id uuid not null references events, represented uuid not null references contingents,
 unique(person,event_id)
);
create table if not exists tournament.membership (
 person uuid references tournament.people, team uuid not null references contingents,
 since date not null, primary key(person,since)
);
create table if not exists tournament.transfers (
 id uuid primary key default gen_random_uuid(), person uuid not null references tournament.people,
 event_id uuid not null references events, origin uuid not null references contingents,
 destination uuid not null references contingents, effective date not null, reason text not null,
 requester uuid not null references users, outgoing boolean, incoming boolean,
 status text default 'PENDING' not null, check(origin<>destination)
);
alter table tournament.transfers add column if not exists su_only boolean not null default false;
create unique index if not exists one_pending on tournament.transfers(person) where status='PENDING';
create table if not exists tournament.officials (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references events,
 team uuid not null references contingents, name text not null, duty text not null,
 unique(team,name,duty)
);
create table if not exists tournament.drafts (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references events,
 actor uuid not null references users, kind text not null, file text not null, rows jsonb not null,
 created timestamptz default now(), confirmed timestamptz
);
create unique index if not exists weigh_pair on weigh_in_logs(entry_id,athlete_id);
create unique index if not exists match_slot on matches(event_id,lower(arena),scheduled);
create unique index if not exists match_no on matches(event_id,lower(arena),match_number);

create or replace function tournament.identify(a athletes) returns void language plpgsql as $$
declare pid uuid; eid uuid; first_team uuid;
begin
 select event_id into eid from contingents where id=a.contingent_id;
 insert into tournament.people(fingerprint) values (
 sha256(convert_to(lower(regexp_replace(trim(a.full_name),'\s+',' ','g'))||'|'||a.birth_date||'|'||a.gender,'UTF8'))::text)
 on conflict(fingerprint) do update set fingerprint=excluded.fingerprint returning id into pid;
 insert into tournament.membership select pid,a.contingent_id,(a.created_at at time zone 'Asia/Jakarta')::date where not exists(select from tournament.membership where person=pid)
 on conflict do nothing;
 select team into first_team from tournament.membership where person=pid and since<=(a.created_at at time zone 'Asia/Jakarta')::date order by since desc limit 1;
 if not exists(select from contingents x, contingents y where x.id=first_team and y.id=a.contingent_id
 and lower(trim(x.name))=lower(trim(y.name)) and lower(trim(x.city))=lower(trim(y.city))) then
 raise exception 'Keanggotaan tidak cocok. Hubungi panitia untuk mutasi.'; end if;
 insert into tournament.roster values(a.id,pid,eid,a.contingent_id);
end $$;
do $$ declare a athletes; begin
 for a in select * from athletes where id not in(select athlete_id from tournament.roster) order by created_at loop
 perform tournament.identify(a);
 end loop;
end $$;
create or replace function tournament.enroll() returns trigger language plpgsql as $$
begin perform tournament.identify(new); return new; end $$;
drop trigger if exists enroll on athletes;
create trigger enroll after insert on athletes for each row execute function tournament.enroll();

create or replace function tournament.protect() returns trigger language plpgsql as $$
declare
 oldj jsonb:=to_jsonb(old); newj jsonb:=to_jsonb(new); j jsonb:=coalesce(newj,oldj);
 eid uuid; e events; actor_id uuid:=nullif(current_setting('tkd.actor',true),'')::uuid;
 why text:=nullif(trim(current_setting('tkd.reason',true)),'');
begin
 if tg_op='UPDATE' and oldj=newj then return new; end if;
 if tg_table_name='events' then eid:=(j->>'id')::uuid;
 elsif tg_table_name='users' then
   oldj:=oldj-'password_hash'; newj:=newj-'password_hash';
 elsif tg_table_name in ('competition_entry_athletes','weigh_in_logs') then
   select c.event_id into eid from competition_entries x join contingents c on c.id=x.contingent_id where x.id=(j->>'entry_id')::uuid;
 elsif j ? 'contingent_id' then select event_id into eid from contingents where id=(j->>'contingent_id')::uuid;
 else eid:=(j->>'event_id')::uuid; end if;
 if tg_op='UPDATE' and (oldj->'event_id' is distinct from newj->'event_id' or oldj->'contingent_id' is distinct from newj->'contingent_id'
 or oldj->'entry_id' is distinct from newj->'entry_id') then raise exception 'Referensi event tidak dapat dipindah'; end if;
 if eid is not null and tg_table_name<>'transfers' then
   select * into e from events where id=eid for update;
   if clock_timestamp()>=tournament.deadline(e) then
     if why is null or not exists(select from users where id=actor_id and role='SUPER_ADMIN' and not suspended) then
       raise exception 'Event terkunci. Hanya SU dengan alasan dapat mengubah data.'; end if;
   end if;
 end if;
 if tg_table_name='competition_entries' and tg_op='UPDATE' and oldj->'competition_class_id'<>newj->'competition_class_id'
 and exists(select from matches where (j->>'id')::uuid in (blue_entry_id,red_entry_id)) then
 raise exception 'Kelas sudah dijadwalkan'; end if;
 if tg_table_name='competition_entry_athletes' and tg_op='INSERT' then
   if not exists(select from competition_entries x join athletes a on a.contingent_id=x.contingent_id
     join tournament.roster r on r.athlete_id=a.id join competition_classes c on c.id=x.competition_class_id
     where x.id=new.entry_id and a.id=new.athlete_id and r.event_id=c.event_id
     and (r.represented=x.contingent_id or c.team_type='INDIVIDUAL')) then
     raise exception 'Pendaftaran tidak sesuai dengan tim atau event'; end if;
   perform pg_advisory_xact_lock(hashtextextended(new.athlete_id::text,0));
   if exists(select from competition_entries x join competition_entries y using(competition_class_id)
     join competition_entry_athletes l on l.entry_id=y.id where x.id=new.entry_id and l.athlete_id=new.athlete_id) then
     raise exception 'Atlet sudah terdaftar di kelas ini'; end if;
 end if;
 if tg_table_name='competition_entries' and tg_op='UPDATE' then
   if exists(select from competition_entry_athletes a join competition_entry_athletes b on a.athlete_id=b.athlete_id
     join competition_entries x on x.id=b.entry_id where a.entry_id=new.id and b.entry_id<>new.id and x.competition_class_id=new.competition_class_id)
     then raise exception 'Pendaftaran ganda'; end if;
 end if;
 if tg_table_name='users' then
   oldj:=oldj-array['email','phone']; newj:=newj-array['email','phone'];
 elsif tg_table_name='contingents' then
   oldj:=oldj-array['manager_whatsapp','manager_name']; newj:=newj-array['manager_whatsapp','manager_name'];
 elsif tg_table_name='events' then
   oldj:=oldj-array['bank_account_number','bank_account_holder']; newj:=newj-array['bank_account_number','bank_account_holder'];
 elsif tg_table_name='invoices' then
   oldj:=oldj-array['payment_proof_key','sender_account_info']; newj:=newj-array['payment_proof_key','sender_account_info'];
 elsif tg_table_name='athletes' then
   oldj:=oldj-array['photo_key','identity_doc_key','belt_cert_key','birth_date','birth_place'];
   newj:=newj-array['photo_key','identity_doc_key','belt_cert_key','birth_date','birth_place'];
 end if;
 insert into tournament.history(event_id,actor,action,before_value,after_value,reason)
 values(eid,actor_id,tg_table_name||' '||tg_op,oldj,newj,why);
 if tg_op='DELETE' then return old; end if; return new;
end $$;
do $$ declare t text; begin
 foreach t in array array['events','contingents','users','athletes','competition_classes','competition_entries',
 'competition_entry_athletes','weigh_in_logs','matches','revision_requests','invoices','tournament.officials','tournament.transfers','tournament.roster'] loop
 execute format('drop trigger if exists protect on %s',t);
 execute format('create trigger protect before insert or delete or update on %s for each row execute function tournament.protect()',t);
 end loop;
end $$;
create or replace view tournament.entrants as
select e.id entry,a.id athlete,a.full_name name,t.name team,c.code,c.level::text division,c.age_category::text category,
c.discipline::text discipline,c.event_id,c.id class_id,r.person,r.represented
from competition_entries e join competition_entry_athletes l on l.entry_id=e.id
join athletes a on a.id=l.athlete_id join tournament.roster r on r.athlete_id=a.id
join contingents t on t.id=r.represented join competition_classes c on c.id=e.competition_class_id
where e.status='PAID_LOCKED' and c.event_id=r.event_id;
create or replace view tournament.sides as
select entry,string_agg(name,', ' order by name) athletes,team,represented,code,event_id from tournament.entrants
group by entry,team,represented,code,event_id;
-- Freeze both sides at first publication. A corrected winner still uses the original participants.
create table if not exists tournament.published_sides (
 match_id uuid references matches on delete cascade, entry uuid not null,
 team text not null, represented uuid not null, athletes text not null, code text not null,
 primary key(match_id,entry)
);
insert into tournament.published_sides
 select m.id,s.entry,s.team,s.represented,s.athletes,s.code from matches m
 join tournament.sides s on s.entry in(m.blue_entry_id,m.red_entry_id)
 where m.published on conflict do nothing;
create or replace function tournament.freeze_result() returns trigger language plpgsql as $$
begin
 insert into tournament.published_sides
 select new.id,s.entry,s.team,s.represented,s.athletes,s.code from tournament.sides s
 where s.entry in(new.blue_entry_id,new.red_entry_id) on conflict do nothing;
 if (select count(*) from tournament.published_sides where match_id=new.id and entry in(new.blue_entry_id,new.red_entry_id))<>2
 then raise exception 'Peserta tidak lengkap'; end if;
 return new;
end $$;
drop trigger if exists freeze_result on matches;
create trigger freeze_result after insert or update of published on matches
 for each row when(new.published) execute function tournament.freeze_result();

create or replace function tournament.started(e events) returns boolean language sql stable as $$
 select exists(select from matches m where m.event_id=e.id and
 (m.winner_corner is not null or m.published or m.scheduled<=to_char(now() at time zone e.zone,'YYYY-MM-DD"T"HH24:MI')))
$$;
create or replace function tournament.apply_transfer(request_id uuid, target_event uuid) returns void language plpgsql as $$
declare e events; who user_role;
begin
 select role into who from users where id=current_setting('tkd.actor',true)::uuid and not suspended;
 select * into strict e from events where id=target_event for update;
 if who is null or who not in ('ADMIN','SUPER_ADMIN') or nullif(trim(current_setting('tkd.reason',true)),'') is null
 or (not e.registration_open or tournament.started(e)) and (who<>'SUPER_ADMIN' or not e.allow_exceptions)
 then raise exception 'Perubahan tim tidak diizinkan'; end if;
 update tournament.roster r set represented=t.destination from tournament.transfers t
 join contingents d on d.id=t.destination and d.event_id=t.event_id and d.status='UNLOCKED'
 where t.id=request_id and t.status='APPROVED' and t.event_id=e.id and r.event_id=e.id and r.person=t.person and r.represented=t.origin
 and t.destination=(select team from tournament.membership where person=r.person and since<=(now() at time zone 'Asia/Jakarta')::date order by since desc limit 1)
 and not exists(select from competition_entry_athletes l join competition_entries x on x.id=l.entry_id
 join competition_classes c on c.id=x.competition_class_id join athletes a on a.id=l.athlete_id
 where l.athlete_id=r.athlete_id and (c.event_id<>e.id or not c.is_active or c.team_type<>'INDIVIDUAL'
 or (c.gender::text not in ('MIXED',a.gender::text)) or x.status='DISQUALIFIED'
 or exists(select from weigh_in_logs w where w.entry_id=x.id and w.result not in ('NOT_CHECKED','PASSED'))
 or exists(select from revision_requests v where v.entry_id=x.id and v.status in ('AWAITING_PAYMENT','WAITING_CONFIRMATION'))
 or exists(select from matches m where x.id in(m.blue_entry_id,m.red_entry_id) and (m.published or m.winner_corner is not null or exists(select from tournament.published_sides where match_id=m.id)))));
 if not found then raise exception 'Mutasi belum berlaku, tidak memenuhi syarat atau sudah memiliki hasil'; end if;
end $$;
commit;
