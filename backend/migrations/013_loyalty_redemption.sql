ALTER TABLE sales
    ADD COLUMN IF NOT EXISTS loyalty_points_redeemed INT NOT NULL DEFAULT 0
    CHECK (loyalty_points_redeemed >= 0);

ALTER TABLE sales
    ADD COLUMN IF NOT EXISTS loyalty_points_reversed INT NOT NULL DEFAULT 0
    CHECK (loyalty_points_reversed >= 0);
