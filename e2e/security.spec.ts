import { expect, test, type Page } from "@playwright/test";

const HARDENING = [
  ["content-security-policy", /default-src 'self'/],
  ["x-frame-options", /DENY/],
  ["permissions-policy", /camera=\(\)/],
  ["cross-origin-opener-policy", /same-origin/],
  ["x-content-type-options", /nosniff/],
] as const;

test("responses carry the hardening headers", async ({ request }) => {
  const response = await request.get("/");
  const headers = response.headers();

  for (const [name, pattern] of HARDENING) {
    expect(headers[name], name).toMatch(pattern);
  }
});

test("the content security policy does not break the page", async ({ page }) => {
  const blocked: string[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (/content security policy|refused to/i.test(text)) blocked.push(text);
  });

  for (const url of ["/", "/shop", "/product/monolith", "/checkout"]) {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
  }

  expect(blocked).toEqual([]);
});

async function searchEscapes(page: Page, needle: string) {
  await page.goto(`/shop?q=${encodeURIComponent(needle)}`);
  await page.waitForLoadState("networkidle");

  const html = await page.evaluate(() => document.body.innerHTML);
  return !html.includes("<img src=x onerror=");
}

test("search reflects markup as text", async ({ page }) => {
  expect(await searchEscapes(page, '"><img src=x onerror=alert(1)>')).toBe(true);
});

test("receipts are noindex and unknown ids 404", async ({ page, request }) => {
  await page.goto("/product/halo");
  await page.getByRole("button", { name: /add to cart/i }).click();
  await page.getByRole("dialog").waitFor({ state: "visible" });
  await page.waitForFunction(() => localStorage.getItem("lumina.cart.v1") !== null);
  await page.keyboard.press("Escape");

  await page.goto("/checkout");
  await page.getByLabel(/^email$/i).fill("security@example.com");
  await page.getByLabel(/^full name$/i).fill('Probe <img src=x onerror=alert(1)>');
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

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  const html = await page.content();
  expect(html).not.toContain("<img src=x onerror=");

  const unknown = await request.get("/order/zzzzzzzzzzzzzzzzzzzzzzzz", { failOnStatusCode: false });
  expect(unknown.status()).toBe(404);
});

test("admin rejects anonymous access and throttles guesses", async ({ request }) => {
  const anonymous = await request.get("/admin", { failOnStatusCode: false });
  expect(anonymous.status()).toBe(401);
  expect(anonymous.headers()["www-authenticate"]).toContain("Basic");

  const statuses: number[] = [];
  for (let index = 0; index < 12; index += 1) {
    const response = await request.get("/admin", {
      headers: {
        authorization: `Basic ${Buffer.from(`admin:wrong-${index}`).toString("base64")}`,
        "x-real-ip": "198.51.100.7",
      },
      failOnStatusCode: false,
    });
    statuses.push(response.status());
  }

  expect(statuses).toContain(429);
});

test("webhook refuses unsigned payloads", async ({ request }) => {
  const response = await request.post("/api/stripe/webhook", {
    data: { type: "checkout.session.completed" },
    failOnStatusCode: false,
  });

  expect([400, 401, 403, 503]).toContain(response.status());
});
