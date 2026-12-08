ALTER TABLE sale_lines
    ADD COLUMN IF NOT EXISTS cost_price BIGINT NOT NULL DEFAULT 0;

UPDATE sale_lines sl
SET cost_price = p.cost_price
FROM products p
WHERE sl.product_id = p.id AND sl.cost_price = 0;
