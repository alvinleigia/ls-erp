BEGIN;
SET LOCAL lock_timeout = '5s';

-- No backfill. Old writers and old schedules retain their original behaviour.
ALTER TABLE "OrderReceivableLine" ADD COLUMN category text,
  ADD CONSTRAINT receivable_line_category CHECK (category IN
    ('CONSIDERATION','ADDITIONAL','STATUTORY','MAINTENANCE','TAX','DEPOSIT','OTHER')) NOT VALID;
ALTER TABLE "OrderReceipt" ADD COLUMN "allocationCategory" text,
  ADD CONSTRAINT receipt_allocation_category CHECK ("allocationCategory" IN
    ('CONSIDERATION','ADDITIONAL','STATUTORY','MAINTENANCE','TAX','DEPOSIT','OTHER')) NOT VALID;

-- Existing immutability, reconciliation, RLS and tenant/order FKs still apply.
CREATE FUNCTION app.check_allocation_category() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public."OrderReceipt" p
    JOIN public."OrderReceivableLine" l ON l."tenantId"=p."tenantId" AND l."orderId"=p."orderId"
    WHERE p."tenantId"=NEW."tenantId" AND p."orderId"=NEW."orderId"
      AND p.id=NEW."paymentId" AND l.id=NEW."lineId"
      AND p."allocationCategory" IS NOT NULL AND p."allocationCategory" IS DISTINCT FROM l.category
  ) THEN
    RAISE EXCEPTION 'Payment allocation outside selected category' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.check_allocation_category() FROM PUBLIC;
CREATE TRIGGER check_allocation_category AFTER INSERT ON "OrderReceiptAllocation"
FOR EACH ROW EXECUTE FUNCTION app.check_allocation_category();
COMMIT;
