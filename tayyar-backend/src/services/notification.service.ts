import admin from "firebase-admin";
import fs from "fs";
import nodemailer from "nodemailer";
import { env } from "../config/env";
import { logger } from "../config/logger";

let firebaseReady = false;
let firebaseInitializedAttempted = false;

function ensureFirebaseAdmin(): boolean {
  if (firebaseReady) return true;
  if (firebaseInitializedAttempted) return false;
  firebaseInitializedAttempted = true;

  try {
    if (admin.apps.length > 0) {
      firebaseReady = true;
      return true;
    }

    if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      const parsed = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as admin.ServiceAccount;
      admin.initializeApp({ credential: admin.credential.cert(parsed) });
      firebaseReady = true;
      return true;
    }

    if (env.GOOGLE_APPLICATION_CREDENTIALS && fs.existsSync(env.GOOGLE_APPLICATION_CREDENTIALS)) {
      const raw = fs.readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS, "utf8");
      const parsed = JSON.parse(raw) as admin.ServiceAccount;
      admin.initializeApp({ credential: admin.credential.cert(parsed) });
      firebaseReady = true;
      return true;
    }
  } catch (err) {
    logger.warn("Firebase Admin initialization skipped", {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return false;
}

export async function sendPushNotifications(
  tokens: Array<string | undefined | null>,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> {
  const uniqueTokens = [...new Set(tokens.filter((t): t is string => Boolean(t && t.trim())))];
  if (uniqueTokens.length === 0) return;

  const expoTokens = uniqueTokens.filter((t) => t.startsWith("ExponentPushToken"));
  const fcmTokens = uniqueTokens.filter((t) => !t.startsWith("ExponentPushToken"));

  if (expoTokens.length > 0) {
    try {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          expoTokens.map((to) => ({
            to,
            sound: "default",
            title,
            body,
            data: data ?? {},
          })),
        ),
      });
    } catch (err) {
      logger.warn("Expo push send failed", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (fcmTokens.length > 0 && ensureFirebaseAdmin()) {
    try {
      await admin.messaging().sendEachForMulticast({
        tokens: fcmTokens,
        notification: { title, body },
        data: data ?? {},
      });
    } catch (err) {
      logger.warn("FCM push send failed", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    logger.debug("SMTP not configured, email skipped", { to, subject });
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: env.SMTP_FROM,
      to,
      subject,
      html,
    });
    return true;
  } catch (err) {
    logger.warn("Email send failed", {
      to,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}
