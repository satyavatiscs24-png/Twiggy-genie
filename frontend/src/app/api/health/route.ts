import { NextRequest, NextResponse } from "next/server";

const STARTED_AT = Date.now();

export async function GET(request: NextRequest) {
  const deep = request.nextUrl.searchParams.get("deep") === "true";
  const checks: Record<string, unknown> = {};
  let status: "ok" | "degraded" = "ok";

  if (deep) {
    const apiBase =
      process.env.COMMERCE_API_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_COMMERCE_API_URL ||
      "http://localhost:8000";
    const start = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(`${apiBase.replace(/\/+$/, "")}/health/live`, {
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timeout);
      checks.commerce_api = {
        status: res.ok ? "ok" : "degraded",
        latency_ms: Date.now() - start,
      };
      if (!res.ok) status = "degraded";
    } catch {
      status = "degraded";
      checks.commerce_api = {
        status: "degraded",
        message: "Commerce API unreachable",
      };
    }
  }

  return NextResponse.json(
    {
      service: "frontend",
      status,
      version: "0.1.0",
      environment: process.env.NODE_ENV || "development",
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.round((Date.now() - STARTED_AT) / 100) / 10,
      checks,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
