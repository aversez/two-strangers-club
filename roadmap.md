# TWO STRANGERS — product and launch roadmap

**Status: in development; not ready to launch.** Last reviewed: 7 Dec 2026. Web remains the first release. iOS and Android are planned together after the web MVP.

## Working product

A premium social club for adults and couples to discover people, events and real experiences. Privacy, blocking, reporting and moderation are equal for every membership tier. Local introductions are voluntary and require an explicit opt-in; no background location tracking.

## Delivered in the current web app

### Core membership and social
- EN/DE/RO web app, sign-in, adult onboarding for individuals and couples, member profiles with field-level visibility.
- Discovery, introductions, connections, block/report, feed, comments, private and group messaging, reactions, notifications, voice and video posts.
- Existing Command Center for member status, roles, verification queue, reports, settings, memberships, payments, concierge and audit history.
- Existing event flow: listings, reservations, waitlists, tickets, event desk, timed self check-in by event code/QR, and voluntary place check-in with opt-in local invitations.
- Membership plan editor, member plan view, entitlement checks, payment records and account data export/deletion flows.
- Existing “For You” page and baseline recommendation logic.

### Last reported checks
The latest Lovable report said the TypeScript check and 59 tests passed. A successful full production build and a fresh browser verification of the current Git branch have not been independently confirmed. The Lovable workspace reported that it was out of credits.

## Implemented partially — must finish before launch

### Structured interests and recommendations
Migration 0020 adds structured activities, experience categories, travel destinations and periods, field visibility, local-invitation opt-in, dismissals and bilateral eligibility filtering. The latest handoff reports that member-facing forms/actions, use of these new fields in AI Gateway ranking, Discover/Experiences placements, fallback messaging and browser verification remain incomplete. Keep the existing safe candidate filtering; never send private messages, IDs, biometrics, orientation, exact coordinates or unnecessary personal data to AI.

### Membership prices and real benefits
Accepted monthly launch prices:
- Individual: Essential €0, Plus €19.90, Premium €49.90, Black €99.90.
- Couple: Essential €0, Plus €31.84, Premium €79.84, Black €159.84. Each paid couple price is 20% below two equivalent individual subscriptions; benefits apply to both linked and verified partners.

The individual prices are in the database. Couple Plus, Premium and Black are currently inactive at €0 with empty entitlements. Update them only after the rights and checkout path are ready. AI refresh allowance per member per rolling 24 hours: Essential 1, Plus 3, Premium 10, Black 30. Each request returns a cached batch; couple allowances are per person, not pooled. These per-plan AI limits are not configured yet.

Benefits must be permissions the app actually enforces:
- Plus: extended discovery and advanced filters.
- Premium: compatibility insights, booking priority, and discounts only on experiences with a configured discount.
- Black: early access, concierge requests and published exclusive experiences; highest available priority and local spontaneous invitations only from explicitly opted-in members.
- All plans keep the same safety and privacy controls. Stranger Points remain off until separately specified.

Remove or correct plan copy that promises points, photos, videos, travel deals or other benefits that are not implemented and configured.

### Release blockers
- Finish and verify the structured recommendation flows and AI Gateway integration.
- Align plan descriptions, prices, limits and entitlements. The Lovable workspace's Stripe connector is enabled, but the app still has `ONLINE_PAYMENT_AVAILABLE = false`; no member checkout is available yet. Keep checkout disabled until test-mode integration and isolated payment-flow tests are complete. Never enable live payments without the owner's instruction.
- Extend the internal Command Center to cover members/couples, partners/businesses, events, reservations, check-ins, subscriptions/payments, content and relevant actions, with search, filters, role-based access and an audit log. Minimize sensitive data and log access to sensitive records.
- Update the partner marketplace roadmap as a separate non-adult scope: travel, restaurants, bars/venues, menus, reservations/orders and hospitality host/hostess services.
- Define media infrastructure before promising profile Shorts or live video. Future flow: select/share or record from phone, preview, then draft, short/feed/profile post or explicit live start/stop. Drive and first-party hosting are later phases.
- Identity verification with ID photo plus selfie/live video is future work: consent, data minimization, encryption, restricted manual review when doubtful, retention/deletion rules and legal/provider review. Never send identity or biometric material to AI.
- Create isolated test data before any mutative end-to-end testing; never use the shared live database for test writes.
- Complete accessibility, performance, native-language review, role-permission review and professional legal review before launch.

## Web-first sequence
1. Restore a verified build and preview.
2. Finish recommendations and tier configuration.
3. Finish the Command Center operations views and audit protections.
4. Choose video storage/live infrastructure; implement and test the member media flow only after selection.
5. Connect Stripe in test mode, complete isolated checkout/refund/webhook tests, then review live-payment readiness separately.
6. Close privacy, moderation, legal, accessibility and performance blockers.
7. Prepare iOS and Android together from one Expo React Native codebase using the same backend.

## Later marketplace
Travel brokerage, restaurant/bar/venue discovery, menus, reservations, food/drink orders, hospitality hosts/hostesses and configurable partner commissions are a separate future module. No stripper or adult-performer rental or booking service is part of the product. See `roadmap-marketplace.md`.
