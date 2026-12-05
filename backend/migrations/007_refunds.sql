-- Refund metadata. Inventory restoration continues to use the existing void transaction flow.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS refund_reason TEXT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_sales_refunded_at ON sales(refunded_at);
