-- Tovar rasmlari uchun image ustuni (eski bazalarda yo'q bo'lsa xavfsiz qo'shadi)
ALTER TABLE products ADD COLUMN IF NOT EXISTS image TEXT;
