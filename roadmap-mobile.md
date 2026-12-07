# TWO STRANGERS — iOS and Android roadmap

**Status: not started.** Begin after the web MVP is stable. iOS and Android ship together, from one shared codebase and with the same backend.

## Architecture

- Expo / React Native with TypeScript for both stores.
- Reuse the web app's Lovable Cloud backend, authentication, database rules and storage; do not duplicate safety or booking rules in the phone app.
- Move reusable domain types, pure business rules, translations and service functions into a shared package before starting native screens.
- Keep the professional Command Center and venue operations desk web-first. Add a staff camera scanning view only where it supports event/venue check-in.

## Member app features

| Feature | iOS and Android | Depends on |
| --- | --- | --- |
| Sign-in and onboarding | Email, Google and Apple sign-in; individual/couple onboarding | App identities, deep links and store accounts |
| Social club | Profiles, privacy, discovery, introductions, feed, messaging, block/report | Stable web workflows and shared backend |
| Events and self check-in | Browse, book, tickets, opt-in self check-in; staff QR scanning | Event functions and camera permissions |
| Photo/video posts | Select/share from phone or record with camera; preview; save draft or post to feed/profile | Private media storage, upload limits, moderation and user consent |
| Short profile videos | Publish as a short on the member's profile/feed when the tier permits it | Implemented entitlement, storage/transcoding, moderation and playback rules |
| Live video | Explicit start on profile, visible live state and stop control | Streaming/WebRTC provider, moderation, bandwidth, retention/privacy and tested cost model; not active until chosen and implemented |
| Long videos and Drive | Optional Drive connection later; first-party hosting considered later | Separate Drive OAuth and media-hosting/security review; do not request Drive access in the MVP |
| Identity verification | Future ID photo + selfie/live video, automated signals and manual review when uncertain | Provider and legal/security assessment, consent, encryption, strict reviewer access and retention/deletion policy; never send this data to AI |
| Memberships | Reflect verified couple and individual entitlements; per-member AI refresh allowances | Web plan configuration and checkout decisions |
| Notifications and links | Push and deep links on both platforms | Firebase/APNs, custom domain and owner setup |

## Store and payment requirements

- Confirm current store rules before implementation and before submission.
- Digital membership checkout must follow each store's applicable payment rules. Real-world event, travel and venue purchases use the compliant payment flow chosen for the web MVP.
- Account export/deletion, consent history, blocking, reporting and content moderation must be accessible in both apps.
- Publish no feature, privacy claim or tier benefit before it works and is configured.

## Owner setup needed

1. Apple Developer and Google Play Console accounts for the product.
2. Firebase/APNs configuration for push.
3. Product/domain decision and deep-link domain.
4. Membership price and billing rules for each store.
5. Media streaming/storage provider and budget before profile live video is built.

## Delivery sequence — each stage implemented on both platforms before advancing

1. Shared packages and native navigation, localization and authentication.
2. Profile, privacy, discovery, introductions, blocking and reporting.
3. Feed, messages, notifications and photo/short video upload.
4. Events, booking, tickets and check-in scanner.
5. Membership display and compliant purchase/restore flow.
6. Account export/deletion, consent controls and accessibility.
7. TestFlight and Play internal testing with the same test cohort; store listings and review materials.
8. Submit iOS and Android together after web, privacy, legal and operational release gates pass.

## Marketplace on mobile — later phase

The future partner marketplace is described in `roadmap-marketplace.md`. Travel, venues, menus, reservations/orders and hospitality hosts/hostesses launch on iOS and Android together only after the web workflows are stable. Adult performer/striptease rental or booking is excluded from the product.
