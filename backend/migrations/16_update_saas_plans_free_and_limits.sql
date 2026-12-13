-- OmborX — Bepul (7 kunlik sinov) tarifi va xodim limitlarini yangilash (2 / 5 / 10)
-- Supabase SQL Editor'da ishga tushiring.

INSERT INTO saas_plans (id, label, monthly_price, max_users, max_branches, description, modules)
VALUES (
  'Free',
  'Bepul (7 kun)',
  0,
  1,
  1,
  '7 kun bepul sinov · Faqat Omborxona va Tovarlar',
  '["/inventory","/products","/categories"]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  label = EXCLUDED.label,
  monthly_price = EXCLUDED.monthly_price,
  max_users = EXCLUDED.max_users,
  max_branches = EXCLUDED.max_branches,
  description = EXCLUDED.description,
  modules = EXCLUDED.modules,
  updated_at = CURRENT_TIMESTAMP;

UPDATE saas_plans
SET
  max_users = 2,
  max_branches = 1,
  description = '2 tagacha xodim · Ombor, Kirim va Sotuv',
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'Start';

UPDATE saas_plans
SET
  max_users = 5,
  max_branches = 3,
  description = '5 tagacha xodim · + Qarzdorlik va Hisobotlar',
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'Pro';

UPDATE saas_plans
SET
  max_users = 10,
  max_branches = 15,
  description = '10 tagacha xodim · Barcha modullar + Audit jurnali',
  updated_at = CURRENT_TIMESTAMP
WHERE id = 'Business';
