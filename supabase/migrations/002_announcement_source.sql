-- One Board · migration 002
-- Run this ONLY if you already ran schema.sql before 18 Dec 2026.
-- Adds where each announcement was posted: in One Board, or sent from SPeCTRUM
-- through the proposed "Send to One Board" plugin.
alter table announcements
  add column if not exists source text not null default 'One Board'
  check (source in ('One Board', 'SPeCTRUM'));
