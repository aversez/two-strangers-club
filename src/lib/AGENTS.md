# src/lib rules

- AI suggestions run only in `src/lib/recommendations.server.ts` (embeddings rank, a text model writes reasons); candidates are read as the calling member and other members are described by `describeMember` only (catalogue choices + city). Why: privacy rules stay in the database and no name, photo or free text of another member leaves the app.
- Every AI suggestion request first passes `claim_ai_recommendation` (consent, switch, daily limit via `plan_limit`); `src/lib/recommendations.ts` also holds the free profile-based suggestions. Why: AI costs credits; the limit is a plan benefit and the fallback must stay free.
- Members are suggested only from `suggestion_member_ids()` and other members' plans are read only through `member_plans()`; experiences pass `withoutDismissed`. Both the AI request and the standard suggestions (`useSuggestions`) use these. Why: mutual eligibility, visibility, blocks, reports and the member's hide / not-interested choices are enforced once, for every source.
- Standard (non-AI) suggestions are always labelled as such (`SuggestionSource`), and every suggestion shows its reason. Why: owner requirement; no invented scores.
