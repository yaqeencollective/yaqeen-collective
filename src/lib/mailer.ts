import "server-only";
import { deliver } from "./email";
import type { Mailer, StripeDb } from "./stripe-events";
import site from "../../data/site.json";

/** The one way server code sends a transactional email: from the configured sender, replies to support, recorded in the outbox, keyed against duplicates. */
export function makeMailer(db: StripeDb): Mailer {
  return (template, to, mail, dedupeKey) => deliver(db as never, template, { to, subject: mail.subject, text: mail.text, html: mail.html, replyTo: site.brand.supportEmail }, { dedupeKey });
}
