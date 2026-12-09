-- NOT APPLIED to the live project (needs the founder's approval, like every migration). Additive and safe to run twice.
-- Purpose: link a private gift invitation to a creator record (roadmap Step 26/27 gap: "linking a gift to a creator record is not built").
-- Nothing is removed or rewritten: one nullable column, one index. If the creator is deleted the invitation stays and the link becomes empty.
-- Security: gift_invites already has admin-only row level security (migration 004); a new column inherits it. The public gift page never
-- reads this column, so a visitor with a link learns nothing about the creator record.
-- To undo: alter table gift_invites drop column if exists creator_id;

alter table gift_invites add column if not exists creator_id uuid references creators(id) on delete set null;
create index if not exists gift_invites_creator_idx on gift_invites (creator_id) where creator_id is not null;
