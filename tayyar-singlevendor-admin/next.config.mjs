import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin();
const production = process.env.NODE_ENV === 'production';

const backendImagePattern = (() => {
  try {
    const backendUrl = new URL(process.env.NEXT_PUBLIC_SERVER_URL);
    if (!['http:', 'https:'].includes(backendUrl.protocol)) return [];

    return [
      {
        protocol: backendUrl.protocol.slice(0, -1),
        hostname: backendUrl.hostname,
        port: backendUrl.port,
        pathname: '/**',
      },
    ];
  } catch {
    return [];
  }
})();

if (production) {
  const httpUrl = process.env.NEXT_PUBLIC_SERVER_URL;
  const wsUrl = process.env.NEXT_PUBLIC_WS_SERVER_URL;
  if (!httpUrl?.startsWith('https://') || !wsUrl?.startsWith('wss://')) {
    console.warn(
      'Production warning: HTTPS NEXT_PUBLIC_SERVER_URL and WSS NEXT_PUBLIC_WS_SERVER_URL are recommended.'
    );
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    dangerouslyAllowSVG: false,
    remotePatterns: [
      { protocol: 'https', hostname: 'assets.tayyar.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'plus.unsplash.com' },
      { protocol: 'https', hostname: 'images.pexels.com' },
      { protocol: 'https', hostname: 'placehold.co' },
      { protocol: 'http', hostname: 'localhost', port: '8001', pathname: '/**' },
      { protocol: 'http', hostname: '127.0.0.1', port: '8001', pathname: '/**' },
      {
        protocol: 'https',
        hostname: 'tayyar-backend.s3.eu-north-1.amazonaws.com',
      },
      { protocol: 'https', hostname: '*.s3.*.amazonaws.com' },
      ...backendImagePattern,
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=(self)',
          },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
  compiler: {
    removeConsole: production ? { exclude: ['error'] } : false,
  },
};

export default withNextIntl(nextConfig);