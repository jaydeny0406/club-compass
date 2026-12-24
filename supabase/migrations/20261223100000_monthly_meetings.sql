-- Club directory import (2026-12-23), part 1 of 2: clubs that meet once a month.
-- This is a file of its own because Postgres can't use a new enum value in the transaction that
-- adds it. The next migration uses it.
alter type public.recurrence_type add value if not exists 'MONTHLY' before 'VARIES';
