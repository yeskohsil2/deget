BEGIN;
CREATE TABLE fiat_checkouts (
  id uuid PRIMARY KEY,
  currency text NOT NULL CHECK (currency IN ('KZT','RUB')),
  direction text NOT NULL CHECK (direction IN ('BUY','SELL')),
  wallet text NOT NULL,
  order_id uuid UNIQUE REFERENCES fiat_orders(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
