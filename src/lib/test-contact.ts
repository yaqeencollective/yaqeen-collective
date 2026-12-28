/**
 * Test and synthetic contacts must never count as customers, demand or CRM metrics (founder rule). Addresses on reserved test domains are always test;
 * the founder's own test mailbox is configured privately through TEST_CONTACT_EMAILS (comma separated, never committed to the public repository).
 */
const RESERVED = /@(?:[^@\s]+\.)?(?:invalid|example|test|localhost)$|@example\.(?:com|org|net)$/i;
export function isTestEmail(email: string | null | undefined, env: string | undefined = process.env.TEST_CONTACT_EMAILS): boolean {
  const e = (email ?? "").trim().toLowerCase(); if (!e) return false;
  if (RESERVED.test(e)) return true;
  return (env ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean).includes(e);
}
export const withoutTest = <T extends { email?: string | null }>(rows: T[], env?: string): T[] => rows.filter((r) => !isTestEmail(r.email, env));
