'use server';

import { cookies } from 'next/headers';
import { TLocale } from '../types/locale';
import { DEFAULT_LOCALE } from '../constants';

const COOKIE_NAME = 'NEXT_LOCALE';
const SUPPORTED_LOCALES = new Set<string>(['en', 'ar']);

function normalizeLocale(rawLocale?: string): TLocale {
  if (rawLocale && SUPPORTED_LOCALES.has(rawLocale)) {
    return rawLocale as TLocale;
  }
  return DEFAULT_LOCALE === 'ar' ? 'ar' : 'en';
}

export async function getUserLocale(): Promise<TLocale> {
  const cookieLocale = cookies().get(COOKIE_NAME)?.value;
  return normalizeLocale(cookieLocale);
}

export async function setUserLocale(locale: TLocale) {
  const safeLocale = normalizeLocale(locale);
  cookies().set(COOKIE_NAME, safeLocale, {
    path: '/',
    sameSite: 'lax',
  });
}