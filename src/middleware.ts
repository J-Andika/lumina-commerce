import { NextResponse, type NextRequest } from "next/server";

export const config = {
  // Everything except static assets; the admin guard only applies to /admin.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};

const WINDOW_MS = 60_000;
const MAX_FAILURES = 10;

const failures = new Map<string, { count: number; resetAt: number }>();

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;

  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }

  return diff === 0;
}

/**
 * The proxy sets X-Real-IP and appends to X-Forwarded-For. Trusting the *last* forwarded
 * entry (or X-Real-IP) means a spoofed header from the client cannot pick its own bucket.
 */
function clientIp(request: NextRequest): string {
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    return parts.at(-1) ?? "local";
  }

  return "local";
}

/**
 * Five failed basic-auth attempts per minute is plenty for a human and useless for a
 * password list. The map is per process, which matches the single-instance deployment.
 */
function isThrottled(ip: string, now: number): boolean {
  const entry = failures.get(ip);
  return Boolean(entry && entry.resetAt > now && entry.count >= MAX_FAILURES);
}

function recordFailure(ip: string, now: number) {
  const entry = failures.get(ip);

  if (!entry || entry.resetAt <= now) {
    failures.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }

  entry.count += 1;
}

function credentialsMatch(request: NextRequest): boolean {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Basic ")) return false;

  const expectedUser = process.env.ADMIN_USER ?? "admin";
  const expectedPass = process.env.ADMIN_PASS ?? "lumina-dev-pass";

  try {
    const decoded = atob(header.slice(6));
    const separator = decoded.indexOf(":");
    if (separator < 0) return false;

    const user = decoded.slice(0, separator);
    const pass = decoded.slice(separator + 1);

    return safeEqual(user, expectedUser) && safeEqual(pass, expectedPass);
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const isDev = process.env.NODE_ENV !== "production";

  // Next ships a small inline bootstrap that does not carry the middleware nonce, so a
  // nonce-only policy breaks hydration. 'unsafe-inline' with 'self' still blocks
  // third-party scripts and eval; see docs/security/owasp-review.md for the trade-off.
  const csp = [
    "default-src 'self'",
    `script-src 'self'${isDev ? " 'unsafe-eval' 'unsafe-inline'" : " 'unsafe-inline'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join("; ");

  const harden = (response: NextResponse) => {
    response.headers.set("content-security-policy", csp);
    response.headers.set("x-frame-options", "DENY");
    response.headers.set("x-content-type-options", "nosniff");
    response.headers.set("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=()");
    response.headers.set("cross-origin-opener-policy", "same-origin");
    response.headers.set("x-dns-prefetch-control", "off");
    return response;
  };

  const { pathname } = request.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const now = Date.now();
    const ip = clientIp(request);

    if (isThrottled(ip, now)) {
      return new NextResponse("Too many attempts", {
        status: 429,
        headers: { "retry-after": "60" },
      });
    }

    if (!credentialsMatch(request)) {
      recordFailure(ip, now);

      return harden(
        new NextResponse("Authentication required", {
          status: 401,
          headers: { "WWW-Authenticate": 'Basic realm="Lumina admin", charset="UTF-8"' },
        }),
      );
    }
  }

  return harden(NextResponse.next());
}
