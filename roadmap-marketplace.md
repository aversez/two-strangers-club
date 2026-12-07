# TWO STRANGERS — Marketplace & Concierge (future phase)

Status: **documented only, not started** (owner requirement, 7 Dec 2026). Nothing in the current schema, checkout or screens was changed for it. Finishing the web MVP stays the priority. Development and publication of this module wait for the legal and operational decisions at the end of this file.

It is a separate module: not part of the social feed, not part of memberships, and not an extension of the current Experiences tables.

## What the module covers

1. **Travel** — brokering and booking of holidays and travel packages from licensed partners.
2. **Venues** — restaurants, bars and other partner locations: listings, availability, table and event reservations, visible menus, orders and pre-orders of food and drinks, with clear payment and cancellation flows.
3. **Host / hostess services** — provided by TWO STRANGERS or directly by the venue: professional profile, shifts and availability, location, contracting and invoicing, all separate from social profiles.
4. **Adult entertainment artists (separate, gated line — see the policy gate below)** — booking of adult performers (women and men, including striptease shows) for entertainment in partner venues, with age and identity verification, authorised confirmation by the venue, safety rules and reporting. Web only by default, and only after a local legal opinion and payment-provider review; not part of the store builds.
5. **Commission / affiliation** — configurable per partner, category and offer.

## Two scopes, kept apart

- **General scope (non-adult):** travel packages, restaurants, bars and other venues, listings, availability, reservations, events, menus, orders and pre-orders, and host/hostess services (hospitality: welcoming and looking after guests). This scope contains no adult content and is designed, built, reviewed and shipped on its own, on web and in both store apps.
- **Adult entertainment scope:** booking of adult performers and striptease shows. Its own catalog section, policies, verification and release decision. Nothing in the general scope depends on it, and it can be dropped without touching the rest.

## Policy gate — app stores (checked on 7 Dec 2026 against the official policy pages; no store approval exists or is claimed)

- **Google Play, Inappropriate Content > Sexual Content and Profanity** (https://support.google.com/googleplay/android-developer/answer/9878810): "We don't allow apps that contain or promote sexual content or profanity, including pornography, or any content or services intended to be sexually gratifying. We don't allow apps or app content that appear to promote or solicit a sexual act in exchange for compensation." The policy's examples name apps that promote sex-related entertainment, escort services, or other services that may be interpreted as providing or soliciting sexual acts in exchange for compensation. A striptease listing can fall under this even though the product forbids escort and sexual services.
- **Apple, App Review Guideline 1.1.4** (https://developer.apple.com/app-store/review/guidelines/): no "overtly sexual or pornographic material", including "hookup" apps and other apps that may include pornography or be used to facilitate prostitution, or human trafficking and exploitation. iOS therefore needs its own case-by-case analysis before this category is included.

**Default decisions that follow (in force until the owner records a different one with the evidence named below):**

1. **Android store build: striptease / adult-performer booking is not included and not promoted** — no listings, no search results, no banners, no links or hand-offs to it — until a compliance analysis is done and Google has confirmed in writing that it is acceptable.
2. **iOS store build: not included either** until an individual analysis against guideline 1.1.4 and Apple's answer; treated the same as Android by default.
3. **No concealment.** The category is never hidden from reviewers, switched on remotely after review, renamed, or described as something else to pass review. If it is not allowed in a store, it is simply not in that store's app.
4. **An 18+ / 17+ age rating does not solve this.** The rating is required for other reasons, but it does not make prohibited content or services acceptable in either store and is never used as the argument for including the category.
5. **Web:** the adult entertainment scope may be designed separately for the web only after a local legal opinion for each country and city of operation and a review by the payment provider (and its banks) confirming they accept this business. Until then it stays a documented idea.
6. Store policies change; the check is repeated before any design or build work on this scope, and again before each store submission.

### Hard rules (apply to design, copy, moderation and store listings)

- Adult entertainment is stage/show entertainment in a partner venue. It is never presented as a sexual or escort service, and listings, messages or requests offering or asking for sexual services are not allowed and are removed.
- Performances are booked only for a verified partner venue that has confirmed the booking through an authorised person; no bookings to private addresses unless the owner and legal counsel decide otherwise.
- Every performer and host is a verified adult (age and identity) before any listing is visible.
- Sensitive locations and personal data (legal name, home address, phone, documents) are never shown publicly without consent; a professional appears under a stage/professional name.
- Member accounts, professional accounts, partner/venue accounts and staff accounts are distinct. A social profile is never turned into a professional listing, and a professional's bookings never appear on a social profile.
- Safety, blocking and reporting are available to everyone, on every plan.

## Account models

| Account | Who | Sees / does | Separation rule |
| --- | --- | --- | --- |
| Member (existing) | Individuals and couples of the club | Browses catalog, reserves, orders, pays, cancels, reviews, reports | Social profile unchanged; marketplace history is private to the member |
| Partner organisation | Venue, restaurant, bar, travel provider | Company data, payout details, contracts, commission terms | Own record with legal entity; never a social profile |
| Partner staff | Venue manager, reception, floor staff | Manage listings, availability, menus, reservations, orders, confirm performer bookings (authorised roles only) | Role inside one organisation; scoped to its venues |
| Professional | Host/hostess, artist/performer | Professional profile, availability/shifts, booking requests, contracts, earnings | Separate professional identity (stage name, own media, own verification); optional link to a private person record that is never public |
| TWO STRANGERS staff | Concierge, partner manager, verification, finance, moderation | Onboarding, verification, disputes, refunds, payouts, moderation | Extends the existing staff roles; every action audited |

One person may hold several accounts (e.g. member and professional) with one sign-in, but the identities stay separate in data, visibility and messaging.

## Catalog

- **Organisations → venues → spaces/tables**, with category, address visibility level (public area / exact address after confirmation / hidden), opening hours, house rules, age rules, media.
- **Offers**: travel package, table reservation, venue event, menu with sections/items/prices/allergens/age-restricted items, host service, show/performance, with partner-defined terms.
- **Professional profiles**: service type, languages, stage name, media approved by moderation, regions, price model, provider (TWO STRANGERS or a venue).
- Per-language texts (EN/DE/RO), currency EUR, publication states (draft / in review / published / paused), demo rows flagged and hidden outside the development preview like the rest of the app.

## Availability

- Venues: opening hours, capacity per time slot, tables/areas, blackout dates, lead times, deposit rules.
- Travel: departure dates, allotments, option deadlines from the provider.
- Professionals: shifts and availability calendar, maximum hours, travel radius, venue assignments, conflicts prevented by the system (no double booking).
- Holds: a short reservation hold during payment, released automatically.

## Reservations and orders

- One reservation model with types (table, event place, package, host service, performance) and clear states: requested → confirmed by partner → paid/deposit paid → fulfilled → completed, plus declined, cancelled by member, cancelled by partner, no-show.
- Orders and pre-orders of food and drinks attached to a reservation or placed on site; states: placed → accepted → prepared → served / cancelled; age-restricted items checked.
- Performer and host bookings need three confirmations: the professional, the venue's authorised person, and (where TWO STRANGERS provides the service) the concierge team.
- Cancellation windows, deposits and no-show fees are set per offer and shown before paying.

## Commission

- Configurable per partner, category and offer: percentage, fixed fee, affiliate/referral fee, minimum; effective dates and history; never hardcoded in screens.
- Each paid reservation records the commission that applied at that moment.

## Payments

- Builds on the payment records and states that exist today (initiated / succeeded / failed / cancelled / refunded) but as its own flow; the current membership and ticket checkout is not reshaped for it.
- Needs a marketplace-capable payment setup: split of the amount between partner and TWO STRANGERS, partner payouts, deposits, tips (if wanted), invoices and receipts from the right legal party (who is the seller differs for travel, food and services).
- Online payment itself is still not connected (Stripe not switched on; real payments stay blocked until the owner says so).

## Disputes and refunds

- Dispute case per reservation/order: reason, evidence from both sides, deadlines, decision by staff, outcome (full/partial refund, fee kept, payout withheld), all in the audit log.
- Refund rules per offer and per cause (member cancels, partner cancels, no-show, service not delivered); chargebacks from the payment provider linked to the case.

## Verification and moderation

- Partners: company documents, licence where the activity needs one (travel, alcohol, adult entertainment venue), authorised signatories, payout account check.
- Professionals: age and identity through an external provider (the same provider decision that is open for member verification), right to work where required, contract accepted; documents never stored in publicly reachable places.
- Listings and media reviewed before publication; prohibited content rules (no sexual services, no solicitation, no minors, no explicit media in listings).
- Reporting on every listing, booking, chat and person; safety incident process with an urgent path; suspension of accounts and listings; repeat-offender rules.
- Messaging between member and professional/venue only inside a booking context, moderated, without exchange of private contact data until a booking is confirmed (to be decided).

## Experience per role

- **Member**: browse and filter the catalog, see availability, reserve, pre-order, pay, digital confirmation, cancel within the rules, review, report; history under their account.
- **Venue staff**: dashboard for today, reservation calendar, table plan, menu editor, order queue, availability, performer/host requests to confirm, payouts and statements.
- **Professional**: profile, calendar and shifts, incoming requests, accept/decline, contract and booking details, check-in at the venue, earnings and invoices, safety button and reporting.
- **TWO STRANGERS concierge and staff**: partner and professional onboarding, verification queue, matching hosts to venues, disputes and refunds, commission settings, finance overview, moderation.

## iOS and Android

The general scope ships on both platforms together, in the shared phone app described in `roadmap-mobile.md`. The adult entertainment scope is excluded from both store builds by default (policy gate above).

## Decisions needed before development or publication

**Legal (professional advice required, per country of operation)**
1. Legal role of TWO STRANGERS in each line: intermediary/agent versus seller (package travel rules, travel agency licensing and insolvency protection, food and alcohol sales, staffing/labour leasing for hosts).
2. Adult entertainment (gated scope): a written local legal opinion on what is permitted per country and city, venue licences, performer age (18+ or higher), contract type, advertising restrictions, and the written boundary to prohibited sexual services.
3. Employment status of hosts and artists (employees, freelancers, agency workers), contracts, social contributions, insurance and liability.
4. Tax and invoicing: who invoices whom, VAT per service type and country, commission invoices, payout reporting duties of platforms.
5. Consumer rights: withdrawal, cancellation and refund terms, dispute resolution, price display.
6. Data protection: processing identity documents and sensitive data, retention periods, data-processing agreements with partners, a data protection impact assessment.
7. Platform duties for marketplaces: partner identification, notice-and-action for illegal content, transparency of ranking and commissions.
8. Terms for partners, professionals and members; safety and conduct policy.

**Operational**
9. Countries and cities for the first release, and which of the four lines starts first.
10. Commission and fee model, deposits, no-show fees, tips.
11. Payment provider setup for split payments and payouts; whether adult entertainment is accepted by the provider and by the banks.
12. Identity verification provider (shared with member verification).
13. Who runs the concierge, verification and safety teams, working hours and response times.
14. Whether host and artist services are open to all members or to selected plans, and whether bookings to anything other than partner venues are ever allowed.
15. App stores: by default the adult entertainment scope is out of both store builds (policy gate above). Changing that needs a compliance analysis, written confirmation from Google and from Apple, and the owner's recorded decision. The general scope still needs the normal store review.

## Order of work (after the web MVP, each step web first, then iOS and Android together)

1. Decisions above and written policies.
2. Account models and roles for partners, partner staff and professionals; verification flows.
3. Catalog and partner dashboard (venues, menus, offers), moderation of listings.
4. Availability and reservations for venues; then orders and pre-orders.
5. Marketplace payments, commission, payouts, cancellations, disputes and refunds (test mode first).
6. Travel packages with licensed providers.
7. Host/hostess services.
8. Adult entertainment bookings in partner venues: last, web only, and only after the local legal opinion and the payment-provider review; in the store apps only if the policy gate is lifted in writing by the store concerned.
