import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Cached proxy for the open Apache 2.0 global harmonized MODIS+VIIRS dataset
 * (Fire Harmony / NASA FIRMS, hosted at warren-530.github.io/fire-harmony/data/).
 * Strict allowlist prevents arbitrary proxying while avoiding client CORS issues.
 */
const UPSTREAM = "https://warren-530.github.io/fire-harmony/data";
const ALLOWED = [
  /^areas\.json$/,
  /^web\/places\.json$/,
  /^web\/series\/(world|continent|country|state)\/[A-Za-z0-9_-]{1,80}\.json$/,
];

const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE = 320;
const memCache = new Map<string, { body: string; ts: number }>();

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const rel = path.join("/");
  if (!ALLOWED.some((rx) => rx.test(rel))) {
    return NextResponse.json({ error: "not_allowed" }, { status: 400 });
  }

  const now = Date.now();
  const hit = memCache.get(rel);
  if (hit && now - hit.ts < TTL_MS) {
    return new NextResponse(hit.body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-KFire-Cache": "HIT",
      },
    });
  }

  try {
    const res = await fetch(`${UPSTREAM}/${rel}`, {
      headers: { Accept: "application/json", "User-Agent": "K-Fire-Web/1.0" },
      cache: "no-store",
    });
    if (res.status === 404) {
      return NextResponse.json({ error: "missing" }, { status: 404 });
    }
    if (!res.ok) {
      return NextResponse.json({ error: `upstream_${res.status}` }, { status: 502 });
    }
    const body = await res.text();
    if (memCache.size >= MAX_CACHE) {
      const oldest = memCache.keys().next().value;
      if (oldest) memCache.delete(oldest);
    }
    memCache.set(rel, { body, ts: now });
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-KFire-Cache": "MISS",
      },
    });
  } catch {
    return NextResponse.json({ error: "upstream_unreachable" }, { status: 502 });
  }
}
