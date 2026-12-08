"use client";

import AppLinks from "@/lib/ui/useable-components/Footer/AppLinks";
import FooterLinks from "@/lib/ui/useable-components/Footer/FooterLinks";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { isMarketplaceLandingPath } from "@/lib/ui/screens/unprotected/landing/landing-state";

const AppFooter = () => {
  const t = useTranslations();
  const pathname = usePathname();
  const isLandingPage = isMarketplaceLandingPath(pathname);

  const isDiscoveryPage =
    pathname?.endsWith("/restaurants") ||
    pathname?.endsWith("/discovery") ||
    pathname?.endsWith("/store");

  const partnerWithTayyar = {
    title: t("Footer.partnerWithTayyar"),
    links: [
      { label: t("Footer.home"), link: "/", internal: true },
      { label: t("Footer.forRiders"), link: "/rider", internal: true },
      { label: t("Footer.forRestaurants"), link: "/restaurantInfo", internal: true },
    ],
  };

  const products = {
    title: t("Footer.products"),
    links: [
      {
        label: t("Footer.tayyarRider"),
        link: "https://play.google.com/store/apps/details?id=com.tayyar.rider&hl=en&gl=EG",
        internal: false,
      },
      {
        label: t("Footer.tayyarRestaurant"),
        link: "https://play.google.com/store/apps/details?id=com.tayyar.store&hl=en&gl=EG",
        internal: false,
      },
    ],
  };

  const usefulLinks = {
    title: t("Footer.company"),
    links: [
      { label: t("Footer.aboutUs"), link: "/about", internal: true },
      { label: t("Footer.termsConditions"), link: "/terms", internal: true },
      { label: t("Footer.privacyPolicy"), link: "/privacy", internal: true },
      {
        label: t("Footer.contact"),
        link: "mailto:mahmoudsafwat118@gmail.com",
        internal: false,
      },
      {
        label: t("Footer.developers"),
        link: "https://github.com/mahmoud-safwat-2006/Tayyar",
        internal: false,
      },
    ],
  };

  const followUs = {
    title: t("Footer.followUs"),
    links: [
      { label: t("Footer.blog"), link: "/about", internal: true },
      {
        label: t("Footer.instagram"),
        link: "https://www.instagram.com/tayyar.eg/",
        internal: false,
      },
      {
        label: t("Footer.facebook"),
        link: "https://www.facebook.com/tayyar.eg/",
        internal: false,
      },
      {
        label: t("Footer.linkedIn"),
        link: "https://www.linkedin.com/company/tayyar-eg/",
        internal: false,
      },
    ],
  };

  if (isLandingPage) {
    const landingLinks: Array<{
      label: string;
      href: string;
      external?: boolean;
    }> = [
      { label: t("Footer.aboutUs"), href: "/about" },
      { label: t("Footer.forRestaurants"), href: "/restaurantInfo" },
      { label: t("Footer.forRiders"), href: "/rider" },
      { label: t("Footer.privacyPolicy"), href: "/privacy" },
      {
        label: t("Footer.contact"),
        href: "https://wa.me/201067278154",
        external: true,
      },
    ];

    return (
      <footer className="w-full bg-[#101310] text-white">
        <div className="mx-auto flex max-w-dispatch-page flex-col gap-8 px-6 py-10 md:flex-row md:items-end md:justify-between md:px-10 lg:px-16">
          <AppLinks />
          <div className="flex flex-col gap-5 md:items-end">
            <nav
              aria-label={t("Footer.company")}
              className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/68"
            >
              {landingLinks.map((link) =>
                link.external ? (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-primary-color focus-visible:outline-none"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="transition-colors hover:text-primary-color focus-visible:outline-none"
                  >
                    {link.label}
                  </Link>
                )
              )}
            </nav>
            <p className="text-xs text-white/45">
              © {new Date().getFullYear()} Tayyar. {t("Landing.footer.rights")}
            </p>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer
      className={`w-full h-auto bg-[#141414] flex items-center justify-center ${
        isDiscoveryPage ? "md:pb-0 pb-20" : ""
      }`}
    >
      <div className="mx-auto my-[30px] md:mt-[60px] md:mb-[60px] p-4 flex md:items-center md:justify-center flex-col">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2 w-screen md:w-full md:px-0 px-4">
          <div className="p-2">
            <AppLinks />
          </div>
          <div className="p-2">
            <FooterLinks section={partnerWithTayyar} />
          </div>
          <div className="p-2">
            <FooterLinks section={products} />
          </div>
          <div className="p-2">
            <FooterLinks section={usefulLinks} />
          </div>
          <div className="p-2">
            <FooterLinks section={followUs} />
          </div>
        </div>
      </div>
    </footer>
  );
};

AppFooter.displayName = "AppFooter";

export default AppFooter;