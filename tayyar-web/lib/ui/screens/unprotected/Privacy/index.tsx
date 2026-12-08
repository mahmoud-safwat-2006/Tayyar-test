"use client";

import React from "react";
import Image from "next/image";
import Heading from "@/lib/ui/screen-components/un-protected/TermsConditions/Heading";
import Paragraph from "@/lib/ui/screen-components/un-protected/TermsConditions/Para";
import webBanner from "@/public/assets/images/png/webBanner.webp";
import { useTranslations } from "next-intl";

const Privacy = () => {
  const t = useTranslations();
  return (
    <div>
      <div className="relative w-full h-[400px] overflow-hidden">
        <Image
          alt={t("Tayyar_privacy_policy")}
          src={webBanner}
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 px-4">
          <h1 className="text-white text-3xl md:text-5xl font-bold text-center">
            {t("Tayyar_privacy_policy")}
          </h1>
        </div>
      </div>

      <div className="w-[90%] mx-auto my-12 dark:text-gray-300">
        <Paragraph paragraph={t("privacy_policy_intro")} />

        <Heading heading={t("what_information_we_collect_about_you")} />
        <Paragraph paragraph={t("privacy_policy_collect_info")} />

        <Heading heading={t("cookies_and_google_analytics")} />
        <Paragraph paragraph={t("privacy_policy_cookies_explanation")} />
        <Paragraph paragraph={t("privacy_policy_google_analytics_explanation")} />
        <Paragraph paragraph={t("privacy_policy_cookies_control")} />

        <Heading
          heading={t("how_will_we_use_the_information_we_collect_from_you")}
        />
        <Paragraph paragraph={t("privacy_policy_use_of_info")} />

        <Heading heading={t("access_to_your_information")} />
        <Paragraph paragraph={t("privacy_policy_access_info")} />

        <Heading heading={t("other_websites")} />
        <Paragraph paragraph={t("privacy_policy_other_websites")} />
      </div>
    </div>
  );
};

export default Privacy;