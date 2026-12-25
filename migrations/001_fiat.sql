BEGIN;
CREATE TABLE fiat_orders (
  id uuid PRIMARY KEY,
  direction text NOT NULL CHECK (direction IN ('BUY','SELL')),
  currency text NOT NULL CHECK (currency IN ('KZT','RUB')),
  amount bigint NOT NULL CHECK (amount > 0),
  wallet text NOT NULL CHECK (length(wallet) BETWEEN 1 AND 128),
  state text NOT NULL DEFAULT 'OPEN' CHECK (state IN ('OPEN','COMPLETED','REFUNDED','FAILED')),
  UNIQUE (id,currency,amount)
);

CREATE TABLE fiat_events (
  order_id uuid NOT NULL REFERENCES fiat_orders(id),
  event text NOT NULL CHECK (event IN ('COMPLETED','REFUNDED','FAILED')),
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (order_id,event)
);

CREATE TABLE fiat_journal (
  order_id uuid NOT NULL,
  event text NOT NULL,
  currency text NOT NULL,
  amount bigint NOT NULL,
  debit text NOT NULL CHECK (debit IN ('CUSTOMER','PROVIDER')),
  credit text NOT NULL CHECK (credit IN ('CUSTOMER','PROVIDER')),
  CHECK (debit <> credit),
  PRIMARY KEY (order_id,event),
  FOREIGN KEY (order_id,event) REFERENCES fiat_events(order_id,event),
  FOREIGN KEY (order_id,currency,amount) REFERENCES fiat_orders(id,currency,amount)
);

CREATE VIEW fiat_entries AS
  SELECT order_id,event,currency,debit AS account,amount AS delta FROM fiat_journal
  UNION ALL
  SELECT order_id,event,currency,credit AS account,-amount AS delta FROM fiat_journal;

CREATE FUNCTION prevent_fiat_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Append only';
END;
$$;

CREATE TRIGGER immutable_fiat_journal BEFORE UPDATE OR DELETE ON fiat_journal
FOR EACH ROW EXECUTE FUNCTION prevent_fiat_change();
CREATE TRIGGER immutable_fiat_events BEFORE UPDATE OR DELETE ON fiat_events
FOR EACH ROW EXECUTE FUNCTION prevent_fiat_change();
COMMIT;
