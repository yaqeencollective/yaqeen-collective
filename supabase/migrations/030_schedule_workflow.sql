-- 030: let a schedule name the workflow it runs (additive; NOT APPLIED until the founder approves).
-- Until now a schedule could only run an agent's first workflow. With this column the six rules-only workflows (site health, CRM follow-ups,
-- supplier watch, waiting-list demand, profit snapshot, purchasing plan) can be scheduled without creating duplicate agents.
-- NULL keeps today's behaviour (the agent's default workflow), so existing schedules are unchanged. No data is modified or removed.
alter table public.ai_schedules add column if not exists workflow text check (workflow is null or workflow ~ '^[a-z][a-z0-9_]{1,40}$');
create unique index if not exists ai_schedules_agent_workflow_idx on public.ai_schedules (agent_key, coalesce(workflow, ''));
