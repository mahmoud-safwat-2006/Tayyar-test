const normalizeUrl = (url: string | undefined, fallback: string): string => {
  const value = (url || fallback).trim();
  if (!value) return '';
  return value.endsWith('/') ? value : `${value}/`;
};

const LOCAL_SERVER_URL = normalizeUrl(
  process.env.NEXT_PUBLIC_SERVER_URL,
  'http://localhost:8001/'
);

const LOCAL_WS_SERVER_URL = normalizeUrl(
  process.env.NEXT_PUBLIC_WS_SERVER_URL,
  'ws://localhost:8001/'
);

export const BACKEND_URL = {
  LOCAL: {
    SERVER_URL: LOCAL_SERVER_URL,
    WS_SERVER_URL: LOCAL_WS_SERVER_URL,
  },
  LIVE: {
    SERVER_URL: normalizeUrl(process.env.NEXT_PUBLIC_SERVER_URL, ''),
    WS_SERVER_URL: normalizeUrl(process.env.NEXT_PUBLIC_WS_SERVER_URL, ''),
  },
};