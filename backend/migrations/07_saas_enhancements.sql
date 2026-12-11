-- AutoERP Pro — SaaS Modul Cheklovlari va Alohida SuperAdmin Audit Jurnali
-- Supabase SQL Editor'da ishga tushiring.

-- 1. Do'kon tarifiga/sozlamasiga ko'ra ruxsat etilgan bo'limlar (NULL = barcha bo'limlar ochiq)
ALTER TABLE stores ADD COLUMN IF NOT EXISTS allowed_modules JSONB DEFAULT NULL;

-- 2. Super Admin uchun alohida SaaS audit jurnali (do'konlarning audit_logs jadvalidan mutlaqo alohida)
CREATE TABLE IF NOT EXISTS saas_audit_logs (
    id VARCHAR(100) PRIMARY KEY,
    ts VARCHAR(60) NOT NULL,
    actor_id VARCHAR(100) DEFAULT '',
    actor_name VARCHAR(255) DEFAULT '',
    action VARCHAR(60) NOT NULL,
    target_store_id VARCHAR(100),
    target_store_name VARCHAR(255) DEFAULT '',
    summary TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_saas_audit_logs_ts ON saas_audit_logs(ts DESC);
