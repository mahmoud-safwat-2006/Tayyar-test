"use server";

import { cookies } from "next/headers";
import { defaultLocale, locales, type SupportedLocale } from "@/config";
import type { TLocale } from "../types/locale";
import { DEFAULT_LOCALE } from "../constants";

const COOKIE_NAME = "NEXT_LOCALE";
const ALLOWED_LOCALES = new Set<string>(locales);
const FALLBACK_LOCALE: SupportedLocale = ALLOWED_LOCALES.has(DEFAULT_LOCALE)
  ? (DEFAULT_LOCALE as SupportedLocale)
  : defaultLocale;

function normalizeLocale(value: string | undefined): SupportedLocale {
  if (!value) return FALLBACK_LOCALE;
  const trimmed = value.trim().toLowerCase();
  return ALLOWED_LOCALES.has(trimmed)
    ? (trimmed as SupportedLocale)
    : FALLBACK_LOCALE;
}

export async function getUserLocale(): Promise<SupportedLocale> {
  const cookieStore = await cookies();
  const rawLocale = cookieStore.get(COOKIE_NAME)?.value;
  return normalizeLocale(rawLocale);
}

export async function setUserLocale(locale: TLocale): Promise<void> {
  const safeLocale = normalizeLocale(
    typeof locale === "string" ? locale : undefined
  );
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, safeLocale, {
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
  });
}