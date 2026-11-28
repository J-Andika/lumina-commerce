#!/usr/bin/env node
// Builds the five Fiverr gig images (1280x769) from the real screenshots, so the gig shows
// the product rather than a stock mock. Requires docs/screenshots/ from screenshots.mjs.
import { chromium } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import sharp from "sharp";

const shots = "docs/screenshots/desktop";
const out = "docs/gig";
await mkdir(out, { recursive: true });

const img = async (name) =>
  `data:image/png;base64,${(await readFile(`${shots}/${name}.png`)).toString("base64")}`;

const product = await img("product");
const checkout = await img("checkout");
const shop = await img("shop");

const base = `
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1280px; height: 769px; overflow: hidden;
      background: #09090b; color: #fafafa;
      font-family: Inter, "Segoe UI", system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .serif { font-family: "Instrument Serif", Georgia, serif; font-weight: 400; }
    .mono { font-family: ui-monospace, "Cascadia Mono", Menlo, monospace; }
    .lime { color: #bef264; }
    .dim { color: #a1a1aa; }
    .frame { border: 1px solid #27272a; border-radius: 14px; overflow: hidden; background: #111113; }
    .frame img { display: block; width: 100%; height: 100%; object-fit: contain; object-position: top center; }
    .pill { display: inline-flex; align-items: center; gap: 8px; border: 1px solid #3f3f46;
            border-radius: 999px; padding: 7px 14px; font-size: 13px; letter-spacing: .12em;
            text-transform: uppercase; }
    .tag { font-size: 13px; letter-spacing: .22em; text-transform: uppercase; color: #a1a1aa; }
  </style>`;

const pages = {};

pages["01-hero"] = `${base}
  <div style="padding:52px 56px 0; display:flex; justify-content:space-between; align-items:flex-start;">
    <div>
      <div class="tag">Next.js · TypeScript · Prisma</div>
      <h1 class="serif" style="font-size:74px; line-height:1.02; margin-top:14px;">
        A storefront built<br>like a product,<br>not a template.
      </h1>
      <p style="margin-top:20px; font-size:19px; color:#d4d4d8; max-width:520px; line-height:1.45;">
        Catalog, cart, checkout, receipts and an admin you can actually operate — measured,
        tested, and deployed.
      </p>
      <div style="margin-top:26px; display:flex; gap:10px;">
        <span class="pill lime">Lighthouse 99</span>
        <span class="pill">173 tests</span>
        <span class="pill">Live demo</span>
      </div>
    </div>
    <div class="frame" style="width:410px; height:540px; margin-top:-4px; margin-right:6px; transform:rotate(1.2deg);">
      <img src="${product}">
    </div>
  </div>`;

pages["02-features"] = `${base}
  <div style="padding:54px 56px;">
    <div class="tag">What is included</div>
    <h1 class="serif" style="font-size:54px; margin-top:10px;">Everything a store needs, nothing it does not.</h1>
    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:18px; margin-top:34px;">
      ${[
        ["Catalog", "Database-backed products, variants, stock and reviews — no hardcoded arrays."],
        ["Cart & promo", "Quantity caps, promo codes, free-shipping threshold, persisted across reloads."],
        ["Checkout", "Three steps, server-recalculated totals, sandbox card or real Stripe test mode."],
        ["Receipts", "Server-rendered order pages with a print stylesheet and noindex."],
        ["Admin", "GMV, recent orders, low-stock list, stock edits and legal status transitions."],
        ["SEO", "Metadata, JSON-LD, per-product OG images, sitemap, canonical URLs."],
      ]
        .map(
          ([title, body]) => `
        <div style="border:1px solid #27272a; border-radius:12px; padding:22px; background:#111113;">
          <div class="lime mono" style="font-size:12px; letter-spacing:.18em; text-transform:uppercase;">${title}</div>
          <p style="margin-top:10px; font-size:15px; line-height:1.5; color:#d4d4d8;">${body}</p>
        </div>`,
        )
        .join("")}
    </div>
  </div>`;

pages["03-checkout"] = `${base}
  <div style="display:flex; height:769px;">
    <div style="width:470px; padding:56px 44px;">
      <div class="tag">Checkout that actually works</div>
      <h1 class="serif" style="font-size:52px; margin-top:12px; line-height:1.05;">Prices are<br>recalculated<br>on the server.</h1>
      <p style="margin-top:20px; font-size:16px; color:#d4d4d8; line-height:1.55;">
        The client sends a variant and a quantity. The server reloads stock, re-applies the promo
        and re-prices the cart before an order exists — a manipulated browser cannot set a total.
      </p>
      <pre class="mono" style="margin-top:22px; font-size:12.5px; line-height:1.6; color:#a1a1aa;
        border:1px solid #27272a; border-radius:10px; padding:16px; background:#0c0c0e;">createOrder({ items, promoCode })
  → reload variants + stock
  → priceCart() + evaluatePromo()
  → tx: order · items · stock--
  → markOrderPaid() idempotent</pre>
    </div>
    <div class="frame" style="flex:1; margin:40px 40px 40px 0;">
      <img src="${checkout}">
    </div>
  </div>`;

pages["04-performance"] = `${base}
  <div style="padding:56px;">
    <div class="tag">Measured, not promised</div>
    <h1 class="serif" style="font-size:52px; margin-top:10px;">Numbers from the production build.</h1>
    <div style="display:flex; gap:16px; margin-top:32px;">
      ${[
        ["99", "Performance"],
        ["100", "Accessibility"],
        ["0", "CLS"],
        ["0.29s", "LCP"],
      ]
        .map(
          ([value, label]) => `
        <div style="flex:1; border:1px solid #27272a; border-radius:14px; padding:26px; background:#111113;">
          <div class="mono lime" style="font-size:56px; line-height:1;">${value}</div>
          <div class="tag" style="margin-top:12px;">${label}</div>
        </div>`,
        )
        .join("")}
    </div>
    <div style="display:flex; gap:16px; margin-top:16px;">
      <div class="frame" style="width:520px; height:250px;"><img src="${shop}"></div>
      <div style="flex:1; border:1px solid #27272a; border-radius:14px; padding:24px; background:#111113;">
        <div class="tag">Gates on every pull request</div>
        <ul style="margin-top:14px; font-size:15px; line-height:1.9; color:#d4d4d8;">
          <li>TypeScript strict + ESLint + 173 unit tests</li>
          <li>14 Playwright tests in CI</li>
          <li>axe: zero critical or serious findings</li>
          <li>Lighthouse budget in the repo</li>
        </ul>
      </div>
    </div>
  </div>`;

pages["05-packages"] = `${base}
  <div style="padding:52px 56px;">
    <div class="tag">Three ways to work together</div>
    <h1 class="serif" style="font-size:50px; margin-top:10px;">Pick the depth you need.</h1>
    <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:18px; margin-top:30px;">
      ${[
        ["Storefront", "$350", ["Next.js + Tailwind storefront", "Catalog from your data", "Cart + responsive layout", "Deploy help"]],
        ["Storefront + checkout", "$750", ["Everything in Storefront", "Server-side pricing", "Checkout + receipts", "Admin for stock and orders"]],
        ["Full build", "$1,400", ["Everything above", "Stripe test-mode integration", "Tests + CI + runbook", "Production deploy"]],
      ]
        .map(
          ([title, price, items], index) => `
        <div style="border:1px solid ${index === 1 ? "#bef264" : "#27272a"}; border-radius:14px; padding:24px; background:#111113;">
          <div class="tag">${title}</div>
          <div class="mono" style="font-size:40px; margin-top:10px; color:${index === 1 ? "#bef264" : "#fafafa"};">${price}</div>
          <ul style="margin-top:16px; font-size:14px; line-height:1.85; color:#d4d4d8;">
            ${items.map((item) => `<li>${item}</li>`).join("")}
          </ul>
        </div>`,
        )
        .join("")}
    </div>
    <div class="mono dim" style="margin-top:22px; font-size:13px;">
      Demo · github.com/J-Andika/lumina-commerce · live link in the gig description
    </div>
  </div>`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 769 }, deviceScaleFactor: 2 });

for (const [name, html] of Object.entries(pages)) {
  await page.setContent(html, { waitUntil: "load" });
  await page.waitForTimeout(300);
  const buffer = await page.screenshot({ type: "png" });
  await sharp(buffer).resize(1280, 769).png({ quality: 92 }).toFile(`${out}/${name}.png`);
  console.log(`✓ ${out}/${name}.png`);
}

await browser.close();
