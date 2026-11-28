#!/usr/bin/env node
// Captures the screenshots used in the README and the Fiverr gig from a DEPLOYED site.
//   BASE_URL=https://... node scripts/media/screenshots.mjs
import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const base = process.env.BASE_URL ?? "https://95-111-212-87.sslip.io";
const outDir = process.env.OUT_DIR ?? "docs/screenshots";

await mkdir(`${outDir}/desktop`, { recursive: true });
await mkdir(`${outDir}/mobile`, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });

async function capture({ width, height, dir, name, path, prepare, credentials }) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    httpCredentials: credentials,
  });
  const page = await context.newPage();
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });

  if (prepare) await prepare(page);

  await page.waitForTimeout(600);
  await page.screenshot({ path: `${outDir}/${dir}/${name}.png`, fullPage: false });
  console.log(`✓ ${dir}/${name}.png`);
  await context.close();
}

const addToCart = async (page) => {
  await page.getByRole("button", { name: /add to cart/i }).click();
  await page.getByRole("dialog").waitFor({ state: "visible" });
  await page.waitForFunction(() => localStorage.getItem("lumina.cart.v1") !== null);
  await page.keyboard.press("Escape");
};

const desktop = { width: 1440, height: 900, dir: "desktop" };
const mobile = { width: 390, height: 844, dir: "mobile" };

await capture({ ...desktop, name: "home", path: "/" });
await capture({ ...desktop, name: "shop", path: "/shop" });
await capture({ ...desktop, name: "product", path: "/product/monolith" });
await capture({
  ...desktop,
  name: "cart",
  path: "/product/monolith",
  prepare: async (page) => {
    await page.getByRole("button", { name: /add to cart/i }).click();
    await page.getByRole("dialog").waitFor({ state: "visible" });
    await page.waitForTimeout(500);
  },
});
await capture({
  ...desktop,
  name: "checkout",
  path: "/product/monolith",
  prepare: async (page) => {
    await addToCart(page);
    await page.goto(`${base}/checkout`, { waitUntil: "networkidle" });
    await page.getByLabel(/^email$/i).waitFor();
    await page.getByLabel(/^email$/i).fill("buyer@example.com");
    await page.getByLabel(/^full name$/i).fill("Johanes Andika");
    await page.getByLabel(/^address$/i).fill("12 Jalan Melati");
    await page.getByLabel(/^city$/i).fill("Bandar Lampung");
    await page.getByLabel(/^postal code$/i).fill("35141");
  },
});
await capture({
  ...desktop,
  name: "admin",
  path: "/admin",
  credentials: { username: process.env.ADMIN_USER ?? "admin", password: process.env.ADMIN_PASS ?? "" },
});

await capture({ ...mobile, name: "home", path: "/" });
await capture({ ...mobile, name: "shop", path: "/shop" });
await capture({ ...mobile, name: "product", path: "/product/monolith" });

await browser.close();
