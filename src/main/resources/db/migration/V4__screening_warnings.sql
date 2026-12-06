-- Warnings from the Python insights service are stored next to validation errors, marked by severity.
ALTER TABLE validation_error ADD COLUMN severity VARCHAR(10) NOT NULL DEFAULT 'ERROR';
ALTER TABLE validation_error ADD CONSTRAINT ck_validation_error_severity CHECK (severity IN ('ERROR', 'WARNING'));

-- How many warnings the screening produced, and whether it ran (DISABLED = not configured, UNAVAILABLE = it failed).
ALTER TABLE claim_batch ADD COLUMN warning_count INT NOT NULL DEFAULT 0;
ALTER TABLE claim_batch ADD COLUMN screening_status VARCHAR(12) NOT NULL DEFAULT 'DISABLED';
ALTER TABLE claim_batch ADD CONSTRAINT ck_claim_batch_screening CHECK (screening_status IN ('OK', 'UNAVAILABLE', 'DISABLED'));
