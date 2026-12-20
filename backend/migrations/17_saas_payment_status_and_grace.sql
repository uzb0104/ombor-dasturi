-- ZapZap SaaS — Obuna to'lov statuslari, oylik grafik (billing_month) va kechikkan do'konlarga vaqtinchalik ruxsat (grace_until)
-- Supabase SQL Editor'da ishga tushiring.

ALTER TABLE stores ADD COLUMN IF NOT EXISTS grace_until VARCHAR(30) DEFAULT NULL;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS grace_note TEXT DEFAULT '';

ALTER TABLE saas_payments ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'To''langan';
ALTER TABLE saas_payments ADD COLUMN IF NOT EXISTS billing_month VARCHAR(20) DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_saas_payments_billing_month ON saas_payments(billing_month);
CREATE INDEX IF NOT EXISTS idx_saas_payments_status ON saas_payments(status);
