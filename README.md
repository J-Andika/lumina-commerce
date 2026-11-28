# Lumina Commerce

[![CI](https://github.com/J-Andika/lumina-commerce/actions/workflows/ci.yml/badge.svg)](https://github.com/J-Andika/lumina-commerce/actions/workflows/ci.yml)

**Bahasa:** Indonesia · [English](./README.en.md)

Storefront headless dengan bentuk produksi: frontend Next.js App Router yang berbicara ke
commerce API buatan sendiri (Route Handlers + Prisma), checkout Stripe test mode yang benar-benar
jalan, order tersimpan di database, dan admin yang bisa dipakai.

> **Status:** tahap 11 dari 11 selesai — **live di https://95-111-212-87.sslip.io** (Caddy + TLS, backup harian, runbook).

## Studi kasus singkat

[![Storefront](docs/screenshots/desktop/home.png)](https://95-111-212-87.sslip.io)

Toko ini dibangun dalam 11 tahap, tiap tahap lewat issue → branch → PR → CI hijau → squash merge
→ tag rilis. Tiga hal yang membuatnya bukan sekadar tampilan:

| Bukti | Angka |
| --- | --- |
| Lighthouse (production build, desktop) | 99 / 99 / 100 performa |
| Aksesibilitas | axe: 0 critical, 0 serious |
| Test | 173 unit + 14 Playwright, semuanya jalan di CI |
| Checkout produksi | order nyata tersimpan, receipt bisa dicetak |
| Deploy | 89–93 detik bila skema tidak berubah |

**Tiga masalah nyata yang ditemukan dan diperbaiki** (bukan hipotetis):

1. **`SQLITE_READONLY` di produksi** — volume dibuat oleh migrator (root) sementara app berjalan
   sebagai uid 1001, jadi order pertama gagal. Health check tetap hijau. Ditemukan oleh smoke test
   yang benar-benar membeli produk, diperbaiki dengan chown volume + `mkdir /data` di image.
2. **200–300 ms blocking time** — drawer cart dan dialog pencarian ikut di bundle setiap halaman.
   Dipisah dengan `next/dynamic` dan baru dimount saat dibuka; home naik 93 → 99.
3. **Stok habis di tengah checkout** — pembayaran menurunkan stok dalam satu transaksi yang
   idempoten; kalau stok sudah hilang, order dibatalkan dengan alasan, bukan dibayar.

Detail: [runbook produksi](docs/runbook.md) · [gate QA](docs/qa.md) · [review keamanan OWASP](docs/security/owasp-review.md) ·
[angka performa mentah](docs/perf/summary.md) · [media & demo](docs/media.md).

## Apa isi proyek ini

- **Storefront kustom** — katalog, filter multi-facet, halaman produk, cart, checkout, receipt
- **Commerce backend di deploy yang sama** — harga, diskon, ongkir, dan stok dihitung di server
- **Admin operasional** — order hari ini, toggle stok, ubah status order

## Yang sengaja tidak ada

- Bukan build Shopify headless — commerce engine di sini ditulis sendiri (lihat [docs/architecture.md](./docs/architecture.md))
- Tidak ada pembayaran nyata (hanya **Stripe test mode**), tidak ada akun customer, tidak ada email transaksional
- Tidak ada multi-currency, pajak per region, atau integrasi kurir

## Stack dan alasannya

| Layer | Pilihan | Alasan |
|---|---|---|
| Framework | Next.js 16 (App Router, RSC, Server Actions) | Standar pasar; data dibaca di server, bukan fetch dari client |
| Bahasa | TypeScript strict | Harga, stok, dan order tidak boleh longgar tipenya |
| Styling | Tailwind CSS v4 (`@tailwindcss/postcss`) | Setup resmi Next 16, token desain terpusat |
| Komponen dasar | Radix UI (headless) | Focus trap dan aria gratis; styling tetap custom |
| Data | Prisma + SQLite | Nol ops untuk deploy satu container; mudah diganti Postgres |
| Pembayaran | Stripe test mode + mode sandbox lokal | Integrasi nyata tanpa KYC; demo tetap hidup kalau key dicabut |
| Test | Vitest, Playwright | Unit untuk logika uang/promo, E2E untuk alur belanja |
| Runtime | Docker multi-stage (`node:24-alpine`, standalone) | Image kecil, jalan sebagai non-root, healthcheck aktif |

## Jalankan di lokal

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Buka http://localhost:3000.

```bash
npm run lint        # eslint
npm run typecheck   # next typegen && tsc --noEmit
npm run test        # vitest
npm run build       # build produksi
```

## Struktur proyek

```
src/app          route & layout (server components)
src/components   client islands (cart, checkout, toggle tema)
src/lib          domain: uang, harga, promo, cart
src/data         katalog placeholder — diganti Prisma di tahap 2
docs/            arsitektur, workflow, runbook deploy
scripts/         deploy.sh + boot.sh untuk sandbox
```

## Alur kerja

Aturan branch, commit, PR, dan deploy ada di [docs/workflow.md](./docs/workflow.md).
Ringkasnya: `main` selalu bisa di-build, semua perubahan lewat PR, CI wajib hijau, merge squash.

## Roadmap

- [x] Tahap 1 — scaffold, design token, CI
- [x] Tahap 2 — skema Prisma, seed katalog, katalog dari database
- [x] Tahap 3 — domain harga / promo / cart + unit test (82 test)
- [x] Tahap 4 — storefront, /shop dengan filter berbasis URL, halaman produk (shell)
- [x] Tahap 5 — halaman produk interaktif, JSON-LD, OG image, sitemap
- [x] Tahap 6 — cart drawer, promo + free-ship bar, wishlist, pencarian cepat
- [x] Tahap 7 — checkout 3 langkah (sandbox/Stripe), webhook, receipt + print
- [x] Tahap 8 — admin (Basic Auth), dashboard GMV/order, aksi stok + status
- [ ] Tahap 9 — E2E, a11y, budget performa
- [ ] Tahap 10 — deploy Docker, backup, uptime check
- [ ] Tahap 11 — packaging: README, video, aset gig

## Lisensi

MIT — lihat [LICENSE](./LICENSE).
