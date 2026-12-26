-- Ikki tomonlama Telegram Bot Murojaatlar Chati (SuperAdmin <-> Mijoz)
-- Supabase SQL Editor'da ishga tushiring.

CREATE TABLE IF NOT EXISTS telegram_support_threads (
    chat_id VARCHAR(80) PRIMARY KEY,
    chat_label VARCHAR(255) DEFAULT '',
    username VARCHAR(120) DEFAULT '',
    store_id VARCHAR(100),
    store_name VARCHAR(255) DEFAULT '',
    status VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    unread_count INTEGER NOT NULL DEFAULT 0,
    last_message TEXT DEFAULT '',
    last_sender VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (last_sender IN ('user', 'admin')),
    last_message_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS telegram_support_messages (
    id VARCHAR(100) PRIMARY KEY,
    chat_id VARCHAR(80) NOT NULL REFERENCES telegram_support_threads(chat_id) ON DELETE CASCADE,
    sender_type VARCHAR(20) NOT NULL CHECK (sender_type IN ('user', 'admin')),
    sender_name VARCHAR(255) DEFAULT '',
    text TEXT NOT NULL DEFAULT '',
    photo_file_id VARCHAR(255) DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_tg_support_threads_last
    ON telegram_support_threads(last_message_at DESC);

CREATE INDEX IF NOT EXISTS idx_tg_support_messages_chat
    ON telegram_support_messages(chat_id, created_at ASC);
