# Security review: Supabase advisor warnings and the GitHub repository

Reviewed 8 Dec 2026; **`is_admin()` correction applied 9 Dec 2026** (section 1); GitHub exposure audit 9 Dec 2026 (section 3). The founder keeps full dashboard access.

## 1. `is_admin()` is executable by `anon` and `authenticated`

**What it is.** `public.is_admin()` is a `SECURITY DEFINER` function: `select exists (select 1 from admins where user_id = auth.uid())`. It answers only one question, "is the caller on the admin allow-list?", and returns true or false for the caller's own session. It reveals nothing about other people and cannot change data.

**Is it needed by the existing policies? Yes.** 61 row-level-security policies in `public` and the policies on `storage.objects` call it, for the commands ALL and SELECT with role `public`. Postgres checks EXECUTE permission on the function as the calling role, so if the permission were removed from `anon`, **any anonymous read of a table that has such a policy could fail with "permission denied for function"**, because Postgres evaluates every permissive policy on the table. Revoking blindly is the change that could break the storefront or lock the founder out. It is not recommended, and migration 010 already records that decision.

**The least-privilege correction (APPLIED 9 Dec 2026 on the founder's approval; migration `020_private_is_admin`).** `supabase/migrations/020_private_is_admin.sql` moves the function into a `private` schema that the API does not expose. Policies keep working (they refer to the function by id) and nothing else changes.

Tested on the live project in a transaction that was deliberately rolled back (a `do` block that raised its own error at the end, results carried in the message), then the live database was re-read and confirmed untouched:

| Check | Before | After |
|---|---|---|
| Anonymous reads: products / reviews / product_images | 17 / 29 / 19 | 17 / 29 / 19 |
| Anonymous reads: site_content / storage objects | 0 / 0 | 0 / 0 |
| Founder session: `is_admin()` | true | true |
| Founder session: admins table / storage objects | 1 / 7 | 1 / 7 |
| `public.is_admin` exists afterwards | yes | no (moved) |

**Applied and re-verified (9 Dec 2026).** The SQL applied is byte-identical to the tested file (three statements, diffed against `supabase/migrations/020_private_is_admin.sql` (moved from `prepared/`)). Recovery precaution: before applying I recorded the pre-state (function in `public`, definition unchanged `SECURITY DEFINER`, `search_path public`; 76 policies, 129 policy-to-function dependencies; products 17, admins 1, product_images 19, site_content 0), and rollback is one statement. After applying:

| Check (live, in a rolled-back transaction) | Result |
|---|---|
| Function location / definition | `private.is_admin()`, definition identical |
| Policies / policy dependencies | 76 / 129, unchanged (policies reference the function by id) |
| Anonymous reads: products / reviews / product_images / storage / admins / orders | 17 / 29 / 19 / 0 / 0 / 0 (unchanged, admin and order tables closed) |
| Signed-in non-admin: `is_admin()` / admins visible | false / 0 |
| Founder session: `is_admin()` / admins / storage objects | true / 1 / 7 |
| `public.is_admin` exists (REST-callable) | no |
| **Rollback rehearsed** (`alter function private.is_admin() set schema public;`) | restores the function to `public`; rolled back so live state stayed on `private` |
| Live state afterwards | function in `private`, 76 policies, products 17, orders 0 |
| Security advisors | only "leaked password protection" remains (deferred, Pro-only, irrelevant to magic-link sign-in); both `is_admin` RPC warnings are gone |
| Deployed preview (Vercel, 70393c1) | `/shop` renders the Supabase catalogue (19 distinct product links); `/api/admin/content-library` answers 401 "Sign in required" without a session |

Not verified: a real founder magic-link sign-in through the browser after the change (needs you; the database-level founder test above used the founder's user id with the authenticated role). If anything misbehaves, undo with `alter function private.is_admin() set schema public;`. No application code calls `rpc('is_admin')` (searched `src/`). No other security or destructive change was made.

**Side effect to know about:** migrations 001 to 019 still name `is_admin()` unqualified. Running them in order on a new project is fine (020 comes last), but **re-running an older migration on a project that already has 020 needs `set search_path to public, private;` first**, or it fails with "function is_admin() does not exist" (found by the test suite; tests now do this). New migrations should write `private.is_admin()`. Restoring a backup into a new project is unaffected: the dump carries the function and the policies together.

**Residual risk if you leave it as is:** an anonymous visitor can call the function and learn only "false" about themselves. Low. Applying the correction is tidy rather than urgent. I would apply it before launch; say "apply the is_admin change" and I will run it with the same row-count verification and the rollback line ready. Re-run the advisors afterwards.

## 2. Leaked-password protection is off

**What it does.** Supabase checks a new password against the HaveIBeenPwned database when someone **signs up or changes a password**. Supabase's docs list it as a **Pro plan** feature, so it cannot be switched on for the free project.

**Relevance here.** The founder dashboard signs in with a **magic link only**: `signInWithOtp` with `shouldCreateUser: false` (`src/components/admin/admin-gate.tsx`), so no password exists to be leaked, and unknown emails cannot create accounts. There is no `signInWithPassword` or `signUp` call anywhere in `src/`. Customers do not have accounts yet.

**Verdict: no action while sign-in stays passwordless.** I could not read the project's auth settings through the available tools. To close the loop, in Supabase → Authentication → Providers → Email, keep **"Allow new users to sign up" off** (the admin is already created) and do not enable password sign-in. If customer passwords are ever introduced, that is the moment to move to Pro (about $25 a month) and switch the protection on; it is also the moment for daily backups, so one upgrade covers both.

I did not verify whether magic-link and one-time-code flows are exempt from the check. The documentation describes it as applying to passwords, which is consistent with the above, but that is an inference.

## Other posture notes (unchanged)
- Row-level security is on for every table; admin writes go through allow-listed server routes; the service-role key never reaches the browser.
- Anonymous roles hold no privileges on the AI and finance tables at all (a live test this session returned "permission denied for table ai_agents").
- The GitHub repository is **public** until you change it (section 3). Nothing secret is committed; never add workflows or files that hold database credentials or backups (see `docs/BACKUP.md`).

## 3. GitHub repository: exposure audit (9 Dec 2026) and making it private

**Visibility:** public (`private: false`, owner is a personal GitHub account, no forks, no stars). Because it is public, anyone could have cloned the history, so what matters is what was ever committed.

| Question | Finding (values never printed) |
|---|---|
| Credentials in current files or any of the 100 commits | **None found.** Scanned all history for Stripe, Supabase, Anthropic, Resend, GitHub, AWS and generic key shapes, private-key blocks, database URLs with passwords and JWTs. The only hits are obviously fake test fixtures and a placeholder URL in `docs/BACKUP.md` |
| Sensitive config | `.env*` files were never tracked (only `.env.example`); no key, certificate or `.pem` file ever tracked |
| Genuine customer data | **None.** No customer, order or subscriber export has ever been committed; the only email addresses in history are the brand's own support/data-contact domain, reserved `example`/`invalid` test addresses and code fixtures; `data/reviews.json` is empty |
| Genuine supplier data | **None found.** "Supplier" appears only in documentation about VAT, costs and the future prospecting agent; no named supplier, quote or price list |
| Private backups or exports | **None.** No `.sql`, `.gz`, `.enc`, `.csv` or export file was ever tracked; the backup workflow was never run and has been deleted |
| Actions logs and artifacts | **None exist.** 0 workflows, 0 runs, 0 artifacts |
| Business information that is public today | The brand name, public support/data-contact address, product catalogue and photographs, site copy, drafted (unapproved) legal text with empty company-name and address fields, hosting and service choices, cost planning, the Supabase project reference (not a secret), and the architecture of the code. None of that is a credential, but the cost, margin and launch-planning documents are commercially sensitive, which is a good reason to make the repository private |

**Rotation needed: none**, because no credential was ever committed. (Nothing to rotate on account of the repository.)

**Making it private: effects.**
- **Vercel:** the Vercel project is on the Hobby plan. Vercel's own documentation says Hobby does not support collaboration on private repositories, and Vercel staff in community threads say Hobby can deploy private repositories in a *personal* GitHub account but not private *organisation* repositories. Your repository is in a personal account (owner type "User"), so deployments should keep working; I could not verify this on your account, so make it private, then watch the next deployment. If it is blocked, the options are to make the repository public again (one click, nothing lost) or to upgrade Vercel, which you have not approved. Also check on GitHub → Settings → Applications → Vercel that it has access to this repository (it does if set to "All repositories" or this one). Hobby deploys only commits authored by the account owner; commits so far have deployed, so that already works.
- **Claude Code sessions and connected tools:** they reach the repository through the Claude GitHub App/connector, which keeps access to a private repository the app is installed on. If a future session cannot clone it, reinstall or re-grant the app on the repository (https://github.com/apps/claude/installations/select_target).
- **GitHub workflow:** there are no workflows. Private repositories on the free plan have a monthly Actions allowance; nothing uses it. Free private repositories lose some features (branch protection rules, Pages), none of which you use.
- **Public links:** the Vercel previews and the site are unaffected. Links to files on github.com stop working for the public (the docs link to none).
- **Git history is not deleted** and nothing in it needs to be. Making it private does not remove copies someone already cloned; since nothing sensitive was ever committed, that is acceptable.

**Exact steps (about one minute, only you can do it; I cannot change visibility from this session and have not):**
1. Open https://github.com/yaqeencollective/yaqeen-collective/settings
2. Scroll to **Danger Zone** at the bottom → **Change repository visibility** → **Change to private**.
3. Type the repository name when asked and confirm.
4. Check the next Vercel deployment (push anything, or open Vercel → Deployments → Redeploy). If it fails with a message about private repositories on Hobby, tell me before changing anything; reverting to public is the same screen.

**Do not** use "Delete this repository" or rewrite history.
