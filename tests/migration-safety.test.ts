import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Migrations from 015 on must be purely additive so the database tool raises no destructive-operation warning.
const ADDITIVE = ["supabase/migrations/015_creators_and_content_plan.sql", "supabase/migrations/016_reviews_system.sql", "supabase/migrations/017_finance_agents_jobs.sql", "supabase/migrations/018_analytics_attribution.sql", "supabase/migrations/019_content_library.sql"];
describe("additive migrations", () => {
  for (const f of ADDITIVE) {
    it(`${f} contains no removal statements`, () => {
      const sql = readFileSync(f, "utf8").replace(/--.*$/gm, "").replace(/on delete (set null|restrict|no action)/gi, "");   // foreign-key actions that remove nothing
      for (const word of [/\bdrop\b/i, /\bdelete\b/i, /\btruncate\b/i, /\balter\s+table\b[^;]*\b(drop|rename)\b/i, /\bupdate\b[^;]*\bset\b/i, /\bcascade\b/i])
        expect(sql, String(word)).not.toMatch(word);
    });
  }
});
