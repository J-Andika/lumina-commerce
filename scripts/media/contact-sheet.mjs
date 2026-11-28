#!/usr/bin/env node
// Builds one contact sheet of every catalogue hero for visual review (#44).
import { chromium } from "@playwright/test";
import { readdir, readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const dir = "public/products";
const slugs = (await readdir(dir, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const cards = [];
for (const slug of slugs) {
  const file = join(dir, slug, "01.avif");
  let dataUri;
  try {
    const webp = await sharp(await readFile(file)).webp({ quality: 80 }).toBuffer();
    dataUri = `data:image/webp;base64,${webp.toString("base64")}`;
  } catch {
    continue;
  }

  cards.push(`
    <figure style="margin:0;">
      <div style="aspect-ratio:4/5; background:#111113; border:1px solid #27272a; border-radius:10px; overflow:hidden;">
        <img src="${dataUri}" style="width:100%;height:100%;object-fit:cover;">
      </div>
      <figcaption style="margin-top:8px; font:600 12px ui-monospace,monospace; letter-spacing:.14em; text-transform:uppercase; color:#a1a1aa;">
        ${slug}
      </figcaption>
    </figure>`);
}

const html = `<!doctype html><html><body style="margin:0;background:#09090b;padding:28px;">
  <h1 style="font:400 30px Georgia,serif;color:#fafafa;margin:0 0 18px;">Catalogue plates — review sheet (${cards.length})</h1>
  <div style="display:grid; grid-template-columns:repeat(7,1fr); gap:14px;">${cards.join("")}</div>
</body></html>`;

await mkdir("docs", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: "load" });
await page.waitForTimeout(400);
await sharp(await page.screenshot({ fullPage: true })).resize({ width: 1500 }).png().toFile("docs/images-review.png");
await browser.close();
console.log(`contact sheet: docs/images-review.png (${cards.length} products)`);
