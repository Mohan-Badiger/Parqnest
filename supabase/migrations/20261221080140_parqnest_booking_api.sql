-- Synthetic ParqNest pilot. Prices are paise. All ranges are half open.
create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create schema parqnest;
revoke all on schema parqnest from public,anon,authenticated;
set local search_path=pg_catalog,parqnest,extensions;

create table parqnest.sites (
 id uuid primary key default gen_random_uuid(), name text unique not null,
 rate int not null check(rate between 1 and 1000000),
 walk int not null check(walk>=0), covered boolean not null, enabled boolean not null default true
);
create table parqnest.bays (
 site uuid references parqnest.sites not null, bay text not null,
 enabled boolean not null default true, primary key(site,bay)
);
create table parqnest.staff (
 account uuid references auth.users on delete cascade, site uuid references parqnest.sites,
 primary key(account,site)
);
create index staff_site on parqnest.staff(site);
create table parqnest.gate_secret (
 singleton boolean primary key default true check(singleton), material bytea not null
);
insert into parqnest.gate_secret(material) values(extensions.gen_random_bytes(32));
create table parqnest.bookings (
 id uuid primary key, driver uuid not null references auth.users,
 site uuid not null, bay text not null, foreign key(site,bay) references parqnest.bays,
 plate text not null check(plate ~ '^[0-9]{4}$'),
 period tstzrange not null check(not isempty(period) and lower_inc(period) and not upper_inc(period)
   and upper(period)-lower(period) between interval '30 min' and interval '24 hours'),
 total int not null check(total>0), fee int not null default 400 check(fee>=0),
 status text not null default 'confirmed' check(status in ('confirmed','parked','completed','cancelled')),
 created timestamptz not null default now(), entered timestamptz, ended timestamptz,
 failures smallint not null default 0 check(failures between 0 and 3),
 admitted_by uuid,
 exclude using gist(site with =,bay with =,period with &&) where(status in ('confirmed','parked')),
 exclude using gist(driver with =,period with &&) where(status in ('confirmed','parked'))
);
create index bookings_recent on parqnest.bookings(driver,created desc,id desc);
create index bookings_site on parqnest.bookings(site,bay);
create index arrivals on parqnest.bookings(site,lower(period),id) where status='confirmed';
create unique index one_parked_bay on parqnest.bookings(site,bay) where status='parked';
create unique index one_parked_driver on parqnest.bookings(driver) where status='parked';
create table parqnest.budget (
 account uuid primary key references auth.users on delete cascade,
 window_start timestamptz not null, calls integer not null
);
alter table parqnest.sites enable row level security;
alter table parqnest.bays enable row level security;
alter table parqnest.bookings enable row level security;
alter table parqnest.staff enable row level security;
alter table parqnest.gate_secret enable row level security;
alter table parqnest.budget enable row level security;
revoke all on all tables in schema parqnest from public,anon,authenticated;
-- No customer table grants. Only the checked, narrowly scoped RPC can cross this boundary.
insert into parqnest.sites(name,rate,walk,covered) values
 ('Bridge Square',4000,250,true),('Lake View',4500,420,false),('Market Lane',5500,600,true);
insert into parqnest.bays(site,bay)
select s.id,left(s.name,1)||lpad(n::text,2,'0') from parqnest.sites s
cross join lateral generate_series(1,case s.name when 'Bridge Square' then 24 when 'Lake View' then 16 else 10 end) n;

create function parqnest.entry_pin(ref uuid) returns text language sql stable set search_path=''
as $$
 select lpad(((('x'||left(encode(extensions.hmac(uuid_send(ref),material,'sha256'),'hex'),12))::bit(48)::bigint)%10000)::text,4,'0')
 from parqnest.gate_secret
$$;
create function parqnest.ticket(b parqnest.bookings, title text, gate boolean)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'id',b.id,'name',title,'site',b.site,'bay',b.bay,'plate',b.plate,'car','Car',
 'start',lower(b.period),'end',upper(b.period),
 'status',case when b.status='confirmed' and upper(b.period)<=now() then 'no_show' else b.status end,
 'blocked',b.failures>=3,
 'ready',b.status='confirmed' and b.failures<3 and now()>=lower(b.period)-interval '15 minutes' and now()<upper(b.period))
 ||case when gate then '{}'::jsonb else jsonb_build_object('total',b.total,'fee',b.fee) end
 ||case when not gate and b.status='confirmed' and b.failures<3 and now()>=lower(b.period)-interval '15 minutes'
 and now()<upper(b.period) then jsonb_build_object('pin',parqnest.entry_pin(b.id)) else '{}'::jsonb end
$$;

create function parqnest.available(p_site uuid, slot tstzrange)
returns setof text language sql stable set search_path='' as $$
 select y.bay from parqnest.bays y where y.site=p_site and y.enabled
 and not exists(select from parqnest.bookings b where b.site=y.site and b.bay=y.bay
 and b.status in ('confirmed','parked') and b.period && slot)
 and not exists(select from parqnest.bookings b where b.site=y.site and b.bay=y.bay and b.status='parked')
$$;

create function parqnest.dispatch(op text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' set lock_timeout='1200ms' as $$
declare
 actor uuid:=auth.uid(); current_session uuid:=(auth.jwt()->>'session_id')::uuid;
 t timestamptz:=now(); start_at timestamptz; mins int; slot tstzrange;
 ref uuid; dest uuid; chosen text; price integer; title text; b parqnest.bookings;
 result jsonb; gate boolean; hits integer; cursor_time timestamptz; cursor_id uuid;
begin
 if actor is null or current_session is null or not exists(
   select 1 from auth.sessions se join auth.users u on se.user_id=u.id
   where se.id=current_session and u.id=actor and u.is_anonymous=false
     and (u.banned_until is null or u.banned_until<=t) and u.deleted_at is null
     and (se.not_after is null or se.not_after>t) and u.email_confirmed_at is not null
 ) then return '{"error":"unauthorized"}'; end if;
 if op is null or op not in ('search','reserve','trips','gate','enter','cancel','exit','staff')
 or jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>2048 then return '{"error":"invalid"}'; end if;

 if op in ('reserve','cancel','enter','exit') then
 -- Bound state to one quota row per verified user. The same transaction covers RPC and Edge callers.
 insert into parqnest.budget as q(account,window_start,calls) values(actor,t,1)
 on conflict(account) do update set
 calls=case when q.window_start<=t-interval '1 minute' then 1 else least(q.calls+1,121) end,
 window_start=case when q.window_start<=t-interval '1 minute' then t else q.window_start end
 returning calls into hits;
 if hits>120 then return '{"error":"limited"}';end if;
 end if;
 if op in ('staff','gate','enter') then
   if not exists(select 1 from parqnest.staff where account=actor) then return '{"error":"forbidden"}'; end if;
   if op='staff' then return '{"ok":true}';end if;
 end if;

 if op in ('search','reserve') then
   mins:=(p->>'minutes')::int;start_at:=(p->>'start')::timestamptz;
   if mins is null or mins not between 30 and 1440 or mins%30<>0 or start_at is null
     or (p->>'start') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,3})?Z$'
     then return '{"error":"invalid"}'; end if;
   slot:=tstzrange(start_at,start_at+make_interval(mins=>mins),'[)');
   if op='reserve' then
     ref:=(p->>'id')::uuid; dest:=(p->>'site')::uuid;
     if ref is null or dest is null or coalesce(p->>'plate','') !~ '^[0-9]{4}$' then return '{"error":"invalid"}'; end if;
     select * into b from parqnest.bookings where id=ref;
     if found then
       if b.driver<>actor or b.site<>dest or b.period<>slot or b.plate<>p->>'plate'
         or b.total is distinct from (p->>'expected')::integer then return '{"error":"conflict"}';end if;
       return parqnest.ticket(b,(select name from parqnest.sites where id=b.site),false);
     end if;
   end if;
   if start_at<t-interval '2 minutes' or start_at>t+interval '7 days' then return '{"error":"time"}';end if;
   if op='search' then
     select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'walk',a.walk,'covered',a.covered,
       'rate',a.rate,'free',a.free,'quote',jsonb_build_object('minutes',mins,'parking',a.base,
       'serviceFee',400,'total',a.base+400)) order by a.walk,a.id),'[]'::jsonb) into result
     from (select s.*,f.free,(s.rate::bigint*mins+30)/60 as base from parqnest.sites s
       cross join lateral (select count(*) as free from parqnest.available(s.id,slot)) f
       where s.enabled and f.free>0 order by s.walk,s.id limit 30) a;
     return jsonb_build_object('id',gen_random_uuid(),'start',p->>'start','minutes',mins,'spaces',result);
   end if;
   select ((s.rate::bigint*mins+30)/60+400)::int,s.name into price,title from parqnest.sites s
     where s.id=dest and s.enabled for share;
   if price is null or price is distinct from (p->>'expected')::int then return '{"error":"price"}';end if;
   select y.bay into chosen from parqnest.bays y where y.site=dest and y.enabled and y.bay in
     (select parqnest.available(dest,slot)) order by y.bay limit 1 for update of y skip locked;
   if chosen is null then return '{"error":"full"}';end if;
   insert into parqnest.bookings(id,driver,site,bay,plate,period,total)
     values(ref,actor,dest,chosen,p->>'plate',slot,price) returning * into b;
   return parqnest.ticket(b,title,false);
 end if;
 if op in ('trips','gate') then
   gate:=op='gate';
   cursor_time:=(p->>'before')::timestamptz;
   cursor_id:=(p->>'cursor')::uuid;
   if (cursor_time is null)<>(cursor_id is null) then return '{"error":"invalid"}';end if;
   if gate then
     select coalesce(jsonb_agg(parqnest.ticket(a.booking,a.name,true) order by a.arrival,a.id),'[]'::jsonb)
     into result from (
       select k as booking,s.name,k.id,lower(k.period) arrival from parqnest.staff m
       join parqnest.bookings k on k.site=m.site join parqnest.sites s on s.id=k.site
       where m.account=actor and (k.status='parked' or (k.status='confirmed' and upper(k.period)>t
       and lower(k.period)<=t+interval '2 hours'))
       and (cursor_time is null or (lower(k.period),k.id)>(cursor_time,cursor_id))
       order by lower(k.period),k.id limit 100
     ) a;
   else
     select coalesce(jsonb_agg(parqnest.ticket(a.booking,a.name,false)||jsonb_build_object('created',a.created)
       order by a.created desc,a.id desc),'[]'::jsonb) into result from (
       select k as booking,s.name,k.created,k.id from parqnest.bookings k join parqnest.sites s on s.id=k.site
       where k.driver=actor and (cursor_time is null or (k.created,k.id)<(cursor_time,cursor_id))
       order by k.created desc,k.id desc limit 30
     ) a;
   end if;
   return result;
 end if;

 ref:=(p->>'id')::uuid;
 select * into b from parqnest.bookings k where k.id=ref and
   ((op='enter' and k.driver<>actor and exists(select 1 from parqnest.staff m where m.site=k.site and m.account=actor))
    or (op<>'enter' and k.driver=actor)) for update;
 if not found then return '{"error":"missing"}';end if;
 if op='enter' then
   if b.status<>'confirmed' or t<lower(b.period)-interval '15 minutes' or t>=upper(b.period)
     then return '{"error":"window"}';end if;
   if b.failures>=3 then return '{"error":"locked"}';end if;
   if coalesce(p->>'pin','') !~ '^[0-9]{4}$' then return '{"error":"invalid"}';end if;
   if p->>'pin'<>parqnest.entry_pin(ref) then
     update parqnest.bookings set failures=failures+1 where id=ref;
     return jsonb_build_object('error',case when b.failures=2 then 'locked' else 'pin' end);
   end if;
   perform 1 from parqnest.bays y where y.site=b.site and y.bay=b.bay for update;
   if exists(select 1 from parqnest.bookings k where k.id<>ref and
      ((k.site=b.site and k.bay=b.bay) or k.driver=b.driver)
      and (k.status='parked' or (k.status='confirmed' and k.period @> t))) then return '{"error":"conflict"}';end if;
   update parqnest.bookings set entered=t,admitted_by=actor,status='parked' where id=ref;
   return '{"status":"parked"}';
 elsif op='cancel' and b.status='confirmed' and t<upper(b.period) then
   update parqnest.bookings set ended=t,status='cancelled' where id=ref;
   return '{"status":"cancelled"}';
 elsif op='exit' and b.status='parked' then
   update parqnest.bookings set ended=t,status='completed' where id=ref;
   return '{"status":"completed"}';
 end if;
 return '{"error":"conflict"}';
exception
 when unique_violation or exclusion_violation or lock_not_available or deadlock_detected then return '{"error":"conflict"}';
 when data_exception then return '{"error":"invalid"}';
end $$;
revoke all on all functions in schema parqnest from public,anon,authenticated;
grant usage on schema parqnest to authenticated;
grant execute on function parqnest.dispatch(text,jsonb) to authenticated;
-- The Data API exposes only this invoker wrapper. No secret role key is needed.
create function public.parqnest_api(op text,p jsonb) returns jsonb language sql security invoker
 set search_path='' as $$ select parqnest.dispatch(op,p) $$;
revoke all on function public.parqnest_api(text,jsonb) from public, anon, authenticated,service_role;
grant execute on function public.parqnest_api(text,jsonb) to authenticated;
