-- AvtoStock — Do'kon chek ko'rinishi va matn shabloni (Word-uslubidagi sozlamalar)
-- Supabase SQL Editor'da ishga tushiring.

ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS receipt_template JSONB DEFAULT NULL;
