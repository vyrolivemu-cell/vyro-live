VYRO LIVE 9.0 — private cloud preview upgrade
19 December 2026

No Python installation on your laptop. Keep your existing Render and GitHub projects.

UPDATE (on your laptop)
1. End the test broadcast and save/backup existing data if you need it. Render's free service may discard the SQLite file when redeployed or restarted if no persistent disk is configured. This package contains no real account data or credentials.
2. Extract this ZIP into a NEW folder. Open the existing vyro-live GitHub repository.
3. Upload the extracted files directly to the root of the main branch (not the ZIP, not a containing folder). Include Dockerfile, server.py, index.html, app.js, live.js, styles.css, previous-demo.html and README.txt together, then commit once. Keep README.md and other unrelated files.
4. Check the existing Render service. Wait for the new build to finish. Keep your current VYRO_TEST_PASSWORD and current database path unchanged. Never put any password or relay secret in GitHub. Reload the site (Ctrl+F5). It should say Private test 9.0.
5. Sign in again. The migration preserves the old users/products/orders if the actual old SQLite database is still present. Old sessions expire; test accounts must be recreated if the host discarded its ephemeral disk.

TEST
Register/sign in as two different test users. In Studio save a shop profile, publish a test product with a real product photo (optional), then go live. On a second device open Live and watch while using the same Wi-Fi. Tap video play if needed; video starts muted, use player controls for sound (headphones advised). Send a comment and demo-buy. On Explore, test searching, liking, following and sharing. Orders displays gross, seller share and 5% commission for the signed-in seller. Sharing generates a link; the recipient still needs preview access. Photos are compressed to JPEG on the client. Browse feeds display up to the newest 100 listings.
No real payment, actual settlement, credit card input, or purchased services are part of this build. All orders are simulations. No short-video upload yet.

CROSS-NETWORK STREAMING
The new WebRTC signaling exchanges offers/answers and trickled ICE candidates, with mobile playback handling, leaving/ending, connection status, and a four-viewer cap for this preview.
Default (no new settings): local direct peer-to-peer testing. To enable relay support, configure an actual dedicated/managed TURN service that supports temporary HMAC-SHA1 credentials (coturn REST shared-secret compatible). Render Environment optional variables:
  VYRO_STUN_URLS = comma-separated STUN URLs supplied by the relay provider
  VYRO_TURN_URLS = comma-separated TURN/TURNS URLs supplied by the provider
  VYRO_TURN_SECRET = private shared authentication secret matching the authorized TURN service
The service returns short-lived TURN credentials only to signed-in test users. The relay service must already exist, have public connectivity, allow UDP and a suitable TCP/TLS fallback, and be reachable by clients. Configure these values privately on Render; never upload them to GitHub. Do NOT enter the example placeholders above as actual server values. No relay has been purchased, configured or verified. A relay may incur usage charges. Two-device tests over unrelated networks remain necessary. For large public broadcasts, use a scalable streaming service instead of peer-to-peer mesh.

LIMITS
Private test only. One server instance, live rooms and comments in memory, max 4 viewers per room, 20 rooms per server. The new session expiry, access gate and authorization checks are not a production security audit. Missing email verification, password recovery, robust rate limiting, abuse prevention, seller verification, durable hosting, real payment gateway, refunds, scalable streaming, short videos and full business/legal compliance. Do not collect real customer data or launch commercially.
Validation: JavaScript syntax, Python compile, static HTML element references, API integration, existing schema fixture migration, product photos, auth, profile, likes/follows, demo purchase and 5% commission, signaling/message exchange, chat and room cleanup. Actual browser UI/streaming and live deployment not yet verified. Optional relay credential creation tested against a dummy configuration; no live relay tested.
