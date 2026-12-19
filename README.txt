VYRO LIVE 10.0 — private owner dashboard
19 December 2026

UPDATE THE EXISTING PROJECT (no Python installation required)
1. End your test broadcast before updating. Keep a copy of Version 9.0.
2. Extract this ZIP into a new folder. In your existing vyro-live GitHub repository, choose Add file > Upload files and upload all 11 extracted files directly to the root of the main branch. Do not upload the ZIP or its containing folder. Commit once.
3. In Render, wait for deployment to finish. Keep VYRO_TEST_PASSWORD and VYRO_DB unchanged. The marketplace should show private preview 10.0. The SQLite schema migrates old users, products and orders automatically if the same database file remains. Free/ephemeral hosting can discard the file on redeployment or restart: do not assume records persist.
4. To activate the owner portal, open the existing Render service's Environment settings. Add the key VYRO_OWNER_PASSWORD with a NEW unique strong password of at least 16 characters (maximum 256). It must differ from your private preview password. Store it only in Render; never put it in GitHub or send it in chat. Save and wait for the service to redeploy. The marketplace continues to work even when this owner password is not configured.
5. Open https://vyro-live-2lvj.onrender.com/owner . If asked by your browser, enter the existing private preview credentials first. Then enter your separate VYRO_OWNER_PASSWORD in the owner portal. This is not a regular marketplace account and cannot be created by registering as a seller. Sign out using Lock dashboard. Owner authorization expires after two hours or a server restart; refreshing the page requires unlocking again.

OWNER PORTAL
- Global counts of accounts, sellers with listings, buyers with transactions, visible products and active preview broadcasts.
- Total demo gross sales, recorded commission, and seller share, calculated from the full existing orders table. The commission on new successful demo orders is 5%. No monthly fee.
- View latest 250 transactions, users and products per section and latest 100 audit entries. Search and filter the displayed records. Export latest 10,000 demo transactions as CSV; this is a reporting export, not a complete database backup.
- Suspend or restore a marketplace account. Suspension revokes its marketplace sessions, blocks its sign-in, makes its listings unavailable, ends its hosted broadcasts and disconnects its viewer sessions once clients poll. Restoration lets it log in again and makes non-hidden listings available. Orders are retained.
- Hide/restore listings, which affects public marketplace visibility and purchase access; hiding ends related broadcasts. End active broadcasts. Actions are logged.
- Infrastructure status shows whether relay configuration is present, not whether it has been tested; SQLite's directory is shown but the presence of a durable disk is not verified.

DATABASE AND REAL PAYMENTS
The app stores data in a SQLite file (Docker default /data/vyro.db). For durable data, your hosting administrator must configure persistent writable storage at /data (or use a suitable managed database with a future migration). Do not upload customer data, SQLite database files, secrets or real credentials to the public source repository. No persistent disk has been purchased or configured by this package. No actual money is collected or transferred. Seller payments, tax, refunds, reconciliation, payment provider approval, identity verification and commercial security work are pending.

CROSS-NETWORK STREAMING
Version 10 keeps Version 9's direct WebRTC implementation with optional STUN/TURN. Same-network testing was demonstrated on Version 9. To go across networks reliably, provision a supported relay service and set its approved details privately on Render:
 VYRO_STUN_URLS: comma-separated STUN URLs.
 VYRO_TURN_URLS: comma-separated TURN/TURNS URLs.
 VYRO_TURN_SECRET: private shared authentication secret for a coturn REST-style compatible relay.
No relay is configured or purchased by this ZIP. Temporary credential generation and signaling are covered by local tests; actual relay performance and browser usage still need testing. Test rooms are limited to four viewers and 20 rooms per instance; use scalable streaming infrastructure before a commercial launch.

VALIDATION
Local automated tests used a temporary database fixture and the unchanged buyer/seller workflow, plus owner auth isolation, login throttle, moderation, order ledger, CSV export with formula escaping, account suspension, restoration, sessions revoked, and storage reuse after a process restart. JavaScript syntax and DOM element references checked. Actual Render deployment and full browser owner dashboard testing remain outstanding. Single-instance password-protected private preview only; no security audit. Real payments, identity checks, recovery, broad abuse prevention, privacy/commercial compliance and large audiences are not yet supported.
