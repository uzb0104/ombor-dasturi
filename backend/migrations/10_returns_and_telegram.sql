-- AutoERP Pro — Vozvrat (Tovar qaytarish) va Telegram Bot hisobotlari
-- Supabase SQL Editor'da ishga tushiring.

-- 1. Sotuvdan qaytarishlar (Vozvrat) jadvali
CREATE TABLE IF NOT EXISTS sale_returns (
    id VARCHAR(100) PRIMARY KEY,
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    sale_id VARCHAR(100) NOT NULL,
    customer_id VARCHAR(100),
    customer_name VARCHAR(255) DEFAULT '',
    branch VARCHAR(120) NOT NULL DEFAULT 'Asosiy ombor',
    date VARCHAR(50) NOT NULL,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_refund NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    profit_reduction NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    debt_reduction NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    payment_method VARCHAR(50) NOT NULL DEFAULT 'Naqd',
    reason TEXT DEFAULT '',
    created_by_id VARCHAR(100) DEFAULT '',
    created_by_name VARCHAR(255) DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sale_returns_store ON sale_returns(store_id);
CREATE INDEX IF NOT EXISTS idx_sale_returns_sale ON sale_returns(sale_id);

-- 2. Har bir do'kon uchun Telegram Bot sozlamalari (Business tarifi)
CREATE TABLE IF NOT EXISTS telegram_configs (
    store_id VARCHAR(100) PRIMARY KEY,
    bot_token TEXT DEFAULT '',
    chat_id VARCHAR(120) DEFAULT '',
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    daily_report_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    daily_report_hour INTEGER NOT NULL DEFAULT 21,
    alert_on_sale_delete BOOLEAN NOT NULL DEFAULT TRUE,
    alert_on_return BOOLEAN NOT NULL DEFAULT TRUE,
    alert_on_big_discount BOOLEAN NOT NULL DEFAULT TRUE,
    big_discount_percent INTEGER NOT NULL DEFAULT 15,
    alert_on_product_delete BOOLEAN NOT NULL DEFAULT TRUE,
    last_daily_report_date VARCHAR(20) DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Yuborilgan Telegram xabarlari tarixi
CREATE TABLE IF NOT EXISTS telegram_logs (
    id VARCHAR(100) PRIMARY KEY,
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    type VARCHAR(40) NOT NULL DEFAULT 'manual',
    message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'sent',
    error_text TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_telegram_logs_store ON telegram_logs(store_id);
