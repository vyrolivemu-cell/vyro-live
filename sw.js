"use strict";
// Network-only: no credentials, private content, API responses or payment data cached.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET"||request.mode!=="navigate"||new URL(request.url).origin!==self.location.origin||new URL(request.url).pathname!=="/")return;
 event.respondWith(fetch(request,{cache:"no-store"}).catch(()=>new Response(
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>VYRO LIVE offline</title><body style="background:#11111b;color:#fff;font:18px system-ui;padding:30px"><h1>VYRO LIVE</h1><p>You are offline. Reconnect to the internet and reopen VYRO LIVE. No private information is available offline.</p><a style="color:#b69cff" href="/">Try again</a></body></html>',
  {status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}})));
});
