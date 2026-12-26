-- Tezkor yuklash va sahifalash (pagination) uchun kompozit indekslar
CREATE INDEX IF NOT EXISTS idx_sales_store_created_at
    ON sales(store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sales_store_date
    ON sales(store_id, date DESC);

CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id
    ON sale_items(sale_id);

CREATE INDEX IF NOT EXISTS idx_products_store_created_at
    ON products(store_id, created_at DESC);
