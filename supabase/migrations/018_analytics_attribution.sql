-- 018: richer first-party analytics events (additive only).
-- What changes: four NEW nullable/defaulted columns on analytics_events and one index. No existing row, column or policy is altered or removed.
-- Existing data: untouched; existing events read as not-landing, not-returning, with no content/term tag.
-- Recovery: every statement is `if not exists`, so this can be re-run safely; to undo, the columns can simply be left unused.
alter table analytics_events add column if not exists utm_content text check (utm_content is null or length(utm_content) <= 80);
alter table analytics_events add column if not exists utm_term    text check (utm_term is null or length(utm_term) <= 80);
alter table analytics_events add column if not exists is_landing   boolean not null default false;   -- first event of a browser visit
alter table analytics_events add column if not exists is_returning boolean not null default false;   -- the visit began in a browser seen before (consented only)
create index if not exists analytics_events_session_idx on analytics_events (session_id, occurred_at);
