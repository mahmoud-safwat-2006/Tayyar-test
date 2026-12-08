import {
  PAYPAL_ALLOWED_CURRENCIES,
  STRIPE_ALLOWED_CURRENCIES,
} from "../constants/currencies";
import { OrderStatus } from "../interfaces";
import emailjs from "emailjs-com";
import { onUseLocalStorage } from "./local-storage";

const EMAILJS_SERVICE_ID = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
const EMAILJS_PUBLIC_KEY = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;

const MAX_SEARCHED_KEYWORDS = 20;

function parseDateValue(value?: string | number | null): Date | null {
  if (value === undefined || value === null || value === "") return null;

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    const ms = value < 1_000_000_000_000 ? value * 1000 : value;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d+$/.test(trimmed)) {
    const numeric = Number(trimmed);
    const ms = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(dateString?: string): string {
  const date = parseDateValue(dateString);
  if (!date) return "";

  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateAndTime(dateString: string): string {
  const date = parseDateValue(dateString);
  if (!date) return "";

  return `${date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  })}, ${date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })}`;
}

export function formatTime(dateString?: string): string {
  const date = parseDateValue(dateString);
  if (!date) return "";

  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "numeric",
    hour12: true,
  }).format(date);
}

export function getStatusLabel(status: OrderStatus): string {
  switch (status) {
    case "PENDING":
      return "Pending";
    case "ACCEPTED":
      return "Accepted";
    case "ASSIGNED":
      return "Assigned to Rider";
    case "PICKED":
      return "On the Way";
    case "DELIVERED":
      return "Delivered";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
    default:
      return status;
  }
}

export function getStatusColor(
  status: OrderStatus,
): "success" | "info" | "warning" | "danger" | undefined {
  switch (status) {
    case "PENDING":
      return "warning";
    case "ACCEPTED":
      return "info";
    case "ASSIGNED":
      return "info";
    case "PICKED":
      return "success";
    case "DELIVERED":
      return "success";
    case "COMPLETED":
      return "success";
    case "CANCELLED":
      return "danger";
    default:
      return undefined;
  }
}

export function loadGoogleMapsScript(key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      reject(new Error("Google Maps script requires a browser environment."));
      return;
    }

    if (!key?.trim()) {
      reject(new Error("Google Maps API key is required."));
      return;
    }

    if (typeof window.google === "object" && window.google?.maps) {
      resolve();
      return;
    }

    const scriptId = "google-maps-script";
    const existingScript = document.getElementById(
      scriptId,
    ) as HTMLScriptElement | null;

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener(
        "error",
        () => reject(new Error("Google Maps script failed to load.")),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key.trim())}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Google Maps script failed to load."));
    document.head.appendChild(script);
  });
}

// Format relative date from timestamp or ISO string
export const formatDateForCreatedAt = (timestamp: string): string => {
  const date = parseDateValue(timestamp);
  if (!date) return "Unknown date";

  const diffTime = Math.max(0, Date.now() - date.getTime());

  const diffMinutes = Math.floor(diffTime / (1000 * 60));
  const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  if (diffMinutes < 1) return "Just now";
  if (diffMinutes === 1) return "1 Minute ago";
  if (diffMinutes < 60) return `${diffMinutes} Minutes ago`;

  if (diffHours === 1) return "1 Hour ago";
  if (diffHours < 24) return `${diffHours} Hours ago`;

  if (diffDays === 1) return "1 Day ago";
  if (diffDays < 30) return `${diffDays} Days ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return "1 Month ago";
  if (diffMonths < 12) return `${diffMonths} Months ago`;

  const diffYears = Math.floor(diffDays / 365);
  if (diffYears === 1) return "1 Year ago";
  return `${diffYears} Years ago`;
};

export function checkPaymentMethod(
  currency: string,
  paymentMethod: string,
): boolean {
  if (paymentMethod === "STRIPE") {
    return STRIPE_ALLOWED_CURRENCIES.some((val) => val.currency === currency);
  }
  if (paymentMethod === "PAYPAL") {
    return PAYPAL_ALLOWED_CURRENCIES.some((val) => val.currency === currency);
  }
  return true;
}

// Format time from [hours, minutes] to HH:MM format
export const formatTimeForHoursMins = (time: [string, string]): string => {
  if (!Array.isArray(time) || time.length < 2) return "";
  const hours = String(time[0] ?? "0").padStart(2, "0");
  const minutes = String(time[1] ?? "0").padStart(2, "0");
  return `${hours}:${minutes}`;
};

// Get the current day in a readable format (e.g., "MON" => "Monday")
export const getCurrentDay = (day: string): string => {
  switch (day?.trim().toUpperCase()) {
    case "MON":
      return "Monday";
    case "TUE":
      return "Tuesday";
    case "WED":
      return "Wednesday";
    case "THU":
      return "Thursday";
    case "FRI":
      return "Friday";
    case "SAT":
      return "Saturday";
    case "SUN":
      return "Sunday";
    default:
      return "";
  }
};

export const getDistanceFromLatLonInKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number => {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) {
    return 0;
  }

  const R = 6371; // Radius of Earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

export const sendEmail = (
  templateId: string,
  templateParams: Record<string, unknown>,
) => {
  if (!EMAILJS_SERVICE_ID || !EMAILJS_PUBLIC_KEY) {
    return Promise.reject(
      new Error(
        "Email service is not configured. Missing EmailJS public environment variables.",
      ),
    );
  }

  if (!templateId?.trim()) {
    return Promise.reject(new Error("Email template ID is required."));
  }

  return emailjs.send(
    EMAILJS_SERVICE_ID,
    templateId.trim(),
    templateParams,
    EMAILJS_PUBLIC_KEY,
  );
};

const LOCAL_STORAGE_KEY = "searchedKeywords";

export const saveSearchedKeyword = (keyword: string): void => {
  const normalized = keyword?.trim();
  if (!normalized) return;

  try {
    const stored = onUseLocalStorage("get", LOCAL_STORAGE_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    const keywords = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];

    if (!keywords.includes(normalized)) {
      const updated = [...keywords, normalized].slice(-MAX_SEARCHED_KEYWORDS);
      onUseLocalStorage("save", LOCAL_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch (err) {
    console.error("Failed to save keyword:", err);
  }
};

export const getSearchedKeywords = (): string[] => {
  try {
    const stored = onUseLocalStorage("get", LOCAL_STORAGE_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
};

export const deleteSearchedKeywords = (): void => {
  try {
    onUseLocalStorage("delete", LOCAL_STORAGE_KEY);
  } catch {
    // Ignore storage errors when clearing search history
  }
};

export const toFloatIfNeeded = (
  value: string | number | null | undefined,
): number | null => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === "string") {
    const num = Number.parseFloat(value);
    return Number.isFinite(num) ? num : null;
  }

  return null;
};