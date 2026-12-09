# Provider verification checklist (free or third-party model, API or generation service)

Written in our own words; the questions are general knowledge (unverified as a complete list). Complete it before any confidential data reaches a provider. Answer from the provider's own pages read today, not from memory or a forum post. If a page cannot be reached, the answer is "not verified", and the provider stays on public, non-sensitive text only.

1. Who operates it (legal entity, jurisdiction)? Is the domain the official one (look-alike domains and resellers are common)?
2. Is it the provider itself, or a router or reseller in front of other providers? Each hop sees the data.
3. Terms of service and privacy policy: link, date read.
4. Is input retained? For how long? Is it used to train models? Can retention or training be switched off, and is that the default?
5. Commercial use of the output permitted? Any attribution, watermark or licence restriction on the free tier?
6. Rate limits and what happens when the free tier ends (silent downgrade, charge, shutdown).
7. Credential handling: key stored only in the server environment, never in a browser, repository or log. A free key scoped to one use.
8. Data classes allowed: public text only; internal non-sensitive; never customer or personal data, secrets, private source, unreleased commercial terms, employer material.
9. Failure mode: what happens to the product if the provider disappears or changes terms? Is there a swap path?
10. Approval: who approved, date, scope, cap. Recorded where.

## Verdict
- VERIFIED for class <x>: all rows answered from provider pages, owner approval recorded.
- EXPERIMENT ONLY: public, non-sensitive text, no production path.
- DECLINE: unverified operator, router with unknown downstream, retention or training unknown.

## Rules that follow
- Pooling free-tier keys or unofficial routers is not a production route (project verdict recorded in the adapter).
- Never print, log or commit a key; never paste a key into a prompt.
- Re-check terms before any change of scope; terms move.
