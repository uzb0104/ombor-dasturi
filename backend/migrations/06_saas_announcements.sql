-- AutoERP Pro — SaaS Umumiy E'lonlar (Broadcast Announcements)
-- Supabase SQL Editor'da ishga tushiring.

CREATE TABLE IF NOT EXISTS saas_announcements (
    id VARCHAR(100) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    severity VARCHAR(30) NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'urgent')),
    target_store_id VARCHAR(100),
    target_store_name VARCHAR(255) DEFAULT 'Barcha do''konlar',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at VARCHAR(50),
    created_by VARCHAR(255) DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_saas_announcements_active ON saas_announcements(active);
