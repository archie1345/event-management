insert into events(name,slug,location,bank_name,bank_account_number,bank_account_holder,event_date_label,final_day,allow_exceptions)
values ('Jatim Cup','jatim','Surabaya','Bank','0','Panitia','2035','2035-01-02',true);
insert into users(name,email,password_hash,role) values
('SU','su@example.invalid','x','SUPER_ADMIN'),('Ops','ops@example.invalid','x','PANITIA'),
('A','a@example.invalid','x','KONTINGEN'),('B','b@example.invalid','x','KONTINGEN');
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
