CREATE TABLE receipt_counters (
    business_id UUID NOT NULL REFERENCES businesses(id),
    receipt_day TEXT NOT NULL,
    last_number BIGINT NOT NULL,
    PRIMARY KEY (business_id, receipt_day)
);

INSERT INTO receipt_counters (business_id, receipt_day, last_number)
SELECT business_id, split_part(receipt_number, '-', 2),
       MAX(split_part(receipt_number, '-', 3)::BIGINT)
FROM sales
WHERE receipt_number ~ '^RCP-[0-9]{8}-[0-9]+$'
GROUP BY business_id, split_part(receipt_number, '-', 2);
