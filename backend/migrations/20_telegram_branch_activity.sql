-- ZapZap — Filiallar (shogirtlar) barcha amallarini bosh do'kon Telegram botiga yuborish
-- Supabase SQL Editor'da ishga tushiring.

ALTER TABLE telegram_configs ADD COLUMN IF NOT EXISTS alert_on_branch_actions BOOLEAN NOT NULL DEFAULT TRUE;
