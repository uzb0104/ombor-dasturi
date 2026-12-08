-- AutoERP Pro — SaaS Multi-Tenant Migration (5-10+ mustaqil do'konlar uchun)
-- Mavjud Supabase bazasini buzmasdan ko'p do'konli (Multi-Tenant) tizimga o'tkazadi.
-- Supabase SQL Editor'da ishga tushiring.

-- 1. DO'KONLAR (TENANTS) VA TIZIM SOZLAMALARI JADVALLARI
CREATE TABLE IF NOT EXISTS stores (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    owner_name VARCHAR(255) DEFAULT '',
    phone VARCHAR(50) DEFAULT '',
    address TEXT DEFAULT '',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    max_users INTEGER NOT NULL DEFAULT 10,
    expires_at VARCHAR(50),
    plan VARCHAR(50) DEFAULT 'Start',
    note TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO stores (id, name, owner_name, active, max_users, plan)
VALUES ('store_default', 'Asosiy do''kon', 'Bosh admin', TRUE, 50, 'Pro')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS app_settings (
    id VARCHAR(100) PRIMARY KEY DEFAULT 'store_default',
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    usd_rate NUMERIC(20, 2) NOT NULL DEFAULT 12835.00,
    usd_rate_mode VARCHAR(20) NOT NULL DEFAULT 'cbu' CHECK (usd_rate_mode IN ('manual', 'cbu')),
    cbu_rate NUMERIC(20, 2),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS incoming_categories (
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS used_batteries (
    id VARCHAR(100) PRIMARY KEY,
    date VARCHAR(50) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('kirim', 'chiqim')),
    customer_name VARCHAR(255),
    factory_name VARCHAR(255),
    battery_type VARCHAR(100),
    weight_kg NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    price_per_kg NUMERIC(20, 2) DEFAULT 0.00,
    total_amount NUMERIC(20, 2) NOT NULL DEFAULT 0.00,
    payment_method VARCHAR(50),
    status VARCHAR(50),
    note TEXT,
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS price_history (
    id BIGSERIAL PRIMARY KEY,
    product_id VARCHAR(100) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    product_name VARCHAR(255) NOT NULL,
    field VARCHAR(20) NOT NULL CHECK (field IN ('buy_price', 'sell_price')),
    old_value NUMERIC(20, 2),
    new_value NUMERIC(20, 2) NOT NULL,
    changed_by_id VARCHAR(100),
    changed_by_name VARCHAR(255),
    store_id VARCHAR(100) NOT NULL DEFAULT 'store_default',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. FOYDALANUVCHILARGA SuperAdmin ROLI VA store_id QO'SHISH
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE app_users ADD CONSTRAINT app_users_role_check
    CHECK (role IN ('SuperAdmin', 'Admin', 'Sotuvchi', 'Omborchi'));

ALTER TABLE app_users ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) DEFAULT 'store_default';
UPDATE app_users SET store_id = 'store_default' WHERE store_id IS NULL AND role <> 'SuperAdmin';

-- 3. BARCHA BIZNES JADVALLARIGA store_id QO'SHISH
ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE customers ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE products ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE incoming ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE sales ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE debt_payments ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE price_history ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE used_batteries ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';

-- 4. KONSTANTA JADVALLARINI DO'KON KESIMIDA AJRATISH
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_category_fkey;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_vehicle_fkey;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_sku_key;
ALTER TABLE customers DROP CONSTRAINT IF EXISTS customers_vehicle_fkey;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE categories DROP CONSTRAINT IF EXISTS categories_pkey CASCADE;
ALTER TABLE categories ADD PRIMARY KEY (store_id, name);

ALTER TABLE vehicle_brands ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE vehicle_brands DROP CONSTRAINT IF EXISTS vehicle_brands_pkey CASCADE;
ALTER TABLE vehicle_brands ADD PRIMARY KEY (store_id, name);

ALTER TABLE branches ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE branches DROP CONSTRAINT IF EXISTS branches_pkey CASCADE;
ALTER TABLE branches ADD PRIMARY KEY (store_id, name);

ALTER TABLE incoming_categories ADD COLUMN IF NOT EXISTS store_id VARCHAR(100) NOT NULL DEFAULT 'store_default';
ALTER TABLE incoming_categories DROP CONSTRAINT IF EXISTS incoming_categories_pkey CASCADE;
ALTER TABLE incoming_categories ADD PRIMARY KEY (store_id, name);

-- SKU har bir do'kon ichida unikal bo'lsin
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_store_sku
    ON products(store_id, sku) WHERE sku IS NOT NULL AND sku <> '';

-- 5. TEZKOR FILTRLASH UCHUN INDEKSLAR
CREATE INDEX IF NOT EXISTS idx_users_store ON app_users(store_id);
CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id);
CREATE INDEX IF NOT EXISTS idx_sales_store ON sales(store_id);
CREATE INDEX IF NOT EXISTS idx_incoming_store ON incoming(store_id);
CREATE INDEX IF NOT EXISTS idx_customers_store ON customers(store_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_store ON suppliers(store_id);
CREATE INDEX IF NOT EXISTS idx_employees_store ON employees(store_id);
CREATE INDEX IF NOT EXISTS idx_expenses_store ON expenses(store_id);
CREATE INDEX IF NOT EXISTS idx_debt_payments_store ON debt_payments(store_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_store ON audit_logs(store_id);
CREATE INDEX IF NOT EXISTS idx_price_history_store ON price_history(store_id);
CREATE INDEX IF NOT EXISTS idx_used_batteries_store ON used_batteries(store_id);
