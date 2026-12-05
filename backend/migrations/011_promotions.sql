CREATE TABLE IF NOT EXISTS promotions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percentage','fixed')),
    discount_value BIGINT NOT NULL CHECK (discount_value > 0),
    min_purchase BIGINT NOT NULL DEFAULT 0 CHECK (min_purchase >= 0),
    usage_limit INT,
    used_count INT NOT NULL DEFAULT 0,
    starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ends_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_promotions_business_code UNIQUE (business_id, code)
);
CREATE INDEX IF NOT EXISTS idx_promotions_active ON promotions(business_id, code, is_active);
