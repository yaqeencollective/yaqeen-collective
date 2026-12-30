/* Writes docs/WEEKLY_PLAN.md: the next 7 days of posts, with the evidence for every quotation. Usage: npx tsx scripts/weekly-plan.ts [YYYY-MM-DD, default today] */
import { writeFileSync } from "node:fs";
import { buildManifest, platformLabel } from "../src/lib/content-queue";

const start = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const days = Array.from({ length: 7 }, (_, i) => new Date(new Date(start + "T12:00:00Z").getTime() + i * 86_400_000).toISOString().slice(0, 10));
const items = buildManifest();
const day = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
let md = `# Weekly content plan: ${day(days[0])} to ${day(days[6])}\n\nGenerated from the Content tab (\`/admin/growth\`). Every item is a draft until you approve it. Times are UK. Colourways: black, ivory, charcoal. Every quotation below has its evidence.\n`;
for (const d of days) {
  const list = items.filter((i) => i.date === d); if (!list.length) continue;
  md += `\n## ${day(d)}\n`;
  for (const i of list) {
    md += `\n- **${i.time} ${platformLabel(i.platform)}: ${i.title}** (${i.kind})\n`;
    for (const r of i.refs) md += `  - Evidence: ${r.ref}${r.grade ? `, ${r.grade}` : ""}${r.translator ? `. Translation: ${r.translator}` : ""}. ${r.urls.join(" ")}\n`;
  }
}
writeFileSync("docs/WEEKLY_PLAN.md", md); console.log("wrote docs/WEEKLY_PLAN.md");
