CREATE TABLE IF NOT EXISTS customer_ledger_accounts (
    id BIGSERIAL PRIMARY KEY,
    account_no VARCHAR(60) NOT NULL UNIQUE,
    customer_name VARCHAR(150) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(200),
    address TEXT,
    opening_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_ledger_transactions (
    id BIGSERIAL PRIMARY KEY,
    account_id BIGINT NOT NULL
        REFERENCES customer_ledger_accounts(id)
        ON DELETE RESTRICT,
    transaction_date DATE NOT NULL,
    type VARCHAR(10) NOT NULL
        CHECK (type IN ('Credit', 'Debit')),
    amount NUMERIC(14,2) NOT NULL
        CHECK (amount > 0),
    payment_mode VARCHAR(50) NOT NULL DEFAULT 'Cash',
    reference VARCHAR(200),
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_ledger_transactions_account
ON customer_ledger_transactions(account_id);
