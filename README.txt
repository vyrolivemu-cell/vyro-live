VYRO LIVE 19.0 — Demo delivery, order support, refunds and dispute management
20 December 2026 | PRIVATE TEST ONLY | Mauritius, MUR

DEPLOY V19
1. End active test broadcasts. Back up your existing database privately
   before deploying the new version. Do not delete the /data disk.
2. Extract this NEW ZIP into a NEW folder named VYRO19 (not VYRO18).
   Open README.txt to confirm its first line says VYRO LIVE 19.0.
   Upload all 11 source files inside to:
   https://github.com/vyrolivemu-cell/vyro-live/upload/main
   Commit to main: VYRO LIVE 19.0 upgrade.
3. Wait for the green Live status in Render. Press Ctrl+F5 on the laptop.
   On your phone, reopen https://vyro-live-2lvj.onrender.com/?v=19
   Confirm version 19.0.
4. Keep existing environment variables, owner/preview passwords,
   Cloudflare credentials, VYRO_DB and the existing /data disk.
   Never upload passwords, recovery codes, credentials or the database.
5. Verify database ID and existing orders, seller approvals, stock,
   reviews and payout history. Additive migration creates support and
   refund tables and an optional fictional tracking field.
   After demo refunds are recorded, do NOT downgrade to old code with
   the same database: older versions do not account for refunds.
   Recovery requires a matching pre-upgrade backup or a forward fix.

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
Live video remains limited to four viewers in the single-instance WebRTC test.
Cross-network TURN support requires a valid provisioned key and real browser verification.

VALIDATION
All eight local Python suites passed, including v15-to-v16 migration, database
ID, old orders, notifications, review eligibility and owner moderation, stock
conflicts, sales periods, persistence and existing streaming/checkout regressions.
JavaScript syntax, static DOM references, and Node client rendering smoke tests
passed. Local Chromium was unavailable, so real browser and camera verification
is still needed on the actual laptop and phone after deploy.
Live broadcasts remain at four viewers each; payment processing is demo-only.
