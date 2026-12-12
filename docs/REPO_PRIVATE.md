# Making the repository private: assessment and exact steps (12 Dec 2026)

**Current state (read from GitHub today):** `yaqeencollective/yaqeen-collective` is **public**. Secret scanning and push protection are **enabled**. Dependabot security updates are **disabled**. Changing visibility is the founder's decision; I have not changed it.

## Git history check (no values printed)
All 132 commits on all branches were searched for the shapes of Anthropic, Stripe (live, test, restricted, webhook), Resend, Supabase service-role and management, GitHub and AWS credentials, JWTs and private keys. **Result: no credential found.** The only match was a deliberate test placeholder (`sk-ant-test-key-not-real-…`, 34 characters, marked as fake) in test files, in two commits. No file named `.env*` was ever committed. **No rotation is needed on the evidence of this scan.** Caveats: a pattern scan cannot see a secret in an unusual shape; secret scanning with push protection on GitHub is the standing second check.
**Rotation plan if one is ever found:** revoke it at the provider first (Anthropic console, Stripe dashboard, Resend, Supabase, Vercel), create a replacement, put it in Vercel environment variables (sensitive), redeploy, then tell me so the audit log records it. Do not delete Git history without the founder's explicit approval; rotation makes the leaked value harmless without rewriting history.

## What changes when it goes private
| Area | Effect | What to check |
|---|---|---|
| Vercel Git deployments | The Vercel GitHub integration keeps working for private repositories if the Vercel GitHub App still has access to this repo. | After the change, open the Vercel project, Settings, Git: it should still show the repository connected. Push a trivial commit to the dev branch and confirm a preview builds. |
| This session's access | The assistant reaches the repo through the GitHub App already installed. | Confirm the Claude GitHub App is still installed on the repo (github.com/apps/claude/installations). |
| GitHub Actions | Private repositories use a monthly free-minutes allowance (confirm the figure in GitHub billing). | Check Settings, Billing if any workflow exists. |
| Secret scanning and push protection | These are free on public repositories; on private repositories they are a paid GitHub add-on (confirm on GitHub's pricing page). | **Decision for the founder:** private plus no push protection, or keep public. Do not purchase anything for this without approval. |
| Dependabot security updates | Free on private repositories as well; currently disabled, so enable it either way. | Settings, Advanced Security. |
| Search engines and the public | The source stops being public. The website is unaffected. | None. |
| Forks | Existing public forks (if any) keep what they copied. | Settings, Forks. |
| Backups | The repository is no longer a public backup. | Follow `docs/BACKUP.md`. |

## Exact manual steps
1. GitHub, the repository, **Settings**, **General**, scroll to **Danger Zone**, **Change repository visibility**, choose **Make private**, type the repository name to confirm.
2. Vercel, project `yaqeen-collective`, **Settings**, **Git**: confirm it still says connected.
3. Push or wait for the next commit and confirm the preview builds.
4. GitHub, **Settings**, **Advanced Security**: enable **Dependabot security updates**. Note what the page says about secret scanning for private repositories before deciding.
5. Tell me it is done and I will verify with `gh api` (read only) and update CLAUDE.md, which still says the repository is public.

Until step 1 is done every standing rule that assumes a public repository stays in force: no credentials, backups or customer or employer data in the repo.
