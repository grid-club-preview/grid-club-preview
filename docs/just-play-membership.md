# Just Play membership integration (v0.10.81)

Five games use dedicated selection pages, with existing progression locks unchanged. Word Rescue selects game mode and Pipe Shift retains objective selection. Existing unfinished-game resumes bypass new-game authorization.

## Provider contract

The default beta has no provider and makes no membership network requests. Future authenticated bootstrap can configure GridJustPlayAccess.configure({fetchSnapshot, authorizeStart}). Passing null is for beta/development only, not an error fallback in production.

- fetchSnapshot({playerId, game, context}) returns {playerId, membership, expiresAt, choices}. Each stable choice key maps to {state: 'available'|'limited'|'exhausted'|'membership'|'unavailable', remaining?, message?}. expiresAt is epoch milliseconds. Identity and expiry are checked; responses are ignored after account change, navigation or a newer request. Local progression locks remain independent. The UI refreshes on entry, reconnect and foreground; unavailable data is not treated as Guest.
- authorizeStart({playerId, game, difficulty, context, requestId}) returns {playerId, allowed, message?}. All fresh Just Play starts must call this once the provider is configured, including same-difficulty new puzzles and result actions. Recheck server permission, do not trust a UI snapshot. The ID is a correlation/idempotency key, not proof of payment or membership.
- Stable difficulty keys: Dot Trails beginner/medium/hard/expert (sizes 5/7/9/11), Pipe Shift beginner/apprentice/advanced/expert (objective all/any in context), Word Rescue tide/raft/sinking, Zero Down beginner/medium/hard/expert/fiendish, Blocks Out beginner/easy/medium/hard/expert/fiendish.

## Before activating membership

Implement server-owned subscription status and entitlement rules with authenticated identity, platform billing verification, effective/expiry dates and cancellation/grace/refund transitions. Resolve Guest, Registered, Plus and Unlimited server-side. Add atomic daily-quota admission with server-defined rollover, idempotency and a commit/release design for puzzle preparation cancellation; avoid charging or consuming quota simply for opening a selection page. Client guards are not a security boundary. Protect server-ranked starts and reward paths as appropriate; define the offline policy and existing saved-game resume rights before launch. Keep paid products, billing, prices and upgrade UX out of this UI-only release.

Test real authenticated flows, subscription renewal/expiry, simultaneous devices, connection failures and account switches before enabling a real provider. No schema, payment integration, entitlement restrictions or daily quotas are activated by this release.
