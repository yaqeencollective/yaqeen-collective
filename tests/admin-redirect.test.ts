import { describe, expect, it } from "vitest";
import { forwardToAdmin, magicLinkTarget } from "@/lib/admin-redirect";

describe("founder sign-in redirect", () => {
  it("always returns to the one permanent dashboard address", () => {
    expect(magicLinkTarget("https://yaqeencollective.com")).toBe("https://yaqeencollective.com/admin");
    expect(magicLinkTarget("https://yaqeencollective.com/")).toBe("https://yaqeencollective.com/admin");
  });
  it("forwards a sign-in that lands on the storefront, keeping the fragment", () => {
    expect(forwardToAdmin("/", "#access_token=abc&refresh_token=def&type=magiclink", "")).toBe("/admin#access_token=abc&refresh_token=def&type=magiclink");
    expect(forwardToAdmin("/shop", "#access_token=abc", "")).toBe("/admin#access_token=abc");
    expect(forwardToAdmin("/", "#error=access_denied&error_code=otp_expired&error_description=Email+link+expired", "")).toMatch(/^\/admin#error=/);
  });
  it("never touches ordinary storefront visits or the dashboard itself", () => {
    expect(forwardToAdmin("/", "", "")).toBeNull();
    expect(forwardToAdmin("/shop", "#reviews", "?sort=price-asc")).toBeNull();
    expect(forwardToAdmin("/", "", "?code=WELCOME2027X")).toBeNull();
    expect(forwardToAdmin("/products/x", "", "?code=abc")).toBeNull();
    expect(forwardToAdmin("/admin/outreach", "#access_token=abc", "")).toBeNull();
  });
});
