# TWO STRANGERS — release audit and decision register
**13 December 2026 | REVIEW / NO-GO | not an approved legal opinion**

## Evidence and cost
- Lovable Verified Strangers Club, project 3c96521d-9dd8-49a8-97c9-c298670c08e5. Published flag is true, audience public; it does not identify which SHA is deployed. Last observed main SHA b038cf97ea2faa24fd8a396f015cf8d0dec12e04. The last agent turn is needs_attention/out_of_credits even after the reported top-up; current remaining balance not returned.
- Credit report Dec 1–13: 236.204003301 total (231.71617647 build, 4.487826831 runtime). Dec 12: 0 build, 2.196923294 runtime. Build charges principally Dec 7 (197.31617647), Dec 11 (30.8), Dec 13 (3.6 as of observation). No evidence that a specific person initiated each charge or a change to pricing.
- Work on GitHub branch and pull requests, batch changes, use CI; Lovable agent only when necessary for Cloud-native configuration. Monitor build/run separately; no agent invocation or publish in this audit.
- 393 files observed, including web app (TanStack Start, React, TypeScript, Bun/Vite), Supabase-generated client, 23 numbered SQL migrations (0000–0022), PWA manifest, web push worker. No iOS/Android source package, app signing or store publishing pipeline observed.
- Supabase project tgbpfdyrqfqzusstbfiz is not in the connected Supabase project list. No direct production DB/RLS inspection or real-user testing possible. Repository migration policies are not proof of actual production state.
- Stripe connector lists only Aversez UG live and TEMEI test, not Two Strangers UG. Main stripe-status expects Aversez's account; ONLINE_PAYMENT_AVAILABLE=false. No checkout/webhook verification or transaction performed. Correct legal merchant and provider acceptance are prerequisites.
- Previous draft PR #2 (release/mobile-tv-audio-20261212) remains open, not merged: audio preview/retry, TV prep/fullscreen work, profile progress and gift sandbox catalog. Rebase/cherry-pick selectively against main, not a blind merge: subsequent main changes overlap game component.
- Latest main changes include inline game recipient, visible busy connections, playlist fixes, ChatGamePanel, chat-game state/server and tests. UI behavior and physical devices not verified. No GitHub status/workflow observed for prior main SHA.

## Status register
| Area | Evidence | Release status / action |
|---|---|---|
| Accounts & verified members | Auth middleware, onboarding DOB, verification requests, staff approval | P0 independent age assurance; no verified ID/liveness provider; protect staff with MFA |
| Profiles & couples | Discovery/visibility, photos, interests, couple entity | P0 individual identity for each participant and consent; optional sensitive fields only after DPIA |
| Discovery & AI | Recommendation entitlement, consent, daily limit, fallback rules | P1 test data disclosure, revocation, provider contracts, bias and cost; no sensitive inference |
| Chat | Direct/group, media, signed URLs, push, block/report | P0 RLS cross-account tests, audio devices, moderation & account deletion |
| Chat games | ChatGamePanel, server CAS, shared text state, 3s active polling | P0 test simultaneous updates and individual identities; TTL purge, own-data export and erasure; no E2EE claim |
| Playlist/TV | Local player, timers, review, imported links | P0 remove disallowed explicit media capability for release; verify exact approved URLs, autoplay failure, safe stop |
| Events & travel | Booking, events desk, QR/check-in, presence, concierge | P1 verified event merchant/role, refund/cancellation, travel law before travel sales; precise location opt-in |
| Membership & gifts | Plan/entitlement models, no online payments | P0 correct merchant, signed webhooks, idempotency, billing and refunds; digital gifts sandbox catalog only, no redemption |
| Admin | Team, moderation, infra, production monitor | P0 RBAC/MFA, log redaction, incident response, audit retention |
| Legal | 9 route slugs previously generic placeholders; consent version draft-1 | P0 drafted German content in this branch; verify entity, providers, workflows, review translations, then version and re-consent as needed |
| Accessibility | Responsive React UI & some ARIA | P1 screen readers, contrast, keyboard, 44/48 touch targets, text scaling, BFSG applicability |
| Native | PWA only | P1 Expo/React Native clients with same backend, TestFlight/Play testing |
| QA | Vitest files; no observed passing CI | P0 tests, typecheck, build, e2e and physical device checks |

## Security findings and required evidence
- Auth JWT verification present; audit revocation, expired/replayed tokens, OAuth callbacks, recovery, rate limiting, MFA and session storage. Test IDOR across users and admin roles, not just UI visibility.
- platform_settings has member-key allowlist in 0015; later migrations may replace it. Verify effective policies, grants, RPC security definer and storage buckets. Service role must stay server-only. Repository .env has public/project config only by inspected names and common secret-pattern check; full secret scan/history and dependency scans still required.
- Chat game payloads stored in platform_settings encrypted server-side with key derived from service role. This is not end-to-end encryption. Key rotation, dedicated key management, backup/restore and retention need design. The existing expires field merely hid expired data; this branch deletes expired payload on authenticated read. Scheduled sweep and deletion/export integration remain required.
- Couple model uses my_entity_id as shared primary profile; do not treat two accounts sharing that identity as two independent consents. Native and web must keep individual account IDs for games, safety actions and approvals even if social entity is shared.
- Existing GDPR export uses export_my_data plus meetings. Chat-game encrypted storage and Brief/referral stores need complete data-subject export and deletion mapping. Retention for other participants, legal holds, storage/backups and payment records must be explicitly defined. Do not delete all group content indiscriminately.
- UGC can be reported/blocked; test moderator action and response; implement public illegal-content notice, reasoned decisions, applicable appeal, child safety contact/reporting and privacy-preserving evidence retention.
- Sensitive personal data: do not infer orientation or sex life; separate explicit optional consent, withdrawal and purge; data minimization; no sensitive profile data sent to AI. DPIA before high-risk processing, check DPO applicability; DPA/vendor/transfer register, incident procedure (GDPR 33/34) and auditable recovery.
- User-supplied media URLs require provider allowlist and moderation; arbitrary direct URL embeds, explicit video imports, nonconsensual intimate material, trafficking and compensated sexual arrangements are not acceptable in public store product. Remove explicit video integration as genuine product change, not hidden review-only feature. Provider acceptance and actual functionality matter. No age rating cures prohibited content. No paid gifts linked to dates or sexual actions. No real-money gambling.
- No vulnerability assessment or penetration test can be certified from source sampling. Staging with synthetic users required before rollout.

## Legal release dossier
German drafts are in src/domain/legal-draft.de.ts; legal route renders nine documents with an unapproved warning. Intended entity name Two Strangers UG (haftungsbeschränkt), subject to registration; do not present it as existing if formation is not complete. Confirm actual operator until transfer. No invented address, director, HRB, VAT, contact, supervisory authority, merchant or provider information.
Legal sign-off required for terms, privacy, imprint, community guidelines/child safety and DSA, subscription/digital gifts, withdrawal/refunds, events/travel, media consent and cookie/SDK disclosure. German working language now; reviewed Romanian and English translations before serving these audiences.
Implementation requirements:
1. DDG §5 legal identity/contact details, VSBG applicability, DSA contact points, accessible public notice/reporting. Do not add obsolete EU ODR link. Define scope/exemptions by platform size and actual services.
2. GDPR Art 5/6/9/12–22/25/28/30/32–35; data register, lawful basis per purpose, retention/deletion, consent ledger versioning; privacy notice is acknowledgement not blanket permission; processors, transfer basis and DPO assessment. Register data subject requests and verify identity without disproportionate additional data.
3. BGB §§312d/j/k, 355/356/356a, 327 ff., EGBGB Art 246a: precontract disclosures, total price and duration, payment-obligation button, durable receipt, cancellation button with confirmation (web), separate withdrawal function (where applicable from June 2026), differentiated refunds, remedies and security updates.
4. TDDDG §25 device access: consent manager before nonessential trackers/embeds, withdrawal equally easy, inventory.
5. JMStV age assurance/content, DSA notice/action and platform obligations, image consent KUG/GDPR. If platform is service with commercial third-party offers, assess marketplace, tax, consumer and travel duties.
6. BFSG accessibility scope and microenterprise exemption check, not presumed; provide accessible UX regardless. AI Act role and transparency analysis where relevant; check TKG/TDDDG communications requirements.
7. App Store and Google Play policies: report/block/filter/moderation, child safety published standards, support, in-app account deletion and web deletion route for Play, age restriction in console, truthful data safety and Apple privacy labels. No prohibited content or review-only gating; offer demo reviewers synthetic accounts.
8. Payment/merchant approval: only verified provider/legal entity; do not use Aversez account on behalf of unverified new company. No online payment until tests and legal gates pass.

## One product, one backend, native distribution
Recommendation: keep TanStack Start web/PWA, create a React Native + Expo mobile app for iOS and Android in same monorepo. Share pure TypeScript domain/types/validation, UI tokens, API contract and i18n; React DOM components are not native components. Alternative Capacitor can reuse more web UI but a remote SSR wrapper is not a robust production strategy, especially App Store 4.2 and dating 4.3. If evaluating, build bundled client assets plus native functions, not remote website only.
Backend: single authenticated API/Supabase Auth, one authoritative data model; separate dev/staging/prod; versioned endpoints for games, chat, identity, billing and moderation; do not expose service keys. Synchronize via Supabase Realtime or authorized push/invalidations; reconnect snapshot + revision; offline drafts, idempotent retry; use account-level participant ID. APNs/FCM via native notifications; deep links, camera/mic permissions, secure OS token storage. TV is a separate read-only session display with short-lived pairing and participant control, no public content exposure. Native app updates via store signed builds; no remotely enabled functionality to bypass review.
Payments: web Stripe after approved onboarding; iOS StoreKit 2 and Android Play Billing for digital features/gifts (unless specifically approved regional alternative program), server-side receipt verification, store notification and entitlement mapping; physical services outside app may use permitted external payment. Restore purchases, cancellation/refunds, no double entitlement, merchant of record disclosure. RevenueCat optional, evaluate processor/privacy/cost before adopting.
Distribution: company developer enrollment, D-U-N-S, domain, legal address, authorized representative; Apple $99/year and Google $25 one-time standard (local currency may vary). TestFlight internal then external, Google Play internal/closed, staged rollout. Store data disclosures, age rating, trader details EU, support/privacy/deletion URLs, screenshots, accessible onboarding, reviewer demo, no placeholder. Submit only after evidence gates. Start Germany, then additional markets after localization and compliance check.

## Release milestones (estimates are planning only; no background commitment)
- Gate A: legal operator, vendor access, content scope, database and CI access, payments frozen; draft legal review and security work.
- Gate B: stable web beta: build, test, rebase earlier PR, audio/playlist/friend/TV/chat, individual consent, moderation, deletion and retention; full test matrix.
- Gate C: native foundations: API contracts, Expo shell, auth/navigation/deep links, push, profile, chat, games, events and native accessibility. Store billing only after approvals.
- Gate D: dual-platform QA, privacy declarations, signed builds, reviewer accounts, submission, staged rollout and monitoring. No promise of approval or exact launch date.
- Go/no-go: no open critical/high risk, actual cross-account authorization verified, passing CI and E2E, legal operator verified and documents approved, payments & refunds reconciled, deletion and incident response tested, app store rules fulfilled.

## Changes staged today
- German legal drafts and route rendering in review branch, deliberately not final or published.
- Explicit expected Stripe account setting; payments remain disabled.
- Idle chat poll reduced (60s closed, 15s open, 3s active; background disabled).
- Opportunistic expired chat game payload cleanup; scheduled purge and complete data rights pending.
- GitHub CI definition for locked install, tests, typecheck and production build. Passing results not assumed.
- No legal registration, live database, production merchant, existing user data or live published app changed.

## Primary references (checked 13 Dec 2026)
https://docs.lovable.dev/tips-tricks/chatgpt-app
https://developer.apple.com/app-store/review/guidelines/
https://developer.apple.com/programs/enroll/
https://support.google.com/googleplay/android-developer/answer/9876937
https://support.google.com/googleplay/android-developer/answer/9878810
https://support.google.com/googleplay/android-developer/answer/16302250
https://support.google.com/googleplay/android-developer/answer/9858738
https://support.google.com/googleplay/android-developer/answer/9878809
https://support.google.com/googleplay/android-developer/answer/6112435
https://docs.expo.dev/build/introduction/
https://stripe.com/legal/restricted-businesses
https://www.gesetze-im-internet.de/ddg/__5.html
https://www.gesetze-im-internet.de/gmbhg/__5a.html
https://eur-lex.europa.eu/eli/reg/2016/679/oj
https://eur-lex.europa.eu/eli/reg/2022/2065
https://www.gesetze-im-internet.de/bgb/__312j.html
https://www.gesetze-im-internet.de/bgb/__312k.html
https://www.gesetze-im-internet.de/bgb/__356a.html
https://www.gesetze-im-internet.de/bgbeg/art_246a__1.html
https://www.gesetze-im-internet.de/ttdsg/__25.html
https://www.gesetze-im-internet.de/vsbg/__36.html
https://www.gesetze-im-internet.de/bfsg/__3.html
https://www.die-medienanstalten.de/service/rechtsgrundlagen/jugendmedienschutz-staatsvertrag/


## Product decision — 13 December 2026 (supersedes earlier operator and scope assumptions)
- User confirmed AVERSEZ UG (haftungsbeschränkt) as intended operating company, rather than a new Two Strangers UG. The Aversez website and public register mirrors show conflicting addresses; confirm a current official extract and service address before releasing documents. Verify corporate scope and payment provider approval specifically for adult dating. Do not enable payments merely because an Aversez live Stripe account exists.
- User explicitly confirmed dating and matchmaking are core features. Keep the existing dating intention, compatible-member recommendations, singles events, couple profiles and non-explicit romance games. Keep adults-only registration. Declare Dating and Relationships honestly; Apple announces a minimum 18+ rating from November 16, 2026 (https://developer.apple.com/news/?id=yxkh08us); Google Play restricts minor access for core dating (https://support.google.com/googleplay/android-developer/answer/16302250).
- Stage real removal of explicit-source functionality across parser, editor, playback and server fetch; reject explicit-provider IDs in new invitation schema. Keep legacy stored proposal shape so old invitations can be closed, not played via that provider. Restrict new external video links to YouTube; local M3U/TXT can carry YouTube links; private local clips still exist. YouTube links and user uploads are not inherently safe: implement moderation/approved catalog, age and copyright checks before commercial release. AI scenario prompt prohibits explicit content and paid intimacy; prompt alone is not moderation.
- No changes to main, existing user profiles or live payment configuration in this follow-up. Tests added/updated, not executed or certified.

## Address confirmation — 13 December 2026
The user confirmed Frankfurter Straße 44, 63303 Dreieich, Germany as the correct Aversez UG business address. The legal draft uses that address consistently via the shared operator object. Reconcile any outdated company website details separately; remaining legal review and production release gates still apply.

## Trust presentation and curated game library
- Public home copy and navigation now explicitly describe adult dating, compatibility, consent, values, practical safety, membership review and the actual Aversez operator. Distinguish planned safeguards from currently implemented controls; no certification or E2EE promise.
- Eight editorial scenarios with five original rounds each in RO/DE/EN. Configuration: supported situation, category, participant count, pace and 3–5 rounds. Duration = per-round fixed time plus time per participant, scaled by pace and rounded up to 15 seconds (minimum 30 seconds). Estimates exclude review and breaks. No paid AI calls; older scenario generation endpoint disabled pending moderation. AI matchmaking remains.
- Brief game editor uses the proposed per-round timers and preserves approval/review. Chat scenarios store optional advisory seconds, never impose a forced answer deadline. All participants must approve a resume after pausing; reporting controls target participants using the existing member-report flow. Neither control is a replacement for full moderation and individual couple consent enforcement.
- Manual text and media still require policy enforcement, actual moderation and device testing; no claim that content filtering or age assurance is complete. Native apps and production database unchanged. All changes remain in draft PR #3.
