# Journal privacy and optional sync · V0.7

## What runs on Pages

[Roamry on GitHub Pages](../../preview/README.md) lets guests explore and keep a local journal without an account. No cloud account, server backup or automatic cross-device sync is active. Use the journal backup and restore controls for a manual transfer. Treat backups, printed files and clipboard contents as sensitive. Deleting an entry cannot recall copies outside the browser.

The boundary is the browser profile and origin. Other users of that profile and scripts on the same origin can access local data. Different paths on `jliing.github.io` share that origin. Use a separate profile on a shared device. Clearing site data, private browsing or storage eviction can remove records. Back up before changing browsers or domains. Opening a saved destination [on the map](../../preview/app.mjs) can disclose the area to map and weather services.

## Candidate for an operator-hosted deployment

Keep guest access independent. Offer sync only on a dedicated HTTPS origin with its own Nest server and private storage. Prefer existing [passkeys](../../server/src/nest/auth/passkey.service.ts) or an operator-managed [OIDC provider](../../server/src/nest/oidc/oidc.service.ts) with MFA. Use Secure, HttpOnly, SameSite session cookies, check request origin and CSRF protection on writes, and support device revocation. Keep credentials out of browser storage and exports.

- Derive identity from the [verified session](../../server/src/nest/auth-core/jwt-verify.ts). The [global guard](../../server/src/nest/auth-core/global-auth.guard.ts) defers to declared guard chains. Require authentication explicitly in any such chain.
- For every read, write, list, export and deletion, scope the operation to the owner in the database. Follow [isOwnedByUser](../../server/src/db/repositories/Journeys.repository.ts). Join entries, photos and thumbnails to their parent and check ownership in the same operation. Ignore client owner claims. Keep blobs private and responses uncached.
- Keep private backups separate from collaborative journals. [Journey access](../../server/src/nest/journey/journey-domain.service.ts) includes contributors and [linked trip members](../../server/src/nest/journey/trip-journal-link.service.ts). [New share tokens](../../server/src/nest/journey/journey-share.service.ts) default to timeline, gallery and map access. Never mint one during sync or use it for plan-only sharing.

## Release gates

1. Show the receiving account, selected records, photo count and byte size before upload. Require explicit consent. Validate file type, decoded size and metadata. Keep private content out of logs, analytics and public URLs.
2. Stage imports per owner with idempotent IDs and revision checks. Compare counts and digests before acknowledging. Preserve conflicting copies for review. Keep local originals through verification. On failure, disable sync, discard incomplete uploads and resume locally. Switching accounts must clear cached cloud data and queued writes.
3. Extend the [journey](../../server/tests/integration/journey.test.ts) and [trip link](../../server/tests/integration/trip-journal-link.test.ts) suites with two unrelated accounts. Verify anonymous and revoked sessions fail, and foreign accounts, contributors, trip members and share tokens cannot access private records or derivatives. Test interrupted transfers, deletion across devices, stale offline writes, backup retention and rollback before enabling sync.
