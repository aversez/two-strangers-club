# TWO STRANGERS — roadmap

## Done (Phase 1 — core platform)
- Design system, wordmark, light/dark, EN/DE/RO translations, installable app (manifest only)
- Landing page, legal template pages
- Sign-up / sign-in (email + Google), password reset
- Onboarding (individual / couple with invite code, 18+ rule, consents)
- Profiles with per-field visibility, private photo upload
- Discovery with explainable matching, like / save / hide, block, report
- Connection requests (introduction, ask-first, accept / decline / ignore / withdraw, daily limit, cool-down)
- Dashboard, Command Center (members, status, roles, verification queue, reports, settings, audit log)
- 24 flagged demo members

## Done (Phase 2 — social)
- Community feed: posts (thought, question, story, travel plan, invitation, poll, photo), reactions, comments + replies, saved posts, 8 spaces, visibility (members / connections), daily post limit
- Private 1:1 messages: live delivery, read receipts, typing hint, per-minute limit, photos, reactions
- Message requests from non-connections (one first message, accept / decline, per-member opt-out, daily limit)
- In-app notifications with per-type preferences, bell with recent-alerts panel on every page
- Moderation: report posts / comments / messages, remove + restore content, moderator role, action log
- Voice messages; group chats between connections (create, add members, leave)
- Video posts, mentions of connections in posts and comments, follow + Following feed filter

## Done (Phase 3 — experiences, first part)
- Experiences list and pages, 12 flagged demo events with covers
- Book instantly, apply for approval, waiting list with automatic move-up, cancel; couples take two places; couples-only / individuals-only events
- Digital ticket with QR code; exact address only with a confirmed place
- Events desk (event managers + admins): create / edit / cancel events, decide on requests, mark payment received, check-in by ticket code; audit log
- Booking alerts in the inbox and bell, with their own preference switch

- Membership: plans for individuals and couples (Essential, Plus, Premium, Black) editable in the Command Center in three languages; Membership page with the member's plan and all plans, monthly / yearly; the team can give a member a plan without payment (with optional end date); audit log

## Done (launch preparation, 7 Dec 2026)
Shown and checked read-only in the browser on desktop and phone (all 15 signed-in pages open, no errors):
- Plans show the initial proposals from the owner's brief, editable in the Command Center and not final: Essential free, Plus €19.90, Premium €49.90, Black €99.90 per month. No other price exists: the three paid couple plans are drafts ("monthly price missing") and cannot be offered; no yearly prices, no monthly points
- Membership page: current plan, the limits the plan sets today, payment history, "further plans in preparation" note for couples
- Command Center: plan states (offered / draft / hidden), per-plan daily limits, Payments tab with the remaining steps for online payment, versions of the legal texts
- Profile > Account: consent history with versions, "Prepare my data", "Delete my account" dialog

Built, covered by automated tests of the rules (42 pass), but NOT exercised end to end, because the preview shares the live database and the owner allows data-changing checks only on isolated test data:
- Payment records with the states initiated / succeeded / failed / cancelled / refunded for plans and paid bookings (a paid booking opens its payment by itself; paid confirms the place, refund frees it); no double settlement, repeated provider messages ignored
- Plan from a recorded payment (monthly / yearly period), change of plan by a new payment, member stops / resumes their plan, alert to the member, audit log
- Per-plan daily limits for introductions and message requests applied by the database
- Personal data export file, account deletion (files, sign-in account, bookings, plan; payment records kept without the name), acceptance of a new version of a legal text
- One partial run before the stop confirmed in the browser: a draft plan cannot be switched to "offered" without a price, and a complete new plan can be created (the test plan was removed again)

## Done (launch safety, 7 Dec 2026, later)
Checked read-only as the owner (no rows changed; the one database change replaced rules, not data):
- Demo content: members, posts, comments, events, introductions, connections, conversations and alerts flagged as demo are shown only when the "Demo content" switch is on AND the app is opened in the development preview. Published site, custom domain and requests without a browser address (future phone apps, server code) never get them; a missing switch counts as off. Verified with the same signed-in account from four addresses: preview 12 demo events / 18 demo members / 12 demo posts, every other address 0. Command Center > Settings states whether demo content is shown at the current address. Team lists in the Command Center keep demo rows, labelled
- "Delete my account" on the application page (before onboarding is finished), same typed confirmation as on Profile > Account. Verified by showing the application page to the owner account with the "finished" answer stubbed in the browser: the dialog opens and the final button stays disabled until the word is typed. The deletion itself was not run (it would change live data); the database rule behind it does not ask for a finished application

## Done (7 Dec 2026) — "For you" suggestions
- "For you" page (menu, phone "More"): the member's profile interests, two note fields (interests now, plans), consent to AI processing, delete notes
- Free suggestions without AI, always shown until AI suggestions exist: experiences ranked by the profile choices (with the reason) and members by the existing match; only experiences the member can still join and members not yet connected
- AI suggestions through the AI Gateway: notes compared by meaning with the same candidates, one-sentence reasons in the member's language; other members are sent only as catalogue choices + city (no name, photo, age, story)
- Daily limit of AI requests per member, per membership plan (plan editor) with a club-wide value (Command Center > Settings); a failed AI request is not counted; switch to turn AI suggestions off
- Notes and request history are in the personal data export and removed with the account
- Checked: 50 automated tests pass (8 new for these rules); the AI calls ran with invented sample text; the page was opened read-only as the owner on desktop and phone (form, "1 of 1 left", 4 experiences, 6 members, Command Center rows). NOT run end to end with a real member's notes (would write to live data): save notes, AI request, limit reached, delete notes

## Done (11 Dec 2026) — interests and plans for suggestions
- Optional "Interests and plans" form on Profile, in onboarding and on For you: activities, kinds of experiences, trips and places with an approximate period, open to local invitations; each group has its own visibility (private by default) and a clear button; delete all
- Suggestions use them: standard suggestions (free, always labelled "standard") and the AI request both take only members the database allows (both sides eligible and visible to each other, no block or report) and experiences still open; the AI service gets the member's own plans and, of others, only catalogue choices they made visible
- "Why this is suggested" on every suggestion; Hide and Not interested (for experiences also "this kind"), with a way to bring removed suggestions back; suggestions also appear on Discover and Experiences
- Local invitations section on For you only for members who switched it on; invitations themselves stay on Members nearby
- Checked: type check, 67 tests, pages opened read-only in the preview on desktop and phone width. Not checked (needs the isolated test copy): saving the form, hide / not interested, a real AI request with the new fields

## Open
- Isolated test copy of the app (a draft with its own database) to run the data-changing checks listed above; owner rule: such checks never run against live data
- Online payment (real payments stay blocked until Stripe is set up and the owner says so): Stripe must be switched on from the Lovable editor chat (starts in test mode); then connect checkout to the existing payment records, test purchase / failure / refund in test mode, billing portal, invoices, promo codes. Live mode only on the owner's instruction
- AI suggestion requests per day are set per plan (Essential 1, Plus 3, Premium 10, Black 30; editable in the Command Center)
- Owner decisions: yearly prices; monthly Stranger Points per plan; how points are earned and spent (wallet and paying with points wait for this); whether a plan change mid-period is charged in part; who refunds and when
- Plan benefits are tied to permissions in the database (extended discovery and advanced filters, compatibility insights, priority booking, discounts where an experience has one configured, early access, exclusive experiences, concierge requests) and the AI allowance is set per plan. Not exercised with real bookings yet: needs the isolated test copy
- Partner commissions and promoted placements (Command Center screens, audit log): part of the future Marketplace phase, no values set
- A new version of a legal text is offered for acceptance on Profile > Account but does not block the app
- Code formatting: the format check reports line-length differences across the whole codebase (no real code errors); one formatting pass in a separate change
- Phone sign-in / phone verification: needs an SMS provider decision
- Apple sign-in: needs the owner's Apple Developer credentials
- Identity + photo verification: needs an external provider choice
- Email infrastructure (13 Dec 2026): `twostrangers.club` is connected; branded authentication emails and the managed app-email template system are built. DNS verification is still pending, so delivery is not active yet; monitor More → Emails. Feature-specific notification triggers and app-email templates remain to be wired.
- Push notifications: built, switched off until the owner connects a Firebase project (declined on 7 Dec 2026), never tested end to end
- Community extras: home-page highlights
- Before publishing: decide whether the "Demo content" switch stays on for the development preview (the published site hides demo content either way); the owner account still has 2 demo connections and 2 demo conversations, visible only in the preview
- Legal texts: drafts; need professional legal content before launch
- Experiences extras: event group chats, reviews after attending, cover image upload, camera scanning of ticket QR codes, invitation-only events, public preview on the landing page
- Phase 4: journeys, memories + media consent, partner privileges + partner dashboard, analytics
- Phase 5: accessibility pass, performance, permission tests per role (need test accounts on isolated data), translation review by native speakers
- Mobile apps (iOS and Android together): see `roadmap-mobile.md`; starts after the web MVP

## Future phase (Phase 6) — Marketplace & Concierge
Documented only, not started; full description and decision list in `roadmap-marketplace.md`. The web MVP above stays the priority, and the current schema and checkout are not changed for it.
- A separate module (not the social feed, not memberships): brokering and booking of travel packages, restaurants, bars and other partner venues with configurable commission/affiliation; venue listings, availability, reservations and events; visible menus with orders and pre-orders; host/hostess services by TWO STRANGERS or by the venue; voluntary check-in and optional invitations to members nearby at bars, restaurants, events and other places
- Out of scope for good (owner decision, 7 Dec 2026): booking or "renting" of striptease / adult entertainment performers
- Revenue (owner clarification, 11 Dec 2026): two separate streams, each configured in the Command Center with an audit log — memberships (prices, limits per plan) and partner commissions on reservations/orders. Member data is never sold. No commission value or commercial limit is set without the owner's confirmation
- Organic suggestions use declared interests/plans, the member's published content, the available catalog, eligible profiles/filters and consent settings; never private messages. Promoted or paid partner content does not exist; if added later it is labelled "Promoted", kept apart from organic matches, and can never override blocks, preferences or safety
- Separate accounts for members, professionals, partners/venues and staff; no public exposure of sensitive locations or personal data without consent
- To design before building: account models and catalog, reservations, availability, commission, payments, disputes/refunds, moderation/verification, experience per role, iOS + Android together
- Blocked until decided: legal questions (role as intermediary or seller, travel licensing, status of hosts, tax and invoicing, consumer and data-protection rules) and operational questions (countries, commission model, payment provider for split payments, verification provider, concierge and safety teams)

## Checked 11 Dec 2026 (evening)

- Read-only tour of every member page, the Command Center and the events desk at desktop and phone width: all open, no sideways scrolling, no data written.
- Fixed: the Check-in page asked for an experience with no id on every visit (failed request in the background).
- Still not exercised, because they change data and no isolated test copy of the database exists: booking with a discount or early access, self check-in with a venue code, starting a check-in, sending a nearby invitation, a concierge request, the daily AI limit per plan.
- Stripe test mode: not connected. It can only be switched on from the Lovable editor chat, where the owner fills in the secure form.

## AI update limits (11 Dec 2026, owner-approved)

- Individual plans: Essential 1, Plus 3, Premium 10, Black 30 AI updates per member per rolling 24 hours (set in the database, editable in the Command Center).
- Done: only a successful, saved update counts; "For you" shows used / limit, the plan, and when the next update frees up.
- Not exercised on live data: an actual AI update and reaching the limit (needs the isolated test copy).

## First release increment (11 Dec 2026, 18:30 UTC, owner decision)

- Done, migration 0021 applied: all eight plans carry AI updates per day 1 / 3 / 10 / 30; couple plans are on at EUR 0 / 15.92 / 39.92 / 79.92 per month per couple with the same working rights as the individual tier; benefit texts in EN/DE/RO list only what works today.
- Done: each plan card and the Command Center plan list show the AI updates per day.
- Open, owner decision: a couple shares one AI allowance today (the couple acts as one profile). Counting per partner needs a database change.
- Open, blocked: Stripe sandbox Checkout, webhook and billing portal. No Stripe connection exists in this project; it has to be switched on from the Lovable editor chat (secure form). No payment code is written before that; buy buttons stay off.
- Open: `discovery.base_result_limit` is 0, so "Extended discovery" shows as "needs setup" on every paid plan until the owner sets the number.
- Note: the project now has a published address (verified-strangers-club.lovable.app). It was not published from these work sessions.
