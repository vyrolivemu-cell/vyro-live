VYRO LIVE Phase 8 — private cloud preview package
No Python installation on your laptop is required. A Docker-capable cloud host builds the included Dockerfile and runs Python remotely.
1. Upload these extracted files to a private source repository or give them to your hosting administrator.
2. Create a single-instance Docker web service with HTTPS, set VYRO_TEST_PASSWORD to a strong unique password (at least 16 characters), and mount a writable persistent volume at /data. Ensure the container user can write there. Set PORT if required by the host.
3. Open the HTTPS URL provided by the host. Browser preview username: vyro; password: the secret you configured. Then register separate test buyer/seller accounts inside the app.
4. Test marketplace, camera and comments. Use test credentials only. No actual payments.
This is not a production server. Private preview only; do not share publicly. No TURN/STUN configuration, so video across networks may fail. No scalable streaming, moderation, rate limiting, account recovery, payment gateway or production security audit. Single instance required because live rooms are in memory and SQLite is local. Hosting and domain not purchased or configured. Provider-specific setup and browser testing remain outstanding. The shared preview password is not a replacement for production access controls. Keep HTTPS mandatory. No real customer data.
