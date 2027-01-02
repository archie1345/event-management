truncate table
  notifications, document_templates, class_winners, password_reset_tokens,
  tournament.published_sides, tournament.drafts, tournament.history,
  tournament.transfers, tournament.membership, tournament.roster,
  tournament.people, tournament.officials, matches, weigh_in_logs,
  revision_requests, competition_entry_athletes, competition_entries,
  invoices, athletes, contingents, contingent_profiles,
  competition_classes, master_classes, master_age_divisions,
  master_classifications, master_categories, events, users
restart identity cascade;
insert into events(name,slug,status,location,bank_name,bank_account_number,bank_account_holder,event_date_label,final_day,allow_exceptions)
values ('Jatim Cup','jatim','OPEN','Surabaya','Bank','0','Panitia','2035','2035-01-02',true);
insert into users(username,name,email,password_hash,role) values
('admin_test','Admin','admin@example.invalid','x','ADMIN'),('ops_test','Ops','ops@example.invalid','x','PANITIA'),
('team_a','A','a@example.invalid','x','KONTINGEN'),('team_b','B','b@example.invalid','x','KONTINGEN');
insert into contingents(event_id,owner_user_id,name,city,province,manager_name,manager_whatsapp,status)
select events.id,u.id,u.name,'Surabaya','Jatim','Manager','0','UNLOCKED' from events,users u where events.slug='jatim' and u.email in ('a@example.invalid','b@example.invalid');
insert into athletes(contingent_id,full_name,gender,birth_place,birth_date,belt_rank,weight_kg,height_cm,created_at)
select id,'Atlet '||name,'M','Surabaya','2001-01-01','DAN',53,170,now()-interval '3 days' from contingents where event_id=(select id from events where slug='jatim');
insert into competition_classes(event_id,code,search_label,discipline,level,age_category,gender,fee_amount)
select id,'K1','Kyorugi','KYORUGI','PRESTASI','SENIOR','M',100 from events where slug='jatim';
insert into competition_entries(contingent_id,competition_class_id,calculated_fee,status)
select t.id,c.id,100,'PAID_LOCKED' from contingents t join competition_classes c using(event_id) where c.code='K1';
insert into competition_entry_athletes(entry_id,athlete_id)
select e.id,a.id from competition_entries e join athletes a using(contingent_id) join competition_classes c on c.id=e.competition_class_id where c.code='K1';
