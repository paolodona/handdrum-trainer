# Soft Hands

A phone app for learning the handpan (D Kurd 9) from zero, both hands together.
Plain static files in `public/`: no build step, no server code, no accounts.
Progress is saved on the phone. Microphone audio never leaves it.

## Put it on a VPS

It must be served over **HTTPS**, or the phone will refuse to install it and block the microphone.

**With Caddy** (gets the certificate by itself). Copy `public/` to `/var/www/soft-hands` and add:

```
handpan.example.com {
    root * /var/www/soft-hands
    header Cache-Control no-cache
    header Permissions-Policy microphone=(self)
    file_server
}
```

**With Docker**, behind a proxy you already run: `docker compose up -d --build`, then point the
proxy at `127.0.0.1:8085`.

To update, replace the files. Phones pick up the change next time the app opens online.

## Install on the phone

- iPhone: open the address in Safari, Share, Add to Home Screen. Rotation lock must be off for landscape.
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
