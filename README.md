# Soft Hands

A phone app for learning the handpan (D Kurd 9) from zero, both hands together.
Plain static files in `public/`: no build step, no server code, no accounts.
Progress is saved on the phone. Microphone audio never leaves it.

## Deploy to handpan.paolodona.com

It must be served over **HTTPS**, or the phone will block the microphone and offline use.

1. DNS: add an `A` record for `handpan` pointing at the VPS (and `AAAA` if it has IPv6).
2. On the VPS, once: `sudo mkdir -p /var/www/handpan && sudo chown $USER /var/www/handpan`
3. From this folder: `deploy/push.sh user@your-vps`
4. Web server, one of:
   - **Caddy**: add `deploy/Caddyfile` to `/etc/caddy/Caddyfile`, then `sudo systemctl reload caddy`. HTTPS is automatic.
   - **nginx**: install `deploy/nginx-site.conf` as a site, reload, then `sudo certbot --nginx -d handpan.paolodona.com`.
   - **Docker**, behind a proxy you already run: `docker compose up -d --build` and point the proxy at `127.0.0.1:8085`. Skip steps 2 and 3.

To update, repeat step 3. Phones pick up the change next time the app opens online.

## Install on the phone

- iPhone: open https://handpan.paolodona.com in Safari, Share, Add to Home Screen. Rotation lock must be off for landscape.
- Android: open in Chrome, then Install app (also in the app's Settings).

## Add a tune

Everything is in `public/js/tunes.js`. One line per piece, one word per moment:

```
'R1 L4 R1+L6:2'    right on 1, left on 4, then both together held for two beats
```

`D` is the ding. Pad 1 is closest to you, then 2 left, 3 right, up to 8 at the far side. Odd pads take the right hand, even pads the left; the app swaps hands
for mirrored pans. Then run `npm test`, which catches harsh pairs and awkward reaches.

Run locally with `npm start`, then open http://localhost:8080.

Sound: recordings of real pans, public domain (see `public/samples/CREDITS.md`).

Fonts: Figtree and Gabarito (SIL Open Font License, in `public/fonts`).
