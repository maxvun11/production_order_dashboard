CREATE TABLE IF NOT EXISTS orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT    NOT NULL CHECK (length(product_name) BETWEEN 1 AND 120),
  quantity     INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000000), -- kilograms of beans
  status       TEXT    NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  due_date     TEXT    NOT NULL, -- YYYY-MM-DD
  buyer        TEXT    NOT NULL DEFAULT '' CHECK (length(buyer) <= 120), -- fixed when the order is created; '' if not given
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

-- Match the list endpoint: sorted by due date, with and without a status filter.
CREATE INDEX IF NOT EXISTS orders_by_due_date ON orders (due_date, id);
CREATE INDEX IF NOT EXISTS orders_by_status_due_date ON orders (status, due_date, id);
-- Holds everything the stock totals need.
CREATE INDEX IF NOT EXISTS orders_by_product ON orders (product_name, status, quantity);

-- One row per imported file, so the same orders cannot be imported twice.
CREATE TABLE IF NOT EXISTS imports (
  content_hash TEXT PRIMARY KEY,
  imported_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

-- What the manager counted, raised by stock added and lowered by orders completed since.
CREATE TABLE IF NOT EXISTS stock (
  product_key  TEXT    PRIMARY KEY, -- the name in lower case with single spaces
  product_name TEXT    NOT NULL CHECK (length(product_name) BETWEEN 1 AND 120),
  on_hand      INTEGER NOT NULL, -- kilograms
  counted_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;
