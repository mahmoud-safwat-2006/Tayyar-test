import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { DirectionProvider } from "@/lib/context/direction/DirectionContext";
import { ThemeProvider } from "@/lib/providers/ThemeProvider";
import { DirectionHandler } from "@/lib/ui/layouts/global/rtl/DirectionHandler";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Inter } from "next/font/google";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/cormorant-garamond/500-italic.css";

const interfaceFont = Inter({
  subsets: ["latin"],
  variable: "--font-interface",
  display: "swap",
});

export const metadata: Metadata = {
  title: "طيّار - توصيل الطلبات في الدقهلية | Tayyar",
  description:
    "طيّار (Tayyar) لتوصيل الطعام، البقالة، والاحتياجات اليومية في محافظة الدقهلية.",
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.png",
    apple: "/192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Tayyar",
  },
};

export const viewport: Viewport = {
  themeColor: "#75D04B",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");if(t==="dark"){document.documentElement.classList.add("dark");}else{document.documentElement.classList.remove("dark");}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const rawLocale = await getLocale();
  const locale =
    rawLocale === "ar" || rawLocale?.startsWith("ar-") ? "ar" : "en";
  const dir: "rtl" | "ltr" = locale === "ar" ? "rtl" : "ltr";

  const messages = await getMessages({ locale });

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: THEME_INIT_SCRIPT,
          }}
        />
        <meta name="mobile-web-app-capable" content="yes" />
        <link
          rel="apple-touch-startup-image"
          href="/splash-screen.png"
          media="(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)"
        />
      </head>
      <body
        className={`${interfaceFont.variable} ${dir === "rtl" ? "rtl" : ""}`}
        suppressHydrationWarning
      >
        <ThemeProvider>
          <NextIntlClientProvider locale={locale} messages={messages}>
            <DirectionProvider dir={dir}>
              <DirectionHandler />
              {children}
            </DirectionProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}