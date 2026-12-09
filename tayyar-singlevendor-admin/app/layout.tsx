import type { Metadata, Viewport } from 'next';
import { getLocale, getMessages } from 'next-intl/server';
import Script from 'next/script';
import { ThemeProvider } from 'next-themes';
import IntlProvider from '@/lib/providers/intl-provider';

export const metadata: Metadata = {
  title: 'Tayyar Single Vendor Dashboard',
  description: 'Tayyar single-vendor store management dashboard',
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
    apple: '/favicon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const rawLocale = await getLocale();
  const locale = rawLocale === 'ar' ? 'ar' : 'en';
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const messages = await getMessages({ locale });
  const clarityId = process.env.NEXT_PUBLIC_CLARITY_ID?.trim();

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        {clarityId && /^[a-zA-Z0-9_-]+$/.test(clarityId) && (
          <Script id="microsoft-clarity" strategy="afterInteractive">
            {`
              (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "${clarityId}");
            `}
          </Script>
        )}
      </head>
      <body className="flex flex-col flex-wrap">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <IntlProvider locale={locale} messages={messages}>
            {children}
          </IntlProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}