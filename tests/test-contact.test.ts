import { describe, expect, it } from "vitest";
import { isTestEmail, withoutTest } from "../src/lib/test-contact";
describe("test contacts", () => {
  it("flags reserved domains and configured mailboxes only", () => {
    expect(isTestEmail("a@example.invalid")).toBe(true); expect(isTestEmail("a@example.com")).toBe(true); expect(isTestEmail("a@mail.test")).toBe(true);
    expect(isTestEmail("me@gmail.com", "Me@Gmail.com, other@x.co")).toBe(true); expect(isTestEmail("real@gmail.com", "me@gmail.com")).toBe(false); expect(isTestEmail("real@gmail.com", undefined)).toBe(false);
    expect(withoutTest([{ email: "a@example.invalid" }, { email: "b@gmail.com" }])).toEqual([{ email: "b@gmail.com" }]);
  });
});
