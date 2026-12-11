# TWO STRANGERS — Marketplace & Concierge (future phase)

Status: **documented only, not started** (owner requirement, 7 Dec 2026). Nothing in the current schema, checkout or screens was changed for it. Finishing the web MVP stays the priority. Development and publication of this module wait for the legal and operational decisions at the end of this file.

It is a separate module: not part of the social feed, not part of memberships, and not an extension of the current Experiences tables.

## What the module covers

1. **Travel** — brokering and booking of holidays and travel packages from licensed partners.
2. **Venues** — restaurants, bars and other partner locations: listings, availability, table and event reservations, visible menus, orders and pre-orders of food and drinks, with clear payment and cancellation flows.
3. **Host / hostess services** — provided by TWO STRANGERS or directly by the venue: professional profile, shifts and availability, location, contracting and invoicing, all separate from social profiles.
4. **Check-in and optional invitations to members nearby** — at bars, restaurants, events and other places: voluntary, opt-in on both sides, no background tracking (the first version exists in the web app; see `roadmap.md`).
5. **Commission / affiliation** — configurable per partner, category and offer.

## Out of scope (owner decision, 7 Dec 2026)

Booking or "renting" of striptease / adult entertainment performers is removed for good. It is not designed, not built and not listed on web, iOS or Android. Listings, messages or requests offering or asking for sexual services are not allowed and are removed.

## Hard rules (apply to design, copy, moderation and store listings)

- Host/hostess services are booked only for a verified partner venue that has confirmed the booking through an authorised person; no bookings to private addresses.
- Every host/hostess is a verified adult (age and identity) before any listing is visible.
- Sensitive locations and personal data (legal name, home address, phone, documents) are never shown publicly without consent; a professional appears under a professional name.
- Member accounts, professional accounts, partner/venue accounts and staff accounts are distinct. A social profile is never turned into a professional listing, and a professional's bookings never appear on a social profile.
- Safety, blocking and reporting are available to everyone, on every plan.

## Account models

| Account | Who | Sees / does | Separation rule |
| --- | --- | --- | --- |
| Member (existing) | Individuals and couples of the club | Browses catalog, reserves, orders, pays, cancels, reviews, reports | Social profile unchanged; marketplace history is private to the member |
| Partner organisation | Venue, restaurant, bar, travel provider | Company data, payout details, contracts, commission terms | Own record with legal entity; never a social profile |
| Partner staff | Venue manager, reception, floor staff | Manage listings, availability, menus, reservations, orders, confirm host bookings (authorised roles only) | Role inside one organisation; scoped to its venues |
| Professional | Host/hostess | Professional profile, availability/shifts, booking requests, contracts, earnings | Separate professional identity (professional name, own media, own verification); optional link to a private person record that is never public |
| TWO STRANGERS staff | Concierge, partner manager, verification, finance, moderation | Onboarding, verification, disputes, refunds, payouts, moderation | Extends the existing staff roles; every action audited |

One person may hold several accounts (e.g. member and professional) with one sign-in, but the identities stay separate in data, visibility and messaging.

## Catalog

- **Organisations → venues → spaces/tables**, with category, address visibility level (public area / exact address after confirmation / hidden), opening hours, house rules, age rules, media.
- **Offers**: travel package, table reservation, venue event, menu with sections/items/prices/allergens/age-restricted items, host service, with partner-defined terms.
- **Professional profiles**: service type, languages, professional name, media approved by moderation, regions, price model, provider (TWO STRANGERS or a venue).
- Per-language texts (EN/DE/RO), currency EUR, publication states (draft / in review / published / paused), demo rows flagged and hidden outside the development preview like the rest of the app.

## Availability

- Venues: opening hours, capacity per time slot, tables/areas, blackout dates, lead times, deposit rules.
- Travel: departure dates, allotments, option deadlines from the provider.
- Professionals: shifts and availability calendar, maximum hours, travel radius, venue assignments, conflicts prevented by the system (no double booking).
- Holds: a short reservation hold during payment, released automatically.

## Reservations and orders

- One reservation model with types (table, event place, package, host service) and clear states: requested → confirmed by partner → paid/deposit paid → fulfilled → completed, plus declined, cancelled by member, cancelled by partner, no-show.
- Orders and pre-orders of food and drinks attached to a reservation or placed on site; states: placed → accepted → prepared → served / cancelled; age-restricted items checked.
- Host bookings need three confirmations: the professional, the venue's authorised person, and (where TWO STRANGERS provides the service) the concierge team.
- Cancellation windows, deposits and no-show fees are set per offer and shown before paying.

## Revenue model (owner clarification, 11 Dec 2026)

TWO STRANGERS earns from two separate streams, each configured on its own in the Command Center. Member data is never sold.

1. **Memberships** — plan prices and the limits/rights per plan (existing `membership_plans`, edited in the Command Center).
2. **Partner commissions** — configurable commission on reservations and orders made through partners (travel, restaurants, venues, events, host/hostess services).

The two streams do not mix: a member's plan never changes a partner's commission, and a partner's payment never changes what a plan includes.

## Commission

- Configurable per partner, category and offer: percentage, fixed fee, affiliate/referral fee, minimum; effective dates and history; never hardcoded in screens.
- Each paid reservation records the commission that applied at that moment.
- Every change to a commission rule is written to the audit log (who, what, old and new value, when).
- **No commission value is set yet.** Values need the owner's confirmation; until then every rule stays an unpublishable draft.

## Suggestions and promoted content

- **Organic suggestions** use only: interests and plans the member declared, content the member published, the available catalog, profile and discovery filters of eligible members, and consent settings. Private messages are never used.
- Neither stream above is an input to organic ranking: not the member's plan, not a partner's commission.
- **Promoted or paid partner content does not exist today.** If it is introduced later it is labelled "Promoted" on every placement, shown in its own area apart from organic matches, and never mixed into the organic order.
- A partner's payment can never override blocks, a member's preferences or hide/not-interested choices, eligibility rules, consent or any safety rule. Promoted items pass the same eligibility filter as organic ones first.
- Promoted placements, their price and period are configured in the Command Center and written to the audit log.

## Payments

- Builds on the payment records and states that exist today (initiated / succeeded / failed / cancelled / refunded) but as its own flow; the current membership and ticket checkout is not reshaped for it.
- Needs a marketplace-capable payment setup: split of the amount between partner and TWO STRANGERS, partner payouts, deposits, tips (if wanted), invoices and receipts from the right legal party (who is the seller differs for travel, food and services).
- Online payment itself is still not connected (Stripe not switched on; real payments stay blocked until the owner says so).

## Disputes and refunds

- Dispute case per reservation/order: reason, evidence from both sides, deadlines, decision by staff, outcome (full/partial refund, fee kept, payout withheld), all in the audit log.
- Refund rules per offer and per cause (member cancels, partner cancels, no-show, service not delivered); chargebacks from the payment provider linked to the case.

## Verification and moderation

- Partners: company documents, licence where the activity needs one (travel, alcohol), authorised signatories, payout account check.
- Professionals: age and identity through an external provider (the same provider decision that is open for member verification), right to work where required, contract accepted; documents never stored in publicly reachable places.
- Listings and media reviewed before publication; prohibited content rules (no sexual services, no solicitation, no minors, no explicit media in listings).
- Reporting on every listing, booking, chat and person; safety incident process with an urgent path; suspension of accounts and listings; repeat-offender rules.
- Messaging between member and professional/venue only inside a booking context, moderated, without exchange of private contact data until a booking is confirmed (to be decided).

## Experience per role

- **Member**: browse and filter the catalog, see availability, reserve, pre-order, pay, digital confirmation, cancel within the rules, review, report; history under their account.
- **Venue staff**: dashboard for today, reservation calendar, table plan, menu editor, order queue, availability, host requests to confirm, payouts and statements.
- **Professional**: profile, calendar and shifts, incoming requests, accept/decline, contract and booking details, check-in at the venue, earnings and invoices, safety button and reporting.
- **TWO STRANGERS concierge and staff**: partner and professional onboarding, verification queue, matching hosts to venues, disputes and refunds, commission settings, finance overview, moderation.

## iOS and Android

The module ships on both platforms together, in the shared phone app described in `roadmap-mobile.md`, with the same rules and backend as the web.

## Decisions needed before development or publication

**Legal (professional advice required, per country of operation)**
1. Legal role of TWO STRANGERS in each line: intermediary/agent versus seller (package travel rules, travel agency licensing and insolvency protection, food and alcohol sales, staffing/labour leasing for hosts).
2. Promoted or paid partner placements (if ever introduced): advertising and ranking-transparency duties per country, labelling rules.
3. Employment status of hosts (employees, freelancers, agency workers), contracts, social contributions, insurance and liability.
4. Tax and invoicing: who invoices whom, VAT per service type and country, commission invoices, payout reporting duties of platforms.
5. Consumer rights: withdrawal, cancellation and refund terms, dispute resolution, price display.
6. Data protection: processing identity documents and sensitive data, retention periods, data-processing agreements with partners, a data protection impact assessment.
7. Platform duties for marketplaces: partner identification, notice-and-action for illegal content, transparency of ranking and commissions.
8. Terms for partners, professionals and members; safety and conduct policy.

**Operational**
9. Countries and cities for the first release, and which line starts first.
10. Commission and fee model, deposits, no-show fees, tips.
11. Payment provider setup for split payments and payouts.
12. Identity verification provider (shared with member verification).
13. Who runs the concierge, verification and safety teams, working hours and response times.
14. Whether host services are open to all members or to selected plans, and whether bookings to anything other than partner venues are ever allowed.
15. App stores: the normal store review for the module; alcohol ordering needs age checks and country restrictions.
16. Whether promoted partner placements are introduced at all, and their price model.

## Order of work (after the web MVP, each step web first, then iOS and Android together)

1. Decisions above and written policies.
2. Account models and roles for partners, partner staff and professionals; verification flows.
3. Catalog and partner dashboard (venues, menus, offers), moderation of listings.
4. Availability and reservations for venues; then orders and pre-orders.
5. Marketplace payments, commission, payouts, cancellations, disputes and refunds (test mode first).
6. Travel packages with licensed providers.
7. Host/hostess services.
