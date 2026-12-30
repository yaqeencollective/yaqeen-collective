/**
 * Commercial claims check (pure). Compares what posts say with the actual business configuration, so a promise is never published that the business cannot keep.
 * Each flag says what is inconsistent and what to do. Nothing here changes data.
 */
export type ClaimsCtx = {
  winterState: string | null; winterPublic: boolean; supplierCapacityNote: string; customerUnitsOrdered: number;
  whatsappFollowers: number | null; whatsappFollowersAt: string | null;
  giveaways: { name: string; status: string; opens_at: string | null; closes_at: string | null; prize_confirmed: boolean }[];
  corpus: { id: string; title: string; text: string; date: string }[];
};
export type Flag = { key: string; level: "warn" | "info"; title: string; detail: string; href: string; label: string };
const has = (c: ClaimsCtx, re: RegExp) => c.corpus.filter((x) => re.test(x.text));

export function checkClaims(c: ClaimsCtx): Flag[] {
  const out: Flag[] = [];
  const preorderPosts = has(c, /pre-?order (is )?open|pre-order open|pre-order now open|secure yours/i);
  const open = c.winterState === "preorder_open" || c.winterState === "exclusive_preorder";
  if (preorderPosts.length && !open) out.push({ key: "winter-state", level: "warn", title: "Posts say Winter pre-orders are open, but they are not", detail: `${preorderPosts.length} post(s) advertise pre-orders while the campaign is "${c.winterState ?? "unset"}".`, href: "/admin/winter-drop", label: "Open Winter drop" });
  if (open && (!c.supplierCapacityNote.trim() || c.customerUnitsOrdered === 0)) out.push({ key: "winter-supplier", level: "warn", title: "Paid Winter pre-orders are open, but supplier capacity is not confirmed", detail: "No supplier capacity note and no customer units recorded as ordered. Confirm capacity, delivery dates and the 4-unit cap before promoting pre-orders, or switch the campaign back to register interest.", href: "/admin/winter-drop", label: "Check Winter plan" });
  const milestone = has(c, /100 (whatsapp )?followers|first giveaway opens at 100|opens when (the|this) channel reaches 100|first giveaway is open|entries close (sunday )?17 january/i);
  if (milestone.length) {
    if (!c.giveaways.some((g) => /shemagh|first|100|milestone/i.test(g.name) && g.status !== "closed")) out.push({ key: "giveaway-missing", level: "warn", title: "The first giveaway (two winners, entries close 17 January) has no matching giveaway record", detail: `${milestone.length} post(s) promise it, but the only giveaways on record are: ${c.giveaways.map((g) => g.name).join("; ") || "none"}. Create one now with both prizes (a shemagh and a kufi), entries closing Sunday 17 January 21:00 UK if the Channel has 100 followers (otherwise 24 January 21:00, final), the draw the next day, and its terms page, before the first post goes out.`, href: "/admin/giveaways", label: "Open giveaways" });
    const dated = c.giveaways.filter((g) => g.opens_at && g.status === "draft");
    if (dated.length) out.push({ key: "giveaway-dates", level: "info", title: "Earlier giveaway dates still exist", detail: `${dated.map((g) => `${g.name} opens ${g.opens_at!.slice(0, 10)}`).join("; ")}. Decide whether the 100-follower milestone replaces these or runs alongside them, so the public promise and the schedule agree.`, href: "/admin/giveaways", label: "Reconcile giveaways" });
    if (!c.giveaways.some((g) => g.prize_confirmed)) out.push({ key: "prize", level: "warn", title: "Prize not confirmed", detail: "Posts name a Yaqeen shemagh. Confirm stock and cost, and record the prize as confirmed, before the draw opens.", href: "/admin/giveaways", label: "Confirm prize" });
    if (c.whatsappFollowers === null) out.push({ key: "followers", level: "info", title: "Channel follower count is not recorded", detail: "WhatsApp does not show followers to the system. Enter the number in Community settings when you check it, so the milestone can be tracked honestly.", href: "/admin/community", label: "Enter the count" });
  }
  return out;
}
