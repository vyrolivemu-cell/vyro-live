VYRO LIVE 11.0 — inventory and order tracking
19 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

BEFORE UPGRADING
The current free Render service can discard all test accounts, products, and orders
when redeployed or restarted. Export the demo transaction CSV from your Version 10
Owner Dashboard before updating if you want to retain a report. CSV is not a
database backup and cannot restore accounts or products. Keep the Version 10 ZIP.
Do not upload SQLite databases, passwords, real credentials, or customer data
to GitHub. This public source repository must contain only application files.

DEPLOY V11 (no local Python installation)
1. End test live broadcasts. Extract this ZIP to a new folder.
2. In your existing vyro-live GitHub repository choose Add file > Upload files.
   Select all 11 extracted files (not the ZIP and not its enclosing folder).
   Upload them into the root of the main branch in one commit.
   Commit message: VYRO LIVE Version 11.0 upgrade
3. Wait for Render's green Live deployment status. Keep VYRO_TEST_PASSWORD,
   VYRO_OWNER_PASSWORD and any existing VYRO_DB and STUN/TURN settings unchanged.
4. Open the marketplace and press Ctrl+F5. Check that the page displays 11.0.
   If the free host has discarded the old test database, create fresh test accounts.
5. Owner dashboard: https://vyro-live-2lvj.onrender.com/owner
   Use the existing private owner password. If browser preview access requests
   credentials, use the existing separate preview login first.

NEW FEATURES TO TEST
- Studio > My listings > Edit: change product name, price or available stock,
  including zero stock. Changes apply to future orders only. A stale listing
  edit is rejected if another edit or purchase changed its revision. Refresh
  Studio and reopen Edit in that case.
- Pause listing/Resume listing: temporarily remove a product from public listings,
  purchasing and existing live rooms; cannot bypass an owner's moderation.
  Use Studio to update stock. A sold-out product cannot start a new broadcast.
- Orders: use All orders, Sales, Purchases filters. After a DEMO purchase, the
  seller can mark Confirmed, Packed, Dispatched, Delivered in sequence.
  The buyer can refresh Orders to see status and timestamped history. Statuses
  are seller-recorded demo updates, not independently verified delivery. There is
  no carrier integration, shipping address collection, cancellation or refunds.
- Account: enter and save an optional display name; shop name is still separate.
- Owner dashboard: delivery status appears in the ledger and CSV, and paused
  listings are distinguishable from moderator-hidden listings. Database ID shows
  which database is being used. It is created during the first V11 startup.

STORAGE PLAN — NO PAID SERVICE PURCHASED
SQLite is compatible with a single-instance persistent disk. The existing Docker
default path is /data/vyro.db. Data migrations preserve earlier rows if the same
database file is available. Render's free web services cannot attach persistent
disks; a paid service and disk are required if retaining this SQLite architecture.
Official instructions: https://render.com/docs/disks
Before purchasing anything, review the costs shown by Render and decide whether
to continue the free demo or move to durable hosting.
For durable hosting, attach a persistent disk mounted at /data to this existing
service, and ensure the service runtime has write permission on the mounted
directory. Keep VYRO_DB=/data/vyro.db (Docker default). Attaching a new disk
does not copy an old ephemeral database; start with new demo records if lost.
Do not put secrets or database files in the public source repository.
After mounting and configuring storage, create demo data and record the
Database ID in the owner portal. Restart the service, check the ID and test
accounts/orders. Repeat after a controlled deploy. The ID is a comparison aid,
not proof of a mounted disk. Backups and restoration procedures still need
to be established and tested before production.

PREVIEW LIMITS
All amounts are simulated. No actual payment processing or money collection.
5% commission, free registration and no monthly seller fees are unchanged.
The WebRTC implementation remains a single-instance direct connection demo
with a four-viewer cap. Same-Wi-Fi streaming was tested by the user in V9;
cross-network streaming still needs properly configured and tested TURN relay.
Preview gate and separate owner authentication remain required. No production
security, compliance, payment provider approval, refunds or recovery features
are yet complete. Never invite real customers to this private test.

VALIDATION
Backend tests passed for older-schema migration, market and owner regression,
product edit authorization and revision conflicts, stale purchase price,
pause/resume and owner moderation, order status permissions and progression,
seller and buyer history, 5% ledger, and storage reuse after process restart.
JavaScript syntax and DOM references passed. Local browser test could not run
because the executable is unavailable; test actual UI, Render storage and video
on laptop/phone after deploy. No persistent disk or payment service configured.
