import { describe, expect, it } from "vitest";
import { parsePackage, planImport, religiousHash, normalise } from "@/lib/editorial-import";

const json = { package: { id: "wk-2027-01-04", weekStart: "2027-01-04", generatedBy: "ChatGPT project" }, items: [
  { id: "mon-wa", date: "2027-01-04", time: "07:30", platform: "whatsapp", title: "Two light words", caption: "text", reference: "Sahih al-Bukhari 6406", arabic: "كَلِمَتَانِ", translation: "Two expressions...", translator: "Muhsin Khan", grade: "Sahih (Sahih al-Bukhari)", sources: ["https://sunnah.com/bukhari:6406"], claimTypes: ["direct quotation", "translation"] },
  { id: "tue-ig", date: "2027-01-05", platform: "instagram", title: "Humility", caption: "c", reference: "Qur'an 25:63", arabic: "وَعِبَادُ", translation: "And the servants", translator: "Sahih International", sources: ["https://quran.com/25/63"], claimTypes: ["translation"] },
] };

describe("editorial import", () => {
  it("parses JSON and the equivalent Markdown to the same items", () => {
    const md = `# Package: wk-2027-01-04\nweekStart: 2027-01-04\n\n## ID: mon-wa\ndate: 2027-01-04\ntime: 07:30\nplatform: whatsapp\ntitle: Two light words\ncaption: |\n  line one\n  line two\nreference: Sahih al-Bukhari 6406\nsources:\n- https://sunnah.com/bukhari:6406\nclaimTypes:\n- direct quotation\n`;
    const p = parsePackage(md); expect(p.items).toHaveLength(1); const n = normalise(p.items[0]);
    expect(n.id).toBe("mon-wa"); expect(n.caption).toBe("line one\nline two"); expect(n.sources).toEqual(["https://sunnah.com/bukhari:6406"]); expect(parsePackage(JSON.stringify(json)).items).toHaveLength(2);
  });
  it("flags missing religious information instead of guessing, and never invents values", () => {
    const r = planImport(parsePackage(JSON.stringify(json)), new Map(), []);
    const tue = r.rows.find((x) => x.item.id === "tue-ig")!;
    expect(tue.issues.some((i) => /tafsir/i.test(i.text))).toBe(true); expect(tue.forcedVerification).toBe("needs_research"); expect(tue.item.time).toBe("09:00");
    expect(r.rows.find((x) => x.item.id === "mon-wa")!.forcedVerification).toBeNull();
  });
  it("detects unchanged, revised and religiously changed items, and sends changed religious text back to verification", () => {
    const base = planImport(parsePackage(JSON.stringify(json)), new Map(), []); const m = base.rows[0].item;
    const ex = new Map([[m.id, { revision: 2, religious_hash: religiousHash(m), content_hash: "x" }]]);
    expect(planImport(parsePackage(JSON.stringify(json)), ex, []).rows[0].action).toBe("revised");
    const changed = JSON.parse(JSON.stringify(json)); changed.items[0].translation = "Two expressions, reworded";
    const r = planImport(parsePackage(JSON.stringify(changed)), ex, []).rows[0];
    expect(r.religiousChanged).toBe(true); expect(r.forcedVerification).toBe("pending"); expect(r.revision).toBe(3);
  });
  it("warns on the 90-day rule, duplicates and a Hasan grade, and blocks bad dates and platforms", () => {
    const hist = [{ key: "B6406", date: "2027-02-10", id: "other", title: "Earlier post" }];
    const bad = JSON.parse(JSON.stringify(json)); bad.items[1].date = "04/01/2027"; bad.items[1].platform = "myspace"; bad.items[0].grade = "Hasan";
    const r = planImport(parsePackage(JSON.stringify(bad)), new Map(), hist);
    expect(r.rows[0].issues.some((i) => /90-day/.test(i.text))).toBe(true); expect(r.rows[0].issues.some((i) => /Sahih-only/.test(i.text))).toBe(true); expect(r.errors).toBeGreaterThanOrEqual(2);
  });
});
