import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const b = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await b.newContext();
const p = await ctx.newPage();
await p.goto("http://127.0.0.1:3000/shop", { waitUntil: "networkidle" });
const r = await new AxeBuilder({ page: p }).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
for (const v of r.violations) {
  console.log(v.id, v.impact);
  for (const n of v.nodes) console.log("  ", n.target.join(" "), "|", n.html.slice(0,180));
}
await b.close();
