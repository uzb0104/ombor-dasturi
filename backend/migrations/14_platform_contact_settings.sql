-- OmborX — Super Admin Platforma Aloqa, Yordam va To'lov Rekvizitlari
-- Supabase SQL Editor'da ishga tushiring.

CREATE TABLE IF NOT EXISTS saas_platform_settings (
    id VARCHAR(50) PRIMARY KEY DEFAULT 'default',
    support_phone VARCHAR(60) DEFAULT '',
    support_telegram VARCHAR(120) DEFAULT '',
    working_hours VARCHAR(120) DEFAULT '',
    payment_card_number VARCHAR(60) DEFAULT '',
    payment_card_holder VARCHAR(120) DEFAULT '',
    payment_bank_name VARCHAR(120) DEFAULT '',
    payment_note TEXT DEFAULT '',
    updated_by VARCHAR(255) DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO saas_platform_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;
