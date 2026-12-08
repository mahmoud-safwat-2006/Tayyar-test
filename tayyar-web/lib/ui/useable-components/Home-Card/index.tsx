"use client";

import React from "react";
import Link from "next/link";
import { StaticImageData } from "next/image";
import MoveableCard from "../Moveable-Card";

interface HomeCardProps {
  image: string | StaticImageData;
  heading?: string;
  subText?: string;
  link?: string;
}

function getSafeExternalUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isSafeInternalPath(rawUrl?: string): rawUrl is string {
  return Boolean(
    rawUrl && rawUrl.startsWith("/") && !rawUrl.startsWith("//"),
  );
}

const linkClassName =
  "inline-block text-secondary-color hover:text-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-color focus-visible:ring-offset-2 dark:text-primary-color cursor-pointer";

const HomeCard: React.FC<HomeCardProps> = ({
  image,
  heading,
  subText,
  link,
}) => {
  const safeExternalUrl = getSafeExternalUrl(link);
  const internalPath = isSafeInternalPath(link) ? link : null;

  return (
    <div className="flex h-full flex-col">
      <MoveableCard image={image} height="320px" imageFit="contain" />
      <div className="my-8">
        <h2 className="font-extrabold text-[22px] my-2 dark:text-white">
          {heading}
        </h2>
        {safeExternalUrl ? (
          <a
            href={safeExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClassName}
          >
            {subText}
          </a>
        ) : internalPath ? (
          <Link href={internalPath} className={linkClassName}>
            {subText}
          </Link>
        ) : (
          subText && (
            <span className="text-secondary-color dark:text-primary-color">
              {subText}
            </span>
          )
        )}
      </div>
    </div>
  );
};

export default HomeCard;