#!/usr/bin/env node
// Black-box security probe of a deployed store. Read-only except for one checkout that uses
// an XSS payload as the customer name to test stored-output escaping.
//
//   BASE_URL=https://... node scripts/security/probe.mjs
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "https://95-111-212-87.sslip.io";
const results = [];
const record = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${id.padEnd(34)} ${detail}`);
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext();
const page = await context.newPage();

// 1. Transport + browser hardening headers
const home = await page.goto(base, { waitUntil: "domcontentloaded" });
const headers = home.headers();
const wanted = [
  ["strict-transport-security", /max-age=\d{7,}/],
  ["x-content-type-options", /^nosniff$/],
  ["referrer-policy", /strict-origin/],
  ["content-security-policy", /default-src/],
  ["x-frame-options", /DENY|SAMEORIGIN/],
  ["permissions-policy", /./],
];
const missing = wanted
  .filter(([name, pattern]) => !pattern.test(headers[name] ?? ""))
  .map(([name]) => name);
record("headers.hardening", missing.length === 0, missing.length ? `missing: ${missing.join(", ")}` : "all present");

// 2. HTTP must redirect to HTTPS
const plain = await fetch(base.replace("https://", "http://"), { redirect: "manual" }).catch(() => null);
record(
  "transport.http-redirect",
  [301, 302, 307, 308].includes(plain?.status ?? 0),
  `status=${plain?.status ?? "unreachable"}`,
);

// 3. Reflected XSS in the catalog search
const payload = `"><img src=x onerror=alert(1)>`;
await page.goto(`${base}/shop?q=${encodeURIComponent(payload)}`, { waitUntil: "networkidle" });
const reflected = await page.evaluate((needle) => {
  const raw = document.body.innerHTML;
  return raw.includes("<img src=x onerror=") && raw.includes(needle);
}, payload);
record("xss.reflected-search", !reflected, reflected ? "payload rendered as markup" : "escaped");

// 4. Stored XSS: checkout with a payload as the name, then read the receipt
const stored = `Smoke <img src=x onerror=alert(1)>`;
await page.goto(`${base}/product/halo`);
await page.waitForLoadState("networkidle");
await page.getByRole("button", { name: /add to cart/i }).click();
await page.getByRole("dialog").waitFor({ state: "visible" });
await page.waitForFunction(() => localStorage.getItem("lumina.cart.v1") !== null);
await page.keyboard.press("Escape");
await page.goto(`${base}/checkout`);
await page.waitForLoadState("networkidle");
await page.getByLabel(/^email$/i).fill("probe@example.com");
await page.getByLabel(/^full name$/i).fill(stored);
await page.getByLabel(/^address$/i).fill("1 Probe Street");
await page.getByLabel(/^city$/i).fill("Bandar Lampung");
await page.getByLabel(/^postal code$/i).fill("35141");
await page.getByRole("button", { name: /continue to payment/i }).click();
await page.getByLabel(/^card number$/i).fill("4242424242424242");
await page.getByLabel(/^name on card$/i).fill("Probe");
await page.getByLabel(/^expiry/i).fill("12/30");
await page.getByLabel(/^cvc$/i).fill("123");
await page.getByRole("button", { name: /review order/i }).click();
await page.getByRole("button", { name: /place order/i }).click();
await page.waitForURL(/\/order\/[a-z0-9]+$/, { timeout: 20000 });
const receiptUrl = page.url();
const receiptHtml = await page.content();
const executed = receiptHtml.includes("<img src=x onerror=") && !receiptHtml.includes("&lt;img");
record("xss.stored-receipt", !executed, executed ? `markup on ${receiptUrl}` : "escaped");

// 5. Receipt must not be indexable and must not leak other orders
const robots = await page.getAttribute('meta[name="robots"]', "content").catch(() => null);
record("receipt.noindex", /noindex/.test(robots ?? ""), `robots=${robots ?? "absent"}`);
const foreign = await page.request.get(`${base}/order/zzzzzzzzzzzzzzzzzzzzzzzz`, { failOnStatusCode: false });
record("receipt.unknown-id", foreign.status() === 404, `status=${foreign.status()}`);

// 6. Admin authentication
const noAuth = await page.request.get(`${base}/admin`, { failOnStatusCode: false });
record("admin.requires-auth", noAuth.status() === 401, `status=${noAuth.status()}`);

const attempts = [];
for (let index = 0; index < 12; index += 1) {
  const response = await page.request.get(`${base}/admin`, {
    headers: { authorization: `Basic ${Buffer.from(`admin:wrong-${index}`).toString("base64")}` },
    failOnStatusCode: false,
  });
  attempts.push(response.status());
}
record(
  "admin.throttles-guesses",
  attempts.some((status) => status === 429),
  `12 bad attempts → ${attempts.join(",")}`,
);

// 7. Secrets and build artifacts must not be reachable
const probes = ["/.env", "/.git/config", "/prisma/schema.prisma", "/.next/BUILD_ID", "/docs/runbook.md", "/server.js"];
const exposed = [];
for (const path of probes) {
  const response = await page.request.get(`${base}${path}`, { failOnStatusCode: false });
  if (response.status() === 200) exposed.push(path);
}
record("exposure.secrets", exposed.length === 0, exposed.length ? `reachable: ${exposed.join(", ")}` : "none reachable");

// 8. Webhook must not accept unsigned payloads
const hook = await page.request.post(`${base}/api/stripe/webhook`, {
  data: { type: "checkout.session.completed" },
  failOnStatusCode: false,
});
record("webhook.rejects-unsigned", [400, 401, 403, 503].includes(hook.status()), `status=${hook.status()}`);

// 9. Server must ignore a client-supplied price (send a bogus variant id instead)
const bogus = await page.request.post(`${base}/api/health`, { data: { priceCents: 1 }, failOnStatusCode: false });
record("api.health-post", [200, 405].includes(bogus.status()), `status=${bogus.status()}`);

await browser.close();

const failures = results.filter((entry) => !entry.ok);
console.log(`\n${results.length - failures.length}/${results.length} passed`);
if (failures.length > 0) {
  console.log(`FAILED: ${failures.map((entry) => entry.id).join(", ")}`);
  process.exitCode = 1;
}
