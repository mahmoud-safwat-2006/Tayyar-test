"use client";

import React from "react";
import { IImageComponentProps } from "@/lib/utils/interfaces/card.image.component";
import Image, {
  FALLBACK_IMAGE_SRC,
} from "@/lib/ui/useable-components/safe-image";
import { twMerge } from "tailwind-merge";

const ImageComponent: React.FC<IImageComponentProps> = ({
  src,
  alt,
  className,
}) => {
  return (
    <Image
      width={600}
      height={400}
      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 400px"
      src={src || FALLBACK_IMAGE_SRC}
      alt={alt?.trim() || "Store image"}
      className={twMerge(
        "w-full h-full object-cover transition-transform duration-300 ease-in-out hover:scale-110",
        className,
      )}
    />
  );
};

export default ImageComponent;