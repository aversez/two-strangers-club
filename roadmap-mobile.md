# TWO STRANGERS — mobile apps roadmap (iOS and Android)

Status: not started. Starts after the web MVP is closed (see `roadmap.md`). Both platforms are required and ship together; neither is optional.

## Approach (one recommendation)

- **One shared codebase for iOS and Android: Expo (React Native) with TypeScript.** One team, one release train, the same screens on both stores. No separate iOS project.
- **The same backend as the web app (Lovable Cloud).** Every rule already lives in database functions (`member_cards`, `book_event`, `start_conversation`, `payment_transition`, ...), so the phone app calls the same functions, sign-in and storage. No second API and no duplicated rules.
- **Shared code moved into a common folder before the app is started:** `src/domain/*` (types, catalogs), `src/lib/*` pure rules (matching, events, membership, account, social-text, push-content), `src/i18n/*` (EN/DE/RO) and `src/services/*` (they only need the database client passed in). Screens and navigation are written natively; nothing in `src/components` or `src/routes` is reused.
- Web stays the place for the Command Center and the events desk; the phone app is for members (the events desk check-in screen is the one staff screen worth adding, for camera scanning).

## Native functions needed

| Function | iOS | Android | Depends on |
| --- | --- | --- | --- |
| Sign in with Apple | Required by App Store rules as soon as Google sign-in is offered | Optional (web flow) | Apple Developer account (owner) |
| Sign in with Google | Native Google sign-in | Native Google sign-in | Google Cloud OAuth clients for both apps (owner) |
| Email sign-in, password reset | Same accounts as web | Same accounts as web | Deep links (below) |
| Push notifications | APNs through Firebase Cloud Messaging | Firebase Cloud Messaging | Firebase project (owner declined the connection on 7 Dec 2026; needed here). Server side (`dispatchPush`, `push-content`) is already built and unchanged |
| Photo and video upload | Photo library + camera permissions, compression before upload | Same | Existing private buckets (`profile-photos`, `post-media`, `chat-media`) and their folder rules |
| Voice messages | Microphone permission, AAC recording | Same | Existing `chat-media` rule; recorded format must play on web too |
| Deep links | Universal Links (`/experiences/:id`, `/messages?c=`, `/members/:id`, password reset, couple invite) | App Links, same paths | A custom domain for the club (none yet) and its association files |
| QR ticket scanning | Camera | Camera | Events desk check-in function (`admin_check_in`) already exists |
| Memberships | **In-app purchase (StoreKit)** — Apple does not allow outside payment for digital membership benefits bought in the app | **Google Play Billing**, same rule | Store products mirroring `membership_plans`; purchase receipts verified on the server and applied through `payment_transition` |
| Experience tickets and journeys | Real-world services: card payment (Stripe) is allowed in the app | Same | Web checkout connected first |
| Account deletion in the app | Required by both stores | Required | Already built on web (`deleteMyAccount`); reuse |
| Report and block on every member surface | Required for apps with user content | Required | Already built |
| Store review | Age rating 17+/18+, privacy "nutrition" labels, review account, content moderation description | Data safety form, content rating, review account | Reviewed legal texts, moderation contact |

## Decisions the owner must take before start

1. Apple Developer Program and Google Play Console accounts in the company's name.
2. Firebase project for push (also unlocks web push).
3. Whether membership prices in the stores equal web prices (stores keep a commission) — affects `membership_plans` (a store price per plan).
4. A custom domain (also needed for email and deep links).

## Order of work (after the web MVP)

1. **Prepare the shared code** — move domain, rules, translations and services into a common folder used by web and phone; no behaviour change on web. Add the phone app to this project (not a second project).
2. **Foundation** — navigation (bottom tabs as on mobile web: Home, Discover, Experiences, Messages, Profile), design tokens, EN/DE/RO, sign-in with email + Google + Apple, onboarding.
3. **Core member flows** — profile and privacy, discovery, introductions, connections, blocking and reporting.
4. **Social** — feed, comments, messages with live updates, photo/video/voice upload.
5. **Push notifications and deep links** — both platforms in the same step.
6. **Experiences** — list, booking, QR ticket, check-in scanner for the events team.
7. **Memberships** — store products, purchase, restore, server verification, plan changes; ticket payments by card.
8. **Account** — data export, account deletion, consent history.
9. **Store readiness** — test builds (TestFlight and Play internal testing) with the same test group, store listings in EN/DE/RO, review accounts, privacy forms; submit both on the same day.

Each step is done on iOS and Android before the next one starts.
