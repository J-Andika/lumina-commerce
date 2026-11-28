# Media — screenshots, gig images, demo video

Everything here is generated from the deployed site by scripts in this repo, so the assets cannot
drift from the product. Re-run them after a visual change.

| Asset | Script | Output |
| --- | --- | --- |
| Storefront screenshots (desktop 1440×900, mobile 390×844) | `scripts/media/screenshots.mjs` | `docs/screenshots/` |
| Five Fiverr gig images (1280×769) | `scripts/media/gig.mjs` | `docs/gig/` |
| 75-second demo video | `scripts/media/demo.mjs` + ffmpeg | `docs/media/lumina-demo.mp4` |
| Catalogue review sheet | `scripts/media/contact-sheet.mjs` | `docs/images-review.png` |

## Screenshots

```bash
BASE_URL=https://95-111-212-87.sslip.io \
ADMIN_USER=admin ADMIN_PASS=<from /opt/lumina/lumina.env> \
node scripts/media/screenshots.mjs
```

Captured at 2× device scale; the admin shot needs credentials because `/admin` is behind HTTP Basic.

## Gig images

```bash
node scripts/media/screenshots.mjs   # gig images embed these
node scripts/media/gig.mjs
```

Five 1280×769 frames: hero, feature grid, checkout argument (with the real server-pricing snippet),
measured numbers, and packages. They are HTML rendered through Chromium and downscaled with sharp —
editable copy, no design tool needed.

## Demo video

```bash
BASE_URL=https://95-111-212-87.sslip.io ADMIN_PASS=<...> node scripts/media/demo.mjs
ffmpeg -y -i docs/media/_raw/*.webm \
  -vf "setpts=0.89*PTS,scale=1280:800:flags=lanczos,fps=30" \
  -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p -movflags +faststart -an \
  docs/media/lumina-demo.mp4
```

Playwright records the walkthrough with on-screen captions (storefront → catalog → PDP → cart with
`DISKON10` → checkout → receipt `PAID` → admin). The `setpts` factor compresses ~84 s of real
interaction into 75 s. No audio track: adding a voice-over would need a script, and silent is
better than a robotic read.

## Image review

`docs/images-review.png` is the contact sheet of all 14 catalogue plates; the verdict and the
decision to keep generated artwork are recorded in [images-review.md](images-review.md).
