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

## Open
- Phone sign-in / phone verification: needs an SMS provider decision
- Apple sign-in: needs the owner's Apple Developer credentials
- Identity + photo verification: needs an external provider choice
- Account deletion and personal data export (GDPR) — build before public launch
- Consent history table
- Email delivery of notifications: waits until the owner has a domain (none yet, answered 7 Dec 2026)
- Push notifications: built (device switch on the Notifications page, delivery after each action); switched off until the owner connects a Firebase project — connection was declined on 7 Dec 2026, never tested end to end
- Event chats: build with Experiences (Phase 3), reusing group conversations
- Community extras: home-page highlights
- Legal texts: need professional legal content
- Phase 3: experiences, bookings, QR tickets, membership plans (admin-editable), Stripe, Stranger Points ledger, wallet
- Phase 4: journeys, memories + media consent, partner privileges + partner dashboard, analytics
- Phase 5: accessibility pass, performance, permission tests per role, translation review by native speakers
