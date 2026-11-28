#!/usr/bin/env node
// Records a ~75 s walkthrough of the DEPLOYED store with Playwright video capture.
//   BASE_URL=https://... node scripts/media/demo.mjs
// Output: docs/media/_raw/*.webm (convert with ffmpeg to docs/media/lumina-demo.mp4).
import { chromium } from "@playwright/test";
import { mkdir, rm } from "node:fs/promises";

const base = process.env.BASE_URL ?? "https://95-111-212-87.sslip.io";
const raw = "docs/media/_raw";

await rm(raw, { recursive: true, force: true });
await mkdir(raw, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const credentials = process.env.ADMIN_PASS
  ? { username: process.env.ADMIN_USER ?? "admin", password: process.env.ADMIN_PASS }
  : undefined;

const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: raw, size: { width: 1280, height: 800 } },
  httpCredentials: credentials,
});
const page = await context.newPage();

const caption = async (text) => {
  await page.evaluate((label) => {
    let node = document.getElementById("__caption");
    if (!node) {
      node = document.createElement("div");
      node.id = "__caption";
      node.style.cssText =
        "position:fixed;left:24px;bottom:24px;z-index:99999;background:#09090b;border:1px solid #3f3f46;" +
        "color:#bef264;font:600 15px ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;" +
        "padding:12px 18px;border-radius:999px;box-shadow:0 8px 30px rgba(0,0,0,.6)";
      document.body.appendChild(node);
    }
    node.textContent = label;
  }, text);
};

const wait = (ms) => page.waitForTimeout(ms);

await page.goto(base, { waitUntil: "networkidle" });
await caption("01 · storefront");
await wait(3500);
await page.mouse.wheel(0, 700);
await wait(2500);
await page.mouse.wheel(0, -700);
await wait(1500);

await page.goto(`${base}/shop`, { waitUntil: "networkidle" });
await caption("02 · catalog + filters");
await wait(2500);
await page.getByRole("link", { name: /Audio/i }).first().click().catch(() => {});
await wait(2500);

await page.goto(`${base}/product/monolith`, { waitUntil: "networkidle" });
await caption("03 · product detail");
await wait(2000);
await page.getByRole("radio", { name: /Obsidian \+ Case/i }).click().catch(() => {});
await wait(2500);

await caption("04 · cart + promo");
await page.getByRole("button", { name: /add to cart/i }).click();
await page.getByRole("dialog").waitFor({ state: "visible" });
await wait(2000);
const promo = page.getByPlaceholder(/promo/i);
if (await promo.count()) {
  await promo.fill("DISKON10");
  await page.getByRole("button", { name: /apply/i }).click().catch(() => {});
  await wait(2200);
}
await page.keyboard.press("Escape");
await wait(600);

await page.goto(`${base}/checkout`, { waitUntil: "networkidle" });
await caption("05 · checkout, priced by the server");
await wait(1200);
await page.getByLabel(/^email$/i).fill("buyer@example.com");
await wait(400);
await page.getByLabel(/^full name$/i).fill("Johanes Andika");
await wait(400);
await page.getByLabel(/^address$/i).fill("12 Jalan Melati");
await wait(300);
await page.getByLabel(/^city$/i).fill("Bandar Lampung");
await wait(300);
await page.getByLabel(/^postal code$/i).fill("35141");
await wait(900);
await page.getByRole("button", { name: /continue to payment/i }).click();
await wait(1200);

await page.getByLabel(/^card number$/i).fill("4242424242424242");
await page.getByLabel(/^name on card$/i).fill("Johanes Andika");
await page.getByLabel(/^expiry/i).fill("12/30");
await page.getByLabel(/^cvc$/i).fill("123");
await wait(900);
await page.getByRole("button", { name: /review order/i }).click();
await wait(1600);
await caption("06 · place the order");
await page.getByRole("button", { name: /place order/i }).click();
await page.waitForURL(/\/order\/[a-z0-9]+$/, { timeout: 20000 });
await wait(2000);
await caption("07 · receipt");

if (credentials) {
  await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
  await caption("08 · admin");
  await wait(2500);
}

await context.close();
await browser.close();
console.log("recorded to", raw);
