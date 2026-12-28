# Staging setup: what only you can do (about 10 minutes)

Nothing here puts a secret in chat, tool output, logs or GitHub. The staging bootstrap function is already disabled (returns 410).

## A. Point the dev-branch preview at the staging database (Vercel, Preview only, this branch only)
Vercel > project yaqeen-collective > Settings > Environment Variables.
1. `NEXT_PUBLIC_SUPABASE_URL`: Add New. Value `https://ohtxcbejztsgdutvrtbp.supabase.co`. Environment: **Preview** only, then "Select a custom Preview branch" = `claude/youthful-edison-vkgmg0`. Save.
2. `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public by design): Add New. Value: staging anon key from Supabase (staging project > Project Settings > API Keys > anon / publishable). Same Preview + branch scope. Save.
3. `SUPABASE_SERVICE_ROLE_KEY` (secret): in Supabase open the **yaqeen-staging** project > Project Settings > API Keys > copy `service_role`. In Vercel this variable already exists for this branch (it holds the production key), so click it > Edit > paste the staging key > tick **Sensitive** > keep scope Preview + this branch > Save. To undo later: delete that branch-scoped entry; the shared one then applies again.
4. Never use the Production environment for any of these.
5. Redeploy the branch (Deployments > the latest `claude/youthful-edison-vkgmg0` > Redeploy) and tell me "staging keys set". I will then verify the preview shows only the staging catalogue (1 synthetic product, not 21) before any payment test.

## B. Reconnect the Stripe connector
Claude app/web > Settings > Connectors > Stripe > Disconnect, then Connect again and sign in to the Stripe **test mode** account (sandbox). Tell me "Stripe reconnected".

## C. Reachable test webhook without switching protection off
1. Vercel > Settings > Deployment Protection > **Protection Bypass for Automation** > Add a secret (do not disable protection).
2. Stripe Dashboard (test mode) > Developers > Webhooks > Add endpoint: URL `https://yaqeen-collective-git-claude-youthful-edison-vkgmg0-yaqeen13.vercel.app/api/stripe/webhook?x-vercel-protection-bypass=<that secret>`; events `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`.
3. Copy the endpoint's signing secret (`whsec_...`) into Vercel as `STRIPE_WEBHOOK_SECRET`, Preview + this branch, Sensitive (edit the existing branch entry).
The bypass secret only lets Stripe's calls through; every other visitor still hits protection.
