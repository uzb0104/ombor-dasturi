-- AutoERP Pro — Bitta Umumiy Platforma Telegram Boti (1-Click Connect)
-- Supabase SQL Editor'da ishga tushiring.

ALTER TABLE telegram_configs ADD COLUMN IF NOT EXISTS connect_code VARCHAR(80) DEFAULT '';
ALTER TABLE telegram_configs ADD COLUMN IF NOT EXISTS chat_label VARCHAR(255) DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_telegram_configs_chat ON telegram_configs(chat_id);
CREATE INDEX IF NOT EXISTS idx_telegram_configs_connect ON telegram_configs(connect_code);
