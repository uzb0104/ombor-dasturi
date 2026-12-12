-- AutoERP Pro — Filiallar / Omborlar o'rtasida tovar ko'chirish (/transfers)
-- Supabase SQL Editor'da ishga tushiring.

-- 1. Tovarlar jadvaliga filial kesimidagi qoldiq ustunini qo'shish (agar yo'q bo'lsa)
ALTER TABLE products ADD COLUMN IF NOT EXISTS branch_stock JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Filiallar o'rtasida ko'chirish hujjatlari jadvali
CREATE TABLE IF NOT EXISTS stock_transfers (
    id VARCHAR(100) PRIMARY KEY,
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    date VARCHAR(50) NOT NULL,
    from_branch VARCHAR(120) NOT NULL,
    to_branch VARCHAR(120) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Tasdiqlangan' CHECK (status IN ('Kutilmoqda', 'Tasdiqlangan', 'Bekor qilingan')),
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    note TEXT DEFAULT '',
    created_by_id VARCHAR(100) DEFAULT '',
    created_by_name VARCHAR(255) DEFAULT '',
    confirmed_by_name VARCHAR(255) DEFAULT '',
    confirmed_at VARCHAR(60),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_stock_transfers_store ON stock_transfers(store_id);
CREATE INDEX IF NOT EXISTS idx_stock_transfers_date ON stock_transfers(date DESC);
