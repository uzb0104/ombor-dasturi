-- OmborX — Inventarizatsiya (Reviziya) va Kassa smenasi (Z-otchet)
-- Supabase SQL Editor'da ishga tushiring.

-- 1. Inventarizatsiya / Reviziya hujjatlari jadvali
CREATE TABLE IF NOT EXISTS stock_checks (
    id VARCHAR(100) PRIMARY KEY,
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    branch VARCHAR(120) NOT NULL DEFAULT 'Asosiy ombor',
    date VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Tasdiqlangan' CHECK (status IN ('Qoralama', 'Tasdiqlangan')),
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_diff_qty NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    total_diff_amount NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    note TEXT DEFAULT '',
    created_by_id VARCHAR(100) DEFAULT '',
    created_by_name VARCHAR(255) DEFAULT '',
    confirmed_by_name VARCHAR(255) DEFAULT '',
    confirmed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stock_checks_store ON stock_checks(store_id);
CREATE INDEX IF NOT EXISTS idx_stock_checks_date ON stock_checks(store_id, created_at DESC);

-- 2. Kassa smenalari (Z-otchet) jadvali
CREATE TABLE IF NOT EXISTS cash_shifts (
    id VARCHAR(100) PRIMARY KEY,
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    branch VARCHAR(120) NOT NULL DEFAULT 'Asosiy ombor',
    status VARCHAR(20) NOT NULL DEFAULT 'Ochiq' CHECK (status IN ('Ochiq', 'Yopiq')),
    opened_by_id VARCHAR(100) DEFAULT '',
    opened_by_name VARCHAR(255) DEFAULT '',
    opened_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    opening_cash NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    closed_by_id VARCHAR(100) DEFAULT '',
    closed_by_name VARCHAR(255) DEFAULT '',
    closed_at TIMESTAMP WITH TIME ZONE,
    actual_cash NUMERIC(20, 2),
    expected_cash NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    cash_sales NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    card_sales NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    transfer_sales NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    debt_cash NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    debt_card NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    debt_transfer NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    cash_returns NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    cash_expenses NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    sales_count INTEGER NOT NULL DEFAULT 0,
    note TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cash_shifts_store ON cash_shifts(store_id);
CREATE INDEX IF NOT EXISTS idx_cash_shifts_status ON cash_shifts(store_id, status);
