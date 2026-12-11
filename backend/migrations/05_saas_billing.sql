-- AutoERP Pro — SaaS Obuna To'lovlari Tarixi (Billing)
-- Supabase SQL Editor'da ishga tushiring.

CREATE TABLE IF NOT EXISTS saas_payments (
    id VARCHAR(100) PRIMARY KEY,
    store_id VARCHAR(100) NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    store_name VARCHAR(255) NOT NULL DEFAULT '',
    amount NUMERIC(20, 2) NOT NULL CHECK (amount > 0),
    months INTEGER NOT NULL DEFAULT 1 CHECK (months >= 0),
    plan VARCHAR(50) NOT NULL DEFAULT 'Start',
    payment_method VARCHAR(50) NOT NULL DEFAULT 'Naqd',
    paid_at VARCHAR(50) NOT NULL,
    note TEXT DEFAULT '',
    created_by VARCHAR(255) DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_saas_payments_store ON saas_payments(store_id);
CREATE INDEX IF NOT EXISTS idx_saas_payments_paid_at ON saas_payments(paid_at);
