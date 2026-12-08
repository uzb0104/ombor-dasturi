# AutoERP Pro — Ombor va Do'kon Boshqaruvi Dasturi

Avto ehtiyot qismlar ombori, savdo (POS), kirimlar, mijozlar qarzdorligi (nasiya), narxlar tarixi, hisobotlar va audit jurnalini boshqarish tizimi.

## Texnologik stek

- **Frontend:** React 19, TypeScript, Vite, TanStack Router, TanStack Query, Zustand, Tailwind CSS v4, Radix UI, Recharts
- **Backend:** Node.js, Express, Zod, JWT + bcryptjs, `express-rate-limit`
- **Ma'lumotlar bazasi va kesh:** Supabase (PostgreSQL) yoki mahalliy `backend/db.json`, Redis yoki in-memory fallback kesh

## Ishga tushirish

```bash
# Bog'liqliklarni o'rnatish
yarn install
cd backend && npm install && cd ..

# Dasturni ishga tushirish (frontend + backend)
yarn dev
cd backend && npm run dev
```

## Tekshiruv va testlar

```bash
yarn lint          # ESLint + Prettier tekshiruvi
yarn tsc --noEmit  # TypeScript turlarini tekshirish
yarn test          # Vitest unit va RBAC/API testlari
yarn build         # Production bundle yig'ish
```
