import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env";
import { logger } from "../config/logger";

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads");

function hasCloudinary(): boolean {
  return Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

export async function uploadImageAsset(image: string): Promise<string> {
  if (!image) {
    throw new Error("Image payload is required");
  }

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  if (hasCloudinary()) {
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
    });
    const result = await cloudinary.uploader.upload(image, {
      folder: "tayyar",
      resource_type: "image",
    });
    return result.secure_url;
  }

  const dataUriMatch = image.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
  const extRaw = dataUriMatch ? dataUriMatch[1].toLowerCase() : "png";
  const ext = ["png", "jpg", "jpeg", "webp", "gif"].includes(extRaw) ? extRaw : "png";
  const base64Body = dataUriMatch ? dataUriMatch[2] : image;

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const fileName = `tayyar_${Date.now()}_${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const fullPath = path.join(UPLOAD_DIR, fileName);
  const buffer = Buffer.from(base64Body, "base64");

  if (buffer.byteLength > 8 * 1024 * 1024) {
    throw new Error("Image exceeds 8MB limit");
  }

  await fs.writeFile(fullPath, buffer);
  const baseUrl = env.PUBLIC_BASE_URL.replace(/\/+$/, "");
  logger.debug("Saved uploaded image locally", { fileName });
  return `${baseUrl}/uploads/${fileName}`;
}
