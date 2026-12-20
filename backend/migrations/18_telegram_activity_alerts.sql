-- ZapZap — Telegram xavfsizlik va operatsiyalar xabarnomalari
-- Supabase SQL Editor'da ishga tushiring.

ALTER TABLE telegram_configs ADD COLUMN IF NOT EXISTS alert_on_any_delete BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE telegram_configs ADD COLUMN IF NOT EXISTS alert_on_operations BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE telegram_configs ADD COLUMN IF NOT EXISTS alert_on_every_sale BOOLEAN NOT NULL DEFAULT FALSE;
