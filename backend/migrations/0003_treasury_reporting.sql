CREATE TABLE IF NOT EXISTS custody_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  network TEXT NOT NULL,
  event_type TEXT NOT NULL,
  external_id TEXT NOT NULL UNIQUE,
  tx_hash TEXT,
  amount_cents INTEGER,
  payload_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS treasury_ledger (
  id TEXT PRIMARY KEY,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('FUNDING','WITHDRAWAL','MARKET_MAKING_BUY','MARKET_MAKING_SELL','FEE','ADJUSTMENT')),
  amount_cents INTEGER NOT NULL,
  reference TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS treasury_ledger_created_idx ON treasury_ledger(created_at);
CREATE TABLE IF NOT EXISTS market_making_trades (
  id TEXT PRIMARY KEY,
  order_id TEXT,
  side TEXT NOT NULL CHECK (side IN ('BUY','SELL')),
  amount_cents INTEGER NOT NULL,
  budget_before_cents INTEGER NOT NULL,
  budget_after_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
