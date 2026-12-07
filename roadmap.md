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

## Open
- Phone sign-in / phone verification: needs an SMS provider decision
- Apple sign-in: needs the owner's Apple Developer credentials
- Identity + photo verification: needs an external provider choice
- Account deletion and personal data export (GDPR) — build before public launch
- Consent history table
- Email delivery of notifications: waits until the owner has a domain (none yet, answered 7 Dec 2026)
- Push notifications: built (device switch on the Notifications page, delivery after each action); switched off until the owner connects a Firebase project — connection was declined on 7 Dec 2026, never tested end to end
- Community extras: home-page highlights
- Legal texts: need professional legal content
- Online payment (memberships and paid bookings): owner answered "not yet" to enabling Stripe on 7 Dec 2026; buy buttons show "Not available yet", paid bookings wait for the events team to mark payment received. After payment: upgrade / downgrade / cancel, promo codes, invoices, billing portal
- Membership follow-ups: plan benefits are descriptive only (no limit, discount or access is tied to a plan yet); alert to the member when the team changes their plan; couple prices, yearly prices and monthly points are placeholders to confirm with the owner
- Phase 3 remaining: Stranger Points ledger, wallet, paying with points
- Experiences extras: event group chats (reuse group conversations), reviews after attending, cover image upload (currently a link), camera scanning of ticket QR codes (code is typed or read by a handheld scanner), visibility per membership tier / invitation only, public preview on the landing page, refunds
- Phase 4: journeys, memories + media consent, partner privileges + partner dashboard, analytics
- Phase 5: accessibility pass, performance, permission tests per role, translation review by native speakers
