-- Supported currencies
CREATE TABLE currencies (
    code VARCHAR(3) PRIMARY KEY
        CHECK (code ~ '^[A-Z]{3}$')
);

INSERT INTO currencies (code) VALUES
    ('BRL'),
    ('USD'),
    ('EUR'),
    ('GBP'),
    ('JPY');
