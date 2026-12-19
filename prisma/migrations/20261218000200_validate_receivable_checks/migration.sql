BEGIN;
SET LOCAL lock_timeout = '5s';

-- Check existing rows without changing amounts, categories or schedule positions.
-- A failed validation rolls back the entire set and leaves the release gate closed.
ALTER TABLE public."OrderReceipt"
  VALIDATE CONSTRAINT receipt_allocation_category;
ALTER TABLE public."OrderReceivableLine"
  VALIDATE CONSTRAINT receivable_line_category,
  VALIDATE CONSTRAINT receivable_position;

COMMIT;
