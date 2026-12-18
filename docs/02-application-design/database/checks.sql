-- Run after schema.sql in a disposable database. All example data rolls back.
BEGIN;
SET LOCAL search_path=pn,public;
DO $$
DECLARE u uuid; v uuid; s uuid; b uuid; k uuid; b2 uuid; al uuid; t uuid; q uuid; py uuid; j uuid;
 w tstzrange:='[2026-12-18 10:00+05:30,2026-12-18 12:00+05:30)';
BEGIN
 INSERT INTO account(phone_lookup,contact_cipher,state) VALUES('demo','dummy','active') RETURNING id INTO u;
 INSERT INTO vehicle(driver,plate_cipher,category) VALUES(u,'dummy','car') RETURNING id INTO v;
 INSERT INTO site(host,title,area,public_point,entrance_cipher,state) VALUES(u,'Demo','Pilot',ST_SetSRID(ST_MakePoint(77.7,12.96),4326)::geography,'demo','live') RETURNING id INTO s;
 INSERT INTO bay(site_id,label,categories,limits_mm) VALUES(s,'B12','{car}','{}') RETURNING id INTO b;
 INSERT INTO booking(driver,vehicle_id,site_id,bay_id,original_period,state) VALUES(u,v,s,b,w,'held') RETURNING id INTO k;
 INSERT INTO allocation(bay_id,booking_id,kind,span,state,expires_at) VALUES(b,k,'base',w,'held',clock_timestamp()+interval '5 minutes') RETURNING id INTO al;
 BEGIN
  INSERT INTO allocation(bay_id,kind,span,state) VALUES(b,'closure',w,'committed');
  RAISE EXCEPTION 'closure collided with hold';
 EXCEPTION WHEN exclusion_violation THEN NULL; END;
 INSERT INTO allocation(bay_id,kind,span,state) VALUES(b,'closure',tstzrange(upper(w),upper(w)+interval '1 hour','[)'),'committed');
 BEGIN
  INSERT INTO allocation(bay_id,kind,span,state) VALUES(b,'closure',tstzrange(lower(w),upper(w),'[]'),'committed');
  RAISE EXCEPTION 'inclusive end accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO tariff(site_id,revision,per_hour,terms) VALUES(s,1,4000,'{}') RETURNING id INTO t;
 INSERT INTO quote(allocation_id,booking_id,site_id,tariff_id,parking,fee,tax,terms,expires_at) VALUES(al,k,s,t,8000,400,0,'{}',now()+interval '5 minutes') RETURNING id INTO q;
 INSERT INTO payment(quote_id,provider_order,amount,currency,state) VALUES(q,'test-order',8400,'INR','captured') RETURNING id INTO py;
 INSERT INTO refund(payment_id,amount,request_key,state,reason) VALUES(py,400,'one','pending','test');
 BEGIN
  INSERT INTO refund(payment_id,amount,request_key,state,reason) VALUES(py,8001,'two','requested','test');
  RAISE EXCEPTION 'over-refund';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'refund beyond capture' THEN RAISE; END IF; END;
 INSERT INTO refund(payment_id,amount,request_key,state,reason) VALUES(py,8000,'three','requested','test');
 BEGIN
  INSERT INTO payout(host,maker,checker,beneficiary_ref,amount,state) VALUES(u,u,u,'test',6800,'approved');
  RAISE EXCEPTION 'self approval';
 EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO journal(source_key,payment_id) VALUES('capture',py) RETURNING id INTO j;
 INSERT INTO posting VALUES(j,1,'provider',8400),(j,2,'host',-6800),(j,3,'fees',-1600);
 SET CONSTRAINTS ALL IMMEDIATE;
 BEGIN
  INSERT INTO posting VALUES(j,4,'unexpected',1);
  RAISE EXCEPTION 'imbalance ignored';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'unbalanced journal' THEN RAISE; END IF; END;
 BEGIN
  DELETE FROM posting WHERE journal_id=j;
  RAISE EXCEPTION 'deletion allowed';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'append only' THEN RAISE; END IF; END;
 UPDATE allocation SET state='committed' WHERE id=al;
 INSERT INTO stay(booking_id,bay_id,entered_at) VALUES(k,b,lower(w));
 INSERT INTO booking(driver,vehicle_id,site_id,bay_id,original_period,state) VALUES(u,v,s,b,w,'held') RETURNING id INTO b2;
 BEGIN
  INSERT INTO allocation(bay_id,booking_id,kind,span,state,expires_at) VALUES(b,b2,'base',w,'held',now());
  RAISE EXCEPTION 'second allocation succeeded';
 EXCEPTION WHEN exclusion_violation THEN NULL; END;
 BEGIN
  INSERT INTO stay(booking_id,bay_id,entered_at) VALUES(b2,b,upper(w));
  RAISE EXCEPTION 'two open sessions';
 EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
ROLLBACK;
