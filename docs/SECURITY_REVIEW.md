# Security review: the two Supabase advisor warnings

Reviewed 8 Dec 2026. Nothing here was changed on the live project. The founder keeps full dashboard access.

## 1. `is_admin()` is executable by `anon` and `authenticated`

**What it is.** `public.is_admin()` is a `SECURITY DEFINER` function: `select exists (select 1 from admins where user_id = auth.uid())`. It answers only one question, "is the caller on the admin allow-list?", and returns true or false for the caller's own session. It reveals nothing about other people and cannot change data.

**Is it needed by the existing policies? Yes.** 61 row-level-security policies in `public` and the policies on `storage.objects` call it, for the commands ALL and SELECT with role `public`. Postgres checks EXECUTE permission on the function as the calling role, so if the permission were removed from `anon`, **any anonymous read of a table that has such a policy could fail with "permission denied for function"**, because Postgres evaluates every permissive policy on the table. Revoking blindly is the change that could break the storefront or lock the founder out. It is not recommended, and migration 010 already records that decision.

**The least-privilege correction (prepared, tested, not applied).** `supabase/prepared/020_private_is_admin.sql` moves the function into a `private` schema that the API does not expose. Policies keep working (they refer to the function by id) and nothing else changes.

Tested on the live project in a transaction that was deliberately rolled back (a `do` block that raised its own error at the end, results carried in the message), then the live database was re-read and confirmed untouched:

| Check | Before | After |
|---|---|---|
| Anonymous reads: products / reviews / product_images | 17 / 29 / 19 | 17 / 29 / 19 |
| Anonymous reads: site_content / storage objects | 0 / 0 | 0 / 0 |
| Founder session: `is_admin()` | true | true |
| Founder session: admins table / storage objects | 1 / 7 | 1 / 7 |
| `public.is_admin` exists afterwards | yes | no (moved) |

**Risk if applied:** low, but it changes a security-relevant object, so it needs your yes. If anything misbehaves, one line undoes it: `alter function private.is_admin() set schema public;`. No application code calls `rpc('is_admin')` (searched `src/`).

**Residual risk if you leave it as is:** an anonymous visitor can call the function and learn only "false" about themselves. Low. Applying the correction is tidy rather than urgent. I would apply it before launch; say "apply the is_admin change" and I will run it with the same row-count verification and the rollback line ready. Re-run the advisors afterwards.

## 2. Leaked-password protection is off

**What it does.** Supabase checks a new password against the HaveIBeenPwned database when someone **signs up or changes a password**. Supabase's docs list it as a **Pro plan** feature, so it cannot be switched on for the free project.

**Relevance here.** The founder dashboard signs in with a **magic link only**: `signInWithOtp` with `shouldCreateUser: false` (`src/components/admin/admin-gate.tsx`), so no password exists to be leaked, and unknown emails cannot create accounts. There is no `signInWithPassword` or `signUp` call anywhere in `src/`. Customers do not have accounts yet.

**Verdict: no action while sign-in stays passwordless.** I could not read the project's auth settings through the available tools. To close the loop, in Supabase → Authentication → Providers → Email, keep **"Allow new users to sign up" off** (the admin is already created) and do not enable password sign-in. If customer passwords are ever introduced, that is the moment to move to Pro (about $25 a month) and switch the protection on; it is also the moment for daily backups, so one upgrade covers both.

I did not verify whether magic-link and one-time-code flows are exempt from the check. The documentation describes it as applying to passwords, which is consistent with the above, but that is an inference.

## Other posture notes (unchanged)
- Row-level security is on for every table; admin writes go through allow-listed server routes; the service-role key never reaches the browser.
- Anonymous roles hold no privileges on the AI and finance tables at all (a live test this session returned "permission denied for table ai_agents").
- The GitHub repository is **public**. Nothing secret is committed; never add workflows or files that hold database credentials or backups (see `docs/BACKUP.md`).
