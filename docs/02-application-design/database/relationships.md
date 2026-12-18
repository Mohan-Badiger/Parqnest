# ParqNest database relationships

Arrows run from the referencing table to its parent. See the table definitions for optional keys, uniqueness and the allocation exclusion rule.

```mermaid
flowchart LR
  t_access_grant["access_grant"]
  t_account["account"]
  t_allocation["allocation"]
  t_audit_event["audit_event"]
  t_availability["availability"]
  t_bay["bay"]
  t_booking["booking"]
  t_case_record["case_record"]
  t_challenge["challenge"]
  t_command_log["command_log"]
  t_consent_event["consent_event"]
  t_gate_pass["gate_pass"]
  t_journal["journal"]
  t_login_session["login_session"]
  t_metric_bucket["metric_bucket"]
  t_notification["notification"]
  t_outbox["outbox"]
  t_payment["payment"]
  t_payout["payout"]
  t_payout_item["payout_item"]
  t_posting["posting"]
  t_preference["preference"]
  t_private_object["private_object"]
  t_provider_event["provider_event"]
  t_quote["quote"]
  t_refund["refund"]
  t_review["review"]
  t_saved_site["saved_site"]
  t_site["site"]
  t_site_decision["site_decision"]
  t_stay["stay"]
  t_tariff["tariff"]
  t_vehicle["vehicle"]
  t_access_grant -->|user_id| t_account
  t_access_grant -->|site_id| t_site
  t_allocation -->|bay_id| t_bay
  t_allocation -->|booking_id + bay_id| t_booking
  t_audit_event -->|actor| t_account
  t_availability -->|bay_id| t_bay
  t_bay -->|site_id| t_site
  t_booking -->|driver| t_account
  t_booking -->|bay_id + site_id| t_bay
  t_booking -->|vehicle_id + driver| t_vehicle
  t_case_record -->|assignee| t_account
  t_case_record -->|opened_by| t_account
  t_case_record -->|booking_id| t_booking
  t_command_log -->|actor| t_account
  t_consent_event -->|user_id| t_account
  t_gate_pass -->|booking_id| t_booking
  t_journal -->|reversal_of| t_journal
  t_journal -->|payment_id| t_payment
  t_login_session -->|user_id| t_account
  t_notification -->|user_id| t_account
  t_payment -->|quote_id| t_quote
  t_payout -->|checker| t_account
  t_payout -->|host| t_account
  t_payout -->|maker| t_account
  t_payout_item -->|payment_id| t_payment
  t_payout_item -->|payout_id| t_payout
  t_posting -->|journal_id| t_journal
  t_preference -->|user_id| t_account
  t_private_object -->|owner_id| t_account
  t_private_object -->|case_id| t_case_record
  t_private_object -->|site_id| t_site
  t_provider_event -->|payment_id| t_payment
  t_quote -->|allocation_id + booking_id| t_allocation
  t_quote -->|booking_id + site_id| t_booking
  t_quote -->|tariff_id + site_id| t_tariff
  t_refund -->|payment_id| t_payment
  t_review -->|booking_id + driver| t_booking
  t_saved_site -->|driver| t_account
  t_saved_site -->|site_id| t_site
  t_site -->|host| t_account
  t_site_decision -->|reviewer| t_account
  t_site_decision -->|site_id + owner_id| t_site
  t_stay -->|booking_id + bay_id| t_booking
  t_tariff -->|site_id| t_site
  t_vehicle -->|driver| t_account
```

## Reference constraints

| Child | Parent | Definition |
|---|---|---|
| access_grant | account | FOREIGN KEY (user_id) REFERENCES pn.account(id) |
| access_grant | site | FOREIGN KEY (site_id) REFERENCES pn.site(id) |
| allocation | bay | FOREIGN KEY (bay_id) REFERENCES pn.bay(id) |
| allocation | booking | FOREIGN KEY (booking_id, bay_id) REFERENCES pn.booking(id, bay_id) |
| audit_event | account | FOREIGN KEY (actor) REFERENCES pn.account(id) |
| availability | bay | FOREIGN KEY (bay_id) REFERENCES pn.bay(id) |
| bay | site | FOREIGN KEY (site_id) REFERENCES pn.site(id) |
| booking | account | FOREIGN KEY (driver) REFERENCES pn.account(id) |
| booking | bay | FOREIGN KEY (bay_id, site_id) REFERENCES pn.bay(id, site_id) |
| booking | vehicle | FOREIGN KEY (vehicle_id, driver) REFERENCES pn.vehicle(id, driver) |
| case_record | account | FOREIGN KEY (assignee) REFERENCES pn.account(id) |
| case_record | account | FOREIGN KEY (opened_by) REFERENCES pn.account(id) |
| case_record | booking | FOREIGN KEY (booking_id) REFERENCES pn.booking(id) |
| command_log | account | FOREIGN KEY (actor) REFERENCES pn.account(id) |
| consent_event | account | FOREIGN KEY (user_id) REFERENCES pn.account(id) |
| gate_pass | booking | FOREIGN KEY (booking_id) REFERENCES pn.booking(id) |
| journal | journal | FOREIGN KEY (reversal_of) REFERENCES pn.journal(id) |
| journal | payment | FOREIGN KEY (payment_id) REFERENCES pn.payment(id) |
| login_session | account | FOREIGN KEY (user_id) REFERENCES pn.account(id) |
| notification | account | FOREIGN KEY (user_id) REFERENCES pn.account(id) |
| payment | quote | FOREIGN KEY (quote_id) REFERENCES pn.quote(id) |
| payout | account | FOREIGN KEY (checker) REFERENCES pn.account(id) |
| payout | account | FOREIGN KEY (host) REFERENCES pn.account(id) |
| payout | account | FOREIGN KEY (maker) REFERENCES pn.account(id) |
| payout_item | payment | FOREIGN KEY (payment_id) REFERENCES pn.payment(id) |
| payout_item | payout | FOREIGN KEY (payout_id) REFERENCES pn.payout(id) |
| posting | journal | FOREIGN KEY (journal_id) REFERENCES pn.journal(id) |
| preference | account | FOREIGN KEY (user_id) REFERENCES pn.account(id) |
| private_object | account | FOREIGN KEY (owner_id) REFERENCES pn.account(id) |
| private_object | case_record | FOREIGN KEY (case_id) REFERENCES pn.case_record(id) |
| private_object | site | FOREIGN KEY (site_id) REFERENCES pn.site(id) |
| provider_event | payment | FOREIGN KEY (payment_id) REFERENCES pn.payment(id) |
| quote | allocation | FOREIGN KEY (allocation_id, booking_id) REFERENCES pn.allocation(id, booking_id) |
| quote | booking | FOREIGN KEY (booking_id, site_id) REFERENCES pn.booking(id, site_id) |
| quote | tariff | FOREIGN KEY (tariff_id, site_id) REFERENCES pn.tariff(id, site_id) |
| refund | payment | FOREIGN KEY (payment_id) REFERENCES pn.payment(id) |
| review | booking | FOREIGN KEY (booking_id, driver) REFERENCES pn.booking(id, driver) |
| saved_site | account | FOREIGN KEY (driver) REFERENCES pn.account(id) |
| saved_site | site | FOREIGN KEY (site_id) REFERENCES pn.site(id) |
| site | account | FOREIGN KEY (host) REFERENCES pn.account(id) |
| site_decision | account | FOREIGN KEY (reviewer) REFERENCES pn.account(id) |
| site_decision | site | FOREIGN KEY (site_id, owner_id) REFERENCES pn.site(id, host) |
| stay | booking | FOREIGN KEY (booking_id, bay_id) REFERENCES pn.booking(id, bay_id) |
| tariff | site | FOREIGN KEY (site_id) REFERENCES pn.site(id) |
| vehicle | account | FOREIGN KEY (driver) REFERENCES pn.account(id) |