-- Rollback for 030 (run only with founder approval): removes the workflow column and its index. Schedules fall back to each agent's default workflow.
drop index if exists public.ai_schedules_agent_workflow_idx;
alter table public.ai_schedules drop column if exists workflow;
