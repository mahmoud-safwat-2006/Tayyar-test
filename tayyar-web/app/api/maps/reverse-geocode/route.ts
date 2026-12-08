import { NextRequest, NextResponse } from "next/server";
import { APP_MODES, getModeEnvironment, isAppMode } from "@/lib/mode";

const ALLOWED_LANGUAGES = new Set(["ar", "en"]);

function normalizeLanguage(rawLanguage: string | null): "ar" | "en" {
  const base = rawLanguage?.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return ALLOWED_LANGUAGES.has(base) ? (base as "ar" | "en") : "en";
}

function parseCoordinate(rawValue: string | null): number | null {
  if (!rawValue || rawValue.trim() === "") {
    return null;
  }
  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? parsed : null;
}

const errorResponse = (message: string, status: number) =>
  NextResponse.json(
    { success: false, error: { code: "REVERSE_GEOCODE_FAILED", message } },
    { status },
  );

export async function GET(request: NextRequest) {
  const modeValue = request.nextUrl.searchParams.get("mode")?.toUpperCase();
  const mode = isAppMode(modeValue) ? modeValue : APP_MODES.MULTI;

  const latitude = parseCoordinate(
    request.nextUrl.searchParams.get("latitude"),
  );
  const longitude = parseCoordinate(
    request.nextUrl.searchParams.get("longitude"),
  );

  if (
    latitude === null ||
    latitude < -90 ||
    latitude > 90 ||
    longitude === null ||
    longitude < -180 ||
    longitude > 180
  ) {
    return errorResponse("Valid coordinates are required.", 400);
  }

  let target: URL;
  try {
    const baseUrl = getModeEnvironment(mode).restUrl;
    target = new URL("maps/reverse-geocode", baseUrl);
    if (target.protocol !== "https:" && target.protocol !== "http:") {
      return errorResponse("Reverse geocoding service misconfigured.", 500);
    }
  } catch {
    return errorResponse("Reverse geocoding service misconfigured.", 500);
  }

  target.searchParams.set("latitude", String(latitude));
  target.searchParams.set("longitude", String(longitude));
  target.searchParams.set(
    "language",
    normalizeLanguage(request.nextUrl.searchParams.get("language")),
  );

  try {
    const response = await fetch(target, {
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return errorResponse("Reverse geocoding returned an invalid response.", 502);
    }

    const payload: unknown = await response.json();
    return NextResponse.json(payload, { status: response.status });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return errorResponse("Reverse geocoding request timed out.", 504);
    }
    return errorResponse("Reverse geocoding service unavailable.", 502);
  }
}