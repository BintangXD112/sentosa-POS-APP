-- Cashier shifts and cash reconciliation
CREATE TABLE IF NOT EXISTS cashier_shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    opening_cash BIGINT NOT NULL CHECK (opening_cash >= 0),
    closing_cash BIGINT CHECK (closing_cash >= 0),
    expected_cash BIGINT,
    cash_difference BIGINT,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    opening_notes TEXT,
    closing_notes TEXT,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ,
    CONSTRAINT uq_shift_identity UNIQUE (id)
);
CREATE INDEX IF NOT EXISTS idx_cashier_shifts_branch_date ON cashier_shifts(branch_id, opened_at);
CREATE UNIQUE INDEX IF NOT EXISTS uq_open_shift_per_cashier ON cashier_shifts(branch_id, user_id) WHERE status = 'open';

ALTER TABLE sales ADD COLUMN IF NOT EXISTS shift_id UUID REFERENCES cashier_shifts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_sales_shift ON sales(shift_id);
