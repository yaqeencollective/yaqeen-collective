/* Editorial audit: reads the whole content queue and writes docs/EDITORIAL_AUDIT.md and data/editorial-history.json.
   Checks (docs/EDITORIAL_STANDARDS.md): default verses, a reference reused within 90 days, "Jumu'ah" labels off Thursday/Friday, hadith without a Sahih grade, Qur'an items without tafsir, items without evidence.
   Usage: npx tsx scripts/editorial-audit.ts */
import { writeFileSync } from "node:fs";
import { buildManifest } from "../src/lib/content-queue";
import { auditManifest } from "../src/lib/editorial-audit";

const report = auditManifest(buildManifest());
writeFileSync("data/editorial-history.json", JSON.stringify({ generated: new Date().toISOString().slice(0, 10), note: "Every Qur'an and hadith reference in the queue with its scheduled dates. Statuses are 'scheduled' until the founder marks an item published.", references: report.history }, null, 1));
writeFileSync("docs/EDITORIAL_AUDIT.md", report.markdown); console.log(`wrote docs/EDITORIAL_AUDIT.md (${report.findings.length} findings)`);
