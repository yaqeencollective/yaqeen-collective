# Part 2A migrations 021, 022, 023: purpose, state, recovery, verification

Written 12 Dec 2026. Founder approval covers **reviewed migrations 021 and 022 only**. 023 is new and needs its own approval. Any further migration needs another approval.

| Migration | What it does | Live state (12 Dec 2026) | Rollback |
|---|---|---|---|
| `021_gift_invite_creator_link.sql` | Adds nullable `gift_invites.creator_id` and a partial index | **Applied** (version 20261212071900) and verified | `supabase/rollback/021_022_rollback.sql` |
| `022_acquisition_engine.sql` | 12 new tables (content calendar, versions, approval events, metrics, social connection status, creators, contacts, affiliate terms, commission entries, creator rights, gift budgets and proposals), RLS on all, admin-only policies, append-only history triggers, additive columns on `creators` | **NOT applied.** The apply call was declined by the approver in this session; it was not retried or routed around. | same file |
| `023_content_rights.sql` | 7 nullable columns on `content_assets` (owner, repost, edit, website, advertising permission, restrictions, expiry) plus a partial index | **NOT applied** (written this session) | `supabase/rollback/023_rollback.sql` |

All three are additive: no drop, truncate, delete, update of existing rows or change of an existing policy. If a migration ever shows a destructive statement, stop and ask.

## Recovery point (taken before 021, kept for 022 and 023)
Live baseline before any Part 2A change: 60 public tables, 71 policies, products 17, reviews 31, content_plan 11, admins 1, auth.users 1, ai_agents 15 (all paused), creators 0, gift_invites 0, orders 0. An md5 of every non-empty table (`md5(query_to_xml('select * from public.<t>', ...))`) was saved in the session scratchpad. The database is on Supabase; take a dashboard backup or the point-in-time restore point there if the plan allows (not verified for this project: check Settings, Backups). The rollback scripts undo only what these migrations add.

## Procedure when approval is given (in this order)
1. Re-read the three files; confirm they contain no destructive statement.
2. Recompute the table hashes and counts; confirm they equal the baseline.
3. Apply 022, then 023, one at a time with `apply_migration`.
4. Recompute hashes of the previously non-empty tables: they must be identical (only `creators` and `gift_invites` XML may change, because columns were added; row counts must match).
5. Confirm 72 public tables (60 + 12), RLS enabled on each new one, no policy for `anon`, no `anon` or `authenticated` grant that bypasses RLS, and append-only triggers present.
6. Run the Supabase security and performance advisors. The only expected finding is the existing "Leaked password protection disabled".
7. Update the headers of 022 and 023 from "NOT APPLIED" to "APPLIED on <date>, version <v>".
8. With synthetic rows inside a rolled-back transaction, test the database rules (approval needs an approver; religious items need sources; scheduled or published need proof; history cannot be edited).

## Verification levels so far
Real PostgreSQL 16 throwaway cluster (all migrations 001-023): 176 tests pass, including the rollback, the rights gating and the calendar workflow. Live database: 021 only. 022 and 023 have not run live, so no live statement about the calendar, creator, affiliate, or rights tables is made here.

## Update 13 Dec 2026: deferred by the founder, not cancelled
022 and 023 stay unapplied until after launch (Phase 3 of `docs/MASTER_ROADMAP.md`); they are resolved then through an authorised route, with the procedure above. The environment's earlier decline is not retried or bypassed. Launch independence is proved in `docs/LAUNCH_AUDIT.md` (121 of 121 real-PostgreSQL commerce tests pass with only 001 to 021 applied: `PG_MAX_MIGRATION=021 PG_TEST_FILES="..." bash scripts/pg-test.sh`).
