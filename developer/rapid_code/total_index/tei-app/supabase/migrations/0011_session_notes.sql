-- Ken's pre-submission edits (Dec 2026): an optional title and notes on each
-- saved training session, added from the SAVE pop-up and edited later from
-- "Review Session Notes". Both nullable, so existing rows need no backfill.
--
-- The existing sessions RLS policies (0002) already limit insert and update
-- to the member's own rows on a paid tier, and cover these columns too.

alter table public.sessions
  add column if not exists notes_title text,
  add column if not exists notes       text;

alter table public.sessions
  drop constraint if exists sessions_notes_title_length,
  drop constraint if exists sessions_notes_length;

-- Matches the app's input limits, so a direct API call cannot store more.
alter table public.sessions
  add constraint sessions_notes_title_length check (char_length(notes_title) <= 80),
  add constraint sessions_notes_length check (char_length(notes) <= 2000);

comment on column public.sessions.notes_title is
  'Optional title for the member''s notes on this session (max 80 characters).';
comment on column public.sessions.notes is
  'Optional free-text notes on this session (max 2000 characters).';
