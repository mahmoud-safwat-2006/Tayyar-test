"use client";

import React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import Image from "@/lib/ui/useable-components/safe-image";
import Logo from "@/lib/utils/assets/svg/Logo";

const APPLE_STORE_LINK = "https://apps.apple.com/eg/app/tayyar";

const AppLinks = () => {
  const t = useTranslations();
  const locale = useLocale();
  const lang = locale === "ar" ? "ar" : "en";
  const playStoreLink = `https://play.google.com/store/apps/details?id=com.tayyar.app&hl=${lang}&gl=EG`;

  return (
    <div>
      <Link
        href="/"
        aria-label={t("Tayyar")}
        className="inline-block mb-4 text-[20px] font-extrabold text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
      >
        <Logo fillColor="#ffffff" darkmode="#ffffff" />
      </Link>

      <div className="flex items-center gap-2 flex-wrap">
        <a
          href={APPLE_STORE_LINK}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("apple_app_store_link")}
          className="inline-block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={t("apple_app_store_link")}
            width={130}
            height={39}
            src="https://images.ctfassets.net/23u853certza/7xaqvusYmbDlca5umD9bZo/a0fa3e1c7ca41a70c6285d6c7b18c92b/Download_on_the_App_Store_Badge_US-UK_RGB_blk_092917.svg"
            loading="lazy"
            className="w-[130px] h-auto"
          />
        </a>
        <a
          href={playStoreLink}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("google_play_store_link")}
          className="inline-block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          <Image
            alt={t("google_play_store_link")}
            width={130}
            height={39}
            src="https://images.ctfassets.net/23u853certza/1Djo4jOj0doR5PfWVzj9O6/d52acac7f94db66263f5ad9e01c41c82/google-play-badge.png"
            className="w-[130px] h-auto"
          />
        </a>
      </div>
    </div>
  );
};

export default AppLinks;