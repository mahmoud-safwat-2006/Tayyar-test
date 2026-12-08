'use server';

import { cookies } from 'next/headers';
import { TLocale } from '../types/locale';
import { DEFAULT_LOCALE } from '../constants';

const COOKIE_NAME = 'NEXT_LOCALE';
const SUPPORTED_LOCALES = new Set(['en', 'ar']);

function normalizeLocale(value?: string | null): TLocale {
  if (value && SUPPORTED_LOCALES.has(value)) {
    return value as TLocale;
  }
  const fallback = SUPPORTED_LOCALES.has(DEFAULT_LOCALE)
    ? DEFAULT_LOCALE
    : 'en';
  return fallback as TLocale;
}

export async function getUserLocale(): Promise<TLocale> {
  const cookieValue = cookies().get(COOKIE_NAME)?.value;
  return normalizeLocale(cookieValue);
}

export async function setUserLocale(locale: TLocale) {
  const safeLocale = normalizeLocale(locale);
  cookies().set(COOKIE_NAME, safeLocale, {
    path: '/',
    sameSite: 'lax',
  });
}