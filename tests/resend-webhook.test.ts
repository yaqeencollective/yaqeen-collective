import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifySvix, suppressionFor } from "@/lib/resend-webhook";

const secret = "whsec_" + Buffer.from("super-secret-key-for-tests").toString("base64");
const sign = (id: string, ts: string, body: string) => "v1," + createHmac("sha256", Buffer.from("super-secret-key-for-tests")).update(`${id}.${ts}.${body}`).digest("base64");
describe("resend webhook", () => {
  const now = 1_800_000_000_000; const ts = String(now / 1000); const body = '{"type":"email.bounced"}';
  it("accepts a valid signature and rejects tampering, replays and missing headers", () => {
    expect(verifySvix(secret, { id: "m1", timestamp: ts, signature: sign("m1", ts, body) }, body, now)).toBe(true);
    expect(verifySvix(secret, { id: "m1", timestamp: ts, signature: sign("m1", ts, body) }, body + " ", now)).toBe(false);
    expect(verifySvix(secret, { id: "m1", timestamp: String(now / 1000 - 4000), signature: sign("m1", String(now / 1000 - 4000), body) }, body, now)).toBe(false);
    expect(verifySvix(secret, { id: null, timestamp: ts, signature: "v1,x" }, body, now)).toBe(false);
    expect(verifySvix(secret, { id: "m1", timestamp: ts, signature: "v1,AAAA " + sign("m1", ts, body) }, body, now)).toBe(true);
  });
  it("suppresses on hard bounce and complaint only", () => {
    expect(suppressionFor({ type: "email.bounced", data: { to: ["A@X.com"], bounce: { type: "Permanent" } } })).toMatchObject({ email: "a@x.com", subscriberStatus: "bounced" });
    expect(suppressionFor({ type: "email.complained", data: { to: ["a@x.com"] } })).toMatchObject({ subscriberStatus: "unsubscribed", optOut: true });
    expect(suppressionFor({ type: "email.bounced", data: { to: ["a@x.com"], bounce: { type: "Transient" } } })).toBeNull();
    expect(suppressionFor({ type: "email.delivered", data: { to: ["a@x.com"] } })).toBeNull();
  });
});
