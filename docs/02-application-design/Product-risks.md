# ParqNest • Driver and gate risk review

The HTML prototype uses local fixtures. The risks below guide development and testing. They are not evidence of incidents in a running service.

## Current gaps

| Priority | What a user might experience | Required change and acceptance check |
|---|---|---|
| Before real entry | The preview uses a fixed SMS code and a fixed PIN. A refresh resets attempts. | Replace with separate server-issued challenges. Require authenticated site staff and a specific booking before checking the entry PIN. Reject wrong gate, vehicle or time, cancelled trips and used passes. Never store the raw code in logs. |
| Before real entry | A four-digit PIN has only 10,000 possibilities. Two active drivers could have the same PIN. | Never find bookings using the PIN alone. Issue a short-lived random PIN, store a keyed verifier bound to the booking, throttle per booking and site, pause after three misses and provide an audited staff review. Allow only one successful consumption across simultaneous scans. |
| Before live bookings | A new demo booking replaces the previous in-memory trip. Search results can stay visible after a space is taken. | Persist every trip independently. Recheck the requested range and opening hours inside the allocation transaction. Race two checkouts for the last bay and require one winner. |
| Before live bookings | The demo assumes today and an illustrative price. Past arrival times and overnight stays can cross opening hours. | Use provider-independent server time, explicit IST date and time, exact paise, tariff revision, expiry and cancellation terms. Check closing times and midnight boundaries before taking payment. |
| Before payments | A retry or delayed payment callback could charge twice or confirm an expired hold. | Reconcile each order, verify signed provider responses and deduplicate economic events. Simulate a connection drop, late capture, partial refund and duplicate notification. |
| Before collecting real profiles | The preview uses a sample identity and only changes the local view at sign-out. | Revoke refresh sessions on sign-out and recovery. Enforce account and site scope on every read and write. Clear private views and never send gate PINs in notifications. |

## Pilot and growth risks

| Risk | Operating response |
|---|---|
| Weak data at gates or SMS delays | Give the driver clear retry status. Provide a staffed fallback with independent verification. Avoid admitting a vehicle when authorization cannot be checked. |
| Occupied or blocked bays, overstay, inaccurate entrance directions | Confirm arrivals and exits separately from reservations. Keep verified entrance instructions, confirm replacement capacity and offer a tracked refund if unresolved. |
| Fraudulent listings, disputes and settlement errors | Review ownership before activation. Hold disputed proceeds and require different finance operators to prepare and release transfers. |
| Traffic spikes and downtime | Test concurrency and payment lag under the SRS load profile. Alert on failed gate checks and stale jobs. Rehearse recovery from backups. |
| Accessibility and older phones | Test one-time-code autofill, keyboard correction, screen readers, 200% text, low bandwidth, readable prices and Kannada support on real devices. |

## Control references

Use the [OWASP multifactor guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html) for account challenges and [OWASP transaction authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html) for one-time, scoped actions. The three-attempt threshold is a proposed pilot setting.
