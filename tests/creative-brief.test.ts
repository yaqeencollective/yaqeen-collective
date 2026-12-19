import { describe, expect, it } from "vitest";
import { BRIEF_SCHEMA, BRIEF_SCHEMA_CHECK, BRIEF_SYSTEM, briefPrompt, checkBrief } from "@/lib/agents/creative-brief";
import { briefText, describeProposal, packText, productionEstimate } from "@/lib/agents/proposal-view";
import { validate } from "@/lib/ai/schema";
import type { CatalogueItem } from "@/lib/agents/content-pack";

const P: CatalogueItem = { handle: "ar-rawdah", title: "Ar-Rawdah Shemagh", subtitle: null, type: "shemagh", summary: "A white shemagh with red and cream thread, 80% cotton and 20% viscose.", status: "purchasable", images: 3 };
const good = {
  hook: "What should a shemagh do when you drape it", voiceover: "A shemagh should sit calmly and hold its shape. Here is what to look at before you choose one.",
  script: [{ time: "0 to 2s", visual: "Macro of the red and cream thread on white", voiceover: "Look at the thread.", on_screen: "Look closer" }, { time: "2 to 8s", visual: "Slow top-light dolly along the weave", voiceover: "Red and cream on a white ground.", on_screen: "Red and cream" }, { time: "8 to 15s", visual: "The folded shemagh on a dark surface", voiceover: "Ar-Rawdah, in white.", on_screen: "Ar-Rawdah" }],
  storyboard: [{ frame: "1", description: "Macro of the thread", camera: "Static macro", lighting: "Soft top light" }, { frame: "2", description: "Dolly along the weave", camera: "Slow dolly", lighting: "Soft top light" }, { frame: "3", description: "Folded shemagh on dark surface", camera: "Locked wide", lighting: "Single key light" }],
  shot_list: [{ shot: "Macro thread", setup: "Product flat, macro lens", duration: "3s" }, { shot: "Weave dolly", setup: "Slider, top light", duration: "6s" }, { shot: "Hero fold", setup: "Dark surface", duration: "6s" }],
  typography: ["Look closer", "Red and cream", "Ar-Rawdah"], camera: ["Slow dolly along the weave", "Locked wide"],
  image_prompts: ["Using the real product photograph as the reference, a white shemagh with red and cream thread on a dark surface, soft top light. Do not alter the colour, pattern or proportions."],
  animation_prompts: ["Using the real product photograph as the reference, a slow camera move across the weave. Never change the pattern or construction."],
  editing: ["Cut on the movement", "Hold the title for two beats", "Quiet room tone, no music bed"],
  captions: { instagram: "A closer look at the thread in Ar-Rawdah. Explore the shemagh.", tiktok: "Look closer at Ar-Rawdah." }, cta: "Explore the shemagh", assets_needed: ["The Ar-Rawdah shemagh", "A dark surface", "A slider"] };
const C = { type: "social_video_concept", title: "Ar-Rawdah macro", action: { hook: "h" }, product: P };

describe("creative briefs", () => {
  it("accepts a grounded production pack and the widened check accepts the same shape", () => { expect(checkBrief(good as never, C, [P]).join(" | ")).toBe(""); expect(validate(BRIEF_SCHEMA, good)).toEqual([]); expect(validate(BRIEF_SCHEMA_CHECK, good)).toEqual([]); });
  it("rejects prompts that do not anchor to the real photograph or forbid changing the product", () => {
    expect(checkBrief({ ...good, image_prompts: ["A beautiful shemagh floating in a desert"] } as never, C, [P]).join()).toMatch(/real product photograph/);
    expect(checkBrief({ ...good, animation_prompts: ["Using the real product photograph as the reference, make it dramatic."] } as never, C, [P]).join()).toMatch(/forbid altering/);
  });
  it("applies the product-claim rules: invented figures, prices, superlatives, popularity, availability, dashes", () => {
    for (const bad of [{ voiceover: "Made from 100% organic cotton that lasts ten years, the best shemagh." }, { captions: { instagram: "Only £20 today, selling fast.", tiktok: "x".repeat(15) } }, { hook: "Customers love this shemagh so much" }, { typography: ["Look closer — now"] }])
      expect(checkBrief({ ...good, ...bad } as never, C, [P]).length).toBeGreaterThan(0);
  });
  it("prompt carries the concept and catalogue as untrusted data and the style forbids invention", () => {
    const p = briefPrompt(C); expect(p.untrusted.map((u) => u.label)).toEqual(["approved concept", "catalogue entry"]); expect(BRIEF_SYSTEM).toMatch(/Product accuracy is absolute/); expect(BRIEF_SYSTEM).toMatch(/never use superlatives|never use superlatives/i);
  });
});
describe("founder-readable proposals", () => {
  it("shows a video concept as hook, beats, on-screen text, footage, CTA and an honest production estimate", () => {
    const v = describeProposal("social_video_concept", { title: "Macro", hook: "Look closer", audience: "First-time buyers", objective: "acquire", beats: ["a", "b", "c"], on_screen_text: ["x"], footage_needed: "A macro shot", cta: { type: "explore", text: "Explore" }, assets: ["photo:ar-rawdah:1"], product_handle: "ar-rawdah" });
    expect(v.kind).toBe("Short video"); expect(v.fields.map((f) => f.label)).toEqual(expect.arrayContaining(["Hook", "Audience", "Goal", "Footage still needed"])); expect(v.lists[0].items).toHaveLength(3); expect(v.cta).toMatch(/Explore/); expect(v.production.cost).toMatch(/£0/);
  });
  it("estimates never invent a price: carousels, posts and B2B ideas cost £0 in cash; generated media stays disabled", () => {
    for (const t of ["social_carousel_concept", "social_post", "b2b_campaign_concept"]) expect(productionEstimate(t, {}).cost).toMatch(/£0/);
    expect(productionEstimate("social_video_concept", { footage_needed: "Film the fold" }).cost).toMatch(/disabled until you approve/);
  });
  it("a downloadable pack contains the concept and, when developed, the whole production pack as plain text", () => {
    const txt = packText("Macro", "social_video_concept", { hook: "Look closer", beats: ["a"], cta: { type: "explore", text: "Explore" } }, good as never);
    expect(txt).toMatch(/Hook: Look closer/); expect(txt).toMatch(/PRODUCTION PACK/); expect(txt).toMatch(/Storyboard/); expect(txt).toMatch(/Image-generation prompts \(not run; spend disabled\)/); expect(briefText(good as never)).toMatch(/Instagram caption/);
    expect(txt).not.toMatch(/\{"|\[object/);
  });
});
