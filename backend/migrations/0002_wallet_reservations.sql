ALTER TABLE wallets ADD COLUMN reserved_cents INTEGER NOT NULL DEFAULT 0 CHECK (reserved_cents >= 0);
