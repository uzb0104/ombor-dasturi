-- OmborX — Filiallar kesimida to'liq hisob-kitob, Filial Admini va SuperAdmin limitlari
-- Supabase SQL Editor'da ishga tushiring.

-- 1. Do'konlar va SaaS tariflariga maksimal filiallar soni (max_branches) ustuni
ALTER TABLE stores ADD COLUMN IF NOT EXISTS max_branches INTEGER NOT NULL DEFAULT 3;
ALTER TABLE saas_plans ADD COLUMN IF NOT EXISTS max_branches INTEGER NOT NULL DEFAULT 3;

UPDATE saas_plans SET max_branches = 1 WHERE id = 'Start' AND max_branches IS NULL;
UPDATE saas_plans SET max_branches = 3 WHERE id = 'Pro' AND max_branches IS NULL;
UPDATE saas_plans SET max_branches = 15 WHERE id = 'Business' AND max_branches IS NULL;

-- 2. Foydalanuvchilarga filial biriktirish (NULL = Bosh do'kon / barcha filiallar)
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS branch VARCHAR(120) DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_app_users_store_branch ON app_users(store_id, branch);

-- 3. Mijozlar, qarz to'lovlari, sotuvlar, kirimlar, xarajatlar va audit jurnaliga branch ustuni
ALTER TABLE customers ADD COLUMN IF NOT EXISTS branch VARCHAR(120) NOT NULL DEFAULT 'Asosiy ombor';
ALTER TABLE debt_payments ADD COLUMN IF NOT EXISTS branch VARCHAR(120) NOT NULL DEFAULT 'Asosiy ombor';
ALTER TABLE sales ADD COLUMN IF NOT EXISTS branch VARCHAR(120) NOT NULL DEFAULT 'Asosiy ombor';
ALTER TABLE incoming ADD COLUMN IF NOT EXISTS branch VARCHAR(120) NOT NULL DEFAULT 'Asosiy ombor';
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS branch VARCHAR(120) NOT NULL DEFAULT 'Asosiy ombor';
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS branch VARCHAR(120) DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_customers_store_branch ON customers(store_id, branch);
CREATE INDEX IF NOT EXISTS idx_debt_payments_store_branch ON debt_payments(store_id, branch);
CREATE INDEX IF NOT EXISTS idx_sales_store_branch ON sales(store_id, branch);
CREATE INDEX IF NOT EXISTS idx_incoming_store_branch ON incoming(store_id, branch);
CREATE INDEX IF NOT EXISTS idx_expenses_store_branch ON expenses(store_id, branch);
CREATE INDEX IF NOT EXISTS idx_audit_logs_store_branch ON audit_logs(store_id, branch);
