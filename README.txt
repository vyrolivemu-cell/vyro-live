VYRO LIVE 31.0 — Mobile Beta Edition
23 December 2026 | PRIVATE TEST ONLY | Mauritius and Rodrigues · MUR

UPGRADE FROM V30
1. End active broadcasts. Back up your current SQLite test database securely.
   Record the Database ID, orders, demo balances and inventory in the owner
   dashboard. Keep the existing Render service, persistent disk, VYRO_DB and
   all environment variables, including preview, owner and relay passwords.
   Never upload the database, credentials, API keys or real documents.
2. Extract the ZIP into a new VYRO31 folder. Upload all 16 root files (not
   the enclosing folder) to:
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit message: VYRO LIVE 31.0 upgrade
3. Wait for Render to complete deployment. Refresh in your laptop browser:
   https://vyro-live-2lvj.onrender.com/?v=31
   https://vyro-live-2lvj.onrender.com/owner?v=31
   Both should display 31.0. Confirm Database ID and records are unchanged.
   Stop if they differ unexpectedly. No new environment settings required.
   New SQLite tables are additive. No reset or deletion is performed.

PRIVATE MOBILE PILOT (2–3 FRIENDS)
1. Unlock the owner dashboard using your separate owner password. Open the
   Mobile Beta tab (first management tab). Select Require invitations,
   confirm, and verify Invite-only registration enabled.
   This setting is OFF by default so the upgrade does not unexpectedly
   restrict current registration. Enable it before distributing preview
   access. It restricts NEW registrations, not existing users or anonymous
   browsing by someone already authorised to access the private preview.
2. Create one invitation per friend using fictional labels (Tester 1,
   Tester 2, Tester 3), choose the intended seller or buyer/viewer role.
   The code appears ONCE. Copy it securely before hiding it, refreshing or
   leaving the tab. The plain code is not stored in the database or logs;
   only a SHA-256 hash is stored. Each random code permits one successful
   new account registration, expires after 7 days, and can be revoked while
   unused. A failed attempt does not consume the code. Codes are linked to
   the resulting user account. Intended roles are for coordination only,
   never grants of permission. Up to 20 active invites and 30 per day.
3. Privately send the preview HTTPS address and each person's own code.
   They also need the existing preview-access credentials: username vyro
   and the separate VYRO_TEST_PASSWORD (share only by a secure channel).
   NEVER share the owner password, actual account passwords or recovery
   codes. Do not put the preview password or code in the URL or a public
   social-media post. Owner access still needs its separate password.
4. On their phone, they open the site, choose Account, enter a fictional
   unique email (for example tester1@example.test), choose their own strong
   password, paste the invitation code and tick fictional test consent.
   Tap Register. Existing test users choose Sign in with their old account
   password; invitation code not needed. Do not collect actual personal
   information, customer addresses, bank details, identity documents or real
   orders. Private preview is not real identity verification.
5. Sellers open Studio and request demo seller approval if not already
   approved. In owner dashboard > Seller approvals, review their request.
   Invites alone do not allow selling or live broadcasting.
6. On owner > Mobile Beta, verify Joined via invitation increments and the
   code status is Used. Unused valid codes can be revoked; existing account
   restrictions and appeals remain separate under Moderation.
   To close new registrations, leave invite-only ON and revoke every unused
   invite (or let it expire). To end all preview access, coordinate credential
   rotation/preview access restrictions separately. Do not assume revoking a
   code ends a session or changes an account.

INSTALL VYRO LIVE ON A PHONE
- This version is an installable web application (PWA), not a native APK,
  Google Play release, iOS binary or TestFlight build. It requires internet.
- Open the HTTPS preview in a regular browser (not WhatsApp/TikTok's embedded
  browser). Complete the preview password prompt.
- Android: use Chrome menu > Install and create shortcut / Install app /
  Add to Home screen if offered. In Account, tap Mobile app installation &
  test feedback; Install VYRO LIVE appears if the browser offers a prompt.
  See https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid
- iPhone: open Safari, use page menu/Share > Add to Home Screen, enable Open
  as Web App if available, then Add.
  See https://support.apple.com/en-us/guide/iphone/iphea86e5236/ios
- Open the VYRO LIVE icon. If prompted again, enter preview credentials and
  sign into the test account. Account labels browser vs home-screen app
  best-effort; browser/device permission and installation behavior vary.
  If install is unavailable, continue in the browser and report the issue.
- Camera/microphone and viewing use the existing real-time WebRTC feature.
  Actual media performance needs a two-device test and working relay/network.
  Sessions last 24 hours; sign in again if necessary. Keep VYRO LIVE in the
  foreground and screen awake during a live show. No background broadcasting,
  mobile push, offline private data, or real checkout/payment/delivery.

FIRST PHONE REHEARSAL
A. On each device, test the icon, sign-in and navigation. Report any issue.
B. Seller in Studio: create a fictional product and stock quantity, then use
   Test camera & microphone, confirm local image/audio meter, and start live.
   Use a separate buyer/viewer account on another device, preferably another
   Wi-Fi/mobile network. Join the show, check video, sound and comments.
   Pin a product, add to cart, place a demo order and verify stock/update.
C. Buyer: check Orders. Seller: update order status. Test Mauritius and
   Rodrigues fictional delivery or collection, without dispatching anything.
D. Account > Mobile app installation & test feedback > Send a test result.
   Choose installation, sign-in, camera/mic, live/chat, listings, cart/demo
   checkout, order tracking or other. Record Worked or Problem found with a
   short non-sensitive note. For a problem, include what you tried, not
   screenshots containing passwords or personal data. Reports have a broad
   browser-derived device label and a best-effort app-mode indicator. Owner
   sees them under Mobile Beta and can mark reviewed. Each account sees only
   its own recent 30 reports. Owner displays up to 250 records, unreviewed
   first, with counts across all records. Max 20 results/account/day.
   Feedback is self-reported; it is not a device certification and never
   changes account status, payment or order data.
E. Repeat on Android and iPhone. Test the browser fallback separately.
   Only after real-device tests should the pilot expand. Native Android/iOS
   packaging, signing, store submissions, real gateway (MCB) approval and
   marketplace integration remain separate work. The entire release stays
   private/demo. No changes to the 5% simulated commission.

LOCAL VALIDATION
- Passed V30 to V31 migration, existing account sessions, old demo records,
  invite authorization, transactional single-use redemption including race,
  expiration, revocation, hashed codes, feedback ownership/review, restart.
- Passed prior demo checkout, refund, verification, moderation, galleries,
  variant stocks, inter-island delivery, live signaling and mocked media UI
  regression tests. JS syntax and HTML ID checks passed.
- Actual Android/iPhone camera, installation and relay/media tests have not
  been performed in this build environment; complete the pilot above.
- The preview remains a single-instance SQLite/WebRTC system, not a
  demonstrated production-scale marketplace.

--- HISTORICAL RELEASE NOTES: earlier versions (follow V31 steps above) ---

VYRO LIVE 30.0 — Commercial Launch Preparation
23 December 2026 | PRIVATE TEST ONLY | Mauritius and Rodrigues · MUR

UPGRADE FROM V29
1. End active broadcasts. Securely back up the existing SQLite test database;
   record its Database ID, prior order count, balances and inventory. Preserve
   the current Render service, persistent disk, VYRO_DB and all environment
   variables, including preview access, owner access and streaming credentials.
   Never upload your database, passwords, API keys, bank details or secrets.
2. Extract this ZIP into a new VYRO30 folder. Upload all 16 root files (not the
   enclosing folder) to the existing GitHub repository:
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit message: VYRO LIVE 30.0 upgrade
3. Wait for Render deployment, then refresh (Ctrl+F5 on laptop):
   https://vyro-live-2lvj.onrender.com/?v=30
   https://vyro-live-2lvj.onrender.com/owner?v=30
   Both should display 30.0. Compare existing database ID and records.
   Stop if they unexpectedly differ. Schema changes are additive. No new
   environment variables or external service connections are required.

WHAT'S NEW
1. SELLER VERIFICATION PREPARATION (fictional)
   Studio > Seller verification preparation > Prepare verification. An
   approved demo seller confirms six fictional preparation items: identity,
   business eligibility, fulfilment, returns, settlement and product conduct.
   No identity number, registration document, card/bank data or actual KYC
   evidence is collected. Owner > Verification sees the latest submissions,
   records a review or requests changes with a note shown to the seller.
   Changed shop name, description or island requires a fresh submission.
   The owner can review only the current pending submission from an active
   approved seller. Earlier submission records remain in the database.
   Review does NOT verify a real person or company, award a public verified
   badge, approve selling or enable real payments. Earlier seller launch
   rehearsal and existing approval remain separate and unchanged.

2. DEMO RISK REVIEW & CHECKOUT BURST PROTECTION
   Owner > Risk review shows per-account groups of observable demo events:
   three or more simulated payment declines in seven days, open order cases
   (seller), pending reports, two or more strikes not overturned, and demo
   transfer exceptions in seven days. These signals are NOT fraud findings
   or a reliability score. The owner may record a review or follow-up note.
   Review applies to the displayed count/latest record; a changed signal
   requires a fresh review. Resolved signals disappear from the current view;
   saved reviews and the owner audit log are retained. Latest 250 review
   groups displayed; queue counts include all currently computed signals.
   Formal account restrictions remain separately owner-controlled. No
   automated strike, ban, suspension, order change or payout hold is created
   by the risk review. Existing support-case and payout safeguards remain.
   New valid simulated checkout attempts (including the legacy buy route)
   are limited to 30 per account per rolling five minutes. Exact retries
   of already recorded checkouts return their previous receipt and do not
   consume a new attempt. After the window expires the buyer may continue;
   the temporary limit does not change their account status. The limiter
   applies to recorded attempts from V30, not rejected malformed requests.
   This is a basic preview throttle, not production fraud prevention.
   Buyer protection information is accessible from checkout and Help.

3. MCB PAYMENT GATEWAY PREPARATION
   Owner > Launch readiness now groups 20 review items (8 existing plus 12
   new). MCB is the proposed bank. The existing SO HIGH FASHION LTD account
   was reported by the owner; this is NOT independently verified.
   The MCB group records discussion, marketplace approval requirements,
   sandbox access, hosted checkout/callback planning, reconciliation/refund
   testing, and operational sign-off. These are preparation notes, not
   integration or proof of MCB support. No credentials or actual gateway
   endpoints are implemented. Do not collect or process real payments.
   Verify with MCB whether it supports the proposed multi-seller model,
   onboarding, split/settlement, refunds and contractual responsibilities.
   Real payment integration must be separately designed using authorised
   provider documentation, sandbox credentials, approved merchant model and
   independently tested before activation. Even recording all 20 reviews
   cannot enable commercial operation.

4. MOBILE & CONTROLLED PILOT
   Account > VYRO on your phone has Android and iPhone home-screen install
   guidance. The existing internet-only web app and private protection are
   retained. Owner > Launch readiness includes Android and iPhone device
   checks, native-store readiness, Mauritius/Rodrigues fulfilment, customer
   support and controlled pilot. No signed native Android/iOS packages,
   Play Store or App Store submission, push notifications or real app store
   approval. Install availability depends on the browser/device.

FIRST PRIVATE TEST
- Keep both owner and fictional seller signed in separately.
- Seller > Studio > Prepare verification, tick the six fictional checks and
  confirmation, then submit. Owner > Verification > Record preparation
  review, give a fictional reason. Seller refreshes and sees review status.
  Try request changes and resubmission using another test account if desired.
- Owner > Risk review: if no signals, no further action is needed. To test a
  new signal, use a separate fictitious buyer and select Declined demo
  checkout three times, with fresh checkout attempts. Refresh risk review,
  mark follow-up/reviewed. Check buyer account is still active. Do not
  create actual payment attempts. Existing test data may contain signals.
- Owner > Launch readiness: verify the MCB and mobile/pilot groups. Record
  factual, non-sensitive status notes only (e.g. "MCB appointment pending").
  Do not mark external reviews completed unless you actually reviewed them.
- Test installation and the V29 Mauritius/Rodrigues delivery flow on phone
  and laptop with fictional accounts. No real payments, couriers or orders.
- Before public commercial launch: confirm the business activity and
  contracts, bank/payment provider approval, secure real seller verification,
  legal/privacy/customer policy review, actual delivery agreements, security,
  backups, real device/media load tests and support staffing.

TEST STATUS
Local automated V29-to-V30 migration and persistence tests passed: commercial
lock, verification attestation/permissions/resubmission/stale profile,
risk review/stale signals, temporary checkout throttle/idempotency expiry.
Previous demo finance, payment, transfer, order, variant/gallery, moderation,
inter-island delivery, live signalling and mock UI regression tests passed.
No actual MCB gateway or production infrastructure, native app, live
internet media, physical phone or deployed device UI was tested here.
Database retention still depends on persistent storage. The preview is not
production-ready or a guarantee against fraud. Keep private access enabled.

--- HISTORICAL NOTES FROM V29 AND EARLIER ---
The following instructions are historical. Follow V30 instructions above.

VYRO LIVE 29.0 — Mauritius & Rodrigues / Seller Protection
23 December 2026 | PRIVATE TEST ONLY | Mauritian rupees (MUR)

UPGRADE FROM V28
1. End active broadcasts. Securely back up the existing test database and
   record its Database ID, order count, balances and stock before updating.
   Preserve the existing Render service, persistent disk, VYRO_DB and all
   environment variables (including preview, owner and Cloudflare settings).
   Never upload a database, password, secret or credentials to GitHub.
2. Extract the ZIP into a new VYRO29 folder. Upload all 16 root files (not
   the enclosing folder) to the existing repository:
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit message: VYRO LIVE 29.0 upgrade
3. Wait for Render to finish deploying. Refresh (Ctrl+F5 on laptop):
   https://vyro-live-2lvj.onrender.com/?v=29
   https://vyro-live-2lvj.onrender.com/owner?v=29
   Both should show 29.0. Compare the Database ID, previous orders and
   balances to the recorded values. Stop if anything unexpectedly differs.
   This version applies additive database changes at startup. No new
   environment variables are required. Earlier suspended accounts remain
   suspended and receive a migration decision/history. Existing seller
   profiles default to Mauritius; sellers based in Rodrigues must edit
   their profile. Past orders and existing transfer quotes are not rewritten.

WHAT'S NEW — SELLER PROTECTION
- Only the separately authenticated owner can issue formal warnings,
  strikes, suspensions, permanent bans or restoration. A specific reason
  is required and retained in the owner activity log and account history.
- Signed-in users may report a shop for a specific concern. One pending
  report per reporter/shop, up to five reports per reporter per day.
  Reports go to the owner for review or dismissal. Neither a report nor
  a warning nor a strike automatically suspends/bans anyone. Hosts still
  control comments in their own broadcasts but cannot issue platform bans.
- Suspensions remain in effect until the owner restores access. A permanent
  ban remains until overturned by the owner; there is no automatic timer.
  The account's sessions are revoked and its active broadcasts close.
  Listings become unavailable, not deleted; historic orders are preserved.
- Account > Account decisions & appeals works even when a person cannot
  sign in. Re-enter the account email and current password to view recorded
  decisions and appeal one decision once. The dedicated route does not
  create a shopping session. The owner can accept or uphold an appeal
  with a recorded reason. Accepting the current suspension/ban restores
  access; an older appeal never overrides a newer restriction. Accepted
  strikes are excluded from the active strike count. A restored account
  signs in again. Reports and decisions are not publicly displayed.
- The preview has bounded latest history and owner review tables and
  in-memory authentication rate limits. It does not yet offer moderator
  roles, automated abuse detection, ban-evasion detection, appeal email
  delivery, automated deadlines, regulatory verification or a production
  trust-and-safety operation. Serious issues can be acted on immediately by
  the owner. Retain the existing emergency End broadcast action.

WHAT'S NEW — MAURITIUS & RODRIGUES
- Studio > Shop profile, or the initial seller application, chooses the
  island. Product cards and shop pages show island; buyers can filter
  catalogue results by seller island. Both islands use MUR.
- Existing Mauritius district rates retained. New fictional Rodrigues
  destination base fee: Rs 100 per seller. New fictional inter-island
  surcharge: Rs 250 per cross-island seller. Owner > Deliveries can edit
  both. These are examples for testing only, not actual freight quotations.
- For home delivery the base destination fee is once per seller, plus the
  surcharge only if the seller island differs from the destination. The
  backend checks the current rate and cart amount before simulated checkout.
  Collection is free and must be from each seller on their island.
  Delivery charges are allocated across each seller's merchandise lines.
  The existing 5% commission applies to merchandise, not delivery.
- Existing pending demo transfer quotes retain the agreed fee and their
  24-hour expiry; no historical payment or order is changed. New orders
  store the seller island at purchase and show route in fulfilment.
- No real courier or inter-island shipping provider is connected.

FIRST PRIVATE TEST (USE ONLY FICTIONAL ACCOUNTS)
1. Owner portal > Accounts > Review on a separate test seller, NOT your
   main seller. Issue a warning with a fictional reason. Confirm the seller
   can sign in, see the warning under Account > Account decisions & appeals,
   and continue listing. Try a strike; no automatic ban.
2. As another fictional buyer, open the test seller's shop > Report seller.
   Owner > Moderation: review or dismiss the report. Report alone must not
   change access. Issue a test suspension from the owner dashboard. Check
   seller cannot sign in, listings no longer appear and broadcast closes.
   Seller enters credentials in Account > Account decisions & appeals and
   submits a fictional appeal. Owner > Moderation accepts it, seller signs
   in again. Check prior stock and orders are unchanged.
3. Studio > Shop profile: set one fictional seller to Rodrigues. Shopper
   applies seller island filter. Cart > Home delivery > Rodrigues: check
   base fee and surcharge for a Mauritius seller; a Rodrigues seller should
   incur only the base fee. Two sellers mean two base fees; surcharge is
   calculated per cross-island seller. Compare free collection. Owner >
   Deliveries shows route and editable simulated rates. Do not place real
   orders, enter real addresses, transfer money or share live credentials.
4. V28 camera rehearsal, live offers, reactions, pinned comments, product
   variants and galleries are retained. Test with your phone and laptop
   before a wider private trial.

Release tests: isolated V28 database migration and restart, owner-only
account actions, report/appeal flow, session revocation, historical order
and quote preservation, two-island fees, catalogue filter, previous live,
payment/refund, variant/gallery and mocked client regression tests. These
are local tests; deployment, physical devices, internet video and real
commerce have not been verified. Production approval, settlement, privacy,
consumer terms, abuse operations, courier contracts and scaling require
further work. Do not disable private-preview protection.

--- HISTORICAL NOTES FROM V28 AND EARLIER ---
The deployment instructions below are historical. Use V29 instructions above.

VYRO LIVE 28.0 — Professional Live Streaming Edition
23 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

DEPLOY V28
1. End active broadcasts and securely back up the existing test database.
   Preserve the existing Render service, persistent disk, VYRO_DB and
   environment variables (including preview, owner and Cloudflare credentials).
   Do not upload a database, key or password to GitHub.
2. Extract this ZIP into a new VYRO28 folder. Upload the 16 root files
   (not the enclosing folder) to the existing repository:
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit message: VYRO LIVE 28.0 upgrade.
3. Wait for Render deployment to finish, then refresh:
   https://vyro-live-2lvj.onrender.com/?v=28
   https://vyro-live-2lvj.onrender.com/owner?v=28
   On laptop press Ctrl+F5. Both should show 28.0. Compare the Database ID,
   existing orders, balances and stock before testing. Stop if they differ.
   No new environment variables, external streaming service or schema change
   are required by this package. Existing relay configuration is retained.

WHAT'S NEW
- Studio camera rehearsal: front/laptop or rear-facing camera preference,
  requested capture presets, private muted video preview, detected camera
  resolution/frame rate (when reported) and microphone activity meter (if
  supported). The meter is local, not recorded or transmitted. The seller
  must explicitly press Go live after a successful camera and mic test.
  Stop test, change camera/quality/limit, or leave Studio releases the test
  tracks. Starting reuses the tested media, avoiding a second capture prompt.
  Rear-facing is a preference, not a guaranteed lens selection. Browser and
  hardware decide actual quality; the meter is not a sound-quality test.
- Broadcast duration, current/peak viewer counts, combined measured outbound
  video bitrate and highest measured round-trip delay (browser-dependent).
  Viewer playback stats, camera/mic toggles, mute/play and bounded reconnect
  remain. Host media disconnection is indicated; end and restart if needed.
- Existing live product switching and variant-aware buy/cart remain.
- Live demo coupon announcement: choose an existing active shop code from
  Grow your shop, announce it during the broadcast, clear it when desired.
  Only the host may announce/clear a code; other shops' codes are rejected.
  Viewer sees the announced percentage, explicit code and Mauritius expiry,
  and may copy the code if their browser allows clipboard writes. A disabled
  or expired code disappears on successful polling. Announcement does NOT
  auto-apply a code or change price. The buyer must enter and apply the code
  in Cart; existing checkout validation, 5% commission and delivery remain.
- One cheer per signed-in viewer account per broadcast (idempotent across
  reconnects, capped at 1,000 accounts per room for this private preview).
  Host may pin/unpin a current chat message, remove comments, pause viewer
  chat or enable optional 5-second slow mode per account across reconnects.
  Pin automatically clears if removed or evicted from the latest 50 messages.
- Restores order status history and support-case details accidentally omitted
  from the V27 order response. No existing orders or refunds are rewritten.
- Owner Broadcasts panel shows live cheering-account count and total sent
  comments (including later removed comments), in addition to existing stats.
  Engagement, pins, featured offer and chat are ephemeral in-memory show
  state, not persisted analytics. They reset at the end/restart/deploy.

FIRST DEVICE TEST (private fictional data only)
1. Laptop seller: Studio > Go live. Enter "VYRO LIVE Fashion Test", select
   Demo T-shirt or another stocked listing, limit 2 for first test, Balanced,
   front/laptop camera. Test camera & mic; allow permissions if prompted.
   Check picture and speak to check meter; no broadcast is listed yet.
   Stop test and test again if needed. Press Go live only when ready.
2. Phone customer (separate signed-in account): Live > Watch live.
   Check picture, tap Unmute sound, verify spoken audio. Send a chat message.
   Seller pins the message; phone confirms. Tap Cheer once; seller sees 1.
   Seller can switch pinned product and phone can choose options.
3. Seller: announce an existing active demo coupon (create one beforehand
   under Grow your shop if none are active). Phone checks code, copies if
   supported, adds eligible item to cart and applies code before checkout.
   No real payment/delivery. Check totals before placing any simulated order.
4. Optional: test slow mode with two quick comments; mute/unmute host mic,
   turn camera off/on, and reconnect phone. Owner > Broadcasts: confirm
   counts and duration. End live on laptop; phone should return to live list.
5. Rehearse from different networks using the existing relay configuration.
   Start with 2 viewers, then 4. Six remains experimental and Data saver
   only. Check network stability, sound, video, and actual device heat/load.

LIMITS
This is a private, single-instance peer-to-peer WebRTC test, NOT a managed
broadcast/CDN or production streaming architecture. Four viewers is the
standard room cap, six experimental, 24 aggregate joined viewers and at
most 20 active rooms. No guarantee of resolution, low latency, availability
or international-scale viewers. Live signaling/engagement state is volatile.
Media connections and TURN credentials depend on the existing relay config.
No replay/recording, real payment, real courier, or commercial launch.
Keep the existing persistent SQLite disk and backup practice; do not delete
existing records. V29 is intended for commercial infrastructure preparation.

VALIDATION
Local HTTP regression checks passed for historical refund and order-history
restoration, strict room limits and 24-slot admission, mocked Cloudflare
credential configuration, and V27→V28 data preservation, coupon
ownership/expiry, chat moderation and slow mode, reconnect-safe cheers,
owner counters and session resets; V27 marketplace suite (V26→V28 migration,
photos, variants, stock conflicts, pricing, refunds/transfer tests, catalogue
and restart persistence) passed. Node mock DOM/media tests passed for
camera rehearsal, track reuse and shutdown, permission rejection, delayed
prompt cancellation, offer/chat displays, viewer reconnect and stats.
A physical camera, microphone, live ICE/TURN video/audio, real browser
rendering and multi-network/room capacity were NOT verified by these tests.
The installed Chromium launcher had no browser binary. Test on laptop
and phone before considering this release verified for live media.

HISTORICAL RELEASE NOTES (V27 AND EARLIER)
The previous instructions below are retained as reference. Use the V28
deployment instructions above, not historical version numbers or URLs.

VYRO LIVE 27.0 — Professional Marketplace Edition
23 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

DEPLOY V27
1. End any demo broadcast. Securely back up the existing demo database.
   Keep the existing GitHub repository, Render service, persistent /data,
   VYRO_DB and existing environment variables untouched. Never upload
   passwords, keys, secrets or databases to GitHub.
2. Extract this ZIP into a NEW folder named VYRO27. Upload all 16 root files
   (not the enclosing folder) to the existing repository:
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit to main: VYRO LIVE 27.0 upgrade.
3. Wait for Render to finish deploying. Refresh both marketplace and owner:
   https://vyro-live-2lvj.onrender.com/?v=27
   https://vyro-live-2lvj.onrender.com/owner?v=27
   On laptop press Ctrl+F5. Verify version 27.0, existing Database ID, demo
   orders, balances and listings. Stop if records or ID unexpectedly differ.
   No new environment variables or paid service are required.

V27 CATALOGUE TEST SEQUENCE
A. On laptop, sign in as approved seller. Studio > List a product.
   Create a fictional Demo T-shirt, category Fashion, price Rs 750 and
   stock 10. Provide a clear description and one main photo if available.
   Upload only authorised or fictional test images. Test data only.
B. In Studio inventory find this product. Open Gallery (0/4 or 1/4).
   Select photo slot 2, upload another image and Save photo. Repeat in
   slots 3 and 4 if desired. Main photo is managed in Edit listing.
   Additional photos are individually compressed as JPEG by the browser;
   max resulting image 225,000 bytes, original input up to 15 MB.
   Existing main photos are preserved. Hidden/paused listings' photos
   are not viewable via public preview image routes.
C. Open Manage variations. Add two rows: M / Black, stock 4; L / White,
   stock 6. Save and confirm total 10. A single size or colour is valid;
   duplicate combinations are rejected, up to 40 total, all at the same
   base listing price. Saving explicitly sets available stock across rows.
   Existing option IDs persist for unchanged combinations; removed options
   cannot be purchased. Renaming an option changes its identity. Use one
   stock quantity instead removes the options, retaining total stock.
D. On phone sign in as a separate demo customer; find Demo T-shirt via
   search. Tap Choose options, tap gallery thumbnails, choose M / Black,
   add to cart. Return to Explore and add L / White. Two separate lines,
   each Rs 750. Choose home delivery to Port Louis (default Rs 100 per
   seller) and verify Rs 1,600 total and Rs 75 product commission.
   Or select collection (Rs 1,500; same commission). Simulate success only.
   After checkout verify stock M / Black = 3 and L / White = 5, total 8.
   Existing listing price, promo, delivery, commission and payment rules
   continue to apply. Variant choice is recorded in the order product
   display name, preserving the purchased option in orders, invoices,
   delivery notes, transfers and reports, even after future stock edits.
   Full-line demo refund behavior is unchanged; restocking is manual.
E. Search by product, shop, description, category or option text. Filter
   in-stock listings or min/max price, sort by newest/price/most-liked.
   Marketplace now searches database-wide and displays 24 per page
   (up to 501 pages in this preview). Search matches literal text;
   in-stock is listing-wide, not a guarantee that each option is available.
   Featured/saved/shop lists retain their existing size limits.
   Share product from its detail view; links still require preview access.
F. Existing bank-transfer quotes remain valid if the listing, price and
   selected option/stock remain available. No stock is reserved. If a
   selected option is removed or no longer available, matching is recorded
   as a fictional exception with no order. New checkouts reject unavailable
   options and check stock atomically, including multiple lines per seller.
G. During live show, a featured product with variants opens option selection
   before cart addition. Streaming implementation itself is unchanged.
   Verify this on both devices during the next streaming rehearsal.
H. Check old and new orders, dashboard totals and finance documents.
   Existing simple products continue as before. All new schema additions
   are local migration-tested, including previous pending demo transfers,
   retries, commissions, delivery, concurrent stock, and restart persistence.

PREVIEW LIMITS
Four photos per product (main plus three extras), up to 40 options, same
price per option. Max 25 cart lines. No actual payments, courier, customers,
tax invoices or commercial launch. No production-grade load testing or
security certification; upcoming commercial infrastructure/payment stages
remain essential. Python API and UI mock-DOM tests passed locally.
Actual browser/mobile gallery uploads, live media and device print preview
must still be verified after deployment.

HISTORICAL VERSION 26 NOTES (not current deployment instructions)
---------------------------------------------------------------
VYRO LIVE 26.0 — Demo delivery management
22 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

DEPLOY V26
1. Stop any demo broadcast. Securely back up the existing demo database.
   Keep the existing Render service, persistent /data, VYRO_DB and environment
   variables. Do not upload any passwords, secrets or database to GitHub.
2. Extract this package into a NEW folder named VYRO26. Upload all 16 files
   (not the folder) to the existing repository, replacing matching files:
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit to main: VYRO LIVE 26.0 upgrade.
3. Wait for Render to finish deploying, then refresh:
   https://vyro-live-2lvj.onrender.com/?v=26
   Confirm 26.0 on laptop and phone. Compare the owner Database ID, existing
   orders and balances against the V25 baseline. Stop if any are missing.
   No new service or environment variable is required.

V26 FEATURES & TEST SEQUENCE
A. Buyer: put a Rs 1,500 product in the cart, select Home delivery (demo),
   choose Port Louis. Assuming the default rate and no promo, the charge
   is Rs 100, total Rs 1,600, VYRO commission Rs 75, seller share Rs 1,525.
   All values are fictional; use fictional recipient/address and simulated
   payment. Seller receives delivery fees in the simulated share, not VYRO.
   A 10% eligible code lowers the product subtotal to Rs 1,350 and VYRO
   commission to Rs 67.50; delivery stays Rs 100. Fees apply per seller, not
   per item, and are allocated among that seller's lines in cents in
   proportion to discounted merchandise. Full-line demo refunds include
   that line's allocated fee; only its product commission is reversed.
B. Seller: Orders > Outstanding sales. Advance to Confirmed, Packed,
   Dispatched, Delivered. A fictional tracking reference is created on
   dispatch. Buyer sees it in Orders. Seller can print a demo delivery
   note. It is not a shipping label or proof of delivery.
C. Buyer: another checkout with Collect from seller (demo) has no fee.
   Only a fictional recipient is needed. Seller confirms, packs, marks
   ready for collection, then collected. Collection reference is generated
   at readiness. Collection notes are printable. No real pickup arranged.
D. Owner dashboard > Deliveries. Filter by method and status, search by
   order or reference. The owner may change a district rate for future
   demo checkouts (Rs 0 to Rs 1,000 per seller). Rate changes are logged.
   Initial illustrative rates are Port Louis / Plaines Wilhems Rs 100;
   Pamplemousses / Moka Rs 125; Riviere du Rempart / Flacq / Black River
   Rs 150; Grand Port / Savanne Rs 175. They are arbitrary test data,
   NOT researched tariffs or actual courier quotes. No Rodrigues or
   international shipping in this initial simulation.
E. Pending fictional bank-transfer requests retain the original delivery
   and discount quote until their 24-hour expiry. New checkout rejects
   stale fee quotes. No stock is reserved by a pending transfer.
F. Check finance reports, exports, invoice and receipt delivery breakdown.
   Gross/net totals include the delivery charge, and 5% commission only
   applies to discounted merchandise. Existing legacy lines retain their
   old monetary values and status. Collection and home delivery share
   an internal status sequence but show distinct labels to the users.
   Earlier API clients without delivery fields retain legacy fee-free
   checkout behavior for demo compatibility; the V26 UI requires choice.
G. Restart the existing test service only after a secure backup, then
   verify Database ID, orders, rates and tracking references persist.

PRIVATE TEST ONLY: No real money, delivery address, courier integration,
actual collection, tax invoice or commercial launch. V26 is additive and
locally regression-tested against V25 and V24 with synthetic records.
Browser UI logic and printable content were tested with mock DOM; real
phone/laptop deployment and printing need your verification.

HISTORICAL VERSION 25 NOTES (not current deployment instructions)
--------------------------------------------------------------
VYRO LIVE 25.0 — Marketplace growth
22 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

DEPLOY V25
1. End any demo broadcast. Back up the existing demo database securely.
   Keep your existing GitHub repository, Render service, persistent /data,
   VYRO_DB and existing environment variables untouched. Never upload
   passwords, secrets or databases to GitHub.
2. Extract the ZIP into a NEW folder named VYRO25. Upload all 16 root files
   to your existing repository (replace the corresponding files):
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit to main: VYRO LIVE 25.0 upgrade.
3. Wait for the existing Render service to deploy automatically.
   Refresh https://vyro-live-2lvj.onrender.com/?v=25 on laptop and phone.
   Confirm 25.0. Open /owner and compare Database ID, balances and orders.
   If data or ID has unexpectedly changed, stop and investigate storage.
   No new environment values or new web service are required.

VERSION 25 — TEST SEQUENCE
A. Sign in as a fictional approved seller. In Studio, Shop audience shows
   current followers, product likes on visible products, upcoming shows,
   active codes and discounted demo order lines. Current counts, not
   unique visitors or historical engagement metrics.
B. Manage shows & codes: schedule a title and Mauritius date/time at
   least one minute in the future (up to 90 days). Optional own listing.
   Browse Upcoming live shows as a buyer; share the private event link.
   Sellers must start the actual demo broadcast manually. No scheduled
   camera start, SMS, email or push notifications. Shows are visible until
   two hours after the scheduled start unless cancelled; past shows in
   Studio are history. Seller can cancel an announcement.
C. Like and follow another seller's listing/shop. Open Saved & followed
   from Explore. Unliking/unfollowing removes it. Restricted listings
   or shops are not shown; latest 100 of each collection displayed.
D. Owner dashboard > Seller approvals: Feature shop / Unfeature shop.
   Listings: Feature / Unfeature. Explore shows up to 12 featured products
   and 12 shops. Only approved active shops and visible in-stock products.
   Hidden, paused or suspended listings do not become visible by featuring.
   These are owner-curated, not paid placements.
E. Studio > Manage shows & codes: create a globally unique 3–24 character
   code (letters, numbers and hyphens), 1–50% off, future expiry in MU time.
   Buyer puts eligible product(s) in cart, enters code and taps Apply.
   One code per cart, applicable only to issuing seller's items.
   Cart changes require reapplying. Discounted unit price rounded half-up
   to whole cents, minimum 1 cent. The server revalidates the quote.
   No change to price on a listing. Seller funds discount; 5% VYRO
   commission is rounded on the discounted line total.
   Example original Rs 1,000, 10% code: buyer demo total Rs 900,
   VYRO Rs 45, seller Rs 855 before any expenses. Taxes, delivery and
   real bank charges remain excluded. Simulation only; no real charges.
F. Try both successful instant demo payment and Rehearse bank transfer
   with a code. A transfer locks the quoted discount for its 24h
   lifetime; disabling or expiring a code stops new checkouts, not
   existing quotes. Exact fictional credits still require current stock,
   unchanged original price, name, seller and listing availability.
   No stock reservation. Incorrect/duplicate credits cannot create orders.
   The buyer's demo invoice/receipt lists the applied code and discount.
   Finance reports and refund calculations use the actual simulated
   discounted amount. Old orders are unchanged.
G. Share product, shop, event, or live broadcast links. Private preview
   credentials are still required. Live links only work while the
   broadcast exists; sign in and tap Watch live. No automatic joining.
   Older visible product links can be opened directly by ID.

Local tests verified V24 migration and identity, historical transactions,
buyer collections and visibility, feature permissions, event cancellation,
coupon scopes, cent rounding, corrected quote enforcement, duplicate
instant and transfer requests, matched discounted credits, refund,
invoice/receipt, finance totals, and prior finance/report flows.
No real payments, documents, tax invoices, seller verification, or
delivery integration. Review and approval before commercial use remain
outstanding. Test the actual deployed phone and laptop experience.

HISTORICAL V24 AND EARLIER INSTRUCTIONS (reference only; deploy V25 above)
---------------------------------------------------------------------
VYRO LIVE 24.0 — Business & financial reporting
21 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

DEPLOY V24
1. End test broadcasts. Back up your existing demo database securely.
   Keep persistent /data, VYRO_DB and every existing Render secret.
   Do not upload the database, .env, secret values or passwords to GitHub.
2. Extract this NEW ZIP into a NEW folder named VYRO24.
   Confirm README.txt says VYRO LIVE 24.0. Upload all 16 files (including
   updated finance.js; keep Dockerfile too) to the existing repository:
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit to main: VYRO LIVE 24.0 upgrade.
3. Wait for Render to show green Live. If needed, Manual Deploy >
   Deploy latest commit once. Refresh with Ctrl+F5 on laptop.
   Open https://vyro-live-2lvj.onrender.com/?v=24
   Confirm 24.0 on laptop and phone. Close/reopen the installed web app
   online to fetch the update. No new environment variables needed.
4. Owner dashboard: compare Database ID, existing accounts, orders,
   demo payments, payouts, refunds and seller approvals. If the ID
   unexpectedly changed, stop and investigate storage configuration.
   Confirm the old instant-demo checkout and video/audio work.

PHASE 24 — BUSINESS & ACCOUNTING REHEARSAL
Local tests passed: actual V23 database migration/restart, previous
checkout and reconciliation tests, owner and seller authorisation,
day/week/month filters, CSV exports, customer document authorisation,
fee rounding/counting, declined payment exclusion, refund totals,
estimate isolation, prior live signaling, support and account features.
JS DOM mocks tested period inputs and print documents. Actual new
browser rendering / printing and real media streams still need your
laptop and phone tests. No deployment or bank connection was made here.
No actual bank or gateway, tax invoice, real charge or payment operation.
There are no database schema changes: Version 23 records are reused.
1. Owner > Finance reports. Choose Daily, Weekly (Monday–Sunday), or
   Monthly, and a sale date/month (Mauritius time). Weekly uses any day
   in the desired week. Load report. With the current four demo order
   lines in December 2026, expected net sales Rs 5,500, commission
   Rs 275, net seller earnings Rs 5,225, assuming no further test events.
   Daily 21 Dec should show the new Rs 1,500 order, commission Rs 75.
   Seller ID is optional: leave blank for all, or enter a seller ID from
   the Seller breakdown (e.g. 1). Load report, export CSV, print/save PDF.
   Each seller can open Orders or Demo earnings & payouts > Sales &
   commission statement; own sales only. Original and reversed commission
   are visible in order lines and exported reports, along with net figures.
   Refunds adjust the original sale date, not the refund date or cash flow.
   Existing monthly APIs remain available; no past accounting is changed.
2. The owner report includes Platform cost & earnings estimate. Select
   a period, enter an illustrative processing rate (%), a fixed fee per
   successful payment (Rs), and total other expenses for that period (Rs).
   Calculate estimate; it always uses all sellers, even when the report
   is filtered to a seller. It counts one fee per successful demo payment
   (including refunded payments), not per order line. Fees are rounded
   per payment to the nearest cent, assumed not returned after refunds,
   and applied uniformly to all payment methods for illustration. The
   result is net VYRO commission less estimated fees and expense input;
   it is not actual profit, a bank quotation, tax advice or a cash ledger.
   Inputs are not stored; change them to compare scenarios. Print / save
   estimate PDF. Example using December's Rs 7,000 gross successful
   payments: 2% with zero fixed fee and Rs 100 other expenses yields
   Rs 140 hypothetical fees and Rs 35 estimated operating result, if
   all previous test amounts and dates remain unchanged.
   No fee is charged to customers, deducted from sellers or posted to
   accounts. Buyer-paid fees would require separately approved rules.
3. Buyer > Orders > Payment history > successful payment. Choose Print
   demo invoice or Print demo receipt. New itemised print documents include
   demo payment reference, checkout/transfer reference where applicable,
   order IDs, current seller shop name, quantity, unit price, original
   amount, refunds, net simulated amount, and available fictional delivery
   details. The documents are loaded from buyer-authorised server records
   and are marked SIMULATION ONLY, not tax invoices or proof of payment.
   Matched transfer screen also offers the two print buttons. Pending
   transfers print a request only, never a receipt.
4. Retest V23 transfer matching, payout/refund and order tracking. Check
   owner launch readiness remains disabled. Recover original Render login
   before commercial launch; do not make a new service. If auto-deploy
   works, verify version 24.0 and database ID on the existing service.
   Back up the original persistent database securely. Do not upload bank
   details, login credentials, or any real customer data.

PHASE 23 — DEMO BANK TRANSFER REHEARSAL
IMPORTANT: No real bank account, actual bank statement, real funds, or
payment provider is connected. Do NOT send money or share bank information.
The following process is entirely fictional and does not prove a real payment.

1. On a fictional buyer account, add another approved seller's product to
   Cart. Complete fictional delivery details and demo confirmation.
   Choose "Rehearse bank transfer", then "Create demo transfer reference".
   A unique BT-D- reference and exact amount are generated. Your cart
   becomes a pending demo transfer request, NOT a confirmed order.
   View it in Orders > Demo bank transfers; optionally Print demo invoice
   and use your browser's Save as PDF option. It is not a tax invoice.
   Requests expire after 24 hours. No stock is reserved; no order,
   sale, commission, fulfilment or payout is recorded yet.
2. Owner: /owner > Bank reconciliation > Fill sample from pending requests.
   Review the fictional CSV. Its format is exactly:
     demo_transaction_id,reference,amount_mur
   Each credit must have a unique SIM- ID and BT-D- reference, with a
   positive decimal MUR amount. Sample rows use a stable synthetic ID.
   Check the fictional-data confirmation and Import and match demo credits.
   Use only this synthetic format, not MCB or another real bank export.
   Save sample CSV is optional; you can open it in Excel before import.
3. On exact full-amount match, the server checks the buyer, seller,
   listing, name, price and available stock again, then atomically
   records demo payment, order(s), stock change and rounded 5% commission.
   It uses the existing demo ledger: no double counting in reports.
   The buyer sees a matched reference, linked demo payment/order IDs,
   an in-app update and Print demo receipt after refreshing transfers.
   Order tracking, refund support and simulated delivery/payout flows
   work as with the previous demo checkout.
4. Re-import the same CSV: duplicate rows are ignored, without another
   sale or stock change. If a synthetic ID is reused with different
   amount/reference, the entire batch is rejected. Batch limit 200 rows.
   Unmatched amounts, unknown references, cancelled/expired requests and
   duplicate credits against a matched reference are logged separately.
   If exact credit matches a changed/unavailable listing or suspended
   buyer, the request becomes an exception; no order or money moves.
   Partial/overpayment, late credit, refund of unmatched credits and
   manual adjustments are NOT implemented. Cancel a pending request or
   create a new fictional checkout to test again. Existing matched
   orders use the original demo refund flow, not the credit log.
5. Test mismatch: create a new transfer, fill sample, change amount by
   Rs 1 and give the fictional transaction its own unique SIM- ID.
   Import; expect Amount mismatch and no order. The correct exact
   fictional amount with a DIFFERENT unique SIM- ID may then match.
   Never reuse a synthetic reference as instructions for an actual bank
   transfer. The credit log is an exercise, not a balance sheet.
   Buyer can cancel an unexpired pending request. No stock reservation.

PHASE 23 — EXISTING DEMO REPORTS & PRINTING
- Owner > Finance reports: select month and Load report. Gross sales,
  demo refunds, net sales, original/reversed/net 5% commission and net
  seller earnings are computed from existing and newly matched orders.
  Seller breakdown is capped at 250 shops; order detail displays latest
  100 rows; total figures cover all dated matching orders in that month.
- Seller: Orders > Seller statement, or Demo earnings & payouts >
  Sales & commission statement. See only your own sales, never other shops'
  private figures. These reports attribute refunds (even later refunds)
  to the original sale month in Mauritius time, not actual cash flow.
  Records without an original sale date are not assigned to a month.
  No tax calculations, actual bank charges, real earnings, or payout
  settlement statements are included. No bank fee
  allocation or buyer surcharge is implemented.
- Export CSV (Excel): financial totals and up to 10,000 order lines.
  No real bank data. Print / save PDF uses native browser printing;
  select Save as PDF where supported. Print demo receipt is also in
  Payment history. Every printed financial document clearly states
  simulation only, not a tax invoice or proof of payment.
- Owner/seller report endpoints require existing owner/account access.
  Transfers are private to the buyer; only owner imports synthetic
  statements. All real payments and commercial launch remain disabled.
  No automatic bank connectivity, real bank feeds or transfer initiation.
  Actual MCB or other approved provider integration needs separately
  approved access, data format, security, reconciliation, settlement,
  and a production compliance review. Do not paste credentials into VYRO.

TEST STATUS
- Local HTTP/SQLite tests: V22 -> V23 database preservation; fictional
  transfer request, replays, authorization, exact/mismatch/unknown credit,
  atomic rollback/concurrent import, cancellation/expiry/listing change,
  linked order/refund/commission reports, CSV, restart/idempotence passed.
- Local Node mock UI tests passed for new transfer and finance views as
  well as previous account, seller, owner and media flows. Actual browser
  rendering, print/PDF export, phone testing and multi-device video/
  network validation remain to be checked after deployment; there was no
  working Chromium executable in the local environment. Not production
  certification. No live site or GitHub/Render change performed here.
- V23 adds two tables. Prior orders and financial ledgers remain demo
  records; no historic payments are reclassified as actual funds.

PREVIOUS VERSION FEATURES (preserved)
PHASE 22 — OWNER LAUNCH READINESS
- Owner dashboard > Launch readiness. Eight external review topics:
  business/platform setup, policies/privacy, seller verification,
  approved payment provider, payment sandbox/reconciliation,
  independent security review, backups/recovery, and device/capacity.
- Status: Not started, In progress, Review recorded. Save a brief
  non-sensitive note. A recorded review is NOT independent assessment,
  legal compliance, actual provider approval or a release authorization.
  All eight can be recorded while commercial launch is still disabled.
  These statuses are owner tracking notes only.
- The existing private access gate, owner password, demo checkout
  and payout flows remain in force. No public-release switch, real
  funds, external identity verification, card or bank collection.
  No provider has been selected or connected. The owner still needs
  to arrange separate reviews and production implementation.
- Payment integration preparation: before choosing a provider, confirm
  marketplace model, MUR, merchant/seller onboarding, settlements, risk,
  costs and responsibilities with the provider and appropriate advisers.
  Implement a separate provider sandbox, using approved hosted checkout.
  Design a provider transaction reference tied to each internal checkout,
  server-side verification of signed callbacks and amount/currency,
  idempotent processing under retries, reconciliation of provider records,
  refund/payout failures and discrepancy handling. Never treat a browser
  redirect alone as payment confirmation. Keep sandbox and production
  credentials separate, secret and out of GitHub. Do not run actual
  payments against the demo ledger.

PHASE 22 — HELP CENTRE
- Account > Help centre. Sign in. Choose a topic and submit a fictional
  ticket subject and message. Maximum 10 active tickets per user, 10
  new tickets/day, up to 20 messages/ticket. Each user sees only their
  tickets (latest 50, active first).
- Owner dashboard > Help tickets. Owner can inspect latest 100,
  reply, receive a customer follow-up, or reply and close. The customer
  can follow up after an owner answer. Refresh Help to see the thread.
  Owner replies/closure generate the customer's in-app update.
- Use Orders for demo cancellations, refunds and disputes. Help tickets
  do not alter financial records. Never paste real personal information,
  addresses, identity documents, passwords, recovery codes, payment
  information or API credentials into a demo ticket or launch note.
- Help includes private preview rules, not final commercial terms,
  legal advice or a final privacy notice.

PHASE 22 — SELLER LAUNCH REHEARSAL
- Open Studio from an existing approved fictional seller account.
  Open seller checklist. Select a fictional seller type and confirm five
  demo training checks, plus the fictional-use acknowledgement.
- Owner dashboard > Seller rehearsal. Enter fictional feedback and
  Record demo review or Request changes. Seller can refresh their
  checklist, see feedback and resubmit if changes are requested.
- Separate from actual seller approval and identity verification.
  No ID images, documents, registration numbers, banking information
  or real business details are requested. No verified badge is granted.

TEST RESULTS AND LIMITS
- Automated local Python HTTP/database tests and JavaScript mock UI
  tests cover V21->V22 migration, existing features, new authorization,
  seller rehearsal, launch lock, ticket privacy, messages and restart.
  Actual mobile/browser rendering of V22 remains to be tested after
  deployment (local Chromium executable was unavailable).
- No change to live.js, video transport, payment/refund balances, existing
  accounts, or the V21 install icons/manifest. Additional database tables
  are additive. The extra owner workflows and notices persist on the disk.
- V22 completes the planned private-preview feature sequence; it is NOT
  a commercial launch-ready certification. External business, privacy,
  payment, security, backups, support and real traffic/media validation
  and any required production code changes remain outstanding.

PHASE 21 — ACCOUNT SECURITY, UPDATES AND INSTALLABLE WEB APP
- Account > Account security shows current and other active sessions,
  approximate browser platform, sign-in date (not known for old sessions)
  and expiry. Session tokens are stored as SHA-256 digests, not raw bearer
  credentials. Existing sessions still expire after 24 hours. Old database
  backups may contain raw tokens. Protect backups and browser access.
- Sign out other sessions requires current account password and leaves
  this browser signed in. Revoked sessions cannot make new authenticated
  requests. The UI checks for ended sessions during updates polling.
  Because live signaling is account-scoped, revoking other sessions ends
  ALL ongoing broadcasting/viewing for that account. Requests already
  in flight may finish. Use a separate fictional test account first.
- Change password requires the current password plus a different new
  password of 12–256 characters. This revokes every session and the old
  recovery code. Sign in again and save a fresh recovery code privately.
  Finish pending checkout or payout first. Never share passwords/codes.
  Existing account passwords and registration rules remain compatible.
- Updates combines original order alerts with new security alerts,
  seller application/approval decisions and demo payout activity.
  Read individual updates or mark both sections read; each shows the
  latest 50. No pre-upgrade account alerts are backfilled. Notifications
  are in-app only; no email, SMS or device push.
- Mobile: open the HTTPS site in the normal phone browser (not an embedded
  chat browser). Go to Account > VYRO on your phone, or browser menu.
  If supported, use Install app or Add to home screen. Launch the icon
  and sign in if prompted. Actual install availability depends on browser,
  private access authentication and device settings. No native Android/iOS
  store release. The service worker does NOT cache private pages, credentials,
  APIs or transactions. Internet access is required; offline navigation shows
  a generic reconnect message.
- Test on laptop and phone again: verify V21, log in with a fictional
  account, inspect the new security panel and Updates, sign into the same
  fictional account in two browsers, revoke other sessions, check both.
  Test password change using a disposable test account only. Attempt mobile
  install, then verify existing video/audio, manual reconnect and simulated
  purchases as in V20 below.
- Automated local tests cover V20->V21 migration, session hashing, access
  isolation, consent and password checks, recovery invalidation, alerts,
  existing order/payment/payout/refund flows and live signaling. Real mobile
  installation, camera permissions and device/network capacity still need
  testing. This is not a production security audit, identity verification,
  multi-factor authentication, payment service or commercial launch.

PHASE 20 — LIVE TEST ON LAPTOP AND PHONE
- On seller laptop, Studio > Go live. Select a title and product. Choose
  4 / Standard test and Balanced video quality. Start camera & broadcast.
- On phone sign in to the separate buyer account. Live > Watch live.
  Tap Unmute sound. Verify picture, audio, chat, switch featured product,
  and add to cart without leaving the broadcast.
- Watch the live connection panel: joined viewers / room capacity,
  reported connected count, peak joined count and rejoin count. Joined
  is a reserved signaling seat, not proof that video plays. Rejoins
  count seat replacements while the earlier membership is still active.
  Host and owner see the requested quality preset. Viewer stats may
  show frame dimensions, fps, received video kb/s and RTT if supported.
  Statistics stay in the viewing browser; no raw addresses, candidates
  or network measurements are stored or displayed in the dashboard.
- With video playing, tap Reconnect video on the phone. The phone
  should rejoin the same room without taking an additional seat,
  negotiating a new connection and keeping the sound preference.
  Wait for media to resume. Verify the count remains one, and host
  camera stays on. Tap Unmute if browser autoplay requires a gesture.
- Optional: briefly interrupt the phone internet with the host still
  broadcasting, then restore the network. The app retries signaling
  with bounded backoff and can renegotiate a failed video connection.
  Wait for media or tap Reconnect video. If the room has expired
  or the server has restarted, a new broadcast is needed. Mobile OS
  background throttling can interrupt the preview.
- Owner dashboard > Broadcasts. Refresh to show current room status,
  joined/cap, client-reported connected and reconnecting counts,
  peak, reconnect replacements, quality preset, uptime and host poll
  delay. Confirm the overall joined viewer count and global cap; the
  owner may end a room as before. Counts are ephemeral and client-
  reported, not independent measurement of service or media quality.
- Test capacity in stages: 2 viewers (small room), then 4 standard
  viewers with separate signed-in test devices/tabs. Six-viewer mode
  is EXPERIMENTAL and is restricted to Data saver. Try only after
  successful smaller tests, with trusted testers. Stop or reduce
  capacity if upload bandwidth, media quality or stability degrades.
  Peak and rejoin counters reset on a new room. Global admission
  is limited to 24 joined viewer seats across all rooms, NOT a
  proven media capacity or concurrent user guarantee.
- Data saver requests 360x640 ideal capture, 18 fps and up to 350 kb/s
  video per connection; Balanced 540x960, 24 fps and 650 kb/s;
  HD test 720x1280, 30 fps and 1.1 Mb/s. Actual orientation, resolution,
  frame rate, bitrate and audio overhead vary by browser and network.
  The camera frame-rate constraint has a fallback; unsupported sender
  parameter settings are ignored. Quality is selected before starting.
- Polling is faster during connection negotiation and slower while
  connected or a host has no viewers. Changed-only product, catalog
  and chat snapshots reduce repeated payloads. Signal requests have
  bounded timeouts; transient poll failures do not immediately stop
  the camera. Control timeout after about 45 seconds: host may need
  to restart. Server member expiration remains 60 seconds, room 65.
  Automatic viewer renegotiation is bounded to three attempts per
  unstable period, with manual reconnect available. A new watch key
  is scoped to its signed-in account and room, and stale reconnect
  attempts cannot replace the latest active peer. A lost response
  can leave a seat until expiry, especially after a reload.
- Existing Cloudflare TURN request and credentials are unchanged.
  This is STILL peer-to-peer; the broadcaster sends media individually
  to each viewer. TURN is connectivity support, not a media CDN/SFU.
  No external SFU or streaming service has been provisioned or
  integrated. A future production-scale release needs a media service
  architecture, independent load testing, cost/quality evaluation and
  operational monitoring. Do not promise six or 24 working media
  streams on existing hardware merely because admission tests pass.
- Local API/migration and Node simulated client tests passed, including
  V19 persistence, duplicate/stale retry protection, full-room rejoin,
  six-seat admission, global 24-seat admission, delta snapshots and
  owner telemetry. Local browser/camera and multi-device media/load
  tests are not verified; repeat on actual devices and networks.
- Payments, payouts, deliveries and refunds remain demo only.

PHASE 19 — DEMO ORDER SUPPORT TEST
- Buyer (phone): Orders > demo order #3 (Bluetooth Speaker, Rs 1,500,
  Order placed) > Request order support > Cancellation request.
  Choose Ordered by mistake, optionally enter a fictional note, submit.
  Cancellation is allowed until dispatch; returns only after delivery;
  disputes may be opened during any original delivery stage.
- Seller (laptop): Orders > Sales, filter Open case. Open the Speaker
  order and click Respond to request. Choose Agree to request or Disagree.
  While a case is open, fulfillment is paused. The seller response is
  recorded once; the platform owner makes the final decision.
- Owner: /owner > Order support. Select that case, type a fictional decision
  reason (e.g. "Demo cancellation approved"), then Approve demo refund.
  Confirm. No real funds, shipping or return occurs. A rejection closes
  the case and resumes fulfillment when relevant. One case per demo order.
- Expected after refund of #3 if no other orders were placed:
  original demo gross Rs 5,500 and original commission Rs 275;
  demo refund Rs 1,500 and reversed commission Rs 75;
  net demo sales Rs 4,000, net commission Rs 200, net seller earnings
  Rs 3,800. Previously completed demo payout Rs 3,800 remains unchanged.
  Seller awaiting delivery Rs 0, available Rs 0. Buyer Orders shows
  Demo refunded and a reference; Payment history shows the refunded amount.
- The owner can approve a full refund of one order line, not an arbitrary
  partial amount. On a multi-item checkout, only the selected order line
  is refunded; other lines remain unchanged. Original payment/checkout
  records are immutable, and refunds are recorded separately. Period
  reports attribute refund adjustments to the original sale date.
- Delivered orders with an open case pause new and pending demo payouts
  for that seller until the case is resolved. A delivered refund requires
  enough unreserved delivered seller earnings; owner may reject a pending
  payout to release the balance. If earlier completed payouts leave
  insufficient earnings, refund is blocked and the case may stay open
  for manual reconciliation. This version has no clawback, negative
  balance or completed-payout reversal mechanism.
- NO AUTOMATIC RESTOCK. Older orders lack reliable product IDs, and actual
  return condition is not known. Seller may manually update the correct
  listing stock after simulated inspection. Prior reviews are preserved
  as historical purchase feedback, but refunded orders cannot be reviewed
  or edited again. Gross sales and item counts remain historical; net
  totals are displayed explicitly. New dispatch steps generate fictional
  tracking references; no courier or real tracking API is connected.
- New buyer/seller order updates cover cases, responses and decisions.
  Owner audit log records decisions; transaction and payment CSV include
  refund fields. The owner case list displays up to 250, open cases first.
- Check video/audio between laptop and phone again. The existing
  Cloudflare request and live.js have not changed; no streaming capacity
  increase in this version. All local API and migration tests passed,
  including actual V18 migration with a completed payout and concurrent
  duplicate-refund tests. Node client/owner rendering checks passed.
  Real browser/device/network tests remain necessary.
- Real shipping, return authorization, payment refund and dispute handling
  must be integrated separately with approved providers and business
  procedures before public launch. This is only a private test.

PHASE 18 — PAYMENT TEST
- Owner: unlock the existing dashboard. Open Demo payments. Existing demo
  sales, e.g. Rs 4,000 and Rs 200 commission, should match the transaction
  ledger if no other sales have been made. The CSV exports simulated records,
  not merchant or bank statements.
- Buyer: add a product owned by ANOTHER seller to the cart. Enter only
  fictional delivery details and tick the demo confirmation. Choose
  "Simulate declined payment" and tap Simulate payment. The cart stays
  intact. No new order, stock change or commission; the failed attempt is
  recorded in Payment history. Test "Simulate cancellation" similarly.
- Then choose "Simulate successful payment" and tap Simulate payment.
  Confirm exactly one new checkout, a demo payment reference, updated stock
  and 5% commission rounded to the nearest cent for each order line.
  For Rs 750, commission is Rs 37.50 and seller share is Rs 712.50.
  Check buyer Orders > Payment history and owner Demo payments.
- Every payment attempt is simulated locally; no third-party network call
  or card/bank input. Existing checkout retry keys are compatible. One
  attempt key represents one immutable outcome; a confirmed decline or
  cancellation can be retried with a new key. A network timeout should
  be retried with the SAME request. Stock and order updates are atomic.
  The legacy single-buy API remains demo-only for older clients; use the
  cart checkout for new testing (the legacy API has no retry key).
- Seller: Studio > View demo earnings & payouts, or Orders > Demo earnings
  & payouts. Existing delivered orders are eligible to request a demo
  payout; undelivered orders are excluded. For the original Rs 4,000 of
  delivered demo orders, expected available total is Rs 3,800.
- Request demo payout. The UI requests the full available balance.
  One pending request per seller; it reserves the amount so it cannot be
  requested twice. Owner: Demo payouts > Complete demo or Reject. Complete
  only changes the simulated ledger; Reject releases the reservation.
  Refresh the seller payout panel; the status and available balance update.
  Earned = awaiting delivery + available + reserved + completed.
  No bank account data, real payout, wallet funds or financial settlement.
- Additional validation: test both seller storefronts, buyer/seller account
  isolation and an existing live broadcast. Cloudflare and live.js are
  unchanged. Local API/DB tests and client rendering smoke tests passed;
  live browser/device/network checks remain required.

REAL PAYMENT INTEGRATION — STILL NOT CONNECTED
- A merchant/payment provider and its marketplace or seller settlement
  arrangement must be selected, approved and tested. This release has no
  provider integration, no live or sandbox processor account, no payment
  credentials and no real collection or money movement.
- Future work must keep real payments/settlements strictly separate from
  these demo records. Do not convert historic demo orders or payouts into
  real financial records. Implement the chosen provider's hosted checkout,
  server-side authenticated callback verification, unique provider event
  handling, amount/currency/order checks, reconciliation, refund and
  chargeback workflows, and separate seller settlement accounting. Validate
  those requirements against the selected provider's current documentation.
- Do not remove private-preview access or accept real customer/card/bank
  details before provider approval, independent security review, delivery
  and refund policies, and formal business/legal readiness.

PHASE 17 — TEST IN THIS ORDER
- Existing VYRO Electronics seller: Studio should show Selling access approved.
  Click View my shop. On the buyer phone, Explore > Browse shops, then open the
  shop, follow/unfollow and view current products and ratings. Browse categories
  from the Explore screen. Each category and shop has its own latest 100
  listings; the directory shows the latest 100 approved shops.
- Test seller application: use a separate fictional new account. Open Studio,
  enter demo shop name and description; submit the application. You can still
  buy with that account, but cannot publish or broadcast while pending.
- Owner portal: https://vyro-live-2lvj.onrender.com/owner
  Unlock with your existing owner password. Seller approvals tab shows pending
  applications first (latest 250). Approve the new seller. On the applicant
  account, refresh approval status in Studio; listing and live controls should
  now appear. Reject permits resubmission. Revoke hides existing listings and
  closes active broadcasts, but preserves order history and order fulfillment.
  Restore selling returns access. Keep suspension separate from selling access.
- Optional "Mark demo reviewed": after reviewing fictional shop information,
  add a DEMO marker to an approved shop. The marker does NOT confirm a real
  identity, company registration, KYC, quality or trustworthiness. Editing the
  shop name/bio, revoking or restoring selling access clears the marker.
  Do NOT enter real identity cards, bank details or actual business documents.
- Account recovery: sign into a test account > Account > Generate recovery code
  with the current password. Save the random one-time code privately, e.g. in a
  password manager. Do not send it in chat or screenshots. Creating a new code
  invalidates the previous code. Only its hash is stored in SQLite.
  Use a separate test account before trying recovery on your main account:
  sign out > Forgot your password? > email, recovery code, new password.
  A successful reset uses up the code and revokes existing sessions, including
  active broadcasts for that user. Sign in with the new password, then generate
  a fresh code. Without the code, this release has no email/SMS/owner recovery
  workflow. There is no real identity verification service. Attempt limits are
  in memory on this single preview instance and reset on restart.
- Confirm existing demo order history, review rating, commission and stock.
  The Cloudflare request and live.js remain unchanged. Test live video/audio
  between laptop and phone again. This is a private preview, not a production
  security certification. Local API/DB and client-rendering tests passed; real
  browser, device and network tests still need to be done on the deployment.

PHASE 16 — WHAT TO TEST
- Seller Studio now shows sales overview. For the two existing demo sales from
  the Phase 15 test, expect Rs 4,000 gross, Rs 200 commission, and Rs 3,800
  seller share if no additional transactions have been recorded.
- View all time, last 7 days, or last 30 days (rolling windows). All-time
  includes orders with unknown dates; rolling windows omit those. Best-selling
  items group by the product name recorded on the order, including older orders.
  Fulfillment is all-time, not filtered by the selected sales period.
- Updates button in the top bar shows unread order notifications. Existing
  outstanding orders still at "placed" receive a one-time backfill. New demo
  purchases produce a seller update; later delivery status changes produce
  buyer updates. Updates refresh every 15 seconds while the site is visible.
  Open an update to view the order, mark read or mark all as read. The panel
  shows latest 50 notifications; unread count covers all. Read status survives
  restarts. There are no push, text or email notifications.
- From seller Studio > Manage outstanding sales, filter orders by delivery
  status and search by product, order ID or checkout reference. Use the existing
  step-by-step simulated status: Confirmed, Packed, Dispatched, Delivered.
- Inventory & listings: search the latest 100 listings; filter available,
  low stock (1–5), sold out, paused or hidden. Dashboard totals count all
  seller listings. Update stock directly; concurrent purchases or edits reject
  stale quantities and reload the current stock. No stock is reserved by carts.
- Buyer: Orders > delivered demo purchase > Write a review. Select stars and
  enter optional demo feedback without personal information. Only the actual
  buyer of a delivered order can post or edit its single review. Ratings are
  shop-wide, not individual product ratings, and are visible on marketplace
  cards and in View details. Reviews are explicitly demo reviews.
- Owner: Reviews tab, Hide or Restore. Hidden reviews are excluded from public
  ratings; edits by buyers cannot automatically restore a hidden review.
  The product detail panel shows the latest 30 visible reviews per shop.
- Seller Studio and account data remain private to the signed-in account.
  Existing live camera, microphone, product switching and chat controls stay
  unchanged. The Cloudflare TURN request remains exactly as in the working
  Phase 14/15 relay implementation.

PAYMENT READINESS — NOT AN ACTIVE PAYMENT INTEGRATION
Keep checkout limited to fictional details and demo payments. For a real
  launch, select a suitable payment/acquiring provider for Mauritius, complete
  provider onboarding and design a separate real-money transaction workflow.
  Encrypt and keep credentials server-side; use hosted/tokenized checkout
  rather than collecting card numbers; validate signed provider callbacks;
  record idempotent payment, settlement, refund and chargeback states;
  reconcile successful payments with orders and inventory; establish seller
  payouts, refund/delivery terms, privacy and user support. Existing 5% demo
  commission is unchanged. No payment provider, money transfer, payout or
  recurring subscription is connected in this release.

PHASE 15 — TEST ON LAPTOP AND PHONE
- Seller Studio: publish a second demo product, then start one live broadcast.
- On the phone, join using the separate buyer account. Tap Unmute sound.
- On the laptop, select a different available listing in Switch featured product
  and click Feature selected product. The phone should show the new item,
  price, photo and stock without restarting video.
- The buyer can add the currently displayed item to the cart without leaving
  the broadcast. Switch to another product and add it as well. View cart
  and complete a simulated checkout with fictional details if desired.
- Seller controls: Mute microphone / Unmute microphone and Turn camera off /
  Turn camera on. The seller's local preview stays muted to avoid feedback.
  Camera mute disables the outgoing video track while maintaining the connection;
  End live releases the camera and microphone. On the phone, use Mute sound.
- Live chat: seller can remove individual messages, pause all viewer comments
  and resume comments. Seller announcements are still allowed during a pause.
  Removed messages disappear from connected clients on the next poll.
- Product selection is limited to the latest 100 available seller listings.
  Hidden, paused, out-of-stock or another seller's listings cannot be featured.
  A sold-out featured product is shown as sold out and cannot be added to cart.
- Continue using a maximum of four viewers per broadcast. These are test rooms;
  chat and broadcast state are temporary and lost on a restart or deploy.
- Keep payments simulated. 5% commission, no seller subscription fee.

CLOUDFLARE
The successful Phase 14 Cloudflare TURN request and credential caching are
intentionally unchanged. Long-lived secrets remain on Render. The startup
version is 15.0; the relay request retains the verified 14.0 User-Agent.
Cross-network video and sound worked in the prior release. Repeat that test
after deployment. Only allow trusted test accounts, monitor relay usage and
stop test broadcasts after use. Relay is not the same as a scalable SFU.

FEATURES
- Seller Studio product categories: Electronics, Fashion, Beauty, Home & Living,
  Sports & Outdoors, Food & Grocery, Kids & Baby, Other. Existing products are
  assigned Other until edited. Description up to 1000 characters.
- Edit listing supports category, description, price, stock, keep/remove/replace
  one product photo. Uploaded images are compressed into JPEG by the browser.
  A paused product's current image may not preview until its listing is resumed.
- Explore filters by category, search, liked/following, and View details opens
  the product photo, description, price and stock. Product photos remain optional.
- Add to cart works both on product cards and for a featured live product.
  A signed-in buyer adds products, then increases/decreases quantity in Cart.
  Limits: 25 different products, 99 units per line, and available stock.
  Cart is stored for that signed-in browser tab; logout clears it. The cart does
  not reserve stock. The preview fetches up to 100 latest visible listings.
- Checkout validates every line atomically, prevents purchases of hidden/paused
  or own products, verifies expected prices and stock. If a line fails, no
  purchase or inventory change is committed. Refresh cart and review changes.
  If connection fails during checkout, use Retry same demo checkout. The server
  records request keys in the database to prevent duplicate orders on retries.
- Each purchased product creates its own demo order line, even if multiple
  products share the same checkout. This allows each seller to manage its own
  order tracking. Commission is 5% rounded to the nearest cent per order line.
  The owner dashboard counts these lines as orders and reports totals.
- Checkout uses a fictional recipient, fictional address, and fictional town.
  The form is prefilled with example details; only use fake test information.
  Buyer and corresponding seller can see fictional delivery details in Orders;
  other ordinary users cannot. The owner ledger/CSV does not include addresses.
  No card numbers, real addresses, phone numbers, or payment credentials.
  Checkout is simulated, shipping fees not calculated, no money collected.
- Existing order tracking remains: placed, confirmed, packed, dispatched,
  delivered. Seller updates are demonstrations, not courier confirmation.
  Buyer refreshes Orders to see the status/history. Historic demo orders migrate
  as quantity 1 using their original total as unit price.
- Owner dashboard retains independent password and moderation. Ledger shows
  quantity, and transaction CSV includes quantity, unit price, checkout reference,
  delivery status. Existing database ID tracker remains.

SUGGESTED FIRST TEST
A) Register seller@example.test using a private test password. Studio > shop
   profile, list Wireless Headphones Rs 2,500, stock 20, Electronics, description,
   optional product image.
B) Phone register buyer@example.test with a separate test password. Explore >
   Electronics > View details > Add to cart. Change quantity to 2.
C) Cart should show Rs 5,000. Confirm the fictional details, tick the checkbox,
   click Place demo order. Orders should show quantity 2 and Rs 250 commission.
D) Seller refresh Studio: stock 18. Seller Orders should show Rs 4,750 share,
   status placed. Mark confirmed and check phone. Owner dashboard refresh:
   one line, gross Rs 5,000, commission Rs 250, seller share Rs 4,750.
   If old test orders survived deployment, totals include those purchases too.

STORAGE / REAL LAUNCH
SQLite default /data/vyro.db, with schema migration when the same file is reused.
Durable storage on Render requires a paid instance and writable persistent disk
mounted at /data or migration to a suitable external durable database.
https://render.com/docs/disks
Paid hosting and the disk are managed in Render, not by this package.
No separate database backup/restore or real payment provider is provided.
Do not invite real customers until production security, privacy, data retention,
backups, payment approval/integration, tax, refunds, deliveries and support have
been evaluated. Preview uses 5% commission, free registration, no subscriptions.
Live video is still single-instance peer-to-peer WebRTC, with standard four-viewer
rooms and an experimental six-viewer mode in V20.
Cross-network TURN support requires a valid provisioned key and real browser verification.

VALIDATION
All eight local Python suites passed, including v15-to-v16 migration, database
ID, old orders, notifications, review eligibility and owner moderation, stock
conflicts, sales periods, persistence and existing streaming/checkout regressions.
JavaScript syntax, static DOM references, and Node client rendering smoke tests
passed. Local Chromium was unavailable, so real browser and camera verification
is still needed on the actual laptop and phone after deploy.
V20 standard broadcasts allow four viewers; the optional six-viewer mode is
experimental. Payment processing is demo-only.
