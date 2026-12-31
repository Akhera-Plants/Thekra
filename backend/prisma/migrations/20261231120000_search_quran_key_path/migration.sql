-- thekra_search_quran_key calls thekra_search_key without a schema. pg_restore runs with an empty search_path, so
-- recomputing "Quote"."searchKey" failed while restoring a pg_dump (2026-12-31, the move off Vercel) and every table
-- that references "Quote" lost its foreign keys. Pinning the path makes backups restore as they are.
ALTER FUNCTION thekra_search_quran_key(text) SET search_path = public;
