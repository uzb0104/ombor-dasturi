-- ZapZap — SaaS obuna muddati tugashidan oldin Telegram eslatmasi sozlamalari
-- Supabase SQL Editor'da ishga tushiring.

ALTER TABLE saas_platform_settings ADD COLUMN IF NOT EXISTS expiry_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE saas_platform_settings ADD COLUMN IF NOT EXISTS expiry_reminder_days INTEGER NOT NULL DEFAULT 3;
