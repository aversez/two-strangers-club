<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules (TWO STRANGERS)

- Stack is TanStack Start + Lovable Cloud; do not introduce React Router or Supabase Edge Functions. Why: fixed by the project template.
- All UI text goes through `src/i18n` (`useI18n().t` / `opt`); `en.ts` is the source of truth and `de.ts` / `ro.ts` must hold the same keys. Why: three languages, type-checked.
- Option values (interests, intentions, ...) are stored as slugs from `src/domain/catalog.ts` and labelled via `opt.<group>.<slug>` keys. Why: language-independent data.
- Other members' data is read only through the `member_cards` database function, never by selecting `profiles` directly. Why: it enforces approval, blocks and per-field visibility.
- Privileged or rule-bearing writes (status, roles, connection requests, onboarding completion, couples) go through SECURITY DEFINER database functions that raise UPPER_SNAKE error codes; `src/lib/errors.ts` maps codes to `error.<CODE>` translations. Why: rules cannot be bypassed from the browser.
- Social actions use `my_entity_id()` (a couple acts as its primary profile). Why: one shared identity per couple.
- Business rules and limits live in `platform_settings`, editable in the Command Center; never hardcode them in components. Why: owner requirement.
- Layers: `src/services/*` (data access) -> `src/hooks/use-club.ts`, `use-social.ts`, `use-events.ts`, `use-membership.ts`, `use-recommendations.ts` and `use-account.ts` (queries/mutations) -> components/routes. Components do not call the database client directly, except auth calls on auth pages.
- Demo rows carry `is_demo = true`; member reads filter them only via `demo_visible()` (setting on AND preview host).
- Signed-in pages live under `src/routes/_authenticated/`; member pages under `_authenticated/_app/` (requires finished onboarding). Unbuilt modules route to `/soon/$section`, never to dead links.
- Feed, comment, conversation and notification lists are read through SECURITY DEFINER database functions (`feed_posts`, `post_comments`, `my_conversations`, `notifications_feed`); other members' photos in them come from `card_avatar`. Why: one place enforces approval, blocks, demo flag and photo visibility.
- Notifications are created only by database triggers through `notify()`, never from the browser. Why: members cannot forge them and preferences/blocks are always applied.
- Live updates use the hooks in `src/hooks/use-social.ts` (one filtered channel per open conversation, one inbox channel mounted in `AppShell`). Why: avoids duplicate subscriptions.
- Moderators (role `moderator`, plus admins) act on reports only through `moderate_report`; content is hidden by `status = 'removed'`, never deleted. Why: reversible and logged in `moderation_actions`.
- Direct conversations are opened only through `start_conversation`; between non-connections it creates a message request that the recipient answers with `respond_message_request`. Why: request limits, opt-out and blocks are enforced in one place.
- Chat photos live in the private `chat-media` bucket under `<conversation id>/<user id>/`; access is decided by `can_access_chat_media`. Why: only participants of that conversation can open them.
- A withdrawn message reaction is a row with `kind = null`, never a deleted row. Why: live updates cannot filter deletes per conversation.
- Group conversations are created and changed only through `create_group_conversation`, `add_group_members` and `leave_conversation`; members must be connections of the group's owner. Why: size limit, blocks and ownership are enforced in one place.
- Voice messages are files in `chat-media` (same folder rule as chat photos) referenced by `messages.audio_path` with `audio_seconds`. Why: one access rule for all chat media.
- Mentions are stored as profile ids (`mentioned_profile_ids`) that a database trigger reduces to the author's connections; the text keeps `@Name` and `src/lib/social-text.ts` links it. Why: members cannot notify strangers.
- Follows change only through `set_follow`; a block removes follows in both directions. Why: approval and blocks are checked server-side.
- Push is sent by the `dispatchPush` server function, which claims (`notifications.pushed_at`) the rows the caller's own actions just created; mutations that create notifications carry `meta: NOTIFIES` and `usePushDispatch` (mounted in `AppShell`) calls it. Why: no database-to-HTTP hook or stored secret is needed, and a caller can only release notifications the database already made for them.
- Push payloads are data-only and built by `src/lib/push-content.ts` (no message or post text, in-app path only); `public/firebase-messaging-sw.js` shows them and must never cache app files. Why: privacy on lock screens and no stale-app risk.
- Experiences are read and changed only through database functions (`events_list`, `event_detail`, `book_event`, `cancel_booking`, `admin_*`); `events` and `event_private` have no browser access. Why: address, capacity, waiting list and approval rules are enforced in one place.
- `src/lib/events.ts` `bookingOption` mirrors `book_event`; change both together. Why: the page must offer the action the database will take.
- Membership plans (prices, benefits, points, per-language texts) live in `membership_plans` and change only through `admin_save_plan`; a member's current plan is read through `my_membership` (free base plan = `tier_rank` 0 when no running subscription) and `subscriptions` rows change only through database functions. Why: plans are owner-editable and a member can never set their own plan.
- `ONLINE_PAYMENT_AVAILABLE` in `src/domain/membership.ts` gates every buy button; keep it false until checkout is connected and tested. Why: no control may pretend to charge.
- A paid plan with monthly price 0 is an unofferable draft (`PLAN_INCOMPLETE`).
- Plan limits: `membership_plans.limits` via `plan_limit()`.
- Payments change state only in `payment_transition`.
- Consent rows (`consent_records`) are immutable and versioned by `legal.versions`.
- Accounts are deleted only by `deleteMyAccount`; `payments` rows stay.
- Add new member-data tables to `export_my_data`.
- AI suggestions: rules in `src/lib/AGENTS.md`.
- Managed auth/app email templates live in `src/lib/email-templates/`; app sends stay in feature server code through `sendTemplateEmail`, and `/lovable/` email routes bypass application middleware. Why: recipient choice, authentication and delivery rules stay server-side.
