-- PN-SDLC-DES-002  |  Review schema. Use an empty disposable database.
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE SCHEMA pn;
SET LOCAL search_path = pn, public;
CREATE TABLE account (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), phone_lookup bytea NOT NULL UNIQUE,
 contact_cipher bytea NOT NULL, state text NOT NULL CHECK(state IN ('active','suspended','erasing','erased')),
 auth_epoch integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE consent_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid REFERENCES account NOT NULL,
 purpose text NOT NULL, version text NOT NULL, granted boolean NOT NULL, at_time timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE challenge (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), phone_lookup bytea NOT NULL, verifier bytea NOT NULL,
 attempts int NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5), expires_at timestamptz NOT NULL, used_at timestamptz
);
CREATE TABLE login_session (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES account NOT NULL,
 refresh_digest bytea NOT NULL UNIQUE, family_id uuid NOT NULL, mfa_at timestamptz,
 last_seen timestamptz NOT NULL, expires_at timestamptz NOT NULL, revoked_at timestamptz
);
CREATE TABLE vehicle (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), driver uuid REFERENCES account NOT NULL,
 plate_cipher bytea NOT NULL, category text NOT NULL, height_mm int CHECK(height_mm>0),
 length_mm int CHECK(length_mm>0), width_mm int CHECK(width_mm>0), is_default boolean NOT NULL DEFAULT false,
 archived_at timestamptz, UNIQUE(id,driver)
);
CREATE UNIQUE INDEX default_vehicle ON vehicle(driver) WHERE is_default AND archived_at IS NULL;
CREATE TABLE site (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), host uuid REFERENCES account NOT NULL, title text NOT NULL,
 area text NOT NULL, public_point geography(Point,4326) NOT NULL, entrance_cipher bytea NOT NULL,
 state text NOT NULL CHECK(state IN ('draft','submitted','rejected','approved','live','suspended','retired')),
 amenities text[] NOT NULL DEFAULT '{}', version int NOT NULL DEFAULT 1, UNIQUE(id,host)
);
CREATE INDEX public_search ON site USING gist(public_point) WHERE state='live';
CREATE TABLE access_grant (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES account NOT NULL,
 role_name text NOT NULL CHECK(role_name IN ('driver','host','operator','verifier','support','maker','checker','admin','super_admin','auditor')),
 site_id uuid REFERENCES site, expires_at timestamptz, revoked_at timestamptz,
 CHECK(role_name<>'operator' OR site_id IS NOT NULL)
);
CREATE TABLE site_decision (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), site_id uuid NOT NULL, owner_id uuid NOT NULL,
 reviewer uuid REFERENCES account NOT NULL, decision text NOT NULL CHECK(decision IN ('approved','rejected','suspended')),
 reason text NOT NULL, version int NOT NULL, at_time timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(site_id,owner_id) REFERENCES site(id,host), CHECK(reviewer<>owner_id)
);
CREATE TABLE saved_site (driver uuid REFERENCES account, site_id uuid REFERENCES site, PRIMARY KEY(driver,site_id));
CREATE TABLE bay (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), site_id uuid REFERENCES site NOT NULL, label text NOT NULL,
 categories text[] NOT NULL, limits_mm jsonb NOT NULL, enabled boolean NOT NULL DEFAULT true,
 UNIQUE(site_id,label), UNIQUE(id,site_id)
);
CREATE TABLE availability (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bay_id uuid REFERENCES bay NOT NULL,
 open_period tstzrange NOT NULL CHECK(NOT isempty(open_period)), revision int NOT NULL
);
CREATE INDEX by_open_window ON availability USING gist(bay_id,open_period);
CREATE TABLE tariff (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), site_id uuid REFERENCES site NOT NULL, revision int NOT NULL,
 per_hour bigint NOT NULL CHECK(per_hour>=0), terms jsonb NOT NULL, UNIQUE(site_id,revision), UNIQUE(id,site_id)
);
CREATE DOMAIN period AS tstzrange CHECK (NOT isempty(VALUE) AND lower_inc(VALUE) AND NOT upper_inc(VALUE)
 AND NOT lower_inf(VALUE) AND NOT upper_inf(VALUE) AND isfinite(lower(VALUE)) AND isfinite(upper(VALUE)));
CREATE TABLE booking (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), driver uuid REFERENCES account NOT NULL, vehicle_id uuid NOT NULL,
 site_id uuid NOT NULL, bay_id uuid NOT NULL, original_period period NOT NULL,
 state text NOT NULL CHECK(state IN ('held','confirmed','parked','completed','expired','cancelled','no_show')),
 version int NOT NULL DEFAULT 1, created_at timestamptz DEFAULT now() NOT NULL,
 FOREIGN KEY(vehicle_id,driver) REFERENCES vehicle(id,driver), FOREIGN KEY(bay_id,site_id) REFERENCES bay(id,site_id),
 UNIQUE(id,bay_id), UNIQUE(id,driver), UNIQUE(id,site_id)
);
CREATE INDEX trip_history ON booking(driver,created_at DESC);
CREATE TABLE allocation (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bay_id uuid REFERENCES bay NOT NULL,
 booking_id uuid, kind text NOT NULL CHECK(kind IN ('base','extension','closure')), span period NOT NULL,
 state text NOT NULL CHECK(state IN ('held','committed','released','expired')), expires_at timestamptz,
 FOREIGN KEY(booking_id,bay_id) REFERENCES booking(id,bay_id), UNIQUE(id,booking_id),
 CHECK((kind='closure')=(booking_id IS NULL)), CHECK(kind<>'closure' OR state IN ('committed','released')),
 CHECK(state<>'held' OR expires_at IS NOT NULL),
 EXCLUDE USING gist (bay_id WITH =, span WITH &&) WHERE (state IN ('held','committed'))
);
CREATE UNIQUE INDEX one_base ON allocation(booking_id) WHERE kind='base';
CREATE UNIQUE INDEX one_pending_delta ON allocation(booking_id) WHERE kind='extension' AND state='held';
CREATE INDEX sweep ON allocation(expires_at) WHERE state='held';
CREATE TABLE quote (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), allocation_id uuid NOT NULL UNIQUE,
 booking_id uuid NOT NULL, site_id uuid NOT NULL, tariff_id uuid NOT NULL,
 parking bigint NOT NULL CHECK(parking>=0), fee bigint NOT NULL CHECK(fee>=0), tax bigint NOT NULL CHECK(tax>=0),
 total bigint GENERATED ALWAYS AS (parking+fee+tax) STORED, terms jsonb NOT NULL, expires_at timestamptz NOT NULL,
 accepted_at timestamptz, FOREIGN KEY(allocation_id,booking_id) REFERENCES allocation(id,booking_id),
 FOREIGN KEY(booking_id,site_id) REFERENCES booking(id,site_id), FOREIGN KEY(tariff_id,site_id) REFERENCES tariff(id,site_id)
);
CREATE TABLE gate_pass (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid REFERENCES booking NOT NULL, digest bytea NOT NULL UNIQUE,
 valid_span period NOT NULL, failures int DEFAULT 0 NOT NULL CHECK(failures>=0), consumed_at timestamptz, revoked_at timestamptz
);
CREATE TABLE stay (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), booking_id uuid NOT NULL UNIQUE, bay_id uuid NOT NULL,
 entered_at timestamptz NOT NULL, left_at timestamptz CHECK(left_at>=entered_at),
 FOREIGN KEY(booking_id,bay_id) REFERENCES booking(id,bay_id)
);
CREATE UNIQUE INDEX one_car_per_bay ON stay(bay_id) WHERE left_at IS NULL;
CREATE TABLE payment (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid REFERENCES quote NOT NULL, provider_order text NOT NULL UNIQUE,
 provider_payment text UNIQUE, amount bigint NOT NULL CHECK(amount>0), currency char(3) NOT NULL CHECK(currency='INR'),
 state text NOT NULL CHECK(state IN ('pending','unknown','failed','captured','compensating')), captured_at timestamptz
);
CREATE UNIQUE INDEX one_live_order ON payment(quote_id) WHERE state IN ('pending','unknown','captured');
CREATE TABLE provider_event (
 provider text, event_ref text, digest bytea NOT NULL, received_at timestamptz DEFAULT now() NOT NULL,
 payment_id uuid REFERENCES payment, state text NOT NULL, PRIMARY KEY(provider,event_ref)
);
CREATE TABLE refund (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), payment_id uuid REFERENCES payment NOT NULL,
 amount bigint NOT NULL CHECK(amount>0), provider_ref text UNIQUE, request_key text UNIQUE NOT NULL,
 state text NOT NULL CHECK(state IN ('requested','pending','unknown','succeeded','failed')), reason text NOT NULL
);
-- Serialize aggregate checks with the parent payment at READ COMMITTED.
CREATE FUNCTION check_refund() RETURNS trigger LANGUAGE plpgsql SET search_path=pn,public AS $$
DECLARE cap bigint; reserved bigint;
BEGIN
 IF TG_OP='UPDATE' AND (OLD.payment_id<>NEW.payment_id OR OLD.amount<>NEW.amount OR OLD.state='succeeded')
 THEN RAISE EXCEPTION 'immutable refund'; END IF;
 SELECT amount INTO cap FROM payment WHERE id=NEW.payment_id AND state IN ('captured','compensating') FOR UPDATE;
 SELECT COALESCE(sum(amount),0) INTO reserved FROM refund WHERE payment_id=NEW.payment_id AND id<>NEW.id AND state<>'failed';
 IF cap IS NULL OR (NEW.state<>'failed' AND reserved+NEW.amount>cap) THEN RAISE EXCEPTION 'refund beyond capture'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER refund_limit BEFORE INSERT OR UPDATE ON refund FOR EACH ROW EXECUTE FUNCTION check_refund();
CREATE TABLE journal (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_key text UNIQUE NOT NULL, payment_id uuid REFERENCES payment,
 booked_at timestamptz DEFAULT now() NOT NULL, reversal_of uuid REFERENCES journal
);
CREATE TABLE posting (
 journal_id uuid REFERENCES journal, line_no int, ledger_account text NOT NULL,
 paise bigint NOT NULL CHECK(paise<>0), PRIMARY KEY(journal_id,line_no)
);
CREATE FUNCTION balanced() RETURNS trigger LANGUAGE plpgsql SET search_path=pn,public AS $$
DECLARE j uuid;
BEGIN
 IF TG_TABLE_NAME='journal' THEN j:=NEW.id; ELSE j:=NEW.journal_id; END IF;
 IF (SELECT sum(paise) FROM posting WHERE journal_id=j) IS DISTINCT FROM 0::numeric THEN RAISE EXCEPTION 'unbalanced journal'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER complete_journal AFTER INSERT ON journal DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION balanced();
CREATE CONSTRAINT TRIGGER zero_sum AFTER INSERT ON posting DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION balanced();
CREATE TABLE payout (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), host uuid REFERENCES account NOT NULL, maker uuid REFERENCES account NOT NULL,
 checker uuid REFERENCES account, beneficiary_ref text NOT NULL, amount bigint NOT NULL CHECK(amount>0),
 state text NOT NULL CHECK(state IN ('prepared','held','approved','sent','unknown','paid','failed')),
 provider_ref text UNIQUE, CHECK(maker<>checker), CHECK(state IN ('prepared','held') OR checker IS NOT NULL)
);
CREATE TABLE payout_item (
 payout_id uuid REFERENCES payout, payment_id uuid REFERENCES payment UNIQUE, net bigint NOT NULL CHECK(net>0),
 PRIMARY KEY(payout_id,payment_id)
);
CREATE TABLE case_record (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), opened_by uuid REFERENCES account NOT NULL,
 booking_id uuid REFERENCES booking, assignee uuid REFERENCES account, category text NOT NULL,
 narrative_cipher bytea NOT NULL, state text NOT NULL, hold_paise bigint NOT NULL DEFAULT 0 CHECK(hold_paise>=0)
);
CREATE TABLE private_object (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid REFERENCES account NOT NULL, site_id uuid REFERENCES site,
 case_id uuid REFERENCES case_record, storage_ref text NOT NULL UNIQUE, scan_state text NOT NULL,
 delete_after timestamptz, legal_hold boolean NOT NULL DEFAULT false, CHECK(num_nonnulls(site_id,case_id)=1)
);
CREATE TABLE review (
 booking_id uuid PRIMARY KEY, driver uuid NOT NULL, rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5),
 body text NOT NULL, moderation text NOT NULL, FOREIGN KEY(booking_id,driver) REFERENCES booking(id,driver)
);
CREATE TABLE notification (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES account NOT NULL, dedup_key text UNIQUE NOT NULL,
 template text NOT NULL, channel text NOT NULL, delivery_state text NOT NULL, read_at timestamptz
);
CREATE TABLE preference (user_id uuid REFERENCES account, channel text, category text, enabled boolean NOT NULL, PRIMARY KEY(user_id,channel,category));
CREATE TABLE command_log (
 actor uuid REFERENCES account, route text, idem_key text, request_hash bytea NOT NULL, result_ref uuid,
 expires_at timestamptz NOT NULL, PRIMARY KEY(actor,route,idem_key)
);
CREATE TABLE outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), aggregate_id uuid NOT NULL, event_type text NOT NULL,
 dedup_key text UNIQUE NOT NULL, ready_at timestamptz NOT NULL DEFAULT now(), tries int NOT NULL DEFAULT 0,
 lease_until timestamptz, sent_at timestamptz
);
CREATE INDEX due_events ON outbox(ready_at) WHERE sent_at IS NULL;
CREATE TABLE audit_event (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor uuid REFERENCES account, purpose text NOT NULL,
 action text NOT NULL, resource_id uuid NOT NULL, trace_id uuid NOT NULL, safe_diff jsonb NOT NULL,
 at_time timestamptz DEFAULT now() NOT NULL
);
CREATE TABLE metric_bucket (
 area text, day date, metric text, cohort text, events bigint NOT NULL CHECK(events>=0),
 PRIMARY KEY(area,day,metric,cohort)
);
CREATE FUNCTION immutable_row() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'append only'; END $$;
DO $$ DECLARE tbl text; BEGIN
 FOREACH tbl IN ARRAY ARRAY['journal','posting','audit_event','consent_event','site_decision']
 LOOP EXECUTE format('CREATE TRIGGER append_only BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION immutable_row()',tbl); END LOOP;
END $$;
REVOKE ALL ON SCHEMA pn FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA pn FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA pn FROM PUBLIC;
COMMIT;
