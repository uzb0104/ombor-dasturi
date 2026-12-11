-- AutoERP Pro — Tarif Shabloni Sozlamalari va Murojaatlar (Support Tickets)
-- Supabase SQL Editor'da ishga tushiring.

-- 1. Tarif shablonlari (Super Admin panelidan tahrirlanadi)
CREATE TABLE IF NOT EXISTS saas_plans (
    id VARCHAR(50) PRIMARY KEY,
    label VARCHAR(100) NOT NULL,
    monthly_price NUMERIC(20, 2) NOT NULL DEFAULT 200000,
    max_users INTEGER NOT NULL DEFAULT 5,
    description TEXT DEFAULT '',
    modules JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO saas_plans (id, label, monthly_price, max_users, description, modules) VALUES
  ('Start', 'Start', 200000, 5, '5 tagacha xodim · Ombor, Kirim va Sotuv', '["/dashboard","/inventory","/products","/categories","/incoming","/incoming-categories","/sales"]'::jsonb),
  ('Pro', 'Pro', 350000, 15, '15 tagacha xodim · + Qarzdorlik va Hisobotlar', '["/dashboard","/inventory","/products","/categories","/incoming","/incoming-categories","/sales","/debts","/reports"]'::jsonb),
  ('Business', 'Business', 600000, 50, '50 tagacha xodim · Barcha modullar + Audit jurnali', '["/dashboard","/inventory","/products","/categories","/incoming","/incoming-categories","/sales","/debts","/reports","/audit"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 2. Mijozlardan murojaatlar / Yordam tizimi (Support Tickets)
CREATE TABLE IF NOT EXISTS saas_tickets (
    id VARCHAR(100) PRIMARY KEY,
    store_id VARCHAR(100) NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    store_name VARCHAR(255) NOT NULL DEFAULT '',
    user_id VARCHAR(100) DEFAULT '',
    user_name VARCHAR(255) DEFAULT '',
    category VARCHAR(50) NOT NULL DEFAULT 'Savol' CHECK (category IN ('Savol', 'Xatolik', 'Tarifni oshirish', 'Taklif')),
    subject VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Kutilmoqda' CHECK (status IN ('Kutilmoqda', 'Jarayonda', 'Hal qilindi')),
    admin_reply TEXT DEFAULT '',
    replied_by VARCHAR(255) DEFAULT '',
    replied_at VARCHAR(60),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_saas_tickets_store ON saas_tickets(store_id);
CREATE INDEX IF NOT EXISTS idx_saas_tickets_status ON saas_tickets(status);
