import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const boolFromEnv = z
  .string()
  .optional()
  .transform((val) => val === "true" || val === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8001),
  PUBLIC_BASE_URL: z
    .string()
    .url()
    .default(process.env.RENDER_EXTERNAL_URL || "http://localhost:8001"),

  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/tayyar"),
  REDIS_URL: z.string().optional().default(""),

  JWT_SECRET: z.string().min(16).default("tayyar-dev-access-secret-change-in-prod"),
  JWT_REFRESH_SECRET: z.string().min(16).default("tayyar-dev-refresh-secret-change-in-prod"),
  PUBLIC_TOKEN_SECRET: z.string().min(16).default("tayyar-dev-public-secret-change-in-prod"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("30d"),
  PUBLIC_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(3600),

  REQUIRE_PUBLIC_ACCESS_TOKEN: boolFromEnv,
  CORS_ORIGINS: z.string().default("*"),

  DEFAULT_CURRENCY: z.string().default("EGP"),
  DEFAULT_CURRENCY_SYMBOL: z.string().default("ج.م"),
  DEFAULT_COUNTRY: z.string().default("EG"),
  DEFAULT_LAT: z.coerce.number().default(31.0409),
  DEFAULT_LNG: z.coerce.number().default(31.3785),
  DEFAULT_DELIVERY_RATE: z.coerce.number().default(20),
  DEFAULT_COST_TYPE: z.string().default("perKM"),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),

  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional().default(""),
  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional().default(""),

  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  SMTP_FROM: z.string().default("Tayyar <no-reply@tayyar.eg>"),

  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_PUBLISHABLE_KEY: z.string().optional().default(""),
  PAYPAL_CLIENT_ID: z.string().optional().default(""),
  PAYPAL_CLIENT_SECRET: z.string().optional().default(""),
  PAYPAL_SANDBOX: z
    .string()
    .optional()
    .default("true")
    .transform((val) => val !== "false" && val !== "0"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

if (env.NODE_ENV === "production") {
  if (
    env.JWT_SECRET.includes("change-in-prod") ||
    env.JWT_REFRESH_SECRET.includes("change-in-prod") ||
    env.PUBLIC_TOKEN_SECRET.includes("change-in-prod")
  ) {
    throw new Error(
      "Production secrets JWT_SECRET / JWT_REFRESH_SECRET / PUBLIC_TOKEN_SECRET must be set.",
    );
  }
}
