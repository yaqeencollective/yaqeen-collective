/** Contact-form validation (pure, tested). A message never subscribes anyone to marketing: there is no marketing field at all. */
import { EMAIL_RE } from "./newsletter";

export const CONTACT_TOPICS = ["general", "order", "product", "press", "other"] as const;
export type ContactMessage = { name: string | null; email: string; topic: (typeof CONTACT_TOPICS)[number]; orderRef: string | null; message: string };
export type ContactResult = { ok: true; value: ContactMessage } | { ok: false; error: string };

const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseContact(raw: unknown): ContactResult {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (typeof b.website === "string" && b.website.trim() !== "") return { ok: false, error: "Invalid request." };   // honeypot
  const email = s(b.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Please enter a valid email address." };
  const message = s(b.message, 4000);
  if (message.length < 5) return { ok: false, error: "Please write a few words so we can help." };
  const topic = (CONTACT_TOPICS as readonly string[]).includes(s(b.topic, 12)) ? (s(b.topic, 12) as ContactMessage["topic"]) : "general";
  const orderRef = s(b.orderRef, 40).replace(/[^\w#-]/g, "") || null;
  return { ok: true, value: { name: s(b.name, 120) || null, email, topic, orderRef, message } };
}
