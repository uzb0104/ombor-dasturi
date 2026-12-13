-- OmborX — Veb-saytdan kelgan Demo va Ulanish arizalari
-- Supabase SQL Editor'da ishga tushiring.

CREATE TABLE IF NOT EXISTS saas_demo_requests (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(60) NOT NULL,
    store_name VARCHAR(255) DEFAULT '',
    branches_count INTEGER NOT NULL DEFAULT 1,
    plan VARCHAR(50) DEFAULT 'Pro',
    note TEXT DEFAULT '',
    status VARCHAR(30) NOT NULL DEFAULT 'Yangi' CHECK (status IN ('Yangi', 'Bog''lanildi', 'Ulandi')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_saas_demo_requests_status ON saas_demo_requests(status);
