# Generic checklists for web application audits

The attack classes below map to the sections of the Cloudflare skill that the extraction (05-cloudflare_security-audit-skill.md) read: web protocol and auth, data isolation and lifecycle, protocols and messaging, AI and LLM, supply chain and release, cloud. Items marked (general knowledge, unverified) are the writer's own background and need checking against current documentation. The source had no framework-specific section for Next.js, Supabase or Stripe; those lists are in `../adapters/yaqeen.md` and are unverified against live behaviour.

## Authentication and authorisation
- Every state-changing or data-returning route has an auth check; list those without one and justify each.
- Public-path allow-lists match exact paths, not prefixes; no route reachable outside the auth layer by trailing slash, case change or encoded path.
- Object-level checks: the resource belongs to the caller (secondary references, pagination cursors bound to the caller).
- Mode flags (preview, debug, test) are not used as security gates.
- Redirect parameters (`next`, `returnTo`) are checked against an allow-list (open redirect).

## Data isolation and lifecycle
- Policy versus query disagreement: privileged clients bypass row policies, so the query itself must filter.
- Signed URLs and public buckets: lifetime, scope, path ownership.
- State that outlives its request: cached prices, tokens, reservations; expiry and replay.
- Customer data in logs, error responses, analytics, agent context.

## Payments and webhooks (class list from the source, applied to any provider)
- Webhook signature verified over the exact raw bytes before parsing.
- Event dedupe by event id; forward-only state transitions; failure returns an error so the sender retries.
- Server re-computes price at commit; the client sends identifiers and quantities only.
- Coupon or credit redemption is atomic and single-use.
- Secret keys versus publishable keys never mixed.

## Input handling
- Validate every body with a schema; size limits; honeypots; rate limits (note whether they fail open and whether the limiter key can be spoofed by forwarded headers).
- No string-built SQL; user text in filter helpers is escaped. (general knowledge, unverified)
- Server-side fetch of a user-supplied URL: scheme and host allow-list, block private and metadata addresses, no redirect into internal hosts.
- User text rendered as HTML or placed in JSON-LD or email headers is escaped; CR or LF injection in mail headers.
- Uploads: byte sniffing, extension and content type match, size caps, no script-capable SVG served from the main origin, sanitised file names.

## Secrets and configuration
- Secrets scan of the tree and of git history (history matters if the repository is or was public). Provider key prefixes, JWT-looking strings, private key headers, `.env` files. (general knowledge, unverified on exact prefixes; see the adapter for the project's own list)
- Security headers: CSP, frame-ancestors or X-Frame-Options, HSTS, nosniff, Referrer-Policy, Permissions-Policy; cookies Secure, HttpOnly, SameSite; no wildcard CORS on credentialed routes; source maps not public; error pages without stack traces.
- Scheduler or cron endpoints closed without a secret; constant-time comparison.

## AI and agents (class from the source: tool-argument injection and approval binding)
- Every model call goes through one door with a spend guard; keys server-only.
- External content (reviews, enquiries, web pages, database rows) is wrapped as untrusted data and cannot trigger actions.
- No tool that sends, posts, pays, refunds or edits live data without a human approving the exact action; approvals bound to a hash of the exact action and re-hashed on edit.
- Model output validated against the catalogue or schema before storage.

## Supply chain and release
- Lockfile committed and enforced in CI; install scripts of new packages reviewed; look-alike package names.
- CI actions pinned by commit SHA; no workflow holds database credentials or uploads backups.
- Third-party scripts (analytics, session replay, tag managers) load only after consent and cannot inject arbitrary script.

## Grep seeds (read-only, adapt paths)
```
# routes and wrappers: list route files, then the ones missing the wrapper (general knowledge, unverified)
find src/app/api -name 'route.ts' ; grep -rL 'withAdmin' src/app/api/admin
# secrets in tree and history
grep -rIn -E 'sk_live_|sk_test_|whsec_|rk_live_|service_role|AKIA|-----BEGIN [A-Z ]*PRIVATE KEY-----' --exclude-dir=node_modules --exclude-dir=.next .
git log -p --all -S'sk_live_' --oneline | head
# dangerous sinks
grep -rIn -E 'dangerouslySetInnerHTML|innerHTML|\beval\(|new Function\(|child_process|\.or\(|\.ilike\(' src
# server-side fetch of dynamic URLs
grep -rIn -E 'fetch\(' src | grep -v 'https://'
# public env prefix on secret-looking names
grep -rIn -E 'NEXT_PUBLIC_[A-Z_]*(SECRET|SERVICE|PRIVATE|WEBHOOK)' .
```

## Report skeleton
Scope and commit; threat model summary; confirmed findings (severity, file:line, attack, fix); conditional findings with `holds_if`; refuted candidates and why; items not reviewed; commands run. No secret values, no customer data.
