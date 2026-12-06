import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("seed script cannot destroy live data", () => {
  const src = readFileSync("scripts/seed-supabase.mjs", "utf8");
  const code = src.split("\n").filter((l) => !l.trim().startsWith("*") && !l.trim().startsWith("//") && !l.trim().startsWith("/*")).join("\n");
  it("never deletes anything", () => { expect(code).not.toMatch(/\.delete\(/); expect(code).not.toMatch(/truncate|drop table/i); });
  it("writes nothing without --apply and never touches stock directly", () => {
    expect(src).toMatch(/const APPLY = flag\("--apply"\)/);
    expect(code).not.toMatch(/inventory_quantity:\s*[^,}]*\bupdate\b/);
    expect(code).toMatch(/adjust_inventory/);               // stock only through the ledgered function
    expect(code).toMatch(/cur\.inventory_quantity === null/); // and only where no count exists
  });
  it("does not carry credentials", () => { expect(src).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}|sk_live|sk_test|whsec_/); });
});
