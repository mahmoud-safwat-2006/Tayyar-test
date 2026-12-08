"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Link } from "@/lib/utils/interfaces/footer.interface";

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);

function isSafeInternalPath(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//");
}

function getSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol) ? parsed : null;
  } catch {
    return null;
  }
}

const FooterLinkItem: React.FC<Link> = ({ label, link, internal }) => {
  const router = useRouter();

  function navigate() {
    if (internal) {
      if (isSafeInternalPath(link)) {
        router.push(link);
      }
      return;
    }

    const safeUrl = getSafeExternalUrl(link);
    if (!safeUrl) return;

    if (safeUrl.protocol === "mailto:") {
      window.location.href = safeUrl.href;
    } else {
      window.open(safeUrl.href, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <li className="text-md text-white hover:underline cursor-pointer">
      <button type="button" onClick={navigate} className="text-left">
        {label}
      </button>
    </li>
  );
};

export default FooterLinkItem;